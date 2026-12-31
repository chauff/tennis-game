import * as THREE from 'three';
import { clamp, damp, lerp } from '../core/noise.js';
import { COLORS, LETTERING } from '../map/paint.js';
import { createPopups } from '../assets/bullseye.js';
import { createBursts } from '../assets/burst.js';
import { createCrosshair } from '../assets/crosshair.js';
import { createPainting } from '../assets/rooftops/painting.js';
import { Drill } from './drill.js';

const Z = -7.6,
  /** Meter je Sekunde, die eine Richtung gehalten wird: zur Seite und nach oben oder unten. */
  WIDE = 7.5,
  HIGH = 5.2,
  FLASH = 0.5;

/** Malen mit dem Tennisball: Jeder Treffer füllt ein Feld der Leinwand mit Farbe, bis das ganze Bild fertig ist. */
export default class Gemaelde extends Drill {
  static title = 'Malen nach Bällen';
  static goal = (o) => `Triff alle ${o.goal} Felder in ${o.seconds} Sekunden, dann ist das Bild fertig.`;
  static machineAt = [-5, -4.6];

  build() {
    const s = this.world.stage,
      { cols = 3, rows = 3, cell, motif, roll = 0 } = this.options;
    this.picture = createPainting({ cols, rows, cell, motif });
    this.picture.object.position.set(0.4, 0, Z);
    s.add(this.picture.object);
    this.roll = roll;
    this.clock = this.speed = 0;
    this.pops = createPopups(s, LETTERING);
    // Drei Töpfe Farbe spritzen reihum, damit beim Spielen kein neues Material entsteht
    this.drops = [0, 1, 2].map(() => createBursts(s, { count: 160, color: '#ffffff', glow: '#777777' }));
    this.tint = new THREE.Color();
    this.at = new THREE.Vector3();
    this.cross = createCrosshair();
    this.cross.scale.setScalar(0.78);
    s.add(this.cross);
    this.point(0);
  }

  get done() {
    return this.options.goal - this.picture.left;
  }
  show() {
    this.ui.points({ time: this.time, total: this.options.seconds, done: this.done, goal: this.options.goal });
  }
  summary() {
    return `${this.done} von ${this.options.goal} Feldern`;
  }
  /** Punkt vor der Leinwand, auf den die gehaltenen Richtungen zeigen. */
  target({ x, y }) {
    return { x: x * WIDE, y: Math.max(0.35, this.picture.mid + y * HIGH), z: Z };
  }
  shot() {
    return { to: this.target(this.aim), speed: 27, sigma: 0.1 };
  }
  point() {
    const { x, y } = this.target(this.sight);
    this.cross.position.set(x, y, Z + 0.16);
    this.cross.visible = !this.finished;
  }

  fly({ ball: b }, before) {
    const z = Z + this.picture.front;
    if (!(before.z > z && b.pos.z <= z)) return;
    const { w, h, mid, object } = this.picture,
      t = (before.z - z) / (before.z - b.pos.z),
      X = lerp(before.x, b.pos.x, t),
      Y = lerp(before.y, b.pos.y, t),
      x = X - object.position.x,
      y = Y - mid;
    if (Math.abs(x) > w / 2 + 0.05 || Math.abs(y) > h / 2 + 0.05) return;
    const cx = clamp(x, -w / 2 + 0.01, w / 2 - 0.01),
      cy = clamp(y, -h / 2 + 0.01, h / 2 - 0.01),
      n = this.picture.splash(cx, cy);
    this.sound.play('paint', 1);
    this.nudge = FLASH;
    this.drops.push(this.drops.shift());
    this.drops[0].tint(this.picture.colorAt(cx, cy, this.tint));
    this.drops[0].at(this.at.set(X, Y, z + 0.1), n ? 1 : 0.5);
    b.pos.set(X, Y, z + 0.06);
    b.vel.set(b.vel.x * 0.3 + this.speed, 0.8, -b.vel.z * 0.2);
    if (!n) return;
    this.pops.add(`${this.done}/${this.options.goal}`, COLORS.yellow, X, Y + 0.7, z + 0.3, 1.4);
    this.show();
    if (!this.picture.left) this.finish(true, 'Ein Meisterwerk!');
  }

  play(dt) {
    const o = this.picture.object;
    if (this.roll) {
      // Die Staffelei rollt auf ihren Rädern hin und her
      if (this.running) this.clock += dt * (this.options.pace ?? 1);
      const x = 0.4 + this.roll * Math.sin(this.clock * 0.75);
      this.speed = dt ? (x - o.position.x) / dt : 0;
      o.position.x = x;
    }
    this.nudge = damp(this.nudge ?? 0, 0, 5, dt);
    o.rotation.x = -0.05 * this.nudge * Math.cos((this.shake = (this.shake ?? 0) + dt) * 30);
    this.picture.update(dt);
    this.point();
    for (const d of this.drops) d.update(dt);
    this.pops.update(dt);
  }
}
