import { roomBox } from '../interiors.js';
import * as THREE from 'three';
import {
  balusters,
  column,
  cornice,
  figurine,
  gable,
  helm,
  pediment,
  pinnacle,
  pitched,
  rustic,
  voussoirs,
  wall,
} from './masonry.js';

/** Ganze Gebäudeflügel. Linke untere Ecke im Ursprung von `b.at`, Länge `w` entlang x, die Schauseite zeigt nach +z. */

/**
 * Rathausflügel in der Art der norddeutschen Renaissance: unten Laubengang mit Bossenquadern, Balkon mit Eisengitter,
 * darüber kleine und große Rundbogenfenster mit Figuren dazwischen, steiles Kupferdach mit Ziergiebeln. Liefert die Höhe der Traufe.
 */
export function arcadeWing(b, w, { bays, color, trim, dark, copper, gables = 3, frame = '#e9e0cc' }, r) {
  const s = w / bays,
    G = 5.3,
    M = 8,
    T = 13.2,
    R = s * 0.31,
    arch = { w: R * 2, h: 4.35 },
    at = (i) => (i + 0.5) * s,
    each = (f) => {
      for (let i = 0; i < bays; i++) f(at(i), i);
    },
    u = {
      wall: 'ashlar',
      color,
      trim,
      trimMat: 'ashlar',
      trimWidth: 0.2,
      frame,
      reveal: dark,
      panes: true,
      blinds: 0.15,
      litShare: 0.25,
    };
  // Laubengang: tiefe Bögen, hinten dunkle Wand mit warm beleuchteten Fenstern
  wall(
    b,
    w,
    0,
    G,
    Array.from({ length: bays }, (_, i) => ({ x: at(i), y: 0.02, ...arch, arch: true, open: 1.1 })),
    u,
    r,
  );
  b.box('stone', w, G, 0.3, w / 2, G / 2, -4.2, dark);
  b.box('stone', w, 0.3, 4.2, w / 2, G - 0.3, -2.1, dark);
  each((x, i) => {
    voussoirs(b, 'stone', x, arch.h - R, R, trim, { d: 0.52, out: 0.2 });
    roomBox(b, i % 3 ? 'glass' : 'glassLit', 1.3, 2.3, 0.05, x, 1.9, -4.02);
    for (const q of [-0.33, 0.33]) b.box('wood', 0.06, 2.3, 0.07, x + q, 1.9, -3.99, '#3a2c20');
  });
  for (let i = 0; i <= bays; i++) {
    const x = Math.min(w - 0.4, Math.max(0.4, i * s));
    rustic(b, 'stone', x, 0.5, s - R * 2 - 0.12, arch.h - R - 0.5, trim, { out: 0.24 });
    b.box('stone', s - R * 2 + 0.1, 0.5, 0.4, x, 0.25, 0.1, dark);
    // Konsole unter dem Balkon
    b.box('ashlar', 0.34, 0.5, 0.7, x, G - 0.42, 0.35, trim);
    b.box('ashlar', 0.3, 0.3, 0.45, x, G - 0.78, 0.22, trim);
  }
  // Balkon
  b.box('ashlar', w, 0.2, 1.05, w / 2, G - 0.02, 0.5, trim);
  const rail = new THREE.PlaneGeometry(w, 0.95),
    t = rail.attributes.uv;
  for (let i = 0; i < 4; i++) t.setX(i, t.getX(i) * w);
  b.add('rails', rail, w / 2, G + 0.55, 0.96, '#ffffff');
  b.box('iron', w, 0.06, 0.08, w / 2, G + 1.03, 0.96, '#1a1b1e');
  // Zwischengeschoss mit Zwillingsfenstern, darüber die großen Bogenfenster
  const small = [],
    tall = [];
  each((x) => {
    for (const q of [-0.62, 0.62]) small.push({ x: x + q, y: G + 0.75, w: 0.86, h: 1.45 });
    tall.push({ x, y: M + 1.05, w: Math.min(2.15, s * 0.52), h: 3.3, arch: true });
  });
  wall(b, w, G, M, small, { ...u, trimWidth: 0.12 }, r);
  wall(b, w, M, T, tall, u, r);
  cornice(b, 'ashlar', w, M + 0.12, trim, { out: 0.34, every: 0 });
  each((x) => balusters(b, 'ashlar', x - s * 0.26, x + s * 0.26, M + 0.12, 0.2, trim, 0.26));
  for (let i = 0; i <= bays; i++) {
    const x = Math.min(w - 0.35, Math.max(0.35, i * s));
    b.box('ashlar', 0.56, T - M - 0.6, 0.18, x, (T + M) / 2 - 0.2, 0.09, trim);
    // Figur unter kleinem Baldachin
    b.box('ashlar', 0.5, 0.35, 0.5, x, M + 1.0, 0.32, trim);
    figurine(b, 'ashlar', x, M + 1.2, 0.36, 1.6, trim, 0);
    b.add('ashlar', new THREE.ConeGeometry(0.34, 0.7, 6), x, M + 3.3, 0.34, trim);
    b.box('ashlar', 0.42, 0.7, 0.3, x, T - 0.75, 0.15, trim);
  }
  cornice(b, 'ashlar', w, T, trim, { out: 0.8, every: 0.62 });
  pitched(b, 'copper', w, T, 6.4, 4.6, copper);
  // Ziergiebel, dazwischen kleine Obelisken auf der Traufe
  for (let i = 0; i < gables; i++) {
    const x = ((i + 0.5) * w) / gables;
    gable(b, 'ashlar', x, T, { w: s * 1.15, h: 7.2, z: 0.35, color, trim, copper, frame }, r);
    b.box('copper', s * 0.9, 3.6, 3, x, T + 1.8, -1.6, copper);
  }
  for (let i = 0; i <= bays; i++)
    if (Math.abs((((i * s) / w) * gables) % 1) < 0.3 || Math.abs((((i * s) / w) * gables) % 1) > 0.7)
      pinnacle(b, 'ashlar', Math.min(w - 0.4, Math.max(0.4, i * s)), T, 0.35, 1.7, trim, 'copper', copper);
  return T;
}

/** Eckbau: breiter, höher, mit Gruppenfenstern, großem Giebel und einem runden Ecktürmchen mit Kupferhelm an der rechten Kante. */
export function cornerBlock(b, w, { h = 15.2, depth = 10, color, trim, dark, copper, frame = '#e9e0cc' }, r) {
  const u = {
      wall: 'ashlar',
      color,
      trim,
      trimMat: 'ashlar',
      trimWidth: 0.18,
      frame,
      reveal: dark,
      panes: true,
      blinds: 0.15,
      litShare: 0.25,
    },
    m = w / 2 - 0.5,
    pair = (y, ww, hh, arch, q = 0.75) => [-q, q].map((o) => ({ x: m + o, y, w: ww, h: hh, arch }));
  wall(b, w, 0, 5.3, [{ x: m, y: 1.4, w: 1.6, h: 2.6 }], u, r);
  wall(b, w, 5.3, 10, pair(6.1, 1.15, 2.9, true), u, r);
  wall(b, w, 10, h, [...pair(11.1, 1, 2.2, false, 0.65), ...pair(11.1, 1, 2.2, false, 2.0)], u, r);
  b.box('ashlar', 0.05, h, depth, w - 0.03, h / 2, -depth / 2, color);
  b.box('ashlar', 0.05, h, depth, 0.03, h / 2, -depth / 2, color);
  rustic(b, 'stone', 0.45, 0, 0.8, 9.8, trim, { out: 0.2 });
  for (const y of [5.4, 10.1]) cornice(b, 'ashlar', w, y, trim, { out: 0.42, every: 0 });
  cornice(b, 'ashlar', w, h, trim, { out: 0.75, every: 0.6 });
  gable(b, 'ashlar', m, h, { w: w * 0.82, h: 9, z: 0.4, color, trim, copper, frame }, r);
  // Satteldach quer hinter dem Giebel
  for (const q of [-1, 1]) {
    const run = w * 0.42,
      rise = 6.6,
      L = Math.hypot(run, rise),
      g = new THREE.PlaneGeometry(depth, L).rotateX(-Math.PI / 2),
      t = g.attributes.uv;
    for (let i = 0; i < 4; i++) t.setXY(i, t.getX(i) * depth, t.getY(i) * L);
    g.rotateY((q * Math.PI) / 2);
    g.rotateZ(-q * Math.atan2(rise, run));
    b.add('copper', g, m + (q * run) / 2, h + rise / 2, -depth / 2 - 0.2, copper);
  }
  // Ecktürmchen
  const R = 1.15,
    x = w - 0.35;
  b.add('ashlar', new THREE.CylinderGeometry(R * 0.96, R * 1.04, h + 1.4, 20), x, (h + 1.4) / 2, -0.2, color);
  for (let i = 0; i < Math.floor(h / 0.95); i++)
    b.add('ashlar', new THREE.CylinderGeometry(R * 1.12, R * 1.12, 0.42, 20), x, 0.5 + i * 0.95, -0.2, trim);
  for (const y of [5.4, 10.1, h, h + 1.4])
    b.add('ashlar', new THREE.CylinderGeometry(R * 1.36, R * 1.16, 0.3, 20), x, y - 0.1, -0.2, trim);
  for (let i = 0; i < 5; i++) {
    const a = -1.2 + i * 0.6;
    roomBox(b, 'glass', 0.3, 0.75, 0.06, x + Math.sin(a) * R * 0.98, h + 0.75, -0.2 + Math.cos(a) * R * 0.98, {
      ry: a,
    });
  }
  helm(b, x, h + 1.4, -0.2, R * 1.2, 9.5, copper);
  return h;
}

/**
 * Heller Flügel im Stil der italienischen Renaissance: unten Halbsäulen und Fenster mit Dreiecksgiebeln, oben Rundbogenfenster
 * zwischen Pilastern, flaches Dach. `gate`: Nummer des Feldes mit der Durchfahrt.
 */
export function palazzoWing(b, w, { bays, gate = -1, color, trim, dark, frame = '#5d4c3b' }, r) {
  const s = w / bays,
    G = 5.7,
    T = 11.6,
    u = {
      wall: 'ashlar',
      color,
      trim,
      trimMat: 'ashlar',
      trimWidth: 0.2,
      frame,
      reveal: dark,
      blinds: 0.12,
      litShare: 0.15,
    },
    low = [],
    high = [],
    W = 1.75;
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * s;
    high.push({ x, y: G + 1.35, w: 2.05, h: 3.45, arch: true });
    if (i === gate) {
      low.push({ x, y: 0.02, w: s * 0.74, h: 4.75, arch: true, open: 8 });
      voussoirs(b, 'ashlar', x, 4.75 - s * 0.37, s * 0.37, trim, { n: 13, d: 0.42 });
      // hinter der Durchfahrt die helle Straße
      b.box('render', s, G, 0.2, x, G / 2, -8.2, '#c3d0d2');
      roomBox(b, 'glassLit', s * 0.4, 2.2, 0.1, x - 0.5, 1.6, -8);
      continue;
    }
    low.push({ x, y: 1.05, w: W, h: 2, style: {} }, { x, y: 4.05, w: 1.3, h: 0.75, style: { trimWidth: 0.1 } });
    pediment(b, 'ashlar', x, 3.32, W + 0.9, trim);
    for (const q of [-1, 1]) b.box('ashlar', 0.2, 2.3, 0.16, x + q * (W / 2 + 0.2), 2.05, 0.08, trim);
    // Brüstung aus Balustern unter dem oberen Fenster
    balusters(b, 'ashlar', x - 1.35, x + 1.35, G + 0.36, 0.2, trim, 0.3);
    for (const q of [-1, 1]) b.box('ashlar', 0.32, 0.95, 0.42, x + q * 1.5, G + 0.82, 0.2, trim);
  }
  wall(b, w, 0, G, low, u, r);
  wall(b, w, G, T, high, u, r);
  for (let i = 0; i <= bays; i++) {
    const x = Math.min(w - 0.5, Math.max(0.5, i * s)),
      twin = i === gate || i === gate + 1;
    for (const o of twin ? [-0.45, 0.45] : [0]) {
      b.box('ashlar', 1.05, 0.95, 0.75, x + o, 0.47, 0.3, trim);
      column(b, 'ashlar', x + o, 0.95, 0.32, G - 1.25, 0.36, trim);
    }
    // Obergeschoss: Pilaster mit Sockel und Kapitell
    b.box('ashlar', 0.9, 1, 0.36, x, G + 0.85, 0.18, trim);
    b.box('ashlar', 0.62, T - G - 2.3, 0.24, x, (T + G) / 2 + 0.2, 0.12, trim);
    b.box('ashlar', 0.86, 0.34, 0.36, x, T - 0.95, 0.18, trim);
  }
  b.box('ashlar', w, 0.34, 0.6, w / 2, G + 0.12, 0.3, trim);
  cornice(b, 'ashlar', w, G + 0.42, trim, { out: 0.95, every: 0 });
  for (const h of high) {
    const y = h.y + h.h - h.w / 2;
    voussoirs(b, 'ashlar', h.x, y, h.w / 2 + 0.2, trim, { n: 9, d: 0.22, out: 0.2 });
    figurine(b, 'ashlar', h.x, y + h.w / 2 + 0.15, 0.22, 0.6, trim, 0);
  }
  b.box('ashlar', w, 0.5, 0.3, w / 2, T - 0.5, 0.15, trim);
  cornice(b, 'ashlar', w, T + 0.35, trim, { out: 1, every: 0.55 });
  b.box('ashlar', w, 0.7, 0.4, w / 2, T + 0.7, -0.1, trim);
  b.box('ashlar', w, 0.12, 0.6, w / 2, T + 1.08, -0.1, trim);
  b.box('slate', w, 0.1, 9, w / 2, T + 0.7, -4.6, '#5d6468');
  return T + 1.1;
}

/** Hoher Rathausturm mit Uhr, Ecktürmchen und langem Kupferhelm. Mitte im Ursprung. */
export function clockTower(b, { w = 9, h = 34, color, trim, copper }) {
  b.box('stone', w, h, w, 0, h / 2, 0, color);
  for (const y of [h * 0.55, h * 0.78, h]) b.box('ashlar', w + 0.9, 0.5, w + 0.9, 0, y, 0, trim);
  for (const s of [-1, 1])
    for (const q of [-1, 1]) {
      b.box('ashlar', 1.1, h, 1.1, (s * w) / 2, h / 2, (q * w) / 2, trim);
      pinnacle(b, 'ashlar', (s * w) / 2, h, (q * w) / 2, 5.5, trim, 'copper', copper);
    }
  for (const a of [0, Math.PI / 2]) {
    const dx = Math.sin(a) * (w / 2 + 0.1),
      dz = Math.cos(a) * (w / 2 + 0.1);
    for (const y of [h * 0.63, h * 0.4])
      for (const q of [-1.5, 1.5])
        roomBox(b, 'glass', 1.3, 4, 0.1, dx + Math.cos(a) * q, y, dz - Math.sin(a) * q, { ry: a });
    b.add('render', new THREE.CylinderGeometry(2, 2, 0.2, 32).rotateX(Math.PI / 2), dx, h * 0.89, dz, '#e9d9a8', {
      ry: a,
    });
    for (const [l, t] of [
      [1.6, 0.5],
      [1.1, 2.4],
    ])
      b.box(
        'iron',
        0.14,
        l,
        0.08,
        dx * 1.03 + (Math.cos(a) * Math.sin(t) * l) / 2,
        h * 0.89 + (Math.cos(t) * l) / 2,
        dz * 1.03,
        '#22201c',
        { ry: a, rz: -t },
      );
  }
  b.add('copper', new THREE.CylinderGeometry(w * 0.42, w * 0.74, 5, 4), 0, h + 2.5, 0, copper, { ry: Math.PI / 4 });
  helm(b, 0, h + 5, 0, w * 0.42, 34, copper);
}
