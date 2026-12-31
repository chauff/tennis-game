import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';
import { createBeam } from '../beam.js';
import { createGlow } from '../glow.js';
import { Batch } from '../street/batch.js';

/** Rumpf aus Spanten: vorn spitz und hoch, hinten rund. Länge 38 m, Bug bei +x. */
function hullGeometry() {
  const L = 28,
    C = 14,
    p = [],
    uv = [],
    ix = [];
  for (let i = 0; i <= L; i++)
    for (let j = 0; j <= C; j++) {
      const t = i / L,
        a = (j / C) * 2 - 1,
        wide = 3.9 * Math.min(1, (1 - t) ** 0.55 * 1.7) * Math.min(1, 0.55 + t * 5),
        deck = 4 + 2.2 * Math.max(0, t - 0.45) ** 2 * 4 + 0.7 * Math.max(0, 0.25 - t),
        k = Math.abs(a);
      p.push((t - 0.5) * 38 + k * t * t * 1.8, k ** 1.6 * (deck + 1.6) - 1.6, Math.sign(a) * wide * Math.min(1, k * 1.5) ** 0.7); // prettier-ignore
      uv.push(t, k ** 1.6);
      if (i < L && j < C) {
        const q = i * (C + 1) + j;
        ix.push(q, q + 1, q + C + 1, q + 1, q + C + 2, q + C + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/**
 * Rotes Feuerschiff mit kreisendem Leuchtfeuer, das in den Wellen rollt, wie es früher vor Skagen lag.
 * `text`: Name auf dem Rumpf, `waves`: wie stark es schaukelt, `bright`: Stärke des Lichts.
 */
export function createLightship({ text = 'SKAGENS REV', waves = 1, bright = 1, turn = 9 } = {}) {
  const object = new THREE.Group(),
    ship = new THREE.Group(),
    paint = canvasTexture(1024, 256, (g, r, w, h) => {
      g.fillStyle = '#b3211c';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#2a1512';
      g.fillRect(0, h * 0.8, w, h);
      g.fillStyle = '#f1ede2';
      g.fillRect(0, 0, w, 9);
      g.font = '700 82px "Barlow Semi Condensed", Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, w * 0.42, h * 0.37);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(70,25,12,${0.05 + r() * 0.12})`;
        g.fillRect(r() * w, r() * h * 0.7, 2 + r() * 5, 20 + r() * 70);
      }
    }),
    hull = new THREE.Mesh(
      hullGeometry(),
      new THREE.MeshStandardMaterial({ map: paint, roughness: 0.55, side: THREE.DoubleSide }),
    ),
    b = new Batch();
  b.box('m', 31, 0.3, 6.4, -2, 3.7, 0, '#8a7456');
  b.box('m', 11, 2.6, 4.6, -7, 5.1, 0, '#e9e4d6');
  b.box('m', 5, 2.4, 4, -8.5, 7.6, 0, '#e9e4d6');
  b.box('m', 5.6, 0.25, 4.6, -8.5, 8.9, 0, '#b3211c');
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) b.box('dark', 0.8, 0.8, 0.08, -11.4 + i * 2.1, 5.4, s * 2.32, '#1d2328');
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) b.box('lit', 1.1, 0.8, 0.08, -10 + i * 1.5, 7.9, s * 2.02, '#ffd896');
  b.add('m', new THREE.CylinderGeometry(0.9, 1, 3.4, 16), -3.6, 7.6, 0, '#d9a93a');
  b.add('m', new THREE.CylinderGeometry(0.92, 0.94, 0.8, 16), -3.6, 8.9, 0, '#26231f');
  // Mast mit Laterne, hinten ein zweiter
  b.add('m', new THREE.CylinderGeometry(0.42, 0.7, 16, 14), 3, 11.5, 0, '#b3211c');
  b.add('m', new THREE.CylinderGeometry(1.5, 1.2, 0.35, 16), 3, 18.9, 0, '#26231f');
  b.add('m', new THREE.CylinderGeometry(1.35, 1.35, 0.2, 16), 3, 21.5, 0, '#26231f');
  b.add('m', new THREE.ConeGeometry(1.4, 1.1, 16), 3, 22.1, 0, '#b3211c');
  for (let i = 0; i < 8; i++)
    b.box('m', 0.09, 2.5, 0.09, 3 + 1.2 * Math.cos(i * 0.785), 20.2, 1.2 * Math.sin(i * 0.785), '#26231f');
  b.add('m', new THREE.CylinderGeometry(0.14, 0.24, 11, 8), -14.5, 9, 0, '#e9e4d6');
  const plain = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, ...o });
  ship.add(
    hull,
    b.build(
      { m: plain(), dark: plain({ roughness: 0.2 }), lit: plain({ emissive: '#ffc070', emissiveIntensity: 2.4 }) },
      { shadow: false },
    ),
  );
  const head = new THREE.Group(),
    core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 1.7, 14),
      new THREE.MeshStandardMaterial({ color: '#fff2cf', emissive: '#ffe2a8', emissiveIntensity: 6 }),
    ),
    beams = [0, Math.PI].map((a) => {
      const q = createBeam({ length: 260, spread: 0.035, start: 0.7, color: '#ffeec4', strength: 0.9 * bright });
      q.object.rotation.y = a;
      head.add(q.object);
      return q;
    }),
    glow = createGlow([[0, 0, 0]], { color: '#ffe6b0', size: 30, strength: 0.5 * bright });
  head.position.set(3, 20.2, 0);
  head.add(core, glow);
  ship.add(head);
  object.add(ship);
  return {
    object,
    update(dt, time) {
      head.rotation.y += (dt * Math.PI * 2) / turn;
      for (const q of beams) q.update(dt);
      ship.position.y = -0.4 + Math.sin(time * 0.62) * 0.9 * waves;
      ship.rotation.set(Math.sin(time * 0.55 + 1) * 0.07 * waves, 0, Math.sin(time * 0.62 + 0.7) * 0.055 * waves);
    },
  };
}
