import * as THREE from 'three';

/** Glühwürmchen, die in `areas` ([x, y, z, Radius]) langsam umherschweben und aufleuchten. */
export function createFireflies({ areas = [[0, 1, 0, 8]], count = 26, color = '#d8ff6a', size = 0.045 } = {}) {
  const m = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 8, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2) }),
      count,
    ),
    o = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    bugs = Array.from({ length: count }, (_, i) => {
      const [x, y, z, r] = areas[i % areas.length],
        a = Math.random() * 6.28,
        q = Math.sqrt(Math.random()) * r;
      return {
        x: x + Math.cos(a) * q,
        y: y + Math.random() * 1.4,
        z: z + Math.sin(a) * q,
        k: Math.random() * 20,
        f: 0.5 + Math.random() * 0.7,
      };
    });
  m.frustumCulled = false;
  return {
    object: m,
    update(dt, t) {
      bugs.forEach((b, i) => {
        const s = size * Math.max(0, Math.sin(t * b.f * 1.7 + b.k)) ** 3;
        p.set(
          b.x + Math.sin(t * b.f * 0.6 + b.k) * 0.9,
          b.y + Math.sin(t * b.f + b.k * 2) * 0.35,
          b.z + Math.cos(t * b.f * 0.5 + b.k) * 0.9,
        );
        m.setMatrixAt(i, o.makeScale(s, s, s).setPosition(p));
      });
      m.instanceMatrix.needsUpdate = true;
    },
  };
}
