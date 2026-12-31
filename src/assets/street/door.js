import * as THREE from 'three';
import { smoothstep } from '../../core/noise.js';
import { Batch } from './batch.js';

const HEIGHT = 2.12;

/**
 * Ladentür, die nach außen aufschwingt: liegt genau vor der festen Tür der Ladenfront und ist nur zu sehen, solange sie benutzt wird.
 * `w`: Breite, `hinge`: Seite der Angeln (1 = rechts), `color`: Farbe des Türblatts. `open` 0..1 stellt sie.
 */
export function createShopDoor({ w = 1.15, hinge = 1, color = '#26231f' }) {
  const object = new THREE.Group(),
    inside = new THREE.Mesh(
      new THREE.PlaneGeometry(w, HEIGHT).translate(0, HEIGHT / 2 + 0.1, 0),
      new THREE.MeshBasicMaterial({ color: '#2b1c10' }),
    ),
    b = new Batch(),
    x = (-hinge * w) / 2,
    y = HEIGHT / 2;
  // Blatt mit Glasfenster, Angeln bei x = 0
  for (const [bw, bh, bx, by] of [
    [0.16, HEIGHT, x * 0.14, y],
    [0.16, HEIGHT, x * 1.86, y],
    [w, 0.16, x, HEIGHT - 0.08],
    [w, 0.8, x, 0.4],
  ])
    b.box('wood', bw, bh, 0.055, bx, by, 0, color);
  b.box('glass', w - 0.3, HEIGHT - 0.95, 0.015, x, 0.8 + (HEIGHT - 0.95) / 2, 0, '#8fa3a8');
  for (const s of [-1, 1]) b.box('brass', 0.04, 0.24, 0.06, x * 1.84, 1.05, s * 0.05, '#c79a45');
  const leaf = b.build({
    wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, transparent: true, opacity: 0.4 }),
    brass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.8 }),
  });
  leaf.position.set((hinge * w) / 2, 0.1, 0.03);
  object.add(inside, leaf);
  object.visible = false;
  return {
    object,
    set open(k) {
      object.visible = k > 0.01;
      leaf.rotation.y = hinge * 1.75 * smoothstep(0, 1, k);
    },
  };
}
