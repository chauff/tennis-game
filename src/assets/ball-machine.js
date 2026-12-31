import * as THREE from 'three';
import { surfaceMaterial } from '../core/materials.js';
import { YELLOW } from './ball-marker.js';
import { BALL_SIZE, ballTexture } from './tennis-ball.js';

/** Ballmaschine, wirft nach +z. `clean`: ohne Rost, wie frisch lackiert. */
export function createBallMachine(shared, color = '#2f5b4a', balls = YELLOW, { clean = false } = {}) {
  const g = new THREE.Group(),
    body = clean
      ? new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.15 })
      : surfaceMaterial(shared, {
          color,
          roughness: 0.5,
          metalness: 0.3,
          key: 'machine',
          surface:
            'vec4 n = texture2D(uNoise, vWPos.xy * .9 + vWPos.z); col = mix(col, vec3(.24,.10,.05), smoothstep(.56,.64,n.r)); rough = mix(.45,.9,n.r);',
        }),
    dark = new THREE.MeshStandardMaterial({ color: '#17191a', roughness: 0.6 });
  const add = (geo, m, x, y, z) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    g.add(o);
    return o;
  };
  add(new THREE.BoxGeometry(0.62, 0.55, 0.6), body, 0, 0.45, 0);
  add(new THREE.CylinderGeometry(0.42, 0.24, 0.38, 4, 1, true).rotateY(Math.PI / 4), body, 0, 0.91, 0).material.side =
    THREE.DoubleSide;
  for (const s of [-1, 1])
    add(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 22).rotateZ(Math.PI / 2), dark, s * 0.34, 0.13, 0.1);
  const barrel = add(
    new THREE.CylinderGeometry(0.075, 0.09, 0.42, 18, 1, true).rotateX(Math.PI / 2),
    dark,
    0,
    0.62,
    0.42,
  );
  barrel.rotation.x = -0.25;
  dark.side = THREE.DoubleSide;
  // Die Bälle im Trichter sind ein einziges Netz, das spart bei mehreren Maschinen viele Zeichenaufrufe
  const heap = new THREE.InstancedMesh(
      new THREE.SphereGeometry(BALL_SIZE, 12, 9),
      new THREE.MeshStandardMaterial({ map: ballTexture(balls), roughness: 0.95 }),
      26,
    ),
    one = new THREE.Object3D();
  for (let i = 0; i < heap.count; i++) {
    one.position.set((((i * 37) % 11) / 11 - 0.5) * 0.42, 1.02 + (i % 4) * 0.02, (((i * 53) % 13) / 13 - 0.5) * 0.42);
    one.rotation.set(i * 1.7, 0, i * 2.3);
    one.updateMatrix();
    heap.setMatrixAt(i, one.matrix);
  }
  heap.castShadow = heap.receiveShadow = true;
  g.add(heap);
  return g;
}
