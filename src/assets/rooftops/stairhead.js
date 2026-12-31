import * as THREE from 'three';
import { Batch } from '../street/batch.js';

/**
 * Häuschen über der Treppe zum Dach: verputzt, mit Zinkdach, Lampe und einer Tür nach links (-x). Wer hineingeht, ist hinter der Vorderwand verschwunden.
 *   at: [x, z] Mitte, half: halbe Maße [x, z], glow: Helligkeit der Lampe
 */
export function createStairhead({ at: [x, z], half: [X, Z] = [1.15, 1.2], high = 2.55, glow = 0.4 } = {}) {
  const b = new Batch(),
    wall = '#c9bca4',
    zinc = '#8d979c',
    door = 1.02,
    side = Z - door / 2;
  b.box('m', X * 2, high, 0.12, 0, high / 2, Z - 0.06, wall);
  b.box('m', X * 2, high, 0.12, 0, high / 2, -Z + 0.06, wall);
  b.box('m', 0.12, high, Z * 2, X - 0.06, high / 2, 0, wall);
  for (const q of [-1, 1]) b.box('m', 0.12, high, side, -X + 0.06, high / 2, q * (Z - side / 2), wall);
  b.box('m', 0.12, high - 2.12, door, -X + 0.06, (high + 2.12) / 2, 0, wall);
  b.box('m', 0.02, 2.1, door, -X + 0.5, 1.05, 0, '#17130f');
  // Türrahmen und offener Türflügel
  for (const q of [-1, 1]) b.box('m', 0.17, 2.16, 0.08, -X + 0.05, 1.08, q * (door / 2 + 0.03), '#2f4f5c');
  b.box('m', 0.17, 0.09, door + 0.14, -X + 0.05, 2.16, 0, '#2f4f5c');
  b.box('m', door * 0.94, 2.06, 0.05, -X - door * 0.4, 1.05, -door / 2 - 0.06, '#3a6170', { ry: 0.35 });
  // Dach mit Stehfalzen und Überstand
  b.box('m', X * 2 + 0.34, 0.09, Z * 2 + 0.34, 0, high + 0.12, 0, zinc, { rz: 0.07 });
  for (let i = 0; i < 5; i++) b.box('m', X * 2 + 0.34, 0.05, 0.03, 0, high + 0.18, (i / 4 - 0.5) * 2 * Z, '#a3acb0', { rz: 0.07 }); // prettier-ignore
  b.add('m', new THREE.CylinderGeometry(0.05, 0.05, high, 10), X + 0.05, high / 2, Z - 0.1, zinc);
  // Rankgitter mit Hausnummer an der Vorderwand
  for (let i = 0; i < 5; i++) b.box('m', 0.022, 1.7, 0.022, -0.62 + i * 0.31, 1.15, Z + 0.03, '#5a6a58');
  for (let i = 0; i < 5; i++) b.box('m', 1.3, 0.022, 0.022, 0, 0.42 + i * 0.36, Z + 0.045, '#5a6a58');
  const object = b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }) }),
    lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 14, 10),
      new THREE.MeshStandardMaterial({ color: '#fff1d6', emissive: '#ffc878', emissiveIntensity: glow * 3 }),
    );
  lamp.position.set(-X - 0.12, 2.36, 0.62);
  object.add(lamp);
  object.position.set(x, 0, z);
  object.traverse((o) => (o.castShadow = o.receiveShadow = o !== lamp));
  return object;
}
