import * as THREE from 'three';
import { damp, lerp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { onCheer } from '../helpers.js';
import { createWreath } from '../lakeland/dance.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';

const TEAMS = [
    [{ top: '#c8322c', shorts: '#f4f0e6', shoes: '#26262c', hair: '#5a3a22', beard: true, bulk: 1.14 }, { top: '#c8322c', shorts: '#f4f0e6', shoes: '#f0ece2', hair: '#e2c280', long: true }], // prettier-ignore
    [{ top: '#2f62b0', shorts: '#1f2430', shoes: '#efe8da', hair: '#dcbf86', bulk: 1.06, tall: 1.05 }, { top: '#2f62b0', shorts: '#1f2430', shoes: '#c8322c', hair: '#8a4a26', long: true }], // prettier-ignore
    [{ top: '#f0b43c', shorts: '#3a5a40', shoes: '#26262c', hair: '#a8a49c', beard: true, bulk: 1.2, tall: 0.96 }, { top: '#f0b43c', shorts: '#3a5a40', shoes: '#efe8da', hair: '#c9c4ba', long: true }], // prettier-ignore
  ].map((t) => t.map((l) => ({ skin: '#e6bd9e', sleeve: 'short', fine: 0.8, ...l }))),
  STRIDE = 2.1;

/**
 * Meisterschaft im Frauentragen, eine echte finnische Sportart: Drei Männer rennen, jeder trägt eine Frau kopfüber auf dem Rücken.
 *   path: [[x, z], …] Weg, Anfang und Ende liegen, wo man sie nicht sieht, every: Pause zwischen den Läufen
 */
export function createCarryRace({ path, every = 16, first = 6, speed = 3.5 }, { place, sound }) {
  const object = new THREE.Group(),
    limbs = createLimbs(TEAMS.flat()),
    fabric = peopleFabric(),
    way = new THREE.CatmullRomCurve3(path.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), // prettier-ignore
    long = way.getLength(),
    at = V(),
    next = V(),
    hand = V(),
    pole = V(),
    foot = V();
  object.add(limbs.object);
  const teams = TEAMS.map((looks, i) => {
    const [him, her] = looks.map((l, k) => createPerson(l, i * 2 + k, limbs, fabric, k ? 0.92 : 1.04));
    if (i === 1) him.head.add(createWreath());
    her.object.children[1].visible = false;
    her.object.rotation.order = 'YXZ';
    object.add(him.object, her.object);
    return { him, her, i, s: 0, v: 0, phase: i * 0.4, yaw: null };
  });
  let wait = first,
    way1 = 1,
    rush = 0,
    call = 0;
  const line = () => teams.forEach((t) => ((t.s = -t.i * 2.1), (t.v = 0), (t.yaw = null)));
  line();
  onCheer(place, () => (rush = 2.5));
  return {
    object,
    update(dt, time) {
      rush -= dt;
      if (wait > 0 && (wait -= dt) <= 0) call = 1.2;
      const run = wait <= 0;
      if (run && (call -= dt) <= 0) {
        call = 5 + Math.random() * 4;
        sound?.call(Math.random() < 0.5 ? 'whoop' : 'giggle', {
          at: teams[1].him.object.position,
          level: 0.3,
          far: 0.3,
        });
      }
      let done = run;
      for (const t of teams) {
        // Mal liegt der eine vorn, mal der andere
        const goal = run ? speed * (1 + 0.2 * Math.sin(time * 0.5 + t.i * 2.2)) + (rush > 0 ? 1.4 : 0) : 0;
        t.v = damp(t.v, goal, 1.8, dt);
        t.s = Math.min(long, t.s + t.v * dt);
        done &&= t.s >= long;
        const s = Math.max(0, t.s),
          u = way1 > 0 ? s / long : 1 - s / long;
        way.getPointAt(u, at);
        way.getPointAt(Math.min(1, Math.max(0, u + 0.012 * way1)), next);
        const side = (t.i - 1) * 0.75,
          dx = next.x - at.x,
          dz = next.z - at.z,
          l = Math.hypot(dx, dz);
        if (l > 1e-3) t.yaw = Math.atan2(-dx, -dz);
        const yaw = t.yaw ?? 0,
          x = at.x - Math.cos(yaw) * side * way1,
          z = at.z + Math.sin(yaw) * side * way1 + (s === 0 ? t.i : 0),
          { him, her } = t,
          y = place.ground(x, z).y;
        t.phase = (t.phase + (t.v * dt) / STRIDE) % 1;
        const go = smoothstep(0.2, 1.6, t.v),
          bob = Math.abs(Math.sin(t.phase * Math.PI * 2)) * go;
        him.object.position.set(x, y + 0.05 * bob, z);
        him.object.rotation.y = yaw;
        him.walk(t.phase, Math.max(0.2, go), go);
        him.trunk.rotation.x -= 0.1;
        him.head.rotation.set(0.24, 0, 0.05 * Math.sin(t.phase * 6.283));
        him.ready();
        const tall = him.object.scale.y,
          up = (him.trunk.position.y + him.body.shoulder.y) * tall;
        // Seine Hände halten ihre Unterschenkel vor der Brust
        for (const s of [0, 1]) him.arm(s, hand.set((s ? 1 : -1) * 0.13, up / tall - 0.32, -0.3), pole.set(s ? 0.8 : -0.8, -0.9, 0.1)); // prettier-ignore
        // Sie hängt kopfüber auf seinem Rücken, die Knie über seinen Schultern
        const hip = 0.98,
          back = 0.3;
        her.object.position.set(x + Math.sin(yaw) * back, y + 0.05 * bob + up + hip * 0.92 + 0.1, z + Math.cos(yaw) * back); // prettier-ignore
        her.object.rotation.set(0.05 + 0.07 * bob, yaw, Math.PI);
        her.trunk.position.set(0, hip, 0);
        her.trunk.rotation.set(0.1 + 0.08 * Math.sin(t.phase * 12.566), 0.12 * Math.sin(t.phase * 6.283), 0);
        her.head.rotation.set(-0.35, 0.4 * Math.sin(time * 1.3 + t.i), 0);
        her.ready();
        for (const s of [0, 1]) {
          const q = s ? 1 : -1;
          her.leg(s, foot.set(q * 0.13, hip + 0.28, -0.56 - 0.03 * bob), pole.set(q * 0.2, -1, -0.8), { toe: 0.6 });
          her.arm(s, hand.set(q * 0.17, hip + 0.52, -0.42), pole.set(q * 1, 0.2, lerp(0.1, 0.3, bob)));
        }
      }
      if (done) {
        wait = every;
        way1 *= -1;
        line();
      }
      limbs.flush();
    },
  };
}
