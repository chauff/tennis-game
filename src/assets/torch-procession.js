import * as THREE from 'three';
import { quality } from '../core/quality.js';
import { V, span } from './animal.js';
import { createGlow, createPools } from './glow.js';
import { createDrum, createHelmet, createSash, createVexillum, createWreath } from './roman.js';
import { createFlames, flicker } from './torches.js';
import { createTroops } from './troops.js';

const SKIN = ['#e0b08c', '#c08a62', '#d9a27c', '#a8714e'],
  HAIR = ['#2a1c14', '#5a3a22', '#8d8a84', '#1c1512', '#7a4a26'],
  SASHES = ['#8c1f26', '#6a2c5a', '#8c1f26', '#2c4a6a'];
const soldier = (i) => ({ top: '#8f1d1a', skirt: '#8f1d1a', shoes: '#4a2c18', hair: HAIR[i % 5], skin: SKIN[i % 4], sleeve: 'short' }), // prettier-ignore
  citizen = (i) => {
    const cloth = ['#efe6d2', '#e2d6bc', '#f2ece0'][i % 3];
    return { top: cloth, gown: cloth, shoes: '#5a3a26', hair: HAIR[(i * 3) % 5], skin: SKIN[(i * 7) % 4], long: i % 3 === 1, sleeve: 'short' }; // prettier-ignore
  };

/**
 * Fackelumzug im alten Rom: vorn das Feldzeichen, ein Trommler und Legionäre mit Helm, dahinter Bürger in der Toga, alle mit Fackeln.
 *   path, from: siehe troops.js, count: Fackelträger je Zug, trains: Zahl der Züge auf dem Weg, near: so nah hört man die Trommel gut
 */
export function createTorchProcession(
  { path, from, count = 18, trains = 2, speed = 0.95, near = 34 },
  { place, sound },
) {
  const object = new THREE.Group(),
    size = Math.round(count * (0.6 + 0.4 * quality.scatter)),
    guards = 6,
    train = (g) => [
      { look: soldier(g), side: 0, back: 0, role: 'standard' },
      { look: soldier(g + 2), side: 0, back: 1.4, role: 'drum' },
      ...Array.from({ length: size }, (_, i) => ({
        look: i < guards ? soldier(i + g * 3) : citizen(i + g * 5),
        side: i % 2 ? 0.44 : -0.44,
        back: 2.8 + (i >> 1) * 1.15 + (i < guards ? 0 : 0.7 + 0.14 * Math.sin(i * 5.3 + g)),
        scale: 0.96 + ((i * 0.37) % 1) * 0.08,
        torch: g * size + i,
      })),
    ],
    n = size * trains,
    hand = V(),
    pole = V(),
    tip = V(),
    q = new THREE.Object3D(),
    m = new THREE.Matrix4(),
    none = Array.from({ length: n }, (_, i) => [i * 1.3, -50, i * 0.7]),
    sticks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.034, 0.016, 1, 7).translate(0, 0.5, 0),
      new THREE.MeshStandardMaterial({ color: '#4a3320', roughness: 0.9 }),
      n,
    ),
    flames = createFlames(none, { size: [0.3, 0.56], strength: 1.1 }),
    glow = createGlow(none, { color: '#ff9a3f', size: 2.4, strength: 0.5 }),
    pools = createPools(n, 3.4),
    fire = flames.object.geometry.attributes.spot,
    halos = glow.geometry?.attributes.position;
  sticks.frustumCulled = false;
  object.add(sticks, flames.object, glow, pools);

  function pose(p, t, dt, time) {
    p.head.rotation.set(0.02, 0.35 * Math.sin(time * 0.4 + p.seed), 0);
    if (p.role === 'standard') {
      // Beide Hände an der Stange, sie wiegt sich im Schritt
      const sway = 0.03 * Math.sin(p.phase * Math.PI * 4);
      p.pole.position.set(0.05, 1.12, -0.3).applyMatrix4(p.object.matrix);
      p.pole.rotation.set(-0.08, p.yaw, sway, 'YXZ');
      p.arm(1, hand.set(0.06, 1.2, -0.29), pole.set(0.8, -1, 0.2));
      p.arm(0, hand.set(0.03, 0.92, -0.28), pole.set(-0.8, -1, 0.2));
      return;
    }
    if (p.role === 'drum') {
      const beat = (time - (t.drum ?? 0)) / 0.55;
      for (const s of [0, 1]) {
        const hit = Math.max(0, Math.cos((beat + s) * Math.PI)) ** 3;
        p.arm(s, hand.set((s ? 1 : -1) * 0.13, 1.4 - 0.13 * hit, -0.34), pole.set((s ? 1 : -1) * 0.9, -0.6, 0.3));
      }
      return;
    }
    p.arm(0, p.hanging(0, p.swing[0], hand, 0.8), pole.set(-0.2, -0.1, 1));
    const bob = Math.sin(p.phase * Math.PI * 4);
    p.arm(1, hand.set(0.27, 1.3 + 0.015 * bob, -0.34), pole.set(0.7, -1, 0.3));
    hand.y -= 0.24;
    tip.set(hand.x + 0.03, hand.y + 0.78, hand.z - 0.13).applyMatrix4(p.object.matrix);
    hand.applyMatrix4(p.object.matrix);
    span(q, hand, tip);
    q.updateMatrix();
    sticks.setMatrixAt(p.torch, q.matrix);
    fire.setXYZ(p.torch, tip.x, tip.y - 0.05, tip.z);
    halos?.setXYZ(p.torch, tip.x, tip.y + 0.17, tip.z);
    pools.setMatrixAt(p.torch, m.makeTranslation(tip.x, p.y + 0.02, tip.z));
  }

  const crowd = createTroops(
    { path, troops: Array.from({ length: trains }, (_, g) => train(g)), from, speed, gap: 14, pose },
    { place },
  );
  object.add(crowd.object);
  // Der Schein der Fackeln liegt auf Gesichtern und Tüchern
  crowd.fabric.emissive = new THREE.Color('#4a2208');
  crowd.fabric.emissiveIntensity = 0.45;
  crowd.object.traverse((o) => (o.castShadow = false));
  const lights = [];
  for (const t of crowd.all) {
    for (const p of t.people) {
      if (p.look.gown) {
        p.trunk.add(createSash(SASHES[p.id % 4]));
        if (p.id % 2) p.head.add(createWreath());
      } else p.head.add(createHelmet());
      if (p.role === 'standard') object.add((p.pole = createVexillum()));
      if (p.role === 'drum') p.trunk.add(createDrum());
    }
    if (quality.corners) {
      const l = new THREE.PointLight('#ff9d4d', 30, 13, 1.6);
      object.add(l);
      lights.push([l, t]);
    }
  }
  return {
    object,
    update(dt, time) {
      crowd.update(dt, time);
      flames.update(time);
      sticks.instanceMatrix.needsUpdate = pools.instanceMatrix.needsUpdate = fire.needsUpdate = true;
      if (halos) halos.needsUpdate = true;
      lights.forEach(([l, t], i) => {
        const p = t.people[(t.people.length / 2) | 0];
        l.position.set(p.x, 2.5, p.z);
        l.intensity = 30 * flicker(time, i);
      });
      for (const t of crowd.all) {
        if (time - (t.drum ?? -9) < 4.4) continue;
        t.drum = time;
        const { x, z } = t.people[1],
          d = Math.hypot(x, z - 6);
        if (d < near * 2) sound?.call('drums', { at: t.people[1].object.position, level: 0.42 * Math.min(1, near / (d + 8)) }); // prettier-ignore
      }
    },
  };
}
