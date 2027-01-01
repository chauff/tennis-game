import * as THREE from 'three';
import { Rally, SHOTS } from './rally.js';
import { Aim, courtShot, REACH, SWING_TIME } from './aim.js';
import { Opponent } from './opponent.js';
import { Score } from './score.js';
import { servePower, serveQuality } from './serve.js';
import { FixedCamera } from './camera.js';
import { SPOT, TOSS } from './strokes.js';
import { COURT } from '../world/court.js';
import { G, solveShot } from './ball.js';
import { buzz } from '../core/input.js';
import { clamp, lerp } from '../core/noise.js';

const DOUBLE_FAULT = 'Doppelfehler';

/** Zeitlupe nach dem Matchball: Tempo und Dauer. */
const SLOW = { pace: 0.32, seconds: 0.9 };

/**
 * Aufschlag, Zeiten in Sekunden: Der erste Klick wirft den Ball hoch, dabei füllt sich ein Balken von selbst (`serve.js`).
 * Der Ball steigt bis `APEX` Meter und ist nach etwa `RISE` Sekunden oben, genau dann ist der Balken voll. Der zweite Klick schlägt:
 * Der Arm braucht noch `ARM`, dann trifft er den Ball in Höhe `HIT`. Je voller der Balken, desto schneller und genauer.
 */
const APEX = 3.3,
  RISE = 0.5,
  ARM = 0.3,
  HIT = { x: SPOT.overhead.x, y: APEX - (G * ARM * ARM) / 2, z: -SPOT.overhead.z },
  LOWEST = 1.95,
  EDGE = 0.06,
  /** Wo man beim Aufschlag an der Grundlinie stehen darf: vom Mittelstrich und von der Seitenlinie so weit weg (Meter). */
  STAND = { from: 0.25, to: 0.1, usual: 1.1 },
  SERVE_AIM = { wide: 4.6, long: 2 };

/** Ein ganzes Match mit Regeln, Aufschlag und Gegner. Meldet das Ende über `ui.end(won, text)`. */
export class Match {
  constructor({ world, camera, input, sound, ui, location, playerLook }) {
    Object.assign(this, { world, camera, input, sound, ui });
    this.scene = world.scene;
    this.cfg = location.match;
    const o = this.cfg.opponent;
    this.rally = new Rally({
      world,
      sound,
      input,
      looks: [playerLook, o.look],
      ground: location.sound.ground,
      netSound: location.sound.net,
    });
    this.rally.headwind = world.atmosphere.headwind ?? 0;
    this.rally.opponent.speed = o.speed;
    this.rival = new Opponent(this.rally, { react: o.react });
    this.rally.reach = REACH;
    this.rally.swingTime = SWING_TIME;
    this.aim = new Aim(input);
    this.returns = this.pressure = 0;
    this.score = new Score();
    this.names = ['Du', o.name];
    // Für die Siegertafel: eigene Asse, schnellster eigener Aufschlag in km/h und längster Ballwechsel
    this.stats = { aces: 0, serve: 0, rally: 0 };
    this.fault = 0;
    this.time = 0;
    this.rally.on = {
      bounce: (p, n) => this.onBounce(p, n),
      water: (p, n) => this.onLost(n, 'Im Wasser'),
      snow: (p, n) => this.onLost(n, 'Im Schnee'),
      // Nach einem gültigen Aufkommen bleibt der Ball an der Wand noch spielbar, vorher ist er aus
      wall: (p, n) => {
        if (!n) this.onLost(n, 'Aus');
        else if (n === 1 && this.phase === 'rally') this.think();
      },
      person: () => this.onPerson(),
      hit: (a) => this.onHit(a),
      net: () => {},
      feedback: (t) => ui.feedback(t === 'Perfekt' && this.sent?.wrong ? 'Zu lange gehalten' : t),
    };
    this.view = new FixedCamera(camera, location.camera);
    this.showScore();
    this.setup();
  }

  showScore() {
    this.ui.score(this.names, this.score);
  }

  /** Nächster Aufschlag: Beide stehen sofort auf ihren Plätzen, niemand läuft dorthin zurück. */
  setup() {
    const r = this.rally,
      s = this.score.deuceSide ? 1 : -1;
    this.server = this.score.server ? r.opponent : r.player;
    const me = this.server === r.player;
    r.hideBall();
    this.server.fig.stance('serve');
    (me ? r.opponent : r.player).fig.stance('ready');
    this.phase = 'serve';
    this.pressed = this.sent = null;
    this.wait = me ? 0 : 1.1;
    this.rallyLen = 0;
    this.serving = true;
    // Der zweite Aufschlag kommt von derselben Stelle. Der Gegner sucht sich jedes Mal eine andere
    const spot = this.fault
      ? this.server.pos.x
      : this.server.side * s * (me ? STAND.usual : lerp(0.5, 2.9, Math.random() ** 1.5)) * COURT.k;
    r.placeAt(this.server, spot, this.server.side * 12.25);
    const rec = me ? r.opponent : r.player;
    r.placeAt(rec, this.awaitAt(rec), rec.side * 12.7);
    this.ui.hint(
      me
        ? (this.fault ? 'Zweiter Aufschlag' : 'Aufschlag') + '  ·  Position wählen und Schlag drücken'
        : `${this.names[1]} schlägt auf${this.returns++ < 3 ? '. Lauf selbst hinter den gelben Ring, dort kommt der Ball auf' : ''}`,
    );
  }

  /** Wo der Rückschläger wartet: Er stellt sich darauf ein, wie weit außen der Aufschläger steht. */
  awaitAt(rec) {
    const s = this.score.deuceSide ? 1 : -1,
      out = Math.abs(this.server.pos.x) - STAND.usual * COURT.k;
    return rec.side * s * Math.min(2.9 * COURT.k + 0.45 * out, COURT.halfWidth + 0.5);
  }

  /** Vor dem Ballwurf darf der Aufschläger seitlich an der Grundlinie entlang, aber nicht über Mittelstrich und Seitenlinie. */
  walkBaseline(dt) {
    const r = this.rally,
      p = r.player,
      s = this.score.deuceSide ? 1 : -1,
      x = p.pos.x + this.input.x * p.speed * 0.6 * dt,
      to = s * clamp(x * s, STAND.from, COURT.halfWidth - STAND.to),
      go = Math.abs(to - p.pos.x) > 1e-4 ? this.input.x * 0.6 : 0;
    r.moveActor(p, dt, { x: go, y: 0 });
    p.pos.x = s * clamp(p.pos.x * s, STAND.from, COURT.halfWidth - STAND.to);
    r.opponent.target = new THREE.Vector3(this.awaitAt(r.opponent), 0, r.opponent.side * 12.7);
  }

  boxTarget(side, wide) {
    const s = this.score.deuceSide ? 1 : -1;
    return { x: -side * s * lerp(0.7, 3.4, wide) * COURT.k, z: -side * 5.3 };
  }

  startToss(a) {
    this.phase = 'toss';
    this.toss = 0;
    this.swung = this.flight = this.pressed = null;
    a.fig.toss();
    this.aim.reset();
    this.ui.hint(
      a === this.rally.player ? 'Nochmal drücken, wenn der Balken voll ist. Richtung halten, um zu zielen' : '',
    );
  }

  /** Höhe des geworfenen Balls, `t` Sekunden nach dem Loslassen. */
  tossY(t) {
    return this.flight.from.y + this.flight.vy * t - 0.5 * G * t * t;
  }

  /** Der Ball liegt in der linken Hand des Aufschlägers. */
  holdBall() {
    const r = this.rally;
    r.held = true;
    r.ball.pos.copy(r.toWorld(this.server, this.server.fig.palm()));
  }

  updateToss(dt) {
    const r = this.rally,
      a = this.server,
      me = a === r.player;
    if (me) this.aim.update(dt);
    this.toss += dt;
    const t = this.toss - TOSS.release;
    if (t < 0) return this.holdBall();
    if (!this.flight) {
      const from = a.fig.palm();
      this.flight = { from, vy: Math.sqrt(2 * G * Math.max(0.2, APEX - from.y)) };
      this.flight.up = this.flight.vy / G;
    }
    const { from, up } = this.flight,
      y = this.tossY(t),
      across = Math.min(1.3, t / (up + ARM));
    r.ball.pos.copy(r.toWorld(a, new THREE.Vector3(lerp(from.x, HIT.x, across), y, lerp(from.z, HIT.z, across))));
    if (this.pressed !== null && !this.swung) this.swing(a, serveQuality(this.pressed));
    if (!me && !this.swung && t > up - 0.05) this.swing(a, 0.62 + Math.random() * 0.38);
    if (this.swung) {
      this.swung.t -= dt;
      if (this.swung.t <= 0) this.serveHit(a, this.swung.q);
    } else if (t > up && y < LOWEST - 0.1) {
      r.held = false;
      this.setup();
      if (me) this.ui.hint('Ball gefangen. Nochmal: Schlag drücken und wieder, wenn der Balken voll ist');
    }
  }

  /** Stand des Balkens beim eigenen Aufschlag (0..1). Nach dem zweiten Klick bleibt er stehen. */
  get power() {
    if (this.phase !== 'toss') return 0;
    return this.pressed ?? servePower(this.toss, TOSS.release + (this.flight?.up ?? RISE));
  }

  /** Balken zeigen, solange der Spieler aufschlägt. Er steht neben der Figur, auf dem Handy im Bedienfeld. */
  showPower() {
    const p = this.rally.player;
    if (this.server !== p || this.phase !== 'toss')
      return this.ui.power?.(null, { ready: this.server === p && this.phase === 'serve' });
    const at = new THREE.Vector3(p.pos.x + 1.25, 0, p.pos.z);
    this.world.stage.localToWorld(at).project(this.camera);
    if (at.x > 0.89) {
      at.set(p.pos.x - 1.55, 0, p.pos.z);
      this.world.stage.localToWorld(at).project(this.camera);
    }
    this.ui.power?.(this.power, { x: (at.x + 1) / 2, y: (1 - at.y) / 2, set: this.pressed !== null });
  }

  /** Holt zum Aufschlag aus. Zu früh: Der Arm wartet, bis der Ball in Reichweite fällt. Zu spät: Er trifft ihn tiefer. */
  swing(a, q) {
    const now = this.toss - TOSS.release,
      fall = (y) => this.flight.up + Math.sqrt((2 * (APEX - y)) / G),
      lead = clamp(fall(HIT.y) - now, Math.min(ARM, Math.max(0.1, fall(LOWEST) - now)), 0.9);
    this.swung = { t: lead, q };
    a.fig.startSwing(new THREE.Vector3(HIT.x, this.tossY(now + lead), HIT.z), lead, 'smash');
  }

  serveHit(a, q) {
    const r = this.rally,
      me = a === r.player,
      o = this.cfg.opponent;
    this.swung = null;
    // Auch beim letzten Bild des Ausholens zählt die Richtung noch.
    if (me) this.markAim();
    r.held = false;
    const to = me ? this.serveTarget(a) : this.boxTarget(a.side, Math.random()),
      second = this.fault > 0;
    const err = (1 - q) ** 1.4 * (me ? 1.5 : 1.1) * (second ? 0.5 : 1) + 0.12,
      g = () => (Math.random() + Math.random() - 1) * err;
    to.x += g();
    to.z += g() * 1.3;
    const speed = (me ? lerp(17, 36, q) : lerp(17, 31, o.power * 0.7 + q * 0.3) * (o.pace ?? 1)) * (second ? 0.8 : 1),
      from = r.ball.pos.clone();
    const { vel } = solveShot(from, to, { speed, g: G * 1.35, clearance: 0.1, wind: r.wind * 0.6, windZ: r.windZ });
    if (q < 0.25 && Math.random() < 0.6) vel.y -= 1.6;
    r.touch = true; // erst im nächsten Bild verlässt der Ball die Bespannung
    r.launch(a, from, vel, G * 1.35, 0.82);
    this.sound.play('hit', me ? 1 : 0.6);
    if (me) buzz(q > 0.85 ? 30 : 14);
    r.other(a).fig.split();
    a.fig.stance('ready');
    this.phase = 'rally';
    this.serving = true;
    this.ui.hint('');
    if (me) {
      this.sentAt = Math.round(vel.length() * 3.6);
      this.ui.feedback(
        `${q > 0.85 ? 'Perfekt' : this.toss - this.flight.up < TOSS.release + ARM ? 'Zu früh' : 'Zu spät'} · ${this.sentAt} km/h`,
      );
    }
    this.recover(a);
    // Ein Aufschlag mit vollem Balken setzt den Gegner unter Druck: Er reagiert später, trifft schlechter und spielt weicher zurück
    this.pressure = me ? q ** 3 : 0;
    this.think();
    this.rival.wait += this.pressure * lerp(0, 0.27, Math.random()) * (1 - 0.2 * (o.rank ?? 0));
  }

  /** Nach dem Schlag geht der Gegner zurück in eine gute Ausgangsposition. Der Spieler läuft immer selbst. */
  recover(a) {
    a.target =
      a === this.rally.player ? null : new THREE.Vector3(clamp(-this.rally.ball.pos.x * 0.15, -1, 1), 0, a.side * 12.3);
  }
  onHit(a) {
    a.stamina.shot();
    this.serving = false;
    this.rallyLen++;
    this.recover(a);
    this.think();
  }
  think() {
    if (this.rally.hitter === this.rally.player) this.rival.start();
  }

  onBounce(p, n) {
    if (this.phase !== 'rally') return;
    const h = this.rally.hitter,
      other = h === this.rally.player ? this.rally.opponent : this.rally.player,
      near = Math.sign(p.z) === h.side;
    if (n > 1) return this.award(h, this.serving ? 'Ass!' : null);
    if (this.serving) {
      const x = p.x * -h.side * (this.score.deuceSide ? 1 : -1);
      if (near || Math.abs(p.z) > COURT.service + EDGE || x < -EDGE || x > COURT.halfWidth + EDGE)
        return this.badServe(near ? 'Netz' : 'Aus');
      return;
    }
    if (near) this.award(other, 'Netz');
    else if (Math.abs(p.x) > COURT.halfWidth + EDGE || Math.abs(p.z) > COURT.halfLength + EDGE)
      this.award(other, 'Aus!');
  }
  /** Der Ball ist weg, bevor er noch einmal aufspringen kann. */
  onLost(before, why) {
    if (this.phase !== 'rally') return;
    const h = this.rally.hitter,
      other = h === this.rally.player ? this.rally.opponent : this.rally.player;
    if (before > 0) this.award(h, this.serving ? 'Ass!' : null);
    else if (this.serving) this.badServe(why);
    else this.award(other, `${why}!`);
  }
  /** Wer jemanden trifft, der gerade über den Platz rennt, verliert den Punkt. */
  onPerson() {
    if (this.phase !== 'rally') return;
    const r = this.rally,
      mine = r.hitter === r.player;
    this.award(mine ? r.opponent : r.player, mine ? 'Person getroffen!' : `${this.names[1]} trifft die Person!`);
  }
  /** Bei einem Aufschlagfehler klatscht niemand, auch nicht beim Doppelfehler: Das gehört sich beim Tennis nicht. */
  badServe(why) {
    if (++this.fault < 2) {
      this.pause(1.3);
      this.ui.call(`${why} – Fehler`);
      return;
    }
    this.award(this.server === this.rally.player ? this.rally.opponent : this.rally.player, DOUBLE_FAULT);
  }

  /** Kurze Pause nach dem Punkt, beide bleiben stehen. Danach geht es mit `setup` weiter. */
  pause(seconds) {
    this.phase = 'point';
    this.wait = seconds;
    this.rally.endRally();
  }

  award(a, why) {
    const r = this.rally,
      side = a === r.player ? 0 : 1,
      res = this.score.point(side);
    this.keepStats(a, why);
    this.fault = 0;
    this.pause(res === 'punkt' ? 1.6 : 2);
    if (why !== DOUBLE_FAULT) this.world.place.cheer?.();
    const what =
      res === 'match'
        ? side
          ? `${this.names[1]} gewinnt`
          : 'Spiel, Satz und Sieg'
        : res === 'spiel'
          ? `Spiel ${side ? this.names[1] : 'für dich'}`
          : (this.score.call ?? (side ? `Punkt ${this.names[1]}` : 'Punkt für dich'));
    const games = res !== 'punkt';
    // Lange Ballwechsel werden gewürdigt
    const long = this.rallyLen >= 8 ? `${this.rallyLen} Schläge` : '';
    this.ui.point(why ?? what, why ? what : long, {
      title: games ? 'Spiele' : '',
      values: games ? this.score.games : this.score.labels,
      side,
    });
    this.sound.play(side ? 'lost' : 'point');
    this.showScore();
    // Nach einem Spiel, einem Ass oder einem langen Ballwechsel sind die Gefühle größer
    const big = games || long || why === 'Ass!';
    a.fig.feel(res === 'match' ? 'triumph' : big ? 'thrilled' : 'glad');
    r.other(a).fig.feel(big ? 'upset' : 'sorry');
    if (res === 'match') {
      this.over = true;
      this.wait = 3.4;
      // Der letzte Ball in Zeitlupe
      this.slow = SLOW.seconds;
    }
  }

  /** Lange Ballwechsel kosten beide Kraft, die Anzeige läuft mit. */
  tire(dt) {
    const both = [this.rally.player, this.rally.opponent];
    for (const a of both) a.stamina.update(dt, Math.hypot(a.vel.x, a.vel.z), this.phase === 'rally');
    this.ui.energy?.(both.map((a) => a.stamina.level));
  }

  keepStats(winner, why) {
    const s = this.stats,
      served = this.server === this.rally.player;
    s.rally = Math.max(s.rally, this.rallyLen);
    if (served && why === 'Ass!' && winner === this.server) s.aces++;
    // Nur Aufschläge, die im Feld waren
    if (served && why !== DOUBLE_FAULT) s.serve = Math.max(s.serve, this.sentAt ?? 0);
  }

  target(type, quality = 1, timing = null) {
    return courtShot(this.aim, { type, depth: SHOTS[type].depth[1], timing });
  }

  /** Aufschlagziel: beginnt in der Mitte des Aufschlagfelds und wandert genauso. */
  serveTarget(a) {
    const t = this.boxTarget(a.side, 0.5);
    t.x += this.aim.x * SERVE_AIM.wide * COURT.k;
    t.z -= this.aim.y * SERVE_AIM.long;
    return t;
  }

  /** Zielpunkt zeigen, sobald gezielt wird, und bis der Ball ankommt. Rot heißt: Der geht daneben. */
  markAim() {
    const r = this.rally,
      p = r.player,
      serve = this.server === p && this.phase === 'toss';
    if (serve || p.plan) {
      const t = serve ? { to: this.serveTarget(p) } : this.target(p.plan.type),
        { x, z } = t.to,
        s = this.score.deuceSide ? 1 : -1;
      const wrong = serve ? -z > COURT.service || x * s < 0 || x * s > COURT.halfWidth : t.wrong;
      this.sent = { ...t.to, wrong };
    } else if (r.hitter !== p || this.phase !== 'rally' || r.ball.bounces || r.ball.netted) return r.showAim(null);
    r.showAim(this.sent, this.sent?.wrong);
  }

  updateOpponent(dt) {
    const now = this.phase === 'rally' && this.rival.update(dt);
    if (!now) return;
    const r = this.rally,
      a = r.opponent,
      o = this.cfg.opponent,
      { c, stretch, fast } = now,
      // Ein flacher Slice zwingt ihn in die Knie: Er trifft schlechter und kann nicht hart zurückschlagen
      low = r.ball.hop < 1 && c.p.y < 0.55 ? 1 : 0,
      rank = o.rank ?? 0,
      press = this.serving ? this.pressure * (1 - 0.19 * rank) : 0,
      // Auch gute Gegner gehen nach einem langen Ballwechsel mehr Risiko ein.
      tired = rank ? a.stamina.puff * 0.075 : 0,
      miss = Math.random() < (1 - o.accuracy) * (0.25 + stretch * 1.3 + fast * 0.6 + low * 0.5) + press * 0.12 + tired;
    const opp = r.player.pos,
      // Den Laufweg lesen. Wer schon zur Mitte zurücksprintet, lässt die alte Ecke offen.
      opening = opp.x + r.player.vel.x * (0.18 + 0.09 * rank),
      attack = rank > 0 && stretch < 0.75 && Math.random() < 0.32 * rank,
      // Weit hinter der Grundlinie macht ein Stopp die kurze Ecke frei. Bei einem
      // mühsam erreichten Ball bleibt es beim defensiven Schlag.
      short =
        attack && !this.serving && opp.z > 9.5 && c.p.y > 0.56 && stretch < 0.4 && Math.random() < 0.18 + 0.09 * rank,
      wantX = attack
        ? -Math.sign(opening || 1) * lerp(2.45, 3.55, Math.random()) * COURT.k
        : (Math.random() < 0.4 + o.power * 0.35
            ? -Math.sign(opp.x || 0.5) * lerp(1.6, 3.5, Math.random())
            : (Math.random() * 2 - 1) * 2.6) * COURT.k;
    const type =
      opp.z < 6 && Math.random() < 0.6 + rank * 0.12
        ? 'lob'
        : short || (opp.z > 12 && Math.random() < 0.07 + rank * 0.06)
          ? 'drop'
          : stretch > 0.6
            ? 'lob'
            : !this.serving && Math.random() < (low ? 0.4 : 0.1 + 0.04 * rank)
              ? 'slice'
              : 'drive';
    r.planHit(a, c, {
      type,
      quality: miss ? 0.5 : 0.95,
      aim: () =>
        miss
          ? Math.random() < 0.3
            ? { to: { x: wantX, z: 8 }, intoNet: true }
            : {
                to: Math.random() < 0.5 ? { x: Math.sign(wantX) * 5.4 * COURT.k, z: 9 } : { x: wantX, z: 13.6 },
                speed: 20 * (o.pace ?? 1),
              }
          : {
              to: {
                x: wantX,
                z:
                  type === 'drop'
                    ? short
                      ? 2.7
                      : 3.4
                    : type === 'lob'
                      ? 10
                      : lerp(attack ? 9.1 : 7.5, 10.6, Math.random()),
              },
              speed: (14.5 + o.power * 8) * (1 - press * 0.2) * (1 - low * 0.18) * (o.pace ?? 1),
            },
    });
  }

  update(dt) {
    if (this.slow > 0) {
      this.slow -= dt;
      dt *= SLOW.pace;
    }
    this.time += dt;
    const r = this.rally,
      p = r.player,
      acts = this.input.take();
    this.world.update(dt, this.camera);
    for (const type of acts) {
      if (type === 'pause') {
        this.ui.pause();
        continue;
      }
      if (this.phase === 'serve' && this.server === p) this.startToss(p);
      else if (this.phase === 'toss' && this.server === p) {
        // Ein versehentlicher Doppelklick zählt nicht. Liegt der Ball noch in der Hand, schlägt der Arm gleich nach dem Hochwerfen
        if (this.pressed === null && this.toss > 0.25) this.pressed = this.power;
      } else if (this.phase === 'rally' && !p.plan && SHOTS[type]) p.want = { type, age: 0 };
    }
    if (this.phase === 'serve' && this.server === r.opponent && (this.wait -= dt) < 0) this.startToss(r.opponent);
    if (this.phase === 'toss') this.updateToss(dt);
    if (this.phase === 'point' && (this.wait -= dt) < 0) {
      // Am Platz wird noch etwas gerichtet, zum Beispiel das umgefallene Netz
      if (this.world.place.hold?.()) this.ui.call('');
      else if (this.over) {
        if (!this.done) {
          this.done = true;
          this.ui.end(this.score.winner === 0, this.score.games.join(' : '));
        }
      } else {
        this.ui.call('');
        this.setup();
      }
    }
    if (this.phase === 'rally') {
      this.aim.follow(p.plan, dt, p.want);
      r.playerSwing(dt, { mustBounce: this.serving, target: (...how) => this.target(...how) });
      this.updateOpponent(dt);
    }
    const free = this.phase === 'rally' || this.phase === 'point' || this.server !== p;
    if (free) p.target = null;
    if (this.phase === 'serve' && !free) this.walkBaseline(dt);
    else r.moveActor(p, dt, free ? { x: this.input.x, y: this.input.y } : null);
    r.moveActor(r.opponent, dt, null, 1);
    if (this.phase === 'serve') this.holdBall();
    r.stepBall(this.phase === 'toss' ? 0 : dt);
    this.tire(dt);
    this.markAim();
    this.view.update();
    this.rally.resize(this.view.figures);
    this.showPower();
  }
}
