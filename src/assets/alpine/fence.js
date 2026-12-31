import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { rng } from '../../core/noise.js';
import { Batch } from '../street/batch.js';

/** Weidezaun aus gespaltenen Stangen, Pfosten alle 2,6 m, silbrig verwittert. `lines`: Züge aus [x, z], `height(x, z)`: Höhe des Bodens. */
export function createRailFence(shared, lines, height, { gap = 2.6, tall = 1.05, color = '#8f877a' } = {}) {
  const b = new Batch(),
    r = rng(6),
    tone = () => new THREE.Color(color).multiplyScalar(0.75 + r() * 0.45),
    a = new THREE.Vector3(),
    c = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    q = new THREE.Quaternion(),
    e = new THREE.Euler();
  const rail = (p0, p1, r0, r1) => {
    c.subVectors(p1, p0);
    const l = c.length();
    e.setFromQuaternion(q.setFromUnitVectors(up, c.normalize()));
    const g = new THREE.CylinderGeometry(r1, r0, l, 7, 3).translate(0, l / 2, 0),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (0.85 + 0.3 * Math.sin(p.getY(i) * 2 + r0 * 900)));
    b.at.makeRotationFromEuler(e).setPosition(p0);
    b.add('wood', g, 0, 0, 0, tone());
    b.at.identity();
  };
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      const [x0, z0] = line[i - 1],
        [x1, z1] = line[i],
        n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / gap));
      for (let k = 0; k <= n; k++) {
        const x = x0 + ((x1 - x0) * k) / n,
          z = z0 + ((z1 - z0) * k) / n,
          y = height(x, z),
          h = tall * (0.95 + r() * 0.15);
        a.set(x, y - 0.3, z);
        rail(a.clone(), new THREE.Vector3(x + (r() - 0.5) * 0.12, y + h, z + (r() - 0.5) * 0.12), 0.062, 0.05);
        if (k === n) continue;
        const X = x0 + ((x1 - x0) * (k + 1)) / n,
          Z = z0 + ((z1 - z0) * (k + 1)) / n,
          Y = height(X, Z),
          dx = ((X - x) / gap) * 0.22,
          dz = ((Z - z) / gap) * 0.22;
        for (const t of [0.4, 0.8])
          rail(
            new THREE.Vector3(x - dx, y + tall * t + (r() - 0.5) * 0.08, z - dz),
            new THREE.Vector3(X + dx, Y + tall * t + (r() - 0.5) * 0.08, Z + dz),
            0.042,
            0.034,
          );
      }
    }
  return b.build({
    wood: surfaceMaterial(shared, {
      vertexColors: true,
      roughness: 0.95,
      key: 'rail-fence',
      surface:
        'vec4 n = texture2D(uNoise, vec2((vWPos.x + vWPos.z) * .4, vWPos.y * 3.)); col *= .65 + .6 * n.r; col = mix(col, vec3(.16, .19, .08), smoothstep(.55, .75, n.g) * .4); bump = n.r * .006;',
    }),
  });
}
