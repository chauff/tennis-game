import * as THREE from 'three';
import { COURT } from '../world/court.js';
import { G, solveShot } from '../tennis/ball.js';
import { SHOTS } from '../tennis/rally.js';
import { courtShot } from '../tennis/aim.js';
import { Opponent } from '../tennis/opponent.js';
import { createBursts } from '../assets/burst.js';
import { inkLine, toon } from '../map/ink.js';
import { clamp, lerp } from '../core/noise.js';
import { Minigame } from './minigame.js';

const GRACE = 0.1,
  COOL = 0.7,
  DEPTH = [0.6, 14.5];

/**
 * Der Boden ist Lava: ein Ballwechsel mit dem Gegner, während auf der eigenen Seite Steine zu Lava werden. Wer auf Lava tritt, verliert.
 * Braucht einen Ort mit Steinen (`place.stones`, siehe assets/ruins/stones.js). Die Uhr läuft nur, solange der Ball im Spiel ist.
 */
export default class Lava extends Minigame {
  static title = 'Der Boden ist Lava';
  static goal = (o) => `Spiel ${o.seconds} Sekunden Tennis und meide die Lava. Ab deinem Rückschlag zählt die Zeit.`;

  constructor(kit) {
    const o = kit.location.match.opponent;
    super(kit, [kit.playerLook, o.look]);
    const { world, ui } = kit,
      r = this.rally;
    this.field = world.place.stones;
    this.width = world.place.bounds.x;
    this.name = o.name;
    this.active = [];
    this.next = 1.2;
    this.wait = 0.7;
    this.live = false;
    this.burn = 0;
    r.opponent.speed = 6.6;
    this.rival = new Opponent(r, { react: [0.08, 0.2], reach: 1.7 });
    r.player.pos.set(0, 0, 10.8);
    r.opponent.home = new THREE.Vector3(0, 0, -11.6);
    r.on = {
      bounce: (p, n) => this.bounced(p, n),
      wall: (p, n) => n || this.lost(r.hitter === r.player ? 'Aus' : 'Neuer Ball'),
      hit: (a) => {
        if (a === r.player) {
          this.returned = true;
          this.rival.start();
        }
        r.opponent.target = r.opponent.home;
      },
      net: () => {},
      feedback: (t) => t !== 'Perfekt' && ui.feedback(t),
    };
    r.safe = (from, to) => this.shorten(from, to);
    this.embers = createBursts(world.stage, { color: '#ff7a1a', glow: '#ff5a00', count: 160 });
    this.sparks = 0;
    this.buildBubbles();
    this.show();
    ui.hint('');
  }

  show() {
    const { seconds } = this.options;
    this.ui.points({
      time: this.time,
      total: seconds,
      done: Math.floor(seconds - this.time + 0.001),
      goal: seconds,
      label: `${Math.floor(seconds - this.time)} von ${seconds} Sekunden`,
    });
  }
  summary() {
    const { seconds } = this.options;
    return this.won
      ? `${seconds} Sekunden ohne Lava`
      : `${Math.floor(seconds - this.time)} von ${seconds} Sekunden geschafft`;
  }

  // ---- Lava ----

  /** Gemalte Blasen, die auf der Lava aufsteigen und platzen. */
  buildBubbles() {
    const geo = new THREE.SphereGeometry(1, 14, 10),
      mat = toon({ color: '#ff9a1f', emissive: '#ff5a00', emissiveIntensity: 0.5 }),
      ink = inkLine(0.16);
    this.bubbles = Array.from({ length: 16 }, () => {
      const m = new THREE.Mesh(geo, mat);
      m.add(new THREE.Mesh(geo, ink));
      m.visible = false;
      this.world.stage.add(m);
      return { m, t: 9, size: 0.1 };
    });
  }

  stateOf(stone) {
    return this.active.find((q) => q.stone === stone);
  }
  hot(x, z, soon = 0) {
    const h = this.field.at(x, z),
      q = h && this.stateOf(h.stone);
    return !!q && q.t > q.warn - soon && q.t < q.warn + q.burn;
  }

  /** Kürzt einen Ausfallschritt so, dass er nicht auf Lava endet. */
  shorten(from, to) {
    for (let k = 1; k > 0; k -= 0.1) {
      const x = lerp(from.x, to.x, k),
        z = lerp(from.z, to.z, k);
      if (!this.hot(x, z, 0.9)) return new THREE.Vector3(x, 0, z);
    }
    return from.clone();
  }

  /** Lässt eine Gruppe benachbarter Steine aufglühen, oft dort, wo der Spieler gerade steht. */
  ignite() {
    const { warn, burn } = this.options,
      p = this.rally.player.pos,
      near = Math.random() < 0.6,
      R = near ? 1.1 : 5;
    let c = null;
    for (let i = 0; i < 20 && !c; i++) {
      const x = clamp(p.x + (Math.random() * 2 - 1) * R, -this.width, this.width),
        z = clamp(p.z + (Math.random() * 2 - 1) * R, ...DEPTH),
        h = this.field.at(x, z);
      if (h && !this.stateOf(h.stone)) c = h.stone;
    }
    if (!c) return;
    // Etwa gleich viel Fläche, egal wie groß die Platten sind: anderthalb bis drei Quadratmeter
    const [w, d] = this.field.cell,
      n = Math.max(1, Math.round((1.3 + Math.random() * (1.3 + 1.4 * this.progress)) / (w * d))),
      group = this.field.stones
        .filter(
          (s) =>
            Math.abs(s.i - c.i) <= 2 &&
            Math.abs(s.j - c.j) <= 2 &&
            s.z > DEPTH[0] - 0.2 &&
            Math.abs(s.x) < this.width + 0.3 &&
            !this.stateOf(s),
        )
        .sort(
          (a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z) + (Math.random() - 0.5) * 0.7,
        );
    for (const stone of [c, ...group.filter((s) => s !== c)].slice(0, n))
      this.active.push({ stone, t: 0, warn, burn: burn + Math.random() * 0.8 });
    this.sound.play('glow', 0.5);
  }

  get progress() {
    return 1 - this.time / this.options.seconds;
  }

  updateLava(dt) {
    const p = this.rally.player,
      under = this.field.at(p.pos.x, p.pos.z)?.stone,
      calm = !this.live && this.wait > 0;
    if (this.running && !calm && (this.next -= dt) < 0) {
      this.next = lerp(...this.options.every, this.progress);
      if (this.active.length < 34) this.ignite();
    }
    for (const q of this.active) {
      const was = q.t < q.warn; // Mitten im Schlag kann der Spieler nicht ausweichen, deshalb wartet sein Stein so lange
      if (!(was && q.stone === under && p.plan && q.t + dt > q.warn - 0.35)) q.t += dt;
      if (was && q.t >= q.warn) {
        this.sound.play('hiss', 0.35);
        this.embers.at(new THREE.Vector3(q.stone.x, 0.04, q.stone.z), 0.35);
      }
      const u = q.t - q.warn - q.burn;
      this.field.heat(
        q.stone,
        q.t < q.warn
          ? 0.06 + 0.42 * (q.t / q.warn)
          : u < 0
            ? 0.5 + 0.5 * clamp((q.t - q.warn) / 0.22)
            : 0.5 * (1 - u / COOL) + 0.1 * (1 - u / COOL),
      );
    }
    for (const q of this.active) if (q.t > q.warn + q.burn + COOL) this.field.heat(q.stone, 0);
    this.active = this.active.filter((q) => q.t <= q.warn + q.burn + COOL);
    this.burn = this.hot(p.pos.x, p.pos.z) ? this.burn + dt : 0;
    if (this.running && this.burn > GRACE) {
      this.embers.at(p.pos.clone().setY(0.1), 2);
      this.sound.play('hiss', 1);
      p.want = p.plan = null;
      this.fell = 0;
      this.finish(false, 'In die Lava getreten!');
    }
    this.sparks -= dt;
    const lava = this.active.filter((q) => q.t > q.warn && q.t < q.warn + q.burn - 0.3);
    if (lava.length && this.sparks < 0) {
      this.sparks = 0.09;
      const s = lava[(Math.random() * lava.length) | 0].stone,
        b = this.bubbles.find((e) => e.t > 1);
      if (b) {
        b.t = 0;
        b.size = 0.05 + Math.random() * 0.08;
        b.m.position.set(
          s.x + (Math.random() - 0.5) * 0.52 * this.field.cell[0],
          0,
          s.z + (Math.random() - 0.5) * 0.52 * this.field.cell[1],
        );
      }
    }
    for (const b of this.bubbles) {
      if (b.t > 1) continue;
      b.t += dt * 1.7;
      b.m.visible = b.t < 1;
      if (b.t >= 1) {
        this.embers.at(b.m.position.setY(0.08), 0.12);
        continue;
      }
      b.m.scale.setScalar(b.size * Math.sin(Math.min(b.t, 0.9) * 1.6));
      b.m.position.y = b.t * b.size * 0.6;
    }
    this.embers.update(dt);
  }

  // ---- Ballwechsel ----

  /** Der Gegner spielt einen neuen Ball ein. */
  feed(from) {
    if (!this.running) return;
    const r = this.rally,
      a = r.opponent,
      { vel } = solveShot(from, this.easy(), {
        speed: 13 * (this.options.pace ?? 1),
        g: G * 1.3,
        clearance: 0.4,
        wind: r.wind * 0.6,
      });
    r.launch(a, from, vel, G * 1.3, 0.8);
    this.sound.play('hit', 0.6);
    r.player.want = null;
    this.live = true;
    this.returned = false;
  }
  easy() {
    return { x: (Math.random() * 2 - 1) * 2.7 * COURT.k, z: lerp(7, 9.6, Math.random()) };
  }

  bounced(p, n) {
    if (!this.live) return;
    const r = this.rally,
      mine = r.hitter === r.player;
    if (n > 1) return this.lost(mine ? 'Neuer Ball' : 'Nicht erreicht');
    if (!mine) return;
    if (p.z > 0) this.lost('Im Netz');
    else if (Math.abs(p.x) > COURT.halfWidth + 0.06 || -p.z > COURT.halfLength + 0.06) this.lost('Aus');
  }
  lost(why) {
    if (!this.live) return;
    this.live = false;
    this.wait = 1.5;
    this.rally.endRally();
    this.ui.feedback(why);
  }

  update(dt) {
    this.world.update(dt, this.camera);
    const r = this.rally,
      p = r.player,
      o = r.opponent,
      on = this.countdown(dt);
    for (const type of this.input.take()) {
      if (type === 'pause') this.ui.pause();
      else if (SHOTS[type] && !p.plan && this.live) p.want = { type, age: 0 };
    }
    if (on && !this.finished) {
      if (this.live) {
        // Reines Ausweichen ohne einen einzigen Rückschlag darf keinen Sieg bringen.
        if (this.returned) this.time = Math.max(0, this.time - dt);
        this.show();
        if (this.time <= 0) this.finish(true);
        if (!r.ball.live) this.lost('Neuer Ball');
      } else if ((this.wait -= dt) < 0 && !r.feeding) r.feed(r.opponent, (from) => this.feed(from));
      else o.target = o.home;
    }
    this.aim.follow(p.plan, dt, p.want);
    r.playerSwing(dt, { target: (type, quality, timing) => this.shot(type, timing) });
    const now = this.live && this.rival.update(dt);
    if (now)
      r.planHit(o, now.c, {
        type: now.stretch > 0.7 ? 'lob' : 'drive',
        quality: 0.96,
        aim: () => ({ to: this.easy(), speed: 13.5 * (this.options.pace ?? 1) }),
      });
    if (this.fell == null) r.moveActor(p, dt, { x: this.input.x, y: this.input.y });
    else {
      this.fell += dt;
      const t = Math.min(this.fell, 0.75) / 0.75;
      p.fig.root.position.y = 1.1 * Math.sin(Math.PI * t);
      p.fig.update(dt, new THREE.Vector3(0, 0, t < 1 ? -4 : 0));
    }
    r.moveActor(o, dt, null);
    r.stepBall(dt);
    this.updateLava(dt);
    this.markAim();
    this.close(dt);
  }

  shot(type, timing = null) {
    return courtShot(this.aim, { type, depth: SHOTS[type].depth[1], timing });
  }
  markAim() {
    const r = this.rally,
      p = r.player;
    if (p.plan) {
      const t = this.shot(p.plan.type);
      this.sent = { ...t.to, wrong: t.wrong };
    } else if (r.hitter !== p || r.ball.bounces || r.ball.netted || !r.ball.live) return r.showAim(null);
    r.showAim(this.sent, this.sent?.wrong);
  }
}
