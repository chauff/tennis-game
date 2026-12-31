import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { rng } from '../../core/noise.js';

/** Angespültes, silbrig ausgeblichenes Holz: ein gebogener Stamm mit Aststümpfen. */
export function createDriftwood(shared, { length = 2.6, radius = 0.11, branches = 3, seed = 1 } = {}) {
  const g = new THREE.Group(),
    r = rng(seed),
    mat = surfaceMaterial(shared, {
      color: '#a59a8a',
      roughness: 0.95,
      key: 'driftwood',
      vertexPars: 'varying vec2 vM;',
      vertex: 'vM = uv;',
      pars: 'varying vec2 vM;',
      surface:
        'vec4 n = texture2D(uNoise, vec2(vM.y * 1.3, vM.x * .5)), f = texture2D(uNoise, vec2(vM.y * 4., vM.x * 1.2)); col *= .55 + .5 * n.r + .35 * f.g; col *= 1. - .55 * smoothstep(.62, .74, f.r); bump = f.g * .012;',
    });
  const stem = (from, dir, l, w, bend) => {
    const side = new THREE.Vector3(-dir.z, 0.15, dir.x),
      pts = [0, 0.3, 0.65, 1].map((t) =>
        from
          .clone()
          .addScaledVector(dir, l * t)
          .addScaledVector(side, bend * Math.sin(t * 2.6) * l),
      ),
      c = new THREE.CatmullRomCurve3(pts),
      N = 18,
      M = 10,
      t = new THREE.TubeGeometry(c, N, 1, M),
      p = t.attributes.position,
      o = new THREE.Vector3(),
      v = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      const s = i / N,
        R = w * (1 - 0.6 * s) * (i === 0 || i === N ? 0.25 : 1) * (1 + 0.14 * Math.sin(i * 1.9 + seed));
      c.getPointAt(s, o);
      for (let j = 0; j <= M; j++) {
        const k = i * (M + 1) + j;
        v.fromBufferAttribute(p, k)
          .sub(o)
          .multiplyScalar(R * (1 + 0.1 * Math.sin(j * 1.88)))
          .add(o);
        p.setXYZ(k, v.x, v.y, v.z);
      }
    }
    t.computeVertexNormals();
    const m = new THREE.Mesh(t, mat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return c;
  };
  const main = stem(
    new THREE.Vector3(-length / 2, radius * 0.7, 0),
    new THREE.Vector3(1, 0.02, 0),
    length,
    radius,
    0.09,
  );
  for (let i = 0; i < branches; i++) {
    const t = 0.3 + (i / branches) * 0.6,
      a = r() * 1.2 - 0.6;
    stem(
      main.getPointAt(t),
      new THREE.Vector3(0.55, 0.35 + r() * 0.5, (i % 2 ? 1 : -1) * (0.7 + a * 0.3)).normalize(),
      length * (0.16 + r() * 0.16),
      radius * 0.42,
      0.12,
    );
  }
  return g;
}

/** Muscheln: gewölbte, gerippte Schalen. `places`: [x, y, z, Größe]. */
export function createShells(places) {
  const g = new THREE.SphereGeometry(1, 18, 6, 0, 6.2832, 0, 1.57),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      a = Math.atan2(x, z + 0.9),
      k = 1 + 0.06 * Math.sin(a * 26);
    p.setXYZ(i, x * (0.72 + 0.4 * z * 0.5) * k, p.getY(i) * 0.42 * k, z * k);
  }
  g.computeVertexNormals();
  const m = new THREE.InstancedMesh(
      g,
      new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide }),
      places.length,
    ),
    o = new THREE.Object3D(),
    c = new THREE.Color(),
    tones = ['#efe6d6', '#d9b9a0', '#8e8b95', '#e8d2b2', '#5a5a66', '#f6f2ea'];
  places.forEach(([x, y, z, s], i) => {
    o.position.set(x, y, z);
    o.rotation.set((i % 5 ? 0.12 : Math.PI) * 1, i * 2.4, 0.1);
    o.scale.setScalar(s);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.set(tones[i % tones.length]));
  });
  m.castShadow = m.receiveShadow = true;
  return m;
}
