import * as THREE from 'three';
import { clamp } from '../core/noise.js';
import { createBodies } from '../core/physics.js';
import { COLORS } from '../map/paint.js';
import { tinShop } from '../assets/tin.js';
import { createCrosshair } from '../assets/crosshair.js';
import { courtShot } from '../tennis/aim.js';
import { Drill } from './drill.js';

const SPOTS = [
  [-3.3, -10.6],
  [1.4, -10.9],
  [3.4, -10.4],
  [-3.5, -7.6],
  [3.2, -7.3],
  [-2.2, -4.6],
  [2.4, -4.3],
  [-1.6, -8.9],
  [1.7, -9.0],
  [-3.6, -3],
  [3.6, -2.8],
];

/** Hierhin fliegt der Ball, wenn man nach dem Schlag nichts hält (Meter hinter dem Netz). */
const DEPTH = 7.2,
  /** Streuung des Schlags, so nah muss der Ball an die Mitte der Dose, und wie groß sie ist. */
  SCATTER = 0.2,
  HIT = 0.5,
  SIZE = 1.7;

/** Dosen treffen: Die Ballmaschine spielt Bälle zu, alle Blechdosen müssen in der Zeit fallen. */
export default class Dosen extends Drill {
  static title = 'Blechdosen';
  static goal = (o) => `Triff alle ${o.goal} Dosen in ${o.seconds} Sekunden.`;

  static workerSide = -1;

  build() {
    const { world, options } = this;
    this.hits = 0;
    // Das Fadenkreuz rechnet den Wind schon mit, nur Böen verwehen den Ball noch
    this.rally.windSense = 1;
    // Getroffene Dosen fliegen, rollen, stoßen andere an und fallen ins Wasser
    this.bodies = createBodies({
      ground: world.place.ground,
      onWater: ({ mesh, p }) => {
        mesh.visible = false;
        this.sound.play(world.place.gone ?? 'splash');
        world.place.onWater?.(p.x, p.z);
      },
    });
    this.tins = tinShop();
    this.obstruct(this.bodies);
    this.cans = SPOTS.slice(0, options.goal).map(([x, z], i) => this.buildCan(x, z, i));
    // Fadenkreuz flach auf dem Boden, rot, sobald der Ball danebenginge
    this.marks = [COLORS.yellow, '#ff2a1a'].map((color) => {
      const c = createCrosshair(color);
      c.rotation.x = -Math.PI / 2;
      c.scale.set(0.8, 1.3, 0.8);
      world.stage.add(c);
      return c;
    });
  }

  buildCan(x, z, i) {
    const g = this.tins(i);
    g.scale.setScalar(SIZE);
    this.world.stage.add(g);
    const body = this.bodies.add({
        shape: { can: [0.2 * SIZE, 0.155 * SIZE] },
        at: { x, y: 0.205 * SIZE, z },
        turn: new THREE.Quaternion().setFromAxisAngle(g.up, i * 1.7),
        mesh: g,
        rest: true,
        bounce: 0.3,
        friction: 0.45,
      }),
      can = { g, x, z, body, down: false };
    body.hit = (speed) => this.sound.play('tin', Math.min(0.4, speed * 0.08));
    return can;
  }

  fly({ ball: b }, before) {
    for (const k of this.cans)
      if (!k.down) {
        const dx = b.pos.x - before.x,
          dz = b.pos.z - before.z,
          l2 = dx * dx + dz * dz || 1,
          t = clamp(((k.x - before.x) * dx + (k.z - before.z) * dz) / l2),
          y = before.y + (b.pos.y - before.y) * t;
        if (Math.hypot(before.x + dx * t - k.x, before.z + dz * t - k.z) < HIT && y < 0.75) {
          this.knock(k, b);
        }
      }
  }

  show() {
    this.ui.game({
      time: this.time,
      total: this.options.seconds,
      done: this.hits,
      goal: this.options.goal,
      down: this.cans.map((c) => c.down),
    });
  }

  knock(c, ball) {
    const v = ball.vel;
    c.body.kick(
      new THREE.Vector3(v.x * 0.4 + (c.x - ball.pos.x) * 3, 2.4 + Math.random() * 1.4, v.z * 0.4),
      new THREE.Vector3(-9 - Math.random() * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 12),
    );
    v.multiplyScalar(0.55);
    this.fell(c);
  }
  fell(c) {
    c.down = true;
    this.hits++;
    this.sound.play('tin');
    this.show();
    if (this.hits >= this.options.goal) this.finish(true, 'Alle getroffen!');
  }
  /** Der Ball fliegt genau dorthin, wo das Fadenkreuz steht. Es rastet nirgends ein. */
  shot(type) {
    return { ...courtShot(this.aim, { type, depth: DEPTH }), speed: 21, sigma: SCATTER };
  }
  summary() {
    return `${this.hits} von ${this.options.goal} Dosen`;
  }

  play(dt) {
    const { to, wrong } = courtShot(this.sight, { depth: DEPTH });
    this.marks.forEach((m, i) => {
      m.position.set(to.x, 0.05, to.z);
      m.visible = !this.finished && !!wrong === !!i;
    });
    this.bodies.update(dt);
    // Auch was eine andere Dose umwirft, zählt
    for (const k of this.cans) {
      const { p, q } = k.body;
      if (!k.down && (1 - 2 * (q.x * q.x + q.z * q.z) < 0.7 || Math.hypot(p.x - k.x, p.z - k.z) > 0.45)) this.fell(k);
    }
  }
  dispose() {
    this.bodies.dispose();
  }
}
