import * as THREE from 'three';
import { createGlow } from './glow.js';
import { Batch } from './street/batch.js';
import { createFlames } from './torches.js';

/**
 * Viele brennende Kerzen auf einmal. `points`: [x, y, z] am Fuß der Kerze, `h`: Höhe [min, max] in Metern, `flame`: [Breite, Höhe] der Flamme.
 */
export function createCandles(
  points,
  { h = [0.12, 0.26], r = 0.035, flame = [0.075, 0.17], glow = 0.9, strength = 0.42 } = {},
) {
  const object = new THREE.Group(),
    tall = points.map((_, i) => h[0] + (h[1] - h[0]) * ((i * 0.618) % 1)),
    wax = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(r, r * 1.08, 1, 10).translate(0, 0.5, 0),
      new THREE.MeshStandardMaterial({ color: '#f3e6c8', roughness: 0.55, emissive: '#ff9a3c', emissiveIntensity: 0.4 }), // prettier-ignore
      points.length,
    ),
    m = new THREE.Matrix4(),
    tips = points.map(([x, y, z], i) => [x, y + tall[i], z]);
  points.forEach(([x, y, z], i) => wax.setMatrixAt(i, m.makeScale(1, tall[i], 1).setPosition(x, y, z)));
  wax.frustumCulled = false;
  const flames = createFlames(tips, { size: flame, calm: 0.35 });
  object.add(
    wax,
    flames.object,
    createGlow(
      tips.map(([x, y, z]) => [x, y + flame[1] * 0.45, z]),
      { color: '#ffb060', size: glow, strength },
    ),
  );
  return { object, tips, update: flames.update };
}

/** Standleuchter aus Messing mit fünf Armen. `spots`: [x, y, z]. Liefert die Stellen, an denen Kerzen stehen. */
export function createCandelabra(spots, { h = 1.7, color = '#b98a3e' } = {}) {
  const b = new Batch(),
    cups = [];
  for (const [x, y, z] of spots) {
    b.add('m', new THREE.CylinderGeometry(0.05, 0.24, 0.12, 18), x, y + 0.06, z, color);
    b.add('m', new THREE.CylinderGeometry(0.022, 0.03, h, 12), x, y + h / 2, z, color);
    for (const k of [0.25, 0.55, 0.82]) b.add('m', new THREE.SphereGeometry(0.05, 14, 10), x, y + h * k, z, color);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.283 + z,
        r = i ? 0.3 : 0,
        top = h + (i ? 0.02 : 0.14),
        X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r;
      if (i) {
        const arm = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(x, y + h * 0.82, z),
          new THREE.Vector3(X, y + h * 0.72, Z),
          new THREE.Vector3(X, y + top, Z),
        );
        b.add('m', new THREE.TubeGeometry(arm, 10, 0.014, 6), 0, 0, 0, color);
      } else b.add('m', new THREE.CylinderGeometry(0.014, 0.02, 0.16, 8), x, y + h + 0.06, z, color);
      b.add('m', new THREE.CylinderGeometry(0.055, 0.03, 0.035, 14), X, y + top, Z, color);
      cups.push([X, y + top + 0.015, Z]);
    }
  }
  const object = b.build({
    m: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.3 }),
  });
  return { object, cups };
}
