import * as THREE from 'three';
import { rng } from '../../core/noise.js';
import { createEmbers } from '../embers.js';
import { createGlow } from '../glow.js';
import { Batch } from '../street/batch.js';
import { createFlames } from '../torches.js';

/** Großes Mittsommerfeuer aus hoch aufgestellten Stämmen, es brennt den ganzen Abend. at: [x, y, z], tall: Höhe in Metern */
export function createPyre({ at: [x, y, z], tall = 6.5 }) {
  const object = new THREE.Group(),
    b = new Batch(),
    r = rng(8),
    up = new THREE.Vector3(0, 1, 0),
    d = new THREE.Vector3(),
    q = new THREE.Quaternion();
  for (let i = 0; i < 64; i++) {
    const a = r() * 6.283,
      foot = tall * (0.2 + 0.14 * r()),
      long = tall * (0.8 + 0.3 * r());
    d.set(-Math.cos(a) * foot * 0.92, long, -Math.sin(a) * foot * 0.92).normalize();
    b.add('w', new THREE.CylinderGeometry(0.07, 0.11, long, 6).applyQuaternion(q.setFromUnitVectors(up, d)), Math.cos(a) * foot * 0.54, long / 2 - 0.1, Math.sin(a) * foot * 0.54, ['#241812', '#3a271a', '#17100c', '#4a3120'][i % 4]); // prettier-ignore
  }
  const spots = Array.from({ length: 11 }, (_, i) => {
      const a = i * 2.4,
        l = i < 3 ? 0.25 : 0.24 * tall * (0.5 + 0.5 * r());
      return [Math.cos(a) * l, i < 3 ? tall * 0.3 * i : tall * 0.08 * r(), Math.sin(a) * l];
    }),
    flames = createFlames(spots, { size: [tall * 0.55, tall * 0.95], strength: 0.75 }),
    embers = createEmbers([[0, tall * 0.7, 0]], { per: 46, height: tall * 1.3, spread: tall * 0.2, size: 0.09, wind: 0.2 }), // prettier-ignore
    glow = createGlow([[0, tall * 0.5, 0]], { size: tall * 5, strength: 0.3, color: '#ff9a40' });
  object.position.set(x, y, z);
  object.add(b.build({ w: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#ff5a10', emissiveIntensity: 0.12 }) }), flames.object, embers.object, glow); // prettier-ignore
  return {
    object,
    update(_, t) {
      flames.update(t);
      embers.update(t);
    },
  };
}
