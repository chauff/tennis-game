import * as THREE from 'three';

/** Strohhut, wird an den Kopf einer Figur aus `createPerson` gehängt. */
export const createStrawHat = (color) => {
  const g = new THREE.Group(),
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide }),
    brim = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 0.03, 22, 1, true), m),
    crown = new THREE.Mesh(new THREE.SphereGeometry(0.108, 18, 9, 0, 7, 0, 1.6), m);
  brim.position.y = 0.075;
  crown.position.y = 0.075;
  g.add(brim, crown);
  return g;
};
