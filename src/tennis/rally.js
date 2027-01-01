import * as THREE from 'three';
import { Stamina } from './stamina.js';
import { Ball, bounceOf, solveShot, G } from './ball.js';
import { Figure } from './figure.js';
import { SPOT } from './strokes.js';
import { softShadow } from '../assets/animal.js';
import { BallMarker, YELLOW } from '../assets/ball-marker.js';
import { createStreak, createTennisBall, spinBall } from '../assets/tennis-ball.js';
import { buzz } from '../core/input.js';
import { gustAt } from '../world/gusts.js';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';

/** Zufall mit Mittelwert 0 und Streuung 1. */
const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.73;
/** Leuchtfarbe des Balls aus der Ferne samt Schweif und Landering, wenn der Ort nichts anderes sagt. Den Ball selbst baut `src/assets/tennis-ball.js`. */
/** So lange dauert es, einen Ball aus der Hand einzuspielen (Sekunden). */
export const FEED = 0.62;
/**
 * g: Drall als Vielfaches der Schwerkraft (Topspin drückt den Ball nach unten, Unterschnitt lässt ihn schweben), grip: so viel Tempo bleibt beim Aufprall,
 * depth: Länge kurz, normal, lang, low: höher springt er nicht ab (Anteil des Aufpralls), calm: so viel genauer als normal
 */
export const SHOTS = {
  drive: { g: 1.45, grip: 0.82, depth: [6.2, 8.8, 10.6] },
  lob: { g: 1.1, grip: 0.62, depth: [8.5, 10, 10.9], minTime: 1.75, speed: 12 },
  drop: { g: 1, grip: 0.45, depth: [2.2, 3.2, 5], speed: 12 },
  // Unterschnitt: langsam und flach übers Netz, springt nur kniehoch ab und rutscht weg
  slice: { g: 0.8, grip: 0.86, depth: [7, 9, 10.4], speed: 17.5, low: 0.44, calm: 0.7 },
};

/**
 * Ballwechsel ohne Regeln: Figuren, Ball, Laufen, Schlagen. Match und Minispiele setzen darauf auf
 * und hören auf die Ereignisse in `on` (hit, bounce, net, water, person: eine Person auf dem Platz wurde getroffen).
 */
export class Rally {
  constructor({ world, sound, input, looks, ground = 'stone', netSound = 'net' }) {
    Object.assign(this, {
      world,
      sound,
      input,
      netSound,
      bounceSound: `bounce-${ground}`,
      stepSound: `step-${ground}`,
    });
    this.on = {};
    this.showLanding = true;
    /** Nebel: Hinter dem Netz verschwindet der Ball. */
    this.veil = false;
    this.volley = false;
    // reach: so weit darf der Ball vom Spieler weg sein, damit er ihn mit einem Ausfallschritt noch schlägt (Meter)
    this.reach = 1.95;
    // swingTime: so früh darf man höchstens drücken, ohne dass der Schlag schlechter wird (Sekunden). In dieser Zeit wird gezielt.
    this.swingTime = 0.46;
    // bounds: Laufbereich, ein Minispiel darf ihn enger machen
    this.bounds = world.place.bounds;
    // safe(from, to): kürzt den Ausfallschritt des Spielers, z. B. damit er nicht in Lava endet
    this.safe = null;
    // wind: So schiebt der Wind den Ball nach rechts (m/s²), senses: wie viel davon jeder beim Schlag ausgleicht
    this.wind = world.place.push ?? Math.max(0, world.atmosphere.wind - 0.5) * 1.6;
    this.senses = world.place.windSense ?? [0.6, 0.6];
    // pace: wie schnell man auf diesem Boden läuft (1 = fest), gusts: wie stark der Wind schwankt (0..1)
    this.pace = world.place.pace ?? 1;
    this.gusts = world.place.gusts ?? 0;
    this.ball = new Ball(world.place.ground);
    // Längswind nur im Match. Das präzise Zielen der Ballmaschinen bleibt unverändert.
    this.headwind = 0;
    // Zuschauer und Tiere am Rand dürfen dem Ball nachschauen
    world.place.focus = this.ball.pos;
    world.place.playing = () => this.ball.live;
    // Wer über den Platz rennt, weicht den Spielern aus
    world.place.players = [];
    // Das Netz beult sich aus, wenn der Ball hineinfliegt (`createNet`)
    world.stage.traverse((o) => {
      if (o.userData.struck) this.net = o.userData;
    });
    this.path = [];
    this.clock = 0;
    this.hitter = null;
    this.held = false;
    this.player = this.actor(looks[0], 1, 6.3);
    this.opponent = looks[1] ? this.actor(looks[1], -1, 5) : null;

    // Ein Ort kann mit `ball` Gelb oder Gold, Leuchten, Landering und die Stärke des dunklen Rands wählen, damit der Ball sich vom Boden abhebt
    const { color = YELLOW, ring = '#ffe94a', edge } = world.place.ball ?? {};
    this.ballMesh = createTennisBall(world.place.ball);
    this.ballMesh.add(new BallMarker({ color, edge }));
    const flat = (geo, color, opacity) => {
      const m = new THREE.Mesh(
        geo.rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false }),
      );
      m.renderOrder = 2;
      world.stage.add(m);
      return m;
    };
    this.blob = softShadow(0.3, 0.3);
    this.blob.renderOrder = 2;
    world.stage.add(this.blob);
    this.mark = flat(new THREE.RingGeometry(0.2, 0.25, 40), ring, 0.85);
    this.ringOut = flat(new THREE.RingGeometry(0.92, 1, 56), ring, 0.8);
    // Zielpunkt auf der anderen Seite: zeigt, wohin der Spieler schlägt
    this.aimMark = flat(new THREE.RingGeometry(0.5, 0.72, 40), '#ff7a00', 0.9);
    this.aimDot = flat(new THREE.CircleGeometry(0.24, 24), '#ff7a00', 0.9);
    this.showAim(null);
    this.streak = createStreak({ color, edge });
    world.stage.add(this.ballMesh, this.streak.object);
  }

  actor(look, side, speed) {
    const fig = new Figure(look);
    if (side < 0) fig.root.rotation.y = Math.PI;
    // Kurzer Kontaktschatten unter den Schuhen, auch bei diffusem Licht und bewegtem Boden.
    const shade = softShadow(1.35, 0.86);
    shade.position.y = 0.012;
    shade.material.opacity = 0.74;
    fig.root.add(shade);
    this.world.stage.add(fig.root);
    this.world.soak(fig.root);
    const pos = new THREE.Vector3(0, 0, side * 12.4);
    this.world.place.players.push(pos);
    return {
      fig,
      side,
      speed,
      stamina: new Stamina(),
      walked: 0,
      foot: 1,
      pos,
      vel: new THREE.Vector3(),
      target: null,
      plan: null,
      want: null,
    };
  }

  /** So nah darf man ans Netz. Liegt es am Boden, weicht man zurück. */
  netGap(a, dt) {
    return (a.gap = damp(a.gap ?? 0.7, this.world.place.net?.fallen === a.side ? 2.4 : 0.7, 7, dt));
  }

  /** Lauftempo auf diesem Boden, müde weniger. */
  legs(a) {
    return a.speed * this.pace * a.stamina.pace;
  }

  /** Wie groß die Figuren im Bild stehen (`FixedCamera.figures`). */
  resize(size) {
    for (const a of [this.player, this.opponent]) if (a && a.fig.size !== size) a.fig.resize(size);
  }

  local(a, p) {
    return new THREE.Vector3((p.x - a.pos.x) * a.side, p.y, (p.z - a.pos.z) * a.side);
  }

  /** Punkt aus Figurkoordinaten in die Welt. */
  toWorld(a, p) {
    return new THREE.Vector3(a.pos.x + p.x * a.side, p.y, a.pos.z + p.z * a.side);
  }

  get windZ() {
    return this.headwind * (0.25 + 0.75 * this.world.atmosphere.air.gust);
  }

  launch(actor, from, vel, g, grip, hop) {
    this.ball.windZ = this.windZ;
    this.ball.wind = this.wind * (1 + this.gusts * (gustAt(this.world.shared.uTime.value) * 2 - 1));
    this.ball.launch(from, vel, g, grip, hop);
    this.hitter = actor;
    this.path = this.ball.predict(4);
    this.clock = 0;
    this.streak.clear();
  }
  /** Kommende Punkte der Flugbahn, Zeit ab jetzt. */
  *ahead(max = 4) {
    for (const p of this.path) {
      const t = p.t - this.clock;
      if (t >= 0) {
        if (t > max) return;
        yield { ...p, t };
      }
    }
  }

  get incoming() {
    const b = this.ball;
    // Auch nach einem gültigen ersten Sprung und Abprall an der Rückwand ist ein Return erlaubt.
    return b.live && this.hitter !== this.player && !b.netted && (b.vel.z > 0 || (b.bounces === 1 && b.pos.z > 0));
  }

  /** Wohin muss die Figur laufen, um den Ball nach dem Aufprall gut zu treffen? */
  intercept(a) {
    let best = null,
      cost = 1e9;
    for (const p of this.ahead()) {
      if (p.bounces !== 1 || p.z * a.side < 0.8 || p.y < 0.2 || p.y > 1.9 || Math.abs(p.z) > this.bounds.z + 0.6)
        continue;
      const x = p.x - Math.sign(p.x - a.pos.x || 1) * 0.72,
        z = p.z + a.side * 0.3,
        d = Math.hypot(x - a.pos.x, z - a.pos.z);
      const c = Math.max(0, d - this.legs(a) * Math.max(0, p.t - 0.1)) * 12 + Math.abs(p.y - 0.95) * 1.4 + d * 0.08;
      if (c < cost) {
        cost = c;
        best = { x, z, p, d };
      }
    }
    return best;
  }

  /** Plant den Treffpunkt innerhalb der nächsten halben Sekunde. */
  contact(a, reach = 1.95, mustBounce = false, horizon = 0.5) {
    let best = null,
      bd = reach,
      last = false;
    for (const p of this.ahead(horizon)) {
      last = false;
      if (p.bounces > 1 || p.z * a.side < 0.15 || p.y < 0.08 || p.y > 2.75) continue;
      if (p.bounces === 0 && (mustBounce || Math.abs(p.z) > 7.5)) continue;
      const d = Math.hypot(p.x - a.pos.x, p.z - a.pos.z + a.side * 0.25) + Math.abs(p.y - 0.95) * 0.12;
      if (d < bd) {
        bd = d;
        best = p;
        last = true;
      }
    }
    return best && { p: best, d: bd, approaching: last && best.t > horizon - 0.04 };
  }

  planHit(a, c, opts) {
    const p = new THREE.Vector3(c.p.x, c.p.y, c.p.z),
      side = Math.sign(p.x - a.pos.x) || 1,
      spot = p.y > SPOT.overheadFrom ? SPOT.overhead : side * a.side > 0 ? SPOT.forehand : SPOT.backhand,
      // Der Überkopfball kommt immer über die rechte Schulter
      dir = spot === SPOT.overhead ? a.side : side;
    a.plan = { t: c.p.t, at: p, slide: new THREE.Vector3(p.x - dir * spot.x, 0, p.z + a.side * spot.z), ...opts };
    const s = a.plan.slide,
      dx = s.x - a.pos.x,
      dz = s.z - a.pos.z,
      l = Math.hypot(dx, dz),
      m = Math.min(1, 1.2 / Math.max(l, 0.001));
    s.set(a.pos.x + dx * m, 0, a.pos.z + dz * m);
    a.plan.from = a.pos.clone();
    a.plan.total = Math.max(c.p.t, 0.02);
    if (this.safe && a === this.player) s.copy(this.safe(a.pos, s));
    const rel = new THREE.Vector3((p.x - s.x) * a.side, p.y, (p.z - s.z) * a.side);
    const volley = c.p.bounces === 0 && a.plan.type === 'drive' && Math.abs(p.z) < 7;
    a.fig.startSwing(rel, c.p.t, volley ? 'volley' : a.plan.type);
    this.sound.play('swing');
  }

  /**
   * Spielt einen Ball aus der Hand ein: `a` lässt ihn fallen, holt dabei aus und trifft ihn nach `FEED` Sekunden.
   * `launch(from)` schickt ihn dann los, `from` ist der Treffpunkt.
   */
  feed(a, launch) {
    const hit = new THREE.Vector3(SPOT.forehand.x, 0.95, -SPOT.forehand.z);
    a.fig.startSwing(hit, FEED);
    this.sound.play('swing');
    this.feeding = { a, t: 0, hit, launch, from: a.fig.palm() };
  }
  stepFeed(dt) {
    const f = this.feeding,
      drop = 0.22;
    f.t += dt;
    const u = clamp((f.t - drop) / (FEED - drop)),
      p = f.t < drop ? f.a.fig.palm(f.from) : new THREE.Vector3().lerpVectors(f.from, f.hit, u);
    // Bogen nach oben, damit der Ball aus der Hand in den Treffpunkt fällt
    p.y += 0.5 * u * (1 - u);
    this.held = true;
    this.ball.live = false;
    this.ball.pos.copy(this.toWorld(f.a, p));
    if (f.t < FEED) return;
    this.feeding = null;
    this.held = false;
    f.launch(this.ball.pos.clone());
  }

  /** Schlägt den Ball Richtung `to` (x, z), mit `to.y` auf ein Ziel in dieser Höhe. `quality` 0..1 bestimmt Streuung und Tempo. */
  strike(a, { type = 'drive', to, quality = 1, speed = 20, sigma = 1, intoNet = false, hop = 1 }) {
    const s = SHOTS[type],
      from = this.ball.pos.clone(),
      e = (0.1 + (1 - quality) ** 1.2 * 2.6) * sigma * (s.calm ?? 1);
    from.y = Math.max(from.y, 0.12);
    const aim = {
        x: to.x + gauss() * e,
        y: to.y && to.y + gauss() * e * 0.7,
        z: to.z + (to.y ? 0 : gauss() * e * 1.3),
      },
      fail = intoNet || (quality < 0.4 && Math.random() < 0.35);
    // `to.height`: Höhe des Bodens am Ziel, wenn er nicht eben ist
    if (to.height) aim.y = to.height(aim.z);
    const { vel } = solveShot(from, aim, {
      speed: s.speed ?? speed * lerp(0.72, 1, quality),
      g: G * s.g,
      clearance: lerp(0.1, 0.32, quality),
      minTime: s.minTime ?? 0,
      windZ: this.windZ,
      wind: this.wind * (this.windSense ?? this.senses[a === this.player ? 0 : 1]),
    });
    if (fail) {
      const t = Math.max(0.001, Math.abs(from.z) / Math.max(0.001, Math.abs(vel.z)));
      vel.y = (0.25 + Math.random() * 0.45 - from.y + 0.5 * G * s.g * t * t) / t;
    }
    if (s.low) hop *= Math.min(1, s.low / bounceOf(this.world.place.ground(to.x, to.z).kind));
    this.launch(a, from, vel, G * s.g, s.grip, hop);
    // Drüben klingt es weiter weg
    this.sound.play('hit', (0.6 + quality * 0.4) * (type === 'slice' ? 0.7 : 1) * (a.side < 0 ? 0.55 : 1));
    if (a === this.player) buzz(quality > 0.85 ? 22 : 11);
    // Wer den nächsten Ball bekommt, macht sich mit einem kleinen Sprung bereit
    this.other(a)?.fig.split();
    this.on.hit?.(a, quality);
  }

  /** Eingabe des Spielers: merken, wann gedrückt wurde, und im passenden Moment schlagen. */
  playerSwing(dt, { mustBounce = false, target } = {}) {
    const a = this.player;
    if (!a.want || a.plan) return;
    a.want.age += dt;
    const c = this.incoming ? this.contact(a, this.reach, mustBounce, this.swingTime + 0.04) : null;
    // Wer noch auf den Ball zuläuft, läuft bis kurz vor dem Schlag weiter und trifft ihn dadurch besser.
    const closing =
      c && a.steered && c.d > 0.9 && c.p.t > 0.4 && (c.p.x - a.pos.x) * a.vel.x + (c.p.z - a.pos.z) * a.vel.z > 0.5;
    if (closing) return;
    if (c && !c.approaching) {
      const total = a.want.age + c.p.t,
        early = clamp((total - this.swingTime) / 0.55),
        late = clamp((0.13 - total) / 0.13),
        stretch = clamp((c.d - this.reach + 0.7) / 0.8);
      const quality = clamp(1 - early * 0.8 - late * 0.55 - stretch * 0.3, 0.08, 1),
        type = a.want.type,
        timing = early > late && early > 0.2 ? 'früh' : late > 0.2 ? 'spät' : null;
      a.want = null;
      this.planHit(a, c, {
        type,
        quality,
        feedback: timing ? `Zu ${timing}` : quality > 0.85 ? 'Perfekt' : null,
        aim: () => target(type, quality, timing),
      });
    } else if (a.want.age > 0.75) {
      a.want = null;
      if (this.incoming)
        this.on.feedback?.(
          this.contact(a, this.reach, mustBounce, 1.6)
            ? 'Zu früh'
            : this.ball.pos.z > a.pos.z
              ? 'Zu spät'
              : 'Zu weit weg',
        );
      if (!a.fig.swing) {
        a.fig.startSwing(new THREE.Vector3(SPOT.forehand.x, 1, -SPOT.forehand.z), 0.22);
        this.sound.play('swing');
      }
    }
  }

  other(a) {
    return a === this.player ? this.opponent : this.player;
  }

  /** Der Ballwechsel ist vorbei: Niemand schlägt den Ball noch, auch wer schon ausgeholt hat. */
  endRally() {
    for (const a of [this.player, this.opponent]) if (a) a.want = a.plan = a.target = null;
  }

  /** Stellt eine Figur sofort an ihren Platz, mitten im Schwung oder Lauf. */
  placeAt(a, x, z) {
    a.pos.set(x, 0, z);
    a.vel.set(0, 0, 0);
    a.want = a.plan = a.target = null;
    a.fig.halt();
    a.fig.root.position.copy(a.pos);
  }

  /** `control`: { x, y } bewegt die Figur selbst, sonst läuft sie zu `target`. */
  moveActor(a, dt, control, assist = 1) {
    const v = new THREE.Vector3(),
      b = this.bounds;
    if (a.plan) {
      a.plan.t -= dt;
      const q = clamp(1 - a.plan.t / a.plan.total),
        before = a.pos.clone();
      a.pos.lerpVectors(a.plan.from, a.plan.slide, q * q * (3 - 2 * q));
      a.pos.x = clamp(a.pos.x, -b.x, b.x);
      a.pos.z = a.side * clamp(a.pos.z * a.side, this.netGap(a, dt), b.z);
      v.subVectors(a.pos, before).divideScalar(Math.max(dt, 0.001)).clampLength(0, 5);
      a.vel.copy(v);
      if (a.plan.t < 1e-4) {
        const p = a.plan;
        a.plan = null;
        // Genau in diesem Bild liegt der Ball auf der Bespannung, erst im nächsten fliegt er los
        if (this.ball.live && !this.ball.netted && this.hitter !== a) {
          this.ball.pos.copy(p.at);
          this.touch = true;
          this.strike(a, { type: p.type, quality: p.quality, ...p.aim() });
        }
        if (p.feedback) this.on.feedback?.(p.feedback);
      }
    } else {
      a.steered = !!(control && (control.x || control.y));
      if (a.steered) v.set(control.x, 0, control.y).clampLength(0, 1).multiplyScalar(this.legs(a));
      else if (a.target) {
        v.set(a.target.x - a.pos.x, 0, a.target.z - a.pos.z);
        const l = v.length();
        v.setLength(l < 0.06 ? 0 : Math.min(this.legs(a) * assist, l * 7));
      }
      if (a.fig.swing && a.fig.swing.t > a.fig.swing.lead) v.multiplyScalar(0.45);
      const push = 13 * this.pace ** 2;
      a.vel.x = damp(a.vel.x, v.x, push, dt);
      a.vel.z = damp(a.vel.z, v.z, push, dt);
      a.pos.addScaledVector(a.vel, dt);
      a.pos.x = clamp(a.pos.x, -b.x, b.x);
      a.pos.z = a.side * clamp(a.pos.z * a.side, this.netGap(a, dt), b.z);
    }
    if (this.world.place.onStep && (a.walked += Math.hypot(a.vel.x, a.vel.z) * dt) > 0.6) {
      a.walked = 0;
      a.foot *= -1;
      this.world.place.onStep(a.pos, Math.atan2(-a.vel.x, -a.vel.z), a.foot);
    }
    a.fig.puff = a.stamina.puff;
    a.fig.root.position.copy(a.pos);
    const stride = Math.floor(a.fig.phase / Math.PI);
    a.fig.update(dt, new THREE.Vector3(a.vel.x * a.side, 0, a.vel.z * a.side));
    // Bei jedem Aufsetzen eines Fußes ein Schritt, die eigenen lauter als die vom Gegner
    if (Math.floor(a.fig.phase / Math.PI) !== stride && a.fig.speed > 0.7) {
      this.sound.play(this.stepSound, (a.side > 0 ? 0.3 : 0.12) * clamp(0.45 + a.fig.speed / 9));
    }
  }

  stepBall(dt) {
    const b = this.ball;
    // `touch`: Der Ball wurde gerade getroffen und ist in diesem Bild noch am Schläger
    if (this.touch) dt = 0;
    this.touch = false;
    if (this.feeding) this.stepFeed(dt);
    if (b.live) {
      this.clock += dt;
      const n = Math.max(1, Math.ceil(dt / (1 / 240)));
      for (let i = 0; i < n && b.live; i++) {
        const e = b.step(dt / n),
          crossing = this.on.person && this.world.place.crossing;
        if (crossing?.touches(b.pos)) {
          crossing.struck(b.vel);
          this.sound.play('bounce', 0.7);
          // Der Ball prallt matt ab und fällt zu Boden
          b.vel.set(b.vel.x * -0.12, 0.6, b.vel.z * -0.12);
          b.g = G;
          this.path = b.predict(3);
          this.clock = 0;
          this.on.person(b.pos);
        }
        if (!e) continue;
        if (e === 'bounce') {
          const hit = b.impact;
          if (Math.abs(b.vel.y) > 0.5)
            this.sound.play(
              this.world.place.ground(hit.x, hit.z).kind === 'puddle' ? 'puddle' : this.bounceSound,
              clamp(b.vel.y / 5, 0.15, 1) * (b.pos.z < 0 ? 0.6 : 1),
            );
          this.world.place.onBounce?.(hit, b.vel.y);
          this.on.bounce?.(hit, b.bounces);
        }
        if (e === 'wall') {
          this.sound.play('bounce', 0.5);
          // Nach dem Abpraller stimmt der vorberechnete Treffpunkt nicht mehr.
          this.player.plan = null;
          if (this.opponent) this.opponent.plan = null;
          this.path = b.bounces === 1 ? b.predict(2) : [];
          this.clock = 0;
          this.on.wall?.(b.pos, b.bounces);
        }
        if (e === 'water') {
          this.sound.play(this.world.place.gone ?? 'splash');
          this.world.place.onWater?.(b.pos.x, b.pos.z);
          this.on.water?.(b.pos, b.bounces - 1);
        }
        if (e === 'snow') {
          this.sound.play('snow');
          this.world.place.onSnow?.(b.pos);
          this.on.snow?.(b.pos, b.bounces - 1);
        }
        if (e === 'net') {
          this.path = b.predict(3);
          this.clock = 0;
          this.sound.play(this.netSound);
          this.net?.struck?.(b.pos.x, b.pos.y, -Math.sign(this.hitter.side ?? 1));
          this.on.net?.();
        }
      }
    }
    this.show(dt);
  }

  show(dt) {
    const b = this.ball;
    this.ballMesh.position.copy(b.pos);
    const seen = this.veil ? smoothstep(-0.9, 0.2, b.pos.z) : 1;
    this.ballMesh.visible = (b.live || this.held) && seen > 0;
    if (this.veil) {
      for (const m of this.ballMesh.children) if ('alpha' in m) m.alpha = seen;
      this.streak.object.visible = seen > 0.6;
    }
    const gr = this.world.place.ground(b.pos.x, b.pos.z);
    this.blob.visible = this.ballMesh.visible && gr.y === 0 && b.pos.y > 0;
    this.blob.position.set(b.pos.x, 0.012, b.pos.z);
    // Je höher der Ball, desto größer und blasser der Schatten
    this.blob.scale.setScalar(1 + b.pos.y * 0.35);
    this.blob.material.opacity = 1 / (1 + b.pos.y * 0.8);
    if (b.live) spinBall(this.ballMesh, b.vel, dt, b.g < G);
    this.streak.follow(b.live ? b.pos : null, dt);
    let land = null;
    if (this.showLanding && this.incoming && b.bounces === 0 && seen > 0.6)
      for (const p of this.path) {
        // Bälle aus der Luft: Ring dort, wo der Ball auf Schlaghöhe ist. Sonst dort, wo er aufkommt.
        if (this.volley ? p.z > 2 && p.y < 1.15 : p.bounces === 1) {
          land = p;
          break;
        }
      }
    const ok = land && this.world.place.ground(land.x, land.z).y === 0 && land.z > 0;
    this.mark.visible = this.ringOut.visible = !!ok;
    if (ok) {
      const t = land.t - this.clock;
      this.mark.position.set(land.x, 0.016, land.z);
      this.ringOut.position.set(land.x, 0.017, land.z);
      this.ringOut.scale.setScalar(0.25 + 0.85 * (1 - Math.exp(-Math.max(0, t) * 1.5)));
    }
  }
  /** Zielpunkt bei `to` (x, z) zeigen, `null` blendet ihn aus. `wrong` färbt ihn rot. */
  showAim(to, wrong = false) {
    for (const m of [this.aimMark, this.aimDot]) {
      m.visible = !!to;
      if (to) {
        m.position.set(to.x, 0.018, to.z);
        m.material.color.set(wrong ? '#ff2a2a' : '#ff7a00');
      }
    }
  }
  hideBall() {
    this.feeding = null;
    this.ball.live = false;
    this.held = false;
    this.path = [];
    this.streak.clear();
  }
}
