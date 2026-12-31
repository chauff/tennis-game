import * as THREE from 'three';
import { clamp, damp, lerp } from '../core/noise.js';
import { COLORS, LETTERING } from '../map/paint.js';
import { createBullseye, createPopups } from '../assets/bullseye.js';
import { createCrosshair } from '../assets/crosshair.js';
import { createWindFlag, createWindStreaks } from '../assets/wind.js';
import { Drill } from './drill.js';

const Z = -9,
  AIM_SPEED = 9,
  SPEED = 21,
  SPOTS = [-3.2, 0, 3.2],
  R = 1.3,
  HEIGHT = 1.75;

/** Seitenwind: Eine Zielscheibe steht auf, der Wind weht den Ball zur Seite, also muss man dagegen zielen. */
export default class Wind extends Drill {
  static title = 'Gegen den Wind';
  static goal = (o) => `Triff ${o.goal} Scheiben in ${o.seconds} Sekunden. Ziel gegen den Wind.`;

  // Am Rand, damit die Scheiben frei stehen
  static machineAt = [-5, -5];

  build() {
    const { stage } = this.world;
    this.hits = 0;
    this.wind = 0;
    this.blow = (Math.random() < 0.5 ? -1 : 1) * 0.5;
    this.keep = 5;
    this.rally.windSense = 0;
    this.targets = SPOTS.map((x) => {
      const t = createBullseye({ R, height: HEIGHT }),
        tilt = new THREE.Group();
      tilt.position.set(x, 0, Z);
      tilt.add(t.object);
      tilt.rotation.x = -1.4;
      stage.add(tilt);
      return { ...t, x, tilt, up: 0 };
    });
    this.next();
    this.flags = [
      [-6.1, -11],
      [6.1, -11],
      [-6.1, -1.5],
      [6.1, -1.5],
    ].map(([x, z], i) => {
      const f = createWindFlag({ seed: i + 1, colors: i % 2 ? [COLORS.teal, '#fff0d6'] : [COLORS.orange, '#fff0d6'] });
      f.object.position.set(x, 0, z);
      stage.add(f.object);
      return f;
    });
    this.streaks = createWindStreaks();
    stage.add(this.streaks.object);
    this.pops = createPopups(stage, LETTERING);
    this.cross = createCrosshair();
    this.cross.position.set(0, HEIGHT, Z + 0.4);
    stage.add(this.cross);
  }

  show() {
    this.ui.points({
      time: this.time,
      total: this.options.seconds,
      done: this.hits,
      goal: this.options.goal,
      label: 'Treffer',
    });
  }
  summary() {
    return this.hits >= this.options.goal ? `${this.hits} Treffer` : `${this.hits} von ${this.options.goal} Treffern`;
  }
  shot() {
    return { to: { x: this.aim.x * AIM_SPEED, y: HEIGHT, z: Z }, speed: SPEED, sigma: 0.25 };
  }

  /** Die nächste Scheibe klappt hoch, die alte weg. */
  next() {
    const free = this.targets.filter((t) => t !== this.target);
    this.target = free[Math.floor(Math.random() * free.length)];
  }

  /** Der Wind hält eine Weile und dreht dann, je später im Spiel, desto stärker. */
  drive(dt) {
    const { every, force, seconds } = this.options;
    this.keep -= dt;
    if (this.keep <= 0) {
      this.keep = lerp(...every, Math.random());
      const turn = Math.random() < 0.7 ? -1 : 1;
      this.blow = turn * Math.sign(this.blow) * lerp(0.35, lerp(0.75, 1, 1 - this.time / seconds), Math.random());
    }
    this.wind = damp(this.wind, this.blow, 1.6, dt);
    this.rally.wind = this.wind * force;
  }

  play(dt) {
    this.drive(dt);
    const gust = this.wind * (1 + 0.08 * Math.sin((this.age = (this.age ?? 0) + dt) * 3.1));
    for (const f of this.flags) f.update(dt, gust);
    this.streaks.update(dt, gust);
    this.sound.gale(Math.abs(this.wind));
    for (const t of this.targets) {
      t.up = damp(t.up, t === this.target ? 1 : 0, 9, dt);
      t.tilt.rotation.x = -1.4 * (1 - t.up);
      t.move(0, dt);
    }
    for (const f of this.flying) f.ball.wind = this.rally.wind;
    this.cross.position.x = this.sight.x * AIM_SPEED;
    this.cross.visible = !this.finished;
    this.pops.update(dt);
  }

  fly({ ball: b }, before) {
    if (!(before.z > Z && b.pos.z <= Z)) return;
    const k = (before.z - Z) / (before.z - b.pos.z),
      t = this.target,
      x = lerp(before.x, b.pos.x, k) - t.x,
      y = lerp(before.y, b.pos.y, k) - HEIGHT;
    if (Math.hypot(x, y) > R + 0.08 || t.up < 0.5) return;
    this.hits++;
    t.hit(clamp(x, -0.9, 0.9), clamp(y, -0.9, 0.9));
    this.sound.play('hit', 0.5);
    this.sound.play('tin', 0.6);
    this.pops.add('+1', COLORS.yellow, t.x + x, HEIGHT + y + 0.9, Z + 0.4, 1.9);
    b.pos.set(t.x + x, HEIGHT + y, Z + 0.1);
    b.vel.set(b.vel.x * 0.3, 0.6, -b.vel.z * 0.2);
    this.next();
    this.show();
    if (this.hits >= this.options.goal) this.finish(true, 'Volltreffer!');
  }
}
