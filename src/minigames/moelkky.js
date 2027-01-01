import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise.js';
import { createBodies } from '../core/physics.js';
import { COLORS, LETTERING } from '../map/paint.js';
import { createPopups } from '../assets/bullseye.js';
import { createCrosshair } from '../assets/crosshair.js';
import { PIN, createPin } from '../assets/lakeland/moelkky.js';
import { courtShot } from '../tennis/aim.js';
import { Drill } from './drill.js';

/** Aufstellung wie beim echten Mölkky, von vorn nach hinten. */
const ROWS = [
    [1, 2],
    [3, 10, 4],
    [5, 11, 12, 6],
    [7, 9, 8],
  ],
  GAP = [1.35, 1.2],
  FRONT = -4.6,
  DEPTH = 6.4,
  SCATTER = 0.12,
  HIT = 0.34,
  /** So lange (Sekunden) wartet die Zählung nach dem ersten Treffer, dann stehen die Hölzer in `RISE` Sekunden wieder auf. */
  SETTLE = 1.15,
  RISE = 0.45,
  /** Weiter als bis hier rollt kein Holz weg: [x, vorn, hinten]. */
  FIELD = [3.7, -3.2, -10.8],
  BACK = 25;

/** Mölkky, das finnische Wurfspiel: Fällt ein Holz allein, zählt seine Zahl. Fallen mehrere, zählt nur, wie viele es sind. Sie stehen dort wieder auf, wo sie liegen. */
export default class Moelkky extends Drill {
  static title = 'Mölkky';
  static goal = (o) =>
    o.exact
      ? `Genau ${o.goal} Punkte in ${o.seconds} Sekunden. Wer darüber kommt, fällt auf ${BACK} zurück.`
      : `Sammle ${o.goal} Punkte in ${o.seconds} Sekunden. Triff ein Holz allein, dann zählt seine Zahl.`;
  static machineAt = [-5, -2.4];
  static workerSide = -1;

  build() {
    const s = this.world.stage;
    this.points = 0;
    this.bodies = createBodies({ ground: this.world.place.ground, friction: 0.55, bounce: 0.25 });
    this.obstruct(this.bodies);
    this.pops = createPopups(s, LETTERING);
    this.upright = new THREE.Quaternion();
    this.up = new THREE.Vector3();
    this.pins = ROWS.flatMap((row, j) =>
      row.map((n, i) => {
        const mesh = createPin(n),
          k = { n, mesh, down: false, rise: 0, from: new THREE.Vector3(), lie: new THREE.Quaternion(), to: null };
        s.add(mesh);
        this.stand(k, (i - (row.length - 1) / 2) * GAP[0] + 0.3, FRONT - j * GAP[1]);
        return k;
      }),
    );
    this.wait = 0;
    this.marks = [COLORS.yellow, '#ff2a1a'].map((color) => {
      const c = createCrosshair(color);
      c.rotation.x = -Math.PI / 2;
      c.scale.set(0.7, 1.15, 0.7);
      s.add(c);
      return c;
    });
  }

  /** Stellt ein Holz aufrecht an einen Platz, dort steht es wieder als Körper der Physik-Engine. */
  stand(k, x, z) {
    k.body?.remove();
    k.down = false;
    k.rise = 0;
    k.body = this.bodies.add({ shape: { can: [PIN.half, PIN.r] }, at: { x, y: PIN.half + 0.002, z }, mesh: k.mesh, rest: true, friction: 0.55, bounce: 0.25, drag: 2.4 }); // prettier-ignore
    k.body.hit = (speed) => this.sound.play('knock', Math.min(0.5, speed * 0.1));
  }

  show() {
    this.ui.points({ time: this.time, total: this.options.seconds, done: this.points, goal: this.options.goal });
  }
  summary() {
    return `${this.points} von ${this.options.goal} Punkten`;
  }
  shot(type) {
    const s = courtShot(this.aim, { type, depth: DEPTH });
    return { ...s, to: { ...s.to, y: 0.2 }, speed: 21, sigma: SCATTER };
  }

  fly({ ball: b }, before) {
    if (this.struck > 0) return;
    const dx = b.pos.x - before.x,
      dz = b.pos.z - before.z,
      l2 = dx * dx + dz * dz || 1;
    for (const k of this.pins) {
      if (k.down || k.rise) continue;
      const { p } = k.body,
        t = clamp(((p.x - before.x) * dx + (p.z - before.z) * dz) / l2),
        ox = before.x + dx * t - p.x,
        oz = before.z + dz * t - p.z,
        y = lerp(before.y, b.pos.y, t);
      if (y > PIN.half * 2 + 0.06 || Math.hypot(ox, oz) > HIT) continue;
      const v = b.vel;
      k.body.kick(
        new THREE.Vector3(v.x * 0.12 - ox * 3, 1.1, v.z * 0.09),
        new THREE.Vector3(-7 - Math.random() * 3, (Math.random() - 0.5) * 4, ox * 14),
      );
      this.sound.play('knock', 1);
      b.vel.set(v.x * 0.4 + ox * 5, Math.abs(v.y) * 0.4 + 1.6, v.z * 0.3);
      this.struck = 0.25;
      this.wait ||= SETTLE;
      return;
    }
  }

  /** Zählt, was liegt, und stellt alles wieder auf. */
  score() {
    const { goal, exact } = this.options,
      down = this.pins.filter((k) => k.down);
    if (!down.length) return;
    const won = down.length === 1 ? down[0].n : down.length,
      at = down[0].body.p;
    this.points += won;
    this.pops.add(`+${won}`, won > 6 ? COLORS.yellow : COLORS.cream, at.x, 1.5, at.z, won > 6 ? 2 : 1.5);
    if (exact && this.points > goal) {
      this.points = BACK;
      this.ui.feedback(`Zu viel! Zurück auf ${BACK}`);
    }
    this.show();
    if (this.points >= goal) return this.finish(true, exact ? 'Genau getroffen!' : 'Mölkky!');
    for (const k of down) {
      const { p, q } = k.body;
      k.from.copy(p);
      k.lie.copy(q);
      k.to = this.free(k, clamp(p.x, -FIELD[0], FIELD[0]), clamp(p.z, FIELD[2], FIELD[1]));
      k.body.remove();
      k.body = null;
      k.rise = 0.001;
    }
  }
  /** Rückt einen Platz so weit weg, dass die Hölzer nicht ineinander stehen. */
  free(me, x, z) {
    for (let n = 0; n < 6; n++)
      for (const k of this.pins) {
        const p = k === me ? null : (k.body?.p ?? k.to);
        if (!p) continue;
        const dx = x - p.x,
          dz = z - p.z,
          d = Math.hypot(dx, dz);
        if (d >= PIN.r * 2.6) continue;
        const a = d > 0.01 ? Math.atan2(dz, dx) : k.n;
        x = clamp(p.x + Math.cos(a) * PIN.r * 2.8, -FIELD[0], FIELD[0]);
        z = clamp(p.z + Math.sin(a) * PIN.r * 2.8, FIELD[2], FIELD[1]);
      }
    return { x, z };
  }

  get settling() {
    return this.wait > 0;
  }
  play(dt) {
    const { to, wrong } = courtShot(this.sight, { depth: DEPTH });
    this.marks.forEach((m, i) => {
      m.position.set(to.x, 0.05, to.z);
      m.visible = !this.finished && !!wrong === !!i;
    });
    this.struck = Math.max(0, (this.struck ?? 0) - dt);
    this.bodies.update(dt);
    for (const k of this.pins) {
      if (k.body) k.down ||= this.up.set(0, 1, 0).applyQuaternion(k.body.q).y < 0.6;
      else {
        // Das Holz richtet sich in einem kleinen Bogen wieder auf
        k.rise += dt / RISE;
        const e = smoothstep(0, 1, k.rise);
        k.mesh.position.set(lerp(k.from.x, k.to.x, e), lerp(k.from.y, PIN.half, e) + 0.22 * Math.sin(Math.PI * e), lerp(k.from.z, k.to.z, e)); // prettier-ignore
        k.mesh.quaternion.slerpQuaternions(k.lie, this.upright, e);
        if (k.rise >= 1) this.stand(k, k.to.x, k.to.z);
      }
    }
    if (this.wait > 0 && !this.finished && (this.wait -= dt) <= 0) {
      this.wait = 0;
      this.score();
    }
    this.pops.update(dt);
  }
  dispose() {
    this.bodies.dispose();
  }
}
