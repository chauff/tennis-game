import * as THREE from 'three';
import { clamp, damp } from '../core/noise.js';
import { COLORS, LETTERING } from '../map/paint.js';
import { createBursts } from '../assets/burst.js';
import { createChampagne } from '../assets/railway/champagne.js';
import { createCrosshair } from '../assets/crosshair.js';
import { createPopups } from '../assets/bullseye.js';
import { courtShot } from '../tennis/aim.js';
import { Drill } from './drill.js';

/** Servierwagen: Platz, wie weit sie rollen (Meter) und wie schnell. */
const CARTS = [
    { x: 2, z: -4.7, color: COLORS.teal, roll: 1.1, pace: 0.55, phase: 0 },
    { x: -2.2, z: -7.4, color: COLORS.orange, roll: 1.3, pace: 0.47, phase: 2.1 },
    { x: 1.4, z: -10.2, color: '#c9384f', roll: 1.7, pace: 0.62, phase: 4 },
  ],
  DEPTH = 7.4,
  /** In dieser Höhe fliegt der Ball über das Fadenkreuz: mitten in den Turm. */
  AIM_HIGH = 1.15,
  SCATTER = 0.16;

/** Champagnertürme auf Servierwagen: Der fahrende Zug lässt sie hin und her rollen, jeder Treffer reißt eine Lawine aus Glas herunter. */
export default class Champagner extends Drill {
  static title = 'Champagner!';
  static goal = (o) => `Zerschlage ${o.goal} Champagnergläser in ${o.seconds} Sekunden.`;
  static workerSide = -1;
  static machineAt = [-4.9, -2.6];

  build() {
    const s = this.world.stage;
    this.hits = this.fresh = this.quiet = 0;
    this.last = new THREE.Vector3();
    this.shards = createBursts(s, { count: 420, color: '#eefcff', glow: '#9fc4cc' });
    this.drops = createBursts(s, { count: 260, color: '#ffcf4a', glow: '#a8741a' });
    this.pops = createPopups(s, LETTERING);
    this.party = createChampagne(CARTS, { onBreak: (p) => this.broke(p) });
    s.add(this.party.object);
    this.clock = 0;
    this.sway = 0;
    this.marks = [COLORS.yellow, '#ff2a1a'].map((color) => {
      const c = createCrosshair(color);
      c.rotation.x = -Math.PI / 2;
      c.scale.set(0.8, 1.3, 0.8);
      s.add(c);
      return c;
    });
  }

  show() {
    this.ui.points({
      time: this.time,
      total: this.options.seconds,
      done: Math.min(this.hits, this.options.goal),
      goal: this.options.goal,
    });
  }
  summary() {
    return `${this.hits} von ${this.options.goal} Gläsern`;
  }
  shot(type) {
    const s = courtShot(this.aim, { type, depth: DEPTH });
    return { ...s, type: 'drive', to: { ...s.to, y: AIM_HIGH }, speed: 24, sigma: SCATTER };
  }
  fly({ ball }, before) {
    if (this.party.strike(ball, before)) this.sound.play('shatter', 0.9);
  }

  broke(p) {
    this.hits++;
    this.fresh++;
    this.quiet = 0;
    this.last.copy(p);
    this.shards.at(p, 0.5);
    this.drops.at(p, 0.3);
    if (this.fresh % 4 === 2) this.sound.play('shatter', 0.35 + 0.3 * Math.random());
    this.show();
    if (this.hits >= this.options.goal) this.finish(true, 'Prost!');
  }

  play(dt) {
    const { to, wrong } = courtShot(this.sight, { depth: DEPTH });
    this.marks.forEach((m, i) => {
      m.position.set(to.x, 0.05, to.z);
      m.visible = !this.finished && !!wrong === !!i;
    });
    // Der Zug legt sich in die Kurve, dann rollen alle Wagen mit
    this.clock += dt;
    this.sway = damp(this.sway, -(this.world.place.way?.turn ?? 0) * 0.7, 1.4, dt);
    this.party.update(dt, (i) => {
      const { x, roll, pace, phase } = CARTS[i];
      return clamp(x + this.sway + roll * Math.sin(this.clock * pace * (this.options.pace ?? 1) + phase), -3.7, 3.7);
    });
    this.shards.update(dt);
    this.drops.update(dt);
    // Erst wenn das Klirren vorbei ist, steht da, wie viele es waren
    this.quiet += dt;
    if (this.fresh && this.quiet > 0.4) {
      this.pops.add(`+${this.fresh}`, COLORS.yellow, this.last.x, 1.9, this.last.z, this.fresh > 14 ? 2 : 1.4);
      this.fresh = 0;
    }
    this.pops.update(dt);
  }
}
