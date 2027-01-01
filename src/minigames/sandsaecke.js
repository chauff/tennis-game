import * as THREE from 'three';
import { clamp, damp } from '../core/noise.js';
import { createBodies } from '../core/physics.js';
import { COLORS, LETTERING } from '../map/paint.js';
import { inkLine, toon } from '../map/ink.js';
import { createBursts } from '../assets/burst.js';
import { createCrosshair } from '../assets/crosshair.js';
import { createPopups } from '../assets/bullseye.js';
import { createSack, paintedFlame } from '../assets/sky/sandbag.js';
import { Drill } from './drill.js';

/** Balken, an dem die Säcke hängen: Höhe und Abstand hinter dem Netz. */
const BEAM = 5.1,
  Z = -8,
  /** [x, Höhe der Mitte des Sacks]. */
  SPOTS = [[-3.5, 1.5], [3.4, 1.7], [-1.2, 2.6], [1.5, 1.3], [-2.4, 3.5], [2.5, 3.3], [0.2, 3.7], [-0.4, 1.4], [3.9, 3.1], [-3.9, 2.9], [0.9, 2.5], [-2.3, 1.9]], // prettier-ignore
  R = 0.48,
  H = 1.12,
  /** Wohin die Mitte des Fadenkreuzes zeigt und wie weit man von dort zielt (Meter). */
  MIDDLE = 2.4,
  AIM = [5.4, 2.6];

/** Ballast abwerfen: Säcke pendeln an Seilen. Jeder Treffer schießt einen über Bord, und der ganze Platz steigt höher über die Wolken. */
export default class Sandsaecke extends Drill {
  static title = 'Ballast abwerfen';
  static goal = (o) => `Schieß ${o.goal} Sandsäcke ab, dann steigt der Platz. Du hast ${o.seconds} Sekunden.`;
  static machineAt = [-4.9, -4.6];
  static machineLook = ['#14606b', '#e2a62a'];

  build() {
    const { world, options } = this,
      s = world.stage;
    this.hits = 0;
    this.high = 0;
    this.bodies = createBodies({
      ground: world.place.ground,
      friction: 0.22,
      onWater: ({ mesh, p }) => {
        mesh.visible = false;
        this.sound.play(world.place.gone ?? 'splash');
        world.place.onWater?.(p.x, p.z);
      },
    });
    this.obstruct(this.bodies);
    this.bursts = createBursts(s, { color: '#e9c98c', glow: '#8a6630', count: 160 });
    this.pops = createPopups(s, LETTERING);
    const beam = new THREE.CylinderGeometry(0.085, 0.085, 9.4, 14).rotateZ(Math.PI / 2),
      rope = toon({ color: '#6b4a2a' }),
      put = (geo, m, x, y, z = Z) => {
        const o = new THREE.Mesh(geo, m);
        o.position.set(x, y, z);
        s.add(o);
        return o;
      };
    put(beam, toon({ color: COLORS.orange }), 0, BEAM);
    put(beam, inkLine(0.03), 0, BEAM);
    // Zwei Brenner auf dem Balken fauchen bei jedem Treffer
    this.flames = [-4.1, 4.1].map((x) => {
      put(new THREE.CylinderGeometry(0.2, 0.15, 0.4, 14), toon({ color: COLORS.teal }), x, BEAM + 0.25);
      put(new THREE.CylinderGeometry(0.2, 0.15, 0.4, 14), inkLine(0.03), x, BEAM + 0.25);
      put(new THREE.CylinderGeometry(0.03, 0.03, 9, 6).translate(0, 4.5, 0), rope, x * 1.08, BEAM).rotation.z =
        -x * 0.05;
      const f = paintedFlame();
      f.position.set(x, BEAM + 0.42, Z);
      s.add(f);
      return f;
    });
    this.sacks = SPOTS.slice(0, options.goal + 2).map(([x, y], i) => {
      const { body, rope: line } = createSack(i, { r: R, h: H, font: LETTERING });
      s.add(body, line);
      return {
        mesh: body,
        line,
        x,
        long: BEAM - y - H / 2,
        a: (Math.random() - 0.5) * 0.16,
        v: 0,
        b: 0,
        w: 0,
        y,
        down: false,
      };
    });
    this.cross = createCrosshair();
    s.add(this.cross);
  }

  show() {
    this.ui.points({ time: this.time, total: this.options.seconds, done: this.hits, goal: this.options.goal });
  }
  summary() {
    return `${this.hits} von ${this.options.goal} Säcken, ${Math.round(this.high)} Meter gestiegen`;
  }
  get spotted() {
    const { x, y } = this.sight;
    return { x: x * AIM[0], y: clamp(MIDDLE + y * AIM[1], 0.35, 4.6) };
  }
  shot() {
    const { x, y } = this.aim;
    return { to: { x: x * AIM[0], y: clamp(MIDDLE + y * AIM[1], 0.35, 4.6), z: Z }, speed: 25, sigma: 0.16 };
  }

  fly(f, before) {
    const b = f.ball;
    if (!(before.z > Z && b.pos.z <= Z)) return;
    const t = (before.z - Z) / (before.z - b.pos.z),
      x = before.x + (b.pos.x - before.x) * t,
      y = before.y + (b.pos.y - before.y) * t;
    for (const k of this.sacks) {
      if (k.down) continue;
      const p = k.mesh.position,
        dx = x - p.x,
        dy = y - p.y;
      if (Math.abs(dy) > H / 2 + 0.12 || Math.abs(dx) > R + 0.14) {
        // Knapp vorbei: Der Luftzug lässt ihn schaukeln
        if (Math.hypot(dx, dy) < 1.1) k.v += Math.sign(-dx) * 0.4;
        continue;
      }
      this.cut(k, b, dx);
      b.vel.multiplyScalar(0.3);
      b.vel.z *= -0.6;
      return;
    }
  }

  cut(k, ball, dx) {
    k.down = true;
    this.hits++;
    this.high += 2.4;
    k.body = this.bodies.add({
      shape: { can: [H * 0.42, R * 0.9] },
      at: k.mesh.position,
      turn: k.mesh.quaternion,
      v: new THREE.Vector3(ball.vel.x * 0.12 - dx * 3, 2.6, -8.4 - Math.random() * 1.6),
      spin: new THREE.Vector3(-3.5, (Math.random() - 0.5) * 3, -dx * 5),
      mesh: k.mesh,
      friction: 0.2,
      bounce: 0.25,
    });
    k.body.hit = (speed) => {
      this.sound.play('snow', Math.min(1, speed * 0.16));
      this.bursts.at(k.mesh.position, 0.7);
    };
    this.bursts.at(k.mesh.position, 1);
    this.sound.play('pop', 0.7);
    this.sound.call('burner', { level: 0.4, delay: 0.1 });
    this.heat = 1.5;
    this.pops.add('+1', COLORS.yellow, k.mesh.position.x, k.mesh.position.y + 0.8, Z + 0.4, 1.5);
    this.world.place.rise?.(this.high);
    this.show();
    if (this.hits >= this.options.goal) {
      this.world.place.rise?.(this.high + 14);
      this.finish(true, 'Aufwärts!');
    }
  }

  play(dt) {
    this.clock = (this.clock ?? 0) + dt;
    const breeze = (0.09 * Math.sin(this.clock * 0.8) + 0.05 * Math.sin(this.clock * 1.9)) * (this.options.swing ?? 1);
    for (const k of this.sacks) {
      const m = k.mesh;
      if (k.down) {
        // Der Rest des Seils schnellt hoch
        k.cut = damp(k.cut ?? k.long, 0.35, 7, dt);
        k.v += (-9.8 * 2 * Math.sin(k.a) - k.v * 1.2) * dt;
        k.a += k.v * dt;
      } else {
        // Zwei Pendel: quer und längs
        k.v += ((-9.8 / (k.long + H / 2)) * Math.sin(k.a) + breeze * (0.7 + 0.3 * Math.sin(k.x * 7)) - k.v * 0.5) * dt;
        k.a += k.v * dt;
        k.w += ((-9.8 / (k.long + H / 2)) * Math.sin(k.b) + 0.1 * Math.sin(this.clock * 1.3 + k.x) - k.w * 0.2) * dt;
        k.b += k.w * dt;
        const l = k.long + H / 2;
        m.position.set(k.x + Math.sin(k.a) * l, BEAM - Math.cos(k.a) * l, Z + Math.sin(k.b) * l);
        m.rotation.set(-k.b, 0, k.a);
      }
      k.line.position.set(k.x, BEAM, Z);
      k.line.rotation.set(-k.b, 0, k.a);
      k.line.scale.y = -(k.cut ?? k.long + 0.06);
    }
    this.heat = Math.max(0, (this.heat ?? 0) - dt);
    const fire = 0.16 + Math.min(1, this.heat * 1.4);
    for (const f of this.flames)
      f.scale.set(0.6 + 0.4 * fire, fire * (0.86 + 0.14 * Math.sin(this.clock * 31)), 0.6 + 0.4 * fire);
    const { x, y } = this.spotted;
    this.cross.position.set(x, y, Z + 0.55);
    this.cross.visible = !this.finished;
    this.bodies.update(dt);
    this.bursts.update(dt);
    this.pops.update(dt);
  }
  dispose() {
    this.bodies.dispose();
  }
}
