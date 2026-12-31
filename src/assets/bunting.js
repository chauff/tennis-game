import * as THREE from 'three';

/** Wimpelkette zwischen zwei Punkten. from/to: [x, y, z], sag: Durchhang in Metern, wind: Stärke des Flatterns. */
export function createBunting({ from, to, sag = 1, count = 30, colors, size = 1, cord = '#4a2436', wind = 1 }) {
  const object = new THREE.Group(),
    a = new THREE.Vector3(...from),
    b = new THREE.Vector3(...to),
    at = (t, out = new THREE.Vector3()) => {
      out.lerpVectors(a, b, t);
      out.y -= sag * 4 * t * (1 - t);
      return out;
    },
    turn = Math.atan2(-(b.z - a.z), b.x - a.x);
  object.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => at(i / 23))),
        48,
        0.012,
        5,
      ),
      new THREE.MeshStandardMaterial({ color: cord, roughness: 0.95 }),
    ),
  );
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.17, 0, 0, 0.17, 0, 0, 0, -0.42, 0], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  geo.setIndex([0, 2, 1]);
  const flags = new THREE.InstancedMesh(
      geo,
      new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95 }),
      count,
    ),
    o = new THREE.Object3D(),
    c = new THREE.Color();
  flags.castShadow = flags.receiveShadow = true;
  flags.frustumCulled = false;
  for (let i = 0; i < count; i++) flags.setColorAt(i, c.set(colors[i % colors.length]));
  object.add(flags);
  o.rotation.order = 'YXZ';
  o.scale.setScalar(size);
  const update = (t) => {
    for (let i = 0; i < count; i++) {
      at((i + 0.5) / count, o.position);
      o.rotation.set(0.28 * wind * Math.sin(t * 1.7 + i * 0.6), turn, 0.05 * wind * Math.sin(t * 2.3 + i));
      o.updateMatrix();
      flags.setMatrixAt(i, o.matrix);
    }
    flags.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { object, update };
}
