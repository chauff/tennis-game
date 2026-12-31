import * as THREE from 'three';
import { COLORS, LETTERING } from '../map/paint.js';
import { clamp } from '../core/noise.js';
import { createPopups } from '../assets/bullseye.js';
import { createBursts } from '../assets/burst.js';
import { createCrosshair } from '../assets/crosshair.js';
import { BALL_SIZE } from '../assets/ball-marker.js';
import { createBodies, physics } from '../core/physics.js';
import { createHoop, HOOP, hoopHit, hoopParts } from '../assets/hoop.js';
import { Drill } from './drill.js';

const V = new THREE.Vector3();

/** Fünf Körbe [x, z, Punkte] als Fächer: je weiter außen und hinten, desto länger muss man die Richtung halten und desto mehr zählen sie. */
const HOOPS = [
    [0, -5, 1],
    [-2.5, -6.9, 2],
    [2.5, -6.9, 2],
    [-4.7, -9, 3],
    [4.7, -9, 3],
  ],
  TINT = { 1: COLORS.teal, 2: COLORS.orange, 3: '#c9274a' },
  /** So schnell wandert das Zielen, solange eine Richtung gehalten wird (Meter pro Sekunde). */
  SPEED = { x: 10, z: 8.6 },
  /** So lange bleibt ein getroffener Korb weggeklappt (Sekunden): Man muss sich immer wieder einen anderen suchen. */
  REST = 6.5,
  /** So weit darf der Ball weg sein (Meter): großzügiger als im Match. */
  REACH = 1.9;

/** Korbjagd: Jeder Schlag ist ein hoher Lob. Es zählt nur, was von oben durch den Ring fällt. */
export default class Koerbe extends Drill {
  static title = 'Korbjagd';
  // in der Lücke zwischen den hinteren Körben
  static machineAt = [-4.7, -4.2];
  static goal = (o) => `Triff die Körbe: ${o.goal} Punkte in ${o.seconds} Sekunden.`;

  build() {
    const { stage, place } = this.world;
    // Hier rennt niemand über den Platz
    place.keepClear?.();
    this.points = 0;
    this.bodies = createBodies({ ground: place.ground, bounce: 0.9 });
    this.obstruct(this.bodies);
    this.hoops = HOOPS.map(([x, z, points]) => {
      const h = createHoop({ points, color: TINT[points], font: LETTERING });
      h.object.position.set(x, 0, z);
      stage.add(h.object);
      h.solid = this.bodies.fixed(hoopParts({ x, z }));
      return h;
    });
    this.pops = createPopups(stage, LETTERING);
    this.bursts = createBursts(stage);
    // Zur Kamera geneigt, sonst sähe man es fast nur von der Kante
    this.cross = createCrosshair();
    this.cross.rotation.x = -0.8;
    this.cross.scale.setScalar(1.45);
    this.cross.position.set(HOOPS[0][0], HOOP.height, HOOPS[0][1]);
    this.rally.reach = REACH;
    stage.add(this.cross);
  }

  show() {
    this.ui.points({ time: this.time, total: this.options.seconds, done: this.points, goal: this.options.goal });
  }
  summary() {
    return this.points >= this.options.goal
      ? `${this.points} Punkte, ${this.time.toFixed(1).replace('.', ',')} Sekunden vor Schluss`
      : `${this.points} von ${this.options.goal} Punkten`;
  }

  /** Punkt in Höhe der Ringe, auf den gerade gezielt wird. */
  get mark() {
    return {
      x: clamp(this.sight.x * SPEED.x, -7, 7),
      y: HOOP.height,
      z: clamp(HOOPS[0][1] - this.sight.y * SPEED.z, -13.5, -2.5),
    };
  }
  shot(type, quality) {
    const { x, y, z } = this.mark,
      off = (Math.random() + Math.random() - 1) * (0.12 + (1 - quality) * 1.1);
    return { type: 'lob', to: { x, y, z: z + off }, sigma: 0.28 };
  }

  /** In der Nähe eines Korbs rechnet die Engine: Der Ball tanzt auf dem Ring, prallt vom Brett und fällt hinein oder daneben. */
  bounceAt(f) {
    const b = f.ball,
      e = (f.body = this.bodies.add({
        shape: { ball: BALL_SIZE },
        at: b.pos,
        v: b.vel,
        bounce: 0.4,
        friction: 0.5,
        drag: 0.8,
        fast: true,
      })),
      was = b.vel.clone(),
      from = b.pos.clone();
    e.weigh(b.g);
    e.moved = () => {
      const { p, v } = e,
        jolt = was.distanceTo(v),
        // der Korb, bei dem er gerade ist
        h = this.hoops.reduce((a, q) => (Math.hypot(p.x - q.x, p.z - q.z) < Math.hypot(p.x - a.x, p.z - a.z) ? q : a));
      if (jolt > 1.2)
        if (p.y < HOOP.height - 1) {
          f.old ??= 0;
          this.sound.play(this.rally.bounceSound, 0.5);
        } else {
          const board = p.z < h.z - HOOP.back + 0.12;
          h.knock(Math.min(1, jolt / 8));
          this.sound.play(board ? 'bounce-wood' : 'grid', board ? 0.9 : 0.5);
        }
      if (!f.in && h.up && from.y > HOOP.height && p.y <= HOOP.height && Math.hypot(p.x - h.x, p.z - h.z) < HOOP.radius)
        f.in = h;
      was.copy(v);
      from.copy(p);
    };
  }

  fly(f, before) {
    const b = f.ball;
    if (f.body) {
      if (f.in && !f.scored) this.score(f, f.in);
      return;
    }
    if (f.in) return;
    if (physics()) {
      const h = this.hoops.find(
        (h) => h.up && Math.abs(b.pos.x - h.x) < 1.7 && Math.abs(b.pos.z - h.z) < 1.5 && b.pos.y < HOOP.height + 1.6,
      );
      if (h && b.vel.y < 0 && b.pos.y > HOOP.height - 0.1) this.bounceAt(f);
      return;
    }
    for (const h of this.hoops) {
      if (!h.up) continue;
      const hit = hoopHit(before, b.pos, h);
      if (!hit) continue;
      b.pos.set(hit.x, hit.y, hit.z);
      if (hit.kind === 'in') this.score(f, h);
      else if (hit.kind === 'board') {
        // Vom Brett fällt der Ball oft noch in den Ring
        b.vel.set(b.vel.x * 0.5, b.vel.y * 0.6, Math.abs(b.vel.z) * 0.22);
        h.knock(1);
        this.sound.play('bounce-wood', 0.9);
      } else {
        const dx = hit.x - h.x,
          dz = hit.z - h.z,
          d = Math.hypot(dx, dz) || 1,
          out = d > HOOP.radius + HOOP.rim ? 1.5 : -1.1;
        b.pos.y += 0.02;
        b.vel.set((dx / d) * out + b.vel.x * 0.25, Math.abs(b.vel.y) * 0.32, (dz / d) * out + b.vel.z * 0.25);
        h.knock(0.6);
        this.sound.play('grid', 0.5);
      }
      return;
    }
  }
  score(f, h) {
    const b = f.ball;
    f.in = f.scored = true;
    this.points += h.points;
    // Das Netz bremst, danach fällt der Ball gerade nach unten
    if (f.body) f.body.kick(V.set(b.vel.x * -0.85, -2.6 - b.vel.y, b.vel.z * -0.85));
    else {
      b.pos.x += (h.x - b.pos.x) * 0.5;
      b.pos.z += (h.z - b.pos.z) * 0.5;
      b.vel.set(b.vel.x * 0.1, -3.2, b.vel.z * 0.1);
    }
    h.swish();
    h.rest(REST);
    this.sound.play('snow', 0.8);
    this.sound.play('point');
    this.bursts.at(b.pos, 0.7);
    this.pops.add(`+${h.points}`, h.points > 2 ? COLORS.yellow : '#ffffff', h.x, HOOP.height + 1.2, h.z + 0.3, 1.6);
    this.show();
    if (this.points >= this.options.goal) this.finish(true, 'Korb!');
  }
  dispose() {
    this.bodies.dispose();
  }
  play(dt) {
    this.bodies.update(dt);
    const { x, y, z } = this.mark;
    this.cross.position.lerp(V.set(x, y + 0.03, z), 1 - Math.exp(-22 * dt));
    this.cross.visible = !this.finished;
    for (const h of this.hoops) {
      // Der Ring leuchtet, sobald das Fadenkreuz wirklich darüber steht
      h.aim(!this.finished && h.up && Math.hypot(h.x - x, h.z - z) < HOOP.radius);
      h.update(dt);
      h.solid.enable(h.up);
    }
    this.pops.update(dt);
    this.bursts.update(dt);
  }
}
