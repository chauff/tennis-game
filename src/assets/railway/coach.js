import { roomBox } from '../interiors.js';
import * as THREE from 'three';
import { Batch } from '../street/batch.js';
import { LIVERY } from './materials.js';

const L = LIVERY;
/** Runde Tonne als Dach, `w` breit, `d` lang. */
const roof = (w, d) =>
  new THREE.CylinderGeometry(w * 0.72, w * 0.72, d, 20, 1, false, -0.8, 1.6).rotateX(-Math.PI / 2).rotateY(Math.PI);

/** Blauer Schlafwagen mit Messingzierrat und beleuchteten Fenstern, 20 m lang, Vorderkante bei z = 0, sonst wie `addLocomotive`. */
export function addCoach(b, at = [0, 0, 0], { windows = 9, cream = false } = {}) {
  b.at.makeTranslation(...at);
  const D = 20,
    w = 2.95;
  b.box('lack', w, 1.2, D, 0, 1.75, -D / 2, L.blue);
  b.box('lack', w - 0.02, 1.25, D, 0, 2.95, -D / 2, cream ? L.cream : L.blue);
  b.box('messing', w + 0.04, 0.05, D, 0, 2.3, -D / 2, L.gold);
  b.box('messing', w + 0.04, 0.05, D, 0, 1.25, -D / 2, L.gold);
  b.box('messing', w + 0.04, 0.09, D, 0, 3.6, -D / 2, L.gold);
  b.add('dach', roof(w, D), 0, 2.12, -D / 2, '#cfc6b2');
  for (let i = 0; i < 8; i++) b.box('eisen', 0.3, 0.16, 0.5, i % 2 ? 0.5 : -0.5, 4.2, -1.8 - i * 2.35, '#7c7567');
  b.box('eisen', 2.2, 0.8, D - 1, 0, 0.75, -D / 2, '#131417');
  for (const s of [-1, 1])
    for (let i = 0; i < windows; i++) {
      const z = -1.5 - (i + 0.5) * ((D - 3) / windows);
      b.box('messing', 0.04, 1.02, 1.32, s * (w / 2 + 0.005), 2.92, z, L.gold);
      roomBox(b, 'abteil', 0.05, 0.9, 1.2, s * (w / 2 + 0.01), 2.92, z);
      b.box('lack', 0.06, 0.24, 1.2, s * (w / 2 + 0.01), 3.24, z, '#7a1c2c');
    }
  for (const z of [-3.2, -16.8]) for (const s of [-1, 1]) for (const k of [-1.1, 1.1]) b.add('eisen', new THREE.CylinderGeometry(0.46, 0.46, 0.12, 24).rotateZ(Math.PI / 2), s * 0.78, 0.47, z + k, '#55575d'); // prettier-ignore
  b.at.identity();
  return D + 0.7;
}
