import * as THREE from 'three';
import { clamp } from './noise.js';

const IN = [
    [0.59719, 0.35458, 0.04823],
    [0.076, 0.90834, 0.01566],
    [0.0284, 0.13383, 0.83777],
  ],
  OUT = [
    [1.60475, -0.53108, -0.07367],
    [-0.10208, 1.10813, -0.00605],
    [-0.00327, -0.07276, 1.07602],
  ];
/** Helligkeit sieht das Auge vor allem in Grün und Rot. */
const WEIGHT = [1, 1.6, 0.1];
const times = (m, v) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
/** ACES wie in three.js, linear nach linear. */
export const aces = (c, exposure) =>
  times(
    OUT,
    times(
      IN,
      c.map((v) => (v * exposure) / 0.6),
    ).map((v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081)),
  );

/**
 * Farbe, die nach der Belichtung genau wie `color` auf dem Bildschirm ankommt, statt auszubleichen. Für Zeichen, die überall auffallen müssen.
 * Was der Film nicht so satt zeigen kann, kommt so nah wie möglich heran.
 */
export function displayColor(color, exposure = 1, out = new THREE.Color()) {
  const want = out.set(color).toArray(),
    seen = (v) => Math.cbrt(Math.max(v, 0));
  let best = null,
    least = Infinity;
  // Sehr helle Farben werden blass, bevor sie hell genug sind. Etwas dunkler bleiben sie satt, darum mehrere Helligkeiten vergleichen
  for (let light = 1; light > 0.45; light -= 0.05) {
    const c = want.map((v) => Math.max(v * light, 0.002));
    for (let i = 0; i < 40; i++) {
      const got = aces(c, exposure);
      for (let j = 0; j < 3; j++)
        c[j] = clamp(c[j] * clamp((want[j] * light) / Math.max(got[j], 1e-3), 0.6, 1.6), 1e-4, 12);
    }
    const got = aces(c, exposure),
      off = want.reduce((sum, w, j) => sum + (seen(w) - seen(got[j])) ** 2 * WEIGHT[j], 0);
    if (off < least) [least, best] = [off, c];
  }
  return out.setRGB(...best, THREE.LinearSRGBColorSpace);
}
