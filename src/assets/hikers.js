import * as THREE from 'three';
import { clamp, damp, lerp } from '../core/noise.js';
import { V, span } from './animal.js';
import { between, sometimes } from './helpers.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { castOf } from './wardrobe.js';

const STRIDE = 1.36,
  STICK = 1.16;

/**
 * Wanderer mit Rucksack und Stöcken, die in kleinen Gruppen dem Weg `place.trail` folgen. Neben dem Platz bleiben sie manchmal stehen und schauen zu.
 *   every: Pause zwischen zwei Gruppen in Sekunden, count: Größe der Gruppe, stop: [Anteil des Wegs, Sekunden] der Pause am Platz, wear: Kleidung aus wardrobe.js
 */
export function createHikers(
  { every = [14, 30], first = [0, 1], count = [2, 4], speed = [0.95, 1.2], stop = [0.8, [5, 10]], wear = 'wandern' },
  { place },
) {
  const object = new THREE.Group(),
    curve = place.trail,
    length = curve.getLength(),
    looks = castOf(wear, count[1], { seed: 4 }),
    limbs = createLimbs(looks),
    fabric = peopleFabric(),
    sticks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.009, 0.007, 1, 6).translate(0, 0.5, 0),
      new THREE.MeshStandardMaterial({ color: '#3a3f46', roughness: 0.4 }),
      looks.length * 2,
    ),
    crew = looks.map((o, i) => {
      const p = createPerson(o, i, limbs, fabric, 0.95 + (i % 3) * 0.04);
      object.add(p.object);
      return { ...p, s: 0, phase: i * 0.37, go: 1, yaw: 0, look: 0, side: i % 2 ? 0.35 : -0.35 };
    }),
    clock = sometimes(every, first),
    hand = V(),
    pole = V(),
    tip = V(),
    t = V(),
    at = V(),
    bar = new THREE.Object3D(),
    m = new THREE.Matrix4();
  sticks.castShadow = true;
  sticks.frustumCulled = false;
  object.add(limbs.object, sticks);
  let group = null;
  const start = (ahead = 0) => {
    const n = Math.round(lerp(count[0] - 0.49, count[1] + 0.49, Math.random()));
    group = { dir: Math.random() < 0.5 ? 1 : -1, v: between(speed), n, rest: 0, rested: false };
    crew.forEach((c, i) => (c.s = ahead * length - i * (1.7 + Math.random() * 0.8)));
  };
  // Beim Start ist schon jemand unterwegs
  start(0.35 + Math.random() * 0.3);
  const hide = (c, i) => {
    c.park();
    for (const s of [0, 1]) sticks.setMatrixAt(i * 2 + s, m.makeScale(0, 0, 0));
  };
  return {
    object,
    update(dt) {
      if (!group && clock.tick(dt)) start();
      if (!group) return;
      group.rest -= dt;
      const lead = crew[0].s / length;
      if (!group.rested && (group.dir > 0 ? lead : 1 - lead) * group.dir > (group.dir > 0 ? stop[0] : -stop[0])) {
        const u = group.dir > 0 ? lead : 1 - lead;
        if (Math.abs(u - stop[0]) < 0.02) {
          group.rested = true;
          group.rest = between(stop[1]);
        }
      }
      let left = 0;
      crew.forEach((c, i) => {
        const on = i < group.n && c.s >= 0 && c.s <= length;
        if (i < group.n && c.s <= length) left++;
        const rest = group.rest > 0;
        c.go = damp(c.go, rest ? 0 : 1, 4, dt);
        c.s += group.v * c.go * dt;
        if (!on) return hide(c, i);
        c.object.visible = true;
        c.phase += (group.v * c.go * dt) / STRIDE;
        const u = clamp(group.dir > 0 ? c.s / length : 1 - c.s / length);
        curve.getPointAt(u, at);
        curve.getTangentAt(u, t).multiplyScalar(group.dir);
        const l = Math.hypot(t.x, t.z),
          x = at.x - (t.z / l) * c.side,
          z = at.z + (t.x / l) * c.side,
          f = place.focus ?? at,
          court = Math.atan2(x, z),
          want = rest ? court : Math.atan2(-t.x, -t.z),
          d = Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw));
        c.yaw += d * (1 - Math.exp(-4 * dt));
        c.object.position.set(x, place.ground(x, z).y, z);
        c.object.rotation.y = c.yaw;
        const see = Math.atan2(x - f.x, z - f.z) - c.yaw,
          turn = Math.atan2(Math.sin(see), Math.cos(see));
        c.look = damp(c.look, Math.abs(turn) < 1.9 ? clamp(turn, -1.1, 1.1) : 0, 4, dt);
        const swing = c.walk(c.phase, c.go);
        c.head.rotation.set(0.04, c.look, 0);
        for (const s of [0, 1]) {
          const q = s ? 1 : -1,
            reach = -swing[s] * c.go;
          // Hände vor dem Körper am Griff, die Stöcke schwingen gegengleich zu den Beinen
          hand.set(q * 0.27, 1.0 + 0.05 * reach, -0.24 - 0.2 * reach);
          c.arm(s, hand, pole.set(q * 0.5, -0.3, 1));
          tip.set(q * 0.31, Math.max(0.01, 0.1 * Math.max(0, reach)), hand.z + lerp(0.36, -0.1, (reach + 1) / 2));
          t.copy(hand).y += 0.06;
          tip
            .sub(t)
            .setLength(STICK * 0.92)
            .add(t);
          span(bar, t, tip);
          bar.updateMatrix();
          sticks.setMatrixAt(i * 2 + s, m.multiplyMatrices(c.object.matrix, bar.matrix));
        }
      });
      limbs.flush();
      sticks.instanceMatrix.needsUpdate = true;
      if (!left) {
        group = null;
        clock.rest();
      }
    },
  };
}
