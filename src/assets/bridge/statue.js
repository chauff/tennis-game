import * as THREE from 'three';
import { V, limbGeometry, span } from '../animal.js';

const add = (b, geo, m, x, y, z, color, turn) => b.add('statue', geo, x, y, z, color, turn);

/** Bausteine für Standbilder. Sie bauen mit dem Material `statue`. */

/** Faltenwurf aus Ringen [Höhe, Mitte x, Mitte z, halbe Breite, halbe Tiefe, Tiefe der Falten]. */
export function drapery(rings, { folds = 11, twist = 1.2, seg = 56, sub = 5 } = {}) {
  const p = [],
    ix = [],
    rows = (rings.length - 1) * sub;
  for (let i = 0; i <= rows; i++) {
    const t = i / sub,
      k = Math.min(rings.length - 2, Math.floor(t)),
      u = t - k,
      q = rings[k].map((v, j) => v + (rings[k + 1][j] - v) * (u * u * (3 - 2 * u)));
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2,
        w =
          1 +
          q[5] *
            (Math.sin(a * folds + q[0] * twist) * 0.6 + Math.sin(a * (folds * 0.5 + 0.5) - q[0] * 2.1) * 0.55) *
            Math.sin(((j / seg) * Math.PI) % Math.PI) ** 0.3;
      p.push(q[1] + Math.cos(a) * q[3] * w, q[0], q[2] + Math.sin(a) * q[4] * w);
      if (i < rows && j < seg) {
        const A = i * (seg + 1) + j;
        ix.push(A, A + seg + 1, A + 1, A + 1, A + seg + 1, A + seg + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
export const limb = (b, from, to, r0, r1, color) => {
  const m = new THREE.Object3D();
  span(m, V(...from), V(...to));
  m.updateMatrix();
  const L = m.scale.y;
  b.add('statue', limbGeometry(r0, r1, 1 / L).applyMatrix4(m.matrix), 0, 0, 0, color);
};
export const ball = (b, x, y, z, rx, ry, rz, color) =>
  b.add('statue', new THREE.SphereGeometry(1, 20, 14).scale(rx, ry, rz), x, y, z, color);

/** Kopf mit Lockenperücke oder Bart. */
export function head(b, x, y, z, k, color, { curls = true, beard = false } = {}) {
  ball(b, x, y, z, 0.105 * k, 0.15 * k, 0.125 * k, color);
  ball(b, x, y - 0.02 * k, z + 0.12 * k, 0.022 * k, 0.04 * k, 0.03 * k, color);
  ball(b, x, y + 0.045 * k, z + 0.095 * k, 0.075 * k, 0.018 * k, 0.03 * k, color);
  if (curls)
    for (let i = 0; i < 20; i++) {
      const a = Math.PI * (0.15 + 0.7 * ((i % 5) / 4)) + Math.PI,
        l = Math.floor(i / 5);
      ball(
        b,
        x + Math.cos(a) * 0.115 * k,
        y + (0.13 - l * 0.085) * k,
        z + Math.sin(a) * 0.11 * k,
        0.055 * k,
        0.055 * k,
        0.055 * k,
        color,
      );
    }
  if (beard)
    for (let i = 0; i < 7; i++)
      ball(
        b,
        x + (i - 3) * 0.03 * k,
        y - (0.15 + 0.05 * Math.cos(i - 3)) * k,
        z + 0.075 * k,
        0.03 * k,
        0.09 * k,
        0.045 * k,
        color,
      );
}

/** Liegende Flussfigur am Sockel. `side` -1 = links, 1 = rechts. */
function riverGod(b, x, y, z, side, color) {
  const s = side,
    at = (dx, dy, dz) => [x + s * dx, y + dy, z + dz];
  // Fels, auf dem sie lehnt
  ball(b, ...at(0.1, 0.18, -0.1), 0.95, 0.38, 0.5, color);
  ball(b, ...at(-0.45, 0.42, -0.15), 0.42, 0.42, 0.4, color);
  limb(b, at(0.0, 0.62, 0.05), at(-0.42, 1.2, 0), 0.23, 0.28, color);
  head(b, ...at(-0.47, 1.68, 0.05), 1.3, color, { beard: s < 0 });
  limb(b, at(-0.45, 1.36, 0), at(-0.46, 1.6, 0), 0.09, 0.08, color);
  limb(b, at(-0.7, 1.32, 0), at(-0.95, 0.95, 0.1), 0.1, 0.085, color);
  limb(b, at(-0.95, 0.95, 0.1), at(-0.7, 0.72, 0.4), 0.08, 0.06, color);
  limb(b, at(-0.18, 1.32, 0.08), at(0.12, 1, 0.3), 0.1, 0.085, color);
  limb(b, at(0.12, 1, 0.3), at(0.45, 1.02, 0.35), 0.08, 0.06, color);
  // Beine, eines angewinkelt, darüber ein Tuch
  limb(b, at(0.05, 0.55, 0.12), at(0.7, 0.72, 0.28), 0.18, 0.13, color);
  limb(b, at(0.7, 0.72, 0.28), at(1.2, 0.18, 0.3), 0.12, 0.07, color);
  limb(b, at(0.05, 0.52, -0.05), at(0.75, 0.42, 0), 0.18, 0.13, color);
  limb(b, at(0.75, 0.42, 0), at(1.35, 0.16, 0.05), 0.12, 0.07, color);
  for (let i = 0; i < 6; i++)
    limb(b, at(0.1 + i * 0.1, 0.75 - i * 0.03, 0.2), at(0.2 + i * 0.13, 0.1, 0.42), 0.06, 0.045, color);
}

/**
 * Standbild eines Kurfürsten im Mantel auf hohem Sockel, zwei liegende Figuren zu seinen Füßen. Blick nach +z.
 * Baut in einen `Batch`, der die Materialien `statue` und `stone` kennt. Höhe insgesamt etwa 6,6 m.
 * `arm: false` lässt den rechten Arm weg, dann setzt `quirks/living-statue.js` einen beweglichen an. Liefert dessen Schulter und Hand.
 */
export function electorStatue(b, { color = '#b4946f', dark = '#8f6a50', red = '#94543f', arm = true } = {}) {
  const slab = (key, w, h, d, y, c) => b.box(key, w, h, d, 0, y, 0, c);
  slab('stone', 4.6, 0.4, 2.7, 0.2, red);
  slab('stone', 4.1, 0.35, 2.3, 0.57, red);
  slab('statue', 1.9, 0.3, 1.7, 0.9, dark);
  slab('statue', 1.55, 1.9, 1.35, 1.95, color);
  slab('statue', 1.75, 0.14, 1.55, 2.95, dark);
  slab('statue', 1.95, 0.16, 1.72, 3.1, color);
  slab('statue', 1.35, 0.3, 1.2, 3.33, dark);
  // Wappenschild mit Kranz
  ball(b, 0, 2.1, 0.68, 0.36, 0.5, 0.09, dark);
  ball(b, 0, 2.1, 0.73, 0.25, 0.37, 0.08, color);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ball(b, Math.cos(a) * 0.4, 2.1 + Math.sin(a) * 0.55, 0.7, 0.085, 0.085, 0.07, color);
  }
  riverGod(b, -1.25, 0.72, 0.5, -1, color);
  riverGod(b, 1.25, 0.72, 0.5, 1, color);

  // Der Kurfürst: Standbein, Spielbein, Rock, langer Mantel, eine Hand vorgestreckt
  const y = 3.48,
    at = (dx, dy, dz) => [dx, y + dy, dz];
  limb(b, at(0.16, 0.08, 0.02), at(0.15, 0.78, 0.04), 0.1, 0.15, color);
  limb(b, at(0.15, 0.78, 0.04), at(0.12, 1.45, 0), 0.14, 0.19, color);
  limb(b, at(-0.24, 0.08, 0.3), at(-0.2, 0.78, 0.26), 0.1, 0.14, color);
  limb(b, at(-0.2, 0.78, 0.26), at(-0.1, 1.45, 0.02), 0.14, 0.19, color);
  for (const [x, z] of [
    [0.17, 0.12],
    [-0.25, 0.4],
  ])
    ball(b, x, y + 0.07, z, 0.1, 0.08, 0.2, color);
  b.add(
    'statue',
    drapery(
      [
        [1.02, 0, 0.02, 0.46, 0.36, 0.09],
        [1.35, 0, 0, 0.4, 0.32, 0.06],
        [1.62, 0, 0, 0.29, 0.23, 0.03],
        [1.95, 0, 0.02, 0.33, 0.25, 0.02],
        [2.2, 0, 0, 0.36, 0.23, 0.02],
        [2.36, 0, 0, 0.24, 0.17, 0.02],
        [2.46, 0, 0, 0.1, 0.1, 0],
      ],
      { folds: 9 },
    ),
    0,
    y,
    0,
    color,
  );
  // Mantel hinter dem Körper, über der linken Schulter gerafft
  b.add(
    'statue',
    drapery(
      [
        [0.02, 0.18, -0.32, 0.66, 0.34, 0.2],
        [0.5, 0.16, -0.3, 0.58, 0.3, 0.18],
        [1.1, 0.12, -0.24, 0.52, 0.27, 0.14],
        [1.7, 0.08, -0.17, 0.46, 0.23, 0.1],
        [2.15, 0.04, -0.1, 0.44, 0.21, 0.08],
        [2.38, 0.0, -0.05, 0.27, 0.17, 0.04],
      ],
      { folds: 13, twist: 0.5 },
    ),
    0,
    y,
    0,
    color,
  );
  for (let i = 0; i < 7; i++)
    limb(b, at(0.42 - i * 0.03, 2.22 - i * 0.06, 0.12), at(-0.28 + i * 0.03, 1.5 - i * 0.1, 0.24), 0.07, 0.05, color);
  if (arm) {
    limb(b, at(-0.36, 2.2, 0), at(-0.62, 1.78, 0.12), 0.11, 0.09, color);
    limb(b, at(-0.62, 1.78, 0.12), at(-0.82, 1.62, 0.5), 0.09, 0.055, color);
    ball(b, -0.86, y + 1.6, 0.58, 0.06, 0.05, 0.09, color);
  }
  limb(b, at(0.36, 2.2, 0), at(0.55, 1.75, -0.02), 0.11, 0.1, color);
  limb(b, at(0.55, 1.75, -0.02), at(0.34, 1.48, 0.26), 0.09, 0.06, color);
  limb(b, at(0, 2.4, 0), at(0, 2.6, 0.02), 0.09, 0.08, color);
  head(b, 0, y + 2.76, 0.04, 1.35, color);
  return { shoulder: V(...at(-0.36, 2.2, 0)), color };
}
