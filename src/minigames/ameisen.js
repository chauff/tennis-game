import * as THREE from 'three';
import { clamp, damp } from '../core/noise.js';
import { createBodies } from '../core/physics.js';
import { COLORS, LETTERING } from '../map/paint.js';
import { TREATS, createAnt, createTreat } from '../assets/breakfast/ant.js';
import { createCrosshair } from '../assets/crosshair.js';
import { createPopups } from '../assets/bullseye.js';
import { courtShot } from '../tennis/aim.js';
import { Drill } from './drill.js';

/** Weg der Ameisenstraße [x, y, z]: links über die Tischkante, in Schlangenlinien über das hintere Feld, rechts wieder hinunter. */
const TRAIL = [[-33.5, -5, -4.6], [-31.9, -1.2, -4.8], [-30.4, -0.12, -5], [-20, -0.1, -5.4], [-12, -0.1, -5.5], [-7.2, 0, -5], [-3, 0, -4.7], [1.6, 0, -4.8], [4.3, 0, -5.6], [4.5, 0, -7.2], [2, 0, -8.2], [-2, 0, -8.2], [-4.4, 0, -8.9], [-4.5, 0, -10.6], [-2, 0, -11.6], [2, 0, -11.6], [7, 0, -11.9], [10, -0.1, -12.4], [17, -0.1, -12.6], [26, -0.1, -12.6], [28.9, -0.12, -12.8], [30.4, -1.4, -13], [32, -5, -13]]; // prettier-ignore
const GAP = 2.75,
  DEPTH = 8.2,
  SCATTER = 0.16,
  HIT = 0.62,
  /** So viele heruntergefallene Leckereien bleiben höchstens liegen. */
  KEEP = 9;

/** Ameisen tragen das Frühstück davon: Ball drauf, und die Beute fliegt ihnen vom Rücken. Weil sie laufen, muss man vorhalten. */
export default class Ameisen extends Drill {
  static title = 'Frühstücksdiebe';
  static goal = (o) => `Rette ${o.goal} Leckereien vor den Ameisen, in ${o.seconds} Sekunden.`;
  static machineAt = [0, -2.9];

  build() {
    const { world } = this,
      s = world.stage;
    this.hits = 0;
    this.pace = this.options.pace ?? 1.2;
    this.gone = 0;
    this.bodies = createBodies({ ground: world.place.ground, friction: 0.6, bounce: 0.35 });
    this.obstruct(this.bodies);
    this.pops = createPopups(s, LETTERING);
    this.trail = new THREE.CatmullRomCurve3(TRAIL.map((p) => new THREE.Vector3(...p)), false, 'centripetal'); // prettier-ignore
    this.trail.arcLengthDivisions = 600;
    this.length = this.trail.getLength();
    this.saved = [];
    const n = Math.floor(this.length / GAP);
    this.ants = Array.from({ length: n }, (_, i) => {
      const a = {
        ...createAnt(i % 3 ? '#8a3a20' : '#5e2418'),
        from: (i / n) * this.length,
        lap: 0,
        treat: null,
        shock: 0,
        walk: i,
        ahead: 0,
      };
      s.add(a.object);
      this.load(a, i);
      return a;
    });
    this.marks = [COLORS.yellow, '#ff2a1a'].map((color) => {
      const c = createCrosshair(color);
      c.rotation.x = -Math.PI / 2;
      c.scale.set(0.8, 1.3, 0.8);
      s.add(c);
      return c;
    });
    this.next = new THREE.Vector3();
    this.crawl(0);
  }

  /** Gibt einer Ameise außerhalb des Bilds etwas zu tragen. */
  load(a, i) {
    const kinds = this.options.treats ?? TREATS;
    a.treat = createTreat(kinds[i % kinds.length]);
    a.treat.object.position.y = a.treat.low;
    a.carry.add(a.treat.object);
  }

  crawl(dt) {
    this.gone += dt * this.pace;
    for (const [i, a] of this.ants.entries()) {
      const way = a.from + this.gone,
        lap = Math.floor(way / this.length),
        at = way - lap * this.length,
        { position: p } = a.object;
      if (lap !== a.lap) {
        a.lap = lap;
        if (!a.treat) this.load(a, i + lap * 5);
      }
      this.trail.getPointAt(at / this.length, p);
      this.trail.getPointAt(Math.min(1, (at + 0.35) / this.length), this.next);
      const d = this.next.sub(p);
      if (d.lengthSq() > 1e-6) a.object.rotation.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0, 'YXZ'); // prettier-ignore
      a.shock = damp(a.shock, 0, 4, dt);
      a.walk += dt * this.pace * (a.treat ? 7.5 : 11);
      a.pose({ walk: a.walk, load: a.treat ? 1 : 0, shock: a.shock, time: this.gone + i });
    }
  }

  show() {
    this.ui.points({ time: this.time, total: this.options.seconds, done: this.hits, goal: this.options.goal });
  }
  summary() {
    return `${this.hits} von ${this.options.goal} Leckereien`;
  }
  shot(type) {
    return { ...courtShot(this.aim, { type, depth: DEPTH }), speed: 22, sigma: SCATTER };
  }

  fly({ ball: b }, before) {
    if (this.struck > 0) return;
    const dx = b.pos.x - before.x,
      dy = b.pos.y - before.y,
      dz = b.pos.z - before.z,
      l2 = dx * dx + dy * dy + dz * dz || 1;
    for (const a of this.ants) {
      if (!a.treat) continue;
      const p = a.object.position,
        t = clamp(((p.x - before.x) * dx + (p.z - before.z) * dz) / l2),
        ox = before.x + dx * t - p.x,
        oy = before.y + dy * t - p.y;
      if (oy > 1.75 || Math.hypot(ox, before.z + dz * t - p.z) > HIT) continue;
      const v = b.vel;
      this.rescue(a, new THREE.Vector3(v.x * 0.22 - ox * 3, 4.4 + Math.random() * 1.4, v.z * 0.2 - 0.6));
      b.vel.set(v.x * 0.3 + ox * 2, Math.abs(v.y) * 0.4 + 2, v.z * 0.35);
      this.struck = 0.2;
      return;
    }
  }

  /** Die Beute fliegt hoch, kullert über das Deckchen und bleibt liegen, die Ameise macht einen Satz und rennt mit leeren Händen weiter. */
  rescue(a, v) {
    const { object, shape } = a.treat,
      s = this.world.stage;
    s.attach(object);
    const body = this.bodies.add({
      shape,
      at: object.position,
      turn: object.quaternion,
      mesh: object,
      v,
      spin: new THREE.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 12),
      friction: 0.6,
      bounce: 0.35,
      drag: 0.8,
    });
    body.hit = (speed) => this.sound.play('pop', Math.min(0.5, speed * 0.1));
    this.saved.push({ body, object, out: 0 });
    if (this.saved.length > KEEP) this.saved.find((k) => !k.out).out = 0.001;
    a.treat = null;
    a.shock = 1;
    this.hits++;
    this.sound.play('pop', 1);
    const p = a.object.position;
    this.pops.add('+1', COLORS.yellow, p.x, 2.1, p.z, 1.3);
    this.show();
    if (this.hits >= this.options.goal) this.finish(true, 'Frühstück gerettet!');
  }

  play(dt) {
    const { to, wrong } = courtShot(this.sight, { depth: DEPTH });
    this.marks.forEach((m, i) => {
      m.position.set(to.x, 0.05, to.z);
      m.visible = !this.finished && !!wrong === !!i;
    });
    this.struck = Math.max(0, (this.struck ?? 0) - dt);
    this.crawl(dt);
    this.bodies.update(dt);
    for (const k of this.saved)
      if (k.out) {
        k.out += dt * 2.5;
        k.object.scale.setScalar(Math.max(0.001, 1 - k.out));
        if (k.out >= 1) {
          k.body.remove();
          k.object.removeFromParent();
        }
      }
    this.saved = this.saved.filter((k) => k.out < 1);
    this.pops.update(dt);
  }
  dispose() {
    this.bodies.dispose();
  }
}
