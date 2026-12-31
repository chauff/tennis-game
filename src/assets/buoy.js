import * as THREE from 'three';

/** Runde Boje. Der Ort setzt Position und Schaukeln. */
export function createBuoy(color = '#d1501c', radius = 0.42) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius, 20, 14),
    new THREE.MeshStandardMaterial({ color, roughness: 0.45 }),
  );
}
