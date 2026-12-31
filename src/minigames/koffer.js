import * as THREE from 'three';
import { clamp } from '../core/noise.js';
import { createBodies } from '../core/physics.js';
import { COLORS, LETTERING } from '../map/paint.js';
import { createLuggage } from '../assets/railway/luggage.js';
import { createCrosshair } from '../assets/crosshair.js';
import { createPopups } from '../assets/bullseye.js';
import { courtShot } from '../tennis/aim.js';
import { Drill } from './drill.js';

/** [Art, x, z, Etage, Drehung]: Stapel und einzelne Stücke auf der hinteren Hälfte des Wagens. */
const PILES = [
  ['truhe', -2.6, -8.6, 0, 0.2],
  ['truhe', 2.7, -8.2, 0, -0.25],
  ['koffer', 0.2, -10.6, 0, 0.1],
  ['koffer', -2.5, -8.6, 1, 0.35],
  ['schachtel', 2.6, -8.2, 1, 0.4],
  ['koffer', 3.4, -11, 0, -0.5],
  ['tasche', -0.8, -6.2, 0, 0.5],
  ['truhe', -3.5, -11.6, 0, 0.15],
  ['schachtel', -3.5, -11.6, 1, 1],
  ['tasche', 1.7, -5, 0, -0.3],
  ['koffer', -3.4, -5.2, 0, -0.35],
  ['schachtel', 0.9, -8, 0, 0],
  ['tasche', 1.5, -12.2, 0, 0.3],
  ['koffer', 3.5, -5.6, 0, 0.6],
  ['schachtel', -1.3, -12, 0, 0.2],
];
const DEPTH = 8,
  SCATTER = 0.2;

/** Gepäck vom Wagen fegen: Koffer, Truhen und Hutschachteln rutschen, stoßen sich an und poltern über die Kante. In Kurven hilft der Zug mit. */
export default class Koffer extends Drill {
  static title = 'Zu viel Gepäck';
  static goal = (o) => `Fege ${o.goal} Gepäckstücke vom Wagen, in ${o.seconds} Sekunden.`;
  static workerSide = -1;
  static machineAt = [-4.9, -2.6];

  build() {
    const { world, options } = this,
      s = world.stage;
    this.hits = 0;
    this.lost = [];
    this.bodies = createBodies({
      ground: world.place.ground,
      friction: 0.24,
      bounce: 0.12,
      onWater: (e) => this.overboard(e),
    });
    this.obstruct(this.bodies);
    this.pops = createPopups(s, LETTERING);
    this.items = PILES.slice(0, options.goal + 3).map(([kind, x, z, floor, turn], i) => {
      const { object, shape } = createLuggage(kind, i, LETTERING),
        high = shape.box ? shape.box[1] : shape.can[0];
      s.add(object);
      const body = this.bodies.add({
        shape,
        at: { x, y: high + 0.005 + (floor ? 0.89 : 0), z },
        turn: new THREE.Quaternion().setFromAxisAngle(object.up, turn),
        mesh: object,
        friction: 0.24,
        bounce: 0.16,
        drag: 0.5,
        rest: true,
      });
      body.hit = (speed) => this.sound.play('thud', Math.min(0.6, speed * 0.12));
      return { body, mesh: object, r: Math.hypot(...(shape.box ?? [shape.can[1], shape.can[0]])), high };
    });
    this.marks = [COLORS.yellow, '#ff2a1a'].map((color) => {
      const c = createCrosshair(color);
      c.rotation.x = -Math.PI / 2;
      c.scale.set(0.8, 1.3, 0.8);
      s.add(c);
      return c;
    });
  }

  show() {
    this.ui.points({ time: this.time, total: this.options.seconds, done: this.hits, goal: this.options.goal });
  }
  summary() {
    return `${this.hits} von ${this.options.goal} Gepäckstücken`;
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
    for (const k of this.items) {
      const { p } = k.body;
      if (k.gone) continue;
      const t = clamp(((p.x - before.x) * dx + (p.y - before.y) * dy + (p.z - before.z) * dz) / l2),
        ox = before.x + dx * t - p.x,
        oy = before.y + dy * t - p.y;
      if (Math.hypot(ox, before.z + dz * t - p.z) > k.r * 0.82 + 0.05 || Math.abs(oy) > k.high + 0.12) continue;
      // Voll getroffen: Es schlittert davon und nimmt mit, was im Weg steht
      const v = b.vel;
      k.body.kick(
        new THREE.Vector3(v.x * 0.45 - ox * 5, 1.5 + Math.random(), v.z * 0.4 - 1.4),
        new THREE.Vector3(-2.5 + oy * 3, ox * 5, -ox * 3),
      );
      this.sound.play('thud', 0.8);
      b.vel.set(-v.x * 0.2 + ox * 3, Math.abs(v.y) * 0.3 + 2, -v.z * 0.22);
      this.struck = 0.25;
      return;
    }
  }

  overboard(e) {
    const k = this.items.find((o) => o.body === e);
    if (!k || k.gone) return;
    k.gone = true;
    this.hits++;
    const p = k.mesh.position;
    this.world.place.onWater?.(p.x, p.z);
    this.sound.play(this.world.place.gone ?? 'splash');
    this.pops.add('+1', COLORS.yellow, p.x * 0.92, 1.4, p.z, 1.5);
    // Es kullert neben dem Zug her und bleibt zurück
    this.lost.push({ mesh: k.mesh, vy: 2.2, spin: 4 + Math.random() * 5, side: Math.sign(p.x) * 1.2, t: 0, low: p.y });
    this.show();
    if (this.hits >= this.options.goal) this.finish(true, 'Alles über Bord!');
  }

  play(dt) {
    const { to, wrong } = courtShot(this.sight, { depth: DEPTH }),
      way = this.world.place.way;
    this.marks.forEach((m, i) => {
      m.position.set(to.x, 0.05, to.z);
      m.visible = !this.finished && !!wrong === !!i;
    });
    this.struck = Math.max(0, (this.struck ?? 0) - dt);
    // Fliehkraft in der Kurve
    if (way) this.bodies.tilt(-way.turn * 1.5);
    this.bodies.update(dt);
    for (const o of this.lost) {
      const { position: p, rotation: q } = o.mesh;
      o.t += dt;
      o.vy -= 9.8 * dt;
      p.y += o.vy * dt;
      if (p.y < o.low) {
        p.y = o.low;
        o.vy = Math.abs(o.vy) * 0.45 + 0.6 * Math.random();
      }
      p.z -= (way?.speed ?? 0) * Math.min(1, o.t * 1.6) * dt;
      p.x += o.side * Math.max(0, 1 - o.t) * dt;
      q.x -= o.spin * dt;
      q.z += o.spin * 0.4 * dt;
      o.mesh.visible = Math.abs(p.x) > 6 && p.z > -230;
    }
    this.lost = this.lost.filter((o) => o.mesh.visible);
    this.pops.update(dt);
  }
  dispose() {
    this.bodies.dispose();
  }
}
