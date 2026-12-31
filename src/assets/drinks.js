import * as THREE from 'three';
import { Batch } from './street/batch.js';

const DRINKS = ['#ff7a1c', '#e8443a', '#f2c230'];

/** Bauchiges Glas mit Eiswürfel, Orangenscheibe und Halm. `fill(0..1)` stellt, wie voll es ist. */
export function createDrinks(count) {
  const wine = new THREE.LatheGeometry(
      [
        [0.036, 0],
        [0.036, 0.004],
        [0.006, 0.01],
        [0.005, 0.07],
        [0.03, 0.085],
        [0.046, 0.12],
        [0.044, 0.165],
        [0.037, 0.195],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      18,
    ),
    glass = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.32,
      roughness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    body = new THREE.CylinderGeometry(0.041, 0.022, 0.085, 16).translate(0, 0.0425, 0),
    garnish = new Batch();
  garnish.add('m', new THREE.CylinderGeometry(0.026, 0.026, 0.005, 14).rotateX(1.35), 0.034, 0.2, 0, '#ff9a2e');
  garnish.add('m', new THREE.CylinderGeometry(0.0035, 0.0035, 0.2, 6), -0.012, 0.18, 0, '#fdfaf0', { rz: 0.24 });
  const top = garnish.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) }).children[0];
  return Array.from({ length: count }, (_, i) => {
    const object = new THREE.Group(),
      color = DRINKS[i % DRINKS.length],
      juice = new THREE.Mesh(
        body,
        new THREE.MeshStandardMaterial({ color, roughness: 0.15, emissive: color, emissiveIntensity: 0.25 }),
      );
    juice.position.y = 0.085;
    object.add(juice, new THREE.Mesh(wine, glass), top.clone());
    return {
      object,
      fill: (v) => {
        juice.visible = v > 0.04;
        juice.scale.y = Math.max(0.04, v);
      },
    };
  });
}
