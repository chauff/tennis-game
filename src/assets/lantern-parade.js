import * as THREE from 'three';
import { clamp, damp, lerp } from '../core/noise.js';
import { quality } from '../core/quality.js';
import { V, span } from './animal.js';
import { createGlow, createPools } from './glow.js';
import { ribs } from './lampions.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { castOf } from './wardrobe.js';

/** Meter, die ein Doppelschritt einer erwachsenen Figur schafft. */
const STRIDE = 1.3,
  COLORS = ['#ffb84d', '#ff7a4a', '#ffe08a', '#ff5f7a', '#8fd0ff', '#a6e07a', '#ffc95e', '#d79bff'];

/** Umriss aus Punkten als flache Laterne, `d` tief. */
const flat = (shape, d) =>
  new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -d / 2); // prettier-ignore
function star() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2,
      r = i % 2 ? 0.075 : 0.17;
    s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r);
  }
  return flat(s, 0.05);
}
function moon() {
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.16, 0.6, 2 * Math.PI - 0.6, false);
  s.absarc(0.075, 0, 0.108, 2 * Math.PI - 0.98, 0.98, true);
  return flat(s, 0.05);
}
/** Sonne (rund und gerippt), Zylinder aus Papier, Stern und Mond. */
const KINDS = [
  () => new THREE.SphereGeometry(0.14, 18, 12),
  () => new THREE.CylinderGeometry(0.1, 0.1, 0.24, 16),
  star,
  moon,
];

/**
 * Laternenumzug: Kinder in Mänteln und Mützen ziehen in einem steten Strom vorbei, jedes trägt eine leuchtende Papierlaterne am Stock, dazwischen gehen Eltern.
 *   path: geschlossener Rundweg [[x, z], …], seine Enden liegen außerhalb des Bilds oder hinter etwas, count: Leute auf dem ganzen Weg, speed: Meter pro Sekunde
 *   every: jede wievielte Figur erwachsen ist und keine Laterne trägt, floor(x, z): Höhe des Bodens, sonst `place.ground`
 */
export function createLanternParade(
  { path, count = 40, speed = 0.85, every = 6, wear = { small: 'kinder', grown: 'winter' } },
  { place },
) {
  const n = Math.round(count * (0.5 + 0.5 * quality.scatter)),
    object = new THREE.Group(),
    kid = (i) => i % every !== every - 1,
    small = castOf(wear.small, n, { seed: 2, extra: { fine: 0.5 } }),
    looks = castOf(wear.grown, n, { seed: 6, extra: { fine: 0.5 } }).map((o, i) => (kid(i) ? small[i] : o)),
    limbs = createLimbs(looks, { fine: 0.5 }),
    fabric = peopleFabric(),
    way = path.map(([x, z]) => V(x, 0, z)),
    legs = way.map((p, i) => p.distanceTo(way[(i + 1) % way.length])),
    long = legs.reduce((a, b) => a + b, 0),
    /** Punkt nach `s` Metern auf dem Rundweg. */
    along = (s, o) => {
      s = ((s % long) + long) % long;
      let k = 0;
      while (s > legs[k]) s -= legs[k++];
      return o.lerpVectors(way[k], way[(k + 1) % way.length], s / legs[k]);
    },
    hand = V(),
    pole = V(),
    tip = V(),
    ahead = V(),
    here = V(),
    m = new THREE.Matrix4(),
    q = new THREE.Object3D(),
    c = new THREE.Color();
  // Der Schein der eigenen Laterne liegt auf Gesichtern und Mänteln
  fabric.emissive = new THREE.Color('#3a1c08');
  fabric.emissiveIntensity = 0.35;
  object.add(limbs.object);
  const people = looks.map((look, i) => {
      const small = kid(i),
        p = createPerson(look, i, limbs, fabric, small ? 0.6 + ((i * 0.37) % 1) * 0.2 : 1);
      object.add(p.object);
      p.object.traverse((o) => (o.castShadow = false));
      return { ...p, small, s: ((i + ((i * 0.618) % 1) * 0.7) / n) * long, side: (((i * 0.7) % 1) - 0.5) * 0.62, phase: (i * 0.41) % 1, yaw: null, y: null, seed: i * 1.7, lamp: -1 }; // prettier-ignore
    }),
    bearers = people.filter((p) => p.small),
    map = ribs(),
    shells = KINDS.map((make, k) => {
      const own = bearers.filter((_, i) => i % KINDS.length === k),
        mesh = new THREE.InstancedMesh(make(), new THREE.MeshBasicMaterial({ map: k < 2 ? map : null }), own.length);
      own.forEach((p, i) => {
        Object.assign(p, { kind: k, lamp: i });
        mesh.setColorAt(i, c.set(COLORS[(i * 3 + k * 2) % COLORS.length]).multiplyScalar(k < 2 ? 1.5 : 1.15));
      });
      mesh.frustumCulled = false;
      object.add(mesh);
      return mesh;
    }),
    sticks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.009, 0.011, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#8a6a42', roughness: 0.8 }), bearers.length * 2), // prettier-ignore
    glow = createGlow(
      bearers.map(() => [0, -50, 0]),
      { color: '#ff9f45', size: 1.7, strength: 0.42 },
    ),
    pools = createPools(bearers.length),
    halos = glow.geometry?.attributes.position;
  sticks.frustumCulled = false;
  object.add(sticks, glow, pools);

  return {
    object,
    people,
    update(dt, time) {
      let b = 0;
      for (const p of people) {
        p.s += speed * dt;
        along(p.s, here);
        along(p.s + 0.7, ahead);
        const yaw = Math.atan2(here.x - ahead.x, here.z - ahead.z);
        p.yaw ??= yaw;
        p.yaw += Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)) * clamp(dt * 3.5);
        const x = here.x + Math.cos(p.yaw) * p.side,
          z = here.z - Math.sin(p.yaw) * p.side,
          y = place.ground(clamp(x, -5.6, 5.6), z).y,
          scale = p.object.scale.y;
        p.y = p.y == null || Math.abs(y - p.y) > 1 ? (y > 1 ? 0 : y) : damp(p.y, y, 9, dt);
        p.object.position.set(x, p.y, z);
        p.object.rotation.y = p.yaw;
        p.phase += (speed * dt) / (STRIDE * scale);
        const swing = p.walk(p.phase, 0.85);
        p.head.rotation.set(0.05 + 0.04 * Math.sin(time * 0.9 + p.seed), 0.45 * Math.sin(time * 0.35 + p.seed), 0);
        p.arm(0, p.hanging(0, swing[0], hand, 0.8), pole.set(-0.2, -0.2, 1));
        if (!p.small) {
          p.arm(1, p.hanging(1, swing[1], hand, 0.8), pole.set(0.2, -0.2, 1));
          continue;
        }
        // Rechte Hand mit Stock nach vorn oben, daran pendelt die Laterne
        const bob = Math.sin(p.phase * Math.PI * 4);
        p.arm(1, hand.set(0.17, 1.02 + 0.015 * bob, -0.33), pole.set(0.5, -1, 0.3));
        hand.applyMatrix4(p.object.matrix);
        tip.set(0.13, 1.36 + 0.03 * bob, -0.86).applyMatrix4(p.object.matrix);
        span(q, hand, tip);
        q.updateMatrix();
        sticks.setMatrixAt(b * 2, m.makeScale(1, 1, 1).multiplyMatrices(q.matrix, m));
        const sway = 0.16 * Math.sin(time * 2.3 + p.seed) + 0.1 * bob,
          drop = 0.26;
        here.set(tip.x + Math.sin(sway) * drop, tip.y - Math.cos(sway) * drop, tip.z);
        span(q, here, tip);
        q.updateMatrix();
        sticks.setMatrixAt(b * 2 + 1, q.matrix);
        q.position.copy(here);
        q.rotation.set(0, p.yaw + 0.5 * Math.sin(time * 0.8 + p.seed), sway);
        q.scale.setScalar(1);
        q.updateMatrix();
        shells[p.kind].setMatrixAt(p.lamp, q.matrix);
        halos?.setXYZ(b, here.x, here.y, here.z);
        pools.setMatrixAt(b, m.makeTranslation(here.x, p.y + 0.015, here.z));
        b++;
      }
      limbs.flush();
      for (const s of [...shells, sticks, pools]) s.instanceMatrix.needsUpdate = true;
      if (halos) halos.needsUpdate = true;
    },
  };
}
