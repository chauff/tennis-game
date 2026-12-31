import * as THREE from 'three';
import { clamp, damp } from '../core/noise.js';
import { V, softShadow } from './animal.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { Batch } from './street/batch.js';
import { castOf } from './wardrobe.js';

/** Aufblasbarer Schwimmring: 'donut', 'reifen' oder 'flamingo'. Blick nach -z. */
function createRing(kind) {
  const b = new Batch(),
    main = { donut: '#f29ab8', reifen: '#f5f2ea', flamingo: '#f77fa8' }[kind];
  b.add('m', new THREE.TorusGeometry(0.46, 0.19, 16, 40).rotateX(Math.PI / 2), 0, 0.08, 0, main);
  if (kind === 'reifen')
    for (let i = 0; i < 4; i++) b.add('m', new THREE.TorusGeometry(0.46, 0.193, 16, 10, 0.72).rotateX(Math.PI / 2), 0, 0.08, 0, '#d8392f', { ry: i * 1.571 }); // prettier-ignore
  if (kind === 'donut')
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4,
        t = ((i * 0.618) % 1) * 1.5 + 0.8,
        r = 0.46 + Math.cos(t) * 0.19;
      b.add('m', new THREE.CapsuleGeometry(0.011, 0.045, 3, 6).rotateX(1.5708), Math.cos(a) * r, 0.085 + Math.sin(t) * 0.19, Math.sin(a) * r, ['#ffe26a', '#6fd0ff', '#ffffff', '#8a5ae0'][i % 4], { ry: i * 1.3 }); // prettier-ignore
    }
  if (kind === 'flamingo') {
    const neck = new THREE.CatmullRomCurve3([V(0, 0.15, -0.5), V(0, 0.5, -0.74), V(0, 0.86, -0.6), V(0, 1.05, -0.62), V(0, 1.02, -0.82)]); // prettier-ignore
    b.add('m', new THREE.TubeGeometry(neck, 26, 0.095, 12), 0, 0, 0, main);
    b.add('m', new THREE.SphereGeometry(0.125, 16, 12), 0, 1.02, -0.82, main);
    b.add('m', new THREE.ConeGeometry(0.07, 0.24, 12).rotateX(-1.9), 0, 0.95, -0.99, '#f6efe4');
    b.add('m', new THREE.SphereGeometry(0.05, 10, 8), 0, 0.89, -1.08, '#23201f');
    for (const s of [-1, 1]) {
      b.add('m', new THREE.SphereGeometry(0.022, 8, 6), s * 0.115, 1.06, -0.86, '#151313');
      b.add('m', new THREE.SphereGeometry(1, 16, 10).scale(0.09, 0.2, 0.34), s * 0.62, 0.22, 0.08, '#ffa3c0', { rz: -s * 0.3 }); // prettier-ignore
    }
  }
  return b.build({ m: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2 }) }); // prettier-ignore
}

/**
 * Badegäste an einem heißen Tag.
 *   sit: [{ at: [x, z], to: [x, z] }] sitzen am Rand, schauen nach `to` und lassen die Füße ins Wasser hängen
 *   float: [{ at: [x, z], ring, drift }] treiben auf Schwimmringen, drift: wie weit sie um ihren Platz kreisen (Meter)
 * Der Ort braucht `place.waterY` und für `sit` `place.footing(x, z)` oder `ground`.
 */
export function createBathers({ sit = [], float = [], from = 0 }, { place }) {
  const object = new THREE.Group(),
    looks = castOf('baden', sit.length + float.length, { seed: from, extra: { fine: 0.8 } }),
    limbs = createLimbs(looks),
    fabric = peopleFabric(),
    hand = V(),
    pole = V(),
    foot = V();
  object.add(limbs.object);
  const people = [
    ...sit.map(({ at: [x, z], to }) => {
      const y = place.footing?.(x, z) ?? place.ground(x, z).y;
      return { x, z, y, drop: y - place.waterY, yaw: Math.atan2(-(to[0] - x), -(to[1] - z)) };
    }),
    ...float.map(({ at: [x, z], ring = 'reifen', drift = 1 }) => ({ x, z, y: place.waterY, ring: createRing(ring), drift, yaw: Math.random() * 6 })), // prettier-ignore
  ].map((o, i) => {
    const p = createPerson(looks[i], i, limbs, fabric, looks[i].long ? 0.94 : 1);
    object.add(p.object);
    if (o.ring) {
      object.add(o.ring);
      o.ring.traverse((m) => (m.castShadow = true));
      p.object.children[1].visible = false;
    } else {
      const shade = softShadow(0.55, 0.55);
      shade.position.set(o.x, o.y + 0.02, o.z);
      p.object.children[1].visible = false;
      object.add(shade);
    }
    return { ...p, ...o, i, look: 0, seed: i * 2.3 };
  });
  return {
    object,
    people,
    update(dt, time) {
      for (const p of people) {
        const t = time + p.seed,
          kick = [0, 1].map((s) => Math.sin(t * 2.1 + s * 2.6) * smooth(Math.sin(t * 0.33)));
        if (p.ring) {
          const a = t * 0.11,
            bob = Math.sin(t * 1.3) * 0.025;
          p.object.position.set(p.x + Math.cos(a) * p.drift, p.y + bob, p.z + Math.sin(a * 0.8) * p.drift);
          p.object.rotation.set(Math.sin(t * 1.1) * 0.03, p.yaw + Math.sin(t * 0.09) * 1.4, Math.cos(t * 0.9) * 0.03);
          p.ring.position.copy(p.object.position);
          p.ring.rotation.copy(p.object.rotation);
          // Im Ring zurückgelehnt, Beine über den Rand, eine Hand paddelt
          p.trunk.position.set(0, 0.08, 0.1);
          p.trunk.rotation.set(0.72, 0, 0.04 * Math.sin(t * 0.7));
          p.head.rotation.set(-0.35, 0.4 * Math.sin(t * 0.23), 0);
          p.ready();
          for (const s of [0, 1]) {
            const e = s ? 1 : -1;
            p.leg(s, foot.set(e * 0.17, 0.12 + 0.03 * kick[s], -0.88), pole.set(e * 0.25, 1, -0.2), {
              toe: -0.9,
              turn: 0.35,
            });
            const w = s ? 0.12 * Math.sin(t * 1.6) : 0.02 * Math.sin(t);
            p.arm(s, hand.set(e * 0.62, 0.16 - (s ? 0.14 : 0), 0.02 + w), pole.set(e, 0.4, 0.6));
          }
          continue;
        }
        p.object.position.set(p.x, p.y, p.z);
        p.object.rotation.y = p.yaw;
        p.trunk.position.set(0, 0.12, 0.05);
        p.trunk.rotation.set(0.22 + 0.02 * Math.sin(t * 1.4), 0.05 * Math.sin(t * 0.4), 0);
        // Blick zum Ball, wenn er vor ihnen ist, sonst in die Landschaft
        let see = 0.5 * Math.sin(t * 0.27);
        if (place.focus) {
          const a = Math.atan2(-(place.focus.x - p.x), -(place.focus.z - p.z)) - p.yaw,
            q = Math.atan2(Math.sin(a), Math.cos(a));
          if (Math.abs(q) < 1.7) see = clamp(q, -1.2, 1.2);
        }
        p.look = damp(p.look, see, 3, dt);
        p.head.rotation.set(-0.12, p.look, 0);
        p.ready();
        for (const s of [0, 1]) {
          const e = s ? 1 : -1;
          p.leg(s, foot.set(e * 0.12, Math.max(-0.3, -p.drop + 0.02), -0.44 - 0.1 * kick[s]), pole.set(e * 0.15, 0.8, -1), { toe: 0.5 }); // prettier-ignore
          p.arm(s, hand.set(e * 0.3, 0.05, 0.36), pole.set(e * 0.6, 0.2, 1));
        }
      }
      limbs.flush();
    },
  };
}
const smooth = (v) => clamp(0.5 + v);
