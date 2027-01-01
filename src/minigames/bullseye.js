import { clamp, damp, lerp } from '../core/noise.js';
import { LETTERING } from '../map/paint.js';
import { createBullseye, createPopups, ringScore, RINGS } from '../assets/bullseye.js';
import { createCrosshair } from '../assets/crosshair.js';
import { Drill } from './drill.js';

const Z = -7,
  REACH = 3.3,
  AIM_SPEED = 7.5;

/** Zielscheibe: Sie fährt unberechenbar hin und her und wird schneller. Je näher an der Mitte, desto mehr Punkte. */
export default class Bullseye extends Drill {
  static title = 'Volltreffer';
  static goal = (o) => `Triff die Scheibe: ${o.goal} Punkte in ${o.seconds} Sekunden.`;

  // Neben der Bahn der Scheibe, damit niemand davor steht
  static machineAt = [-4.9, -4.8];

  build() {
    this.points = 0;
    this.vel = 0;
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.keep = 1.5;
    this.pace = 1;
    this.target = createBullseye();
    this.target.object.position.z = Z;
    this.world.stage.add(this.target.object);
    this.pops = createPopups(this.world.stage, LETTERING);
    this.cross = createCrosshair();
    this.cross.position.set(0, this.target.height, Z + 0.1);
    this.world.stage.add(this.cross);
  }

  show() {
    this.ui.points({ time: this.time, total: this.options.seconds, done: this.points, goal: this.options.goal });
  }
  summary() {
    return this.points >= this.options.goal
      ? `${this.points} Punkte`
      : `${this.points} von ${this.options.goal} Punkten`;
  }
  shot() {
    return { to: { x: this.aim.x * AIM_SPEED, y: this.target.height, z: Z }, speed: 30, sigma: 0.55 };
  }

  /** Die Scheibe hält jede Richtung eine zufällige Zeit und ändert dann Richtung und Tempo. */
  drive(dt) {
    const { speed, turn, seconds } = this.options,
      q = 1 - this.time / seconds,
      x = this.target.x;
    this.keep -= dt;
    if (this.keep <= 0) {
      this.keep = lerp(...turn, q) * (0.45 + Math.random() * 0.55);
      this.pace = 0.7 + Math.random() * 0.6;
      if (Math.random() < 0.72) this.dir *= -1;
    }
    if (x * this.dir > REACH - 0.35) {
      this.dir *= -1;
      this.keep = Math.max(this.keep, 0.8);
    }
    this.vel = damp(this.vel, this.dir * lerp(...speed, q) * this.pace, 4.5, dt);
    this.target.move(clamp(x + this.vel * dt, -REACH, REACH), dt);
  }

  play(dt) {
    if (this.running) this.drive(dt);
    else this.target.move(this.target.x, dt);
    this.cross.position.x = this.sight.x * AIM_SPEED;
    this.cross.visible = !this.finished;
    this.pops.update(dt);
  }

  fly({ ball: b }, before) {
    if (!(before.z > Z && b.pos.z <= Z)) return;
    const t = (before.z - Z) / (before.z - b.pos.z),
      x = lerp(before.x, b.pos.x, t) - this.target.x,
      y = lerp(before.y, b.pos.y, t) - this.target.height,
      p = ringScore(Math.hypot(x, y), this.target.R);
    if (!p) return;
    this.points += p;
    this.target.hit(x, y);
    this.sound.play('hit', 0.5);
    if (p >= 7) this.sound.play('tin', 0.7);
    const [, color] = RINGS.find((r) => r[0] === p);
    this.pops.add(
      p === 10 ? '10!' : `+${p}`,
      color,
      this.target.x + x,
      this.target.height + y + 0.9,
      Z + 0.3,
      p === 10 ? 2.1 : 1.5,
    );
    b.pos.set(this.target.x + x, this.target.height + y, Z + 0.08);
    b.vel.set(b.vel.x * 0.3 + this.vel, 0.6, -b.vel.z * 0.22);
    this.show();
    if (this.points >= this.options.goal) this.finish(true, 'Volltreffer!');
  }
}
