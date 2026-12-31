import * as THREE from 'three';

/**
 * Nachtfalter, die um Lampen taumeln. `lamps`: Lichter als [x, y, z], ohne Angabe die `lights` des Orts, `each`: Falter je Lampe, `reach`: wie weit sie ausschwärmen.
 */
export function createMoths({ lamps, each = 3, reach = 0.55, size = 0.03, color = '#c9a87c' }, { place }) {
  lamps ??= place.lights ?? [];
  const wing = new THREE.BufferGeometry();
  wing.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0, -0.5, 1, 0, -0.55, 0.75, 0, 0.35, 0, 0, 0.3], 3),
  );
  wing.setIndex([0, 1, 2, 0, 2, 3]);
  const n = lamps.length * each,
    mesh = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), n * 2),
    o = new THREE.Object3D(),
    list = Array.from({ length: n }, (_, i) => ({ at: lamps[i % lamps.length], k: Math.random() * 50, f: 0.8 + Math.random() * 0.7 })); // prettier-ignore
  o.rotation.order = 'YXZ';
  mesh.frustumCulled = false;
  return {
    object: mesh,
    update(dt, t) {
      list.forEach(({ at: [x, y, z], k, f }, i) => {
        const a = (t * 1.9 + Math.sin(t * 2.3 * f + k) * 1.3) * f + k,
          r = reach * (0.45 + 0.55 * Math.abs(Math.sin(t * 0.9 * f + k * 2)));
        o.position.set(x + Math.cos(a) * r, y + Math.sin(t * 3.1 * f + k) * reach * 0.45, z + Math.sin(a) * r);
        for (const s of [0, 1]) {
          o.rotation.set(0.3, -a, (s ? Math.PI : 0) + (s ? -1 : 1) * (0.15 + 0.95 * Math.sin(t * 46 * f + k)));
          o.scale.setScalar(size);
          o.updateMatrix();
          mesh.setMatrixAt(i * 2 + s, o.matrix);
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
