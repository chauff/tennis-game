import * as THREE from 'three';
import { surfaceMaterial } from '../core/materials.js';

/** Kleines Ruderboot, Bug bei -z. `oars`: Ruder liegen im Boot. */
export function createRowboat(shared, color, { oars = true } = {}) {
  const L = 22,
    C = 12,
    p = [],
    ix = [];
  for (let i = 0; i <= L; i++)
    for (let j = 0; j <= C; j++) {
      const t = i / L,
        a = (j / C) * 2 - 1,
        half = 0.72 * (1 - (Math.max(0, t - 0.35) / 0.65) ** 2.4) * (0.8 + 0.2 * Math.min(1, t * 3)) + 0.01;
      const y = -0.42 * (1 - Math.abs(a) ** 2.6) * (1 - 0.35 * t ** 3) + 0.2 + 0.22 * t ** 2.5;
      p.push(half * a * (0.86 + 0.14 * a * a), y, -(t - 0.45) * 3.7);
      if (i < L && j < C) {
        const q = i * (C + 1) + j;
        ix.push(q, q + C + 1, q + 1, q + 1, q + C + 1, q + C + 2);
      }
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  const hull = surfaceMaterial(shared, {
    color,
    roughness: 0.6,
    side: THREE.DoubleSide,
    key: 'boat',
    surface:
      'vec4 n = texture2D(uNoise, vWPos.zy * vec2(.3, 1.2)); if (gl_FrontFacing) col = vec3(.22,.14,.08) * (.6 + n.r); else col = mix(col, vec3(.3,.24,.17), smoothstep(.56,.62,n.r)); rough = .7;',
  });
  const wood = surfaceMaterial(shared, {
    color: '#6b4a2e',
    roughness: 0.8,
    key: 'boatwood',
    surface: 'col *= .5 + texture2D(uNoise, vWPos.xz * vec2(.4, 3.)).r;',
  });
  const g = new THREE.Group(),
    add = (gg, x, y, z) => {
      const m = new THREE.Mesh(gg, wood);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };
  const b = new THREE.Mesh(geo, hull);
  b.castShadow = b.receiveShadow = true;
  g.add(b);
  for (const [z, w] of [
    [1.05, 1.1],
    [0.1, 1.28],
    [-0.95, 1.0],
  ])
    add(new THREE.BoxGeometry(w, 0.035, 0.24), 0, 0.09, z);
  add(new THREE.BoxGeometry(1.14, 0.42, 0.04), 0, 0.0, 1.64);
  for (const s of oars ? [-1, 1] : []) {
    const o = add(new THREE.CylinderGeometry(0.02, 0.025, 2.3, 8).rotateX(Math.PI / 2), s * 0.25, 0.14, 0);
    o.rotation.y = s * 0.1;
    const q = add(new THREE.BoxGeometry(0.13, 0.02, 0.5), s * 0.37, 0.14, -1.25);
    q.rotation.y = s * 0.1;
  }
  return g;
}
