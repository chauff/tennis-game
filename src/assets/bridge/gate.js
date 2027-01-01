import { roomBox } from '../interiors.js';
import * as THREE from 'three';
import { box } from '../street/batch.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
/** Zylindermantel mit Texturkoordinaten in Metern. */
function shell(r0, r1, h, seg = 40) {
  const g = new THREE.CylinderGeometry(r0, r1, h, seg, 1, true),
    u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * r1 * 2 * Math.PI, u.getY(i) * h);
  return g;
}
/** Drehkörper aus Punkten [Radius, Höhe] mit Texturkoordinaten in Metern. */
function turned(pts, seg = 40) {
  const g = new THREE.LatheGeometry(
      pts.map(([r, y]) => V2(r, y)),
      seg,
    ),
    u = g.attributes.uv,
    p = g.attributes.position;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 14, p.getY(i));
  return g;
}

/** Zwiebelhaube: untere Glocke, Laterne, Spitze. Radius und Höhe in Metern über dem Gesims. */
const DOME = [
  [3.2, 0],
  [3.16, 0.25],
  [3.08, 0.8],
  [2.92, 1.4],
  [2.62, 2.05],
  [2.15, 2.65],
  [1.55, 3.1],
  [1.12, 3.35],
  [0.95, 3.6],
];
const SPIRE = [
  [1.02, 5.0],
  [1.06, 5.12],
  [0.8, 5.5],
  [0.5, 5.95],
  [0.36, 6.4],
  [0.42, 6.65],
  [0.26, 7.0],
  [0.14, 8.1],
  [0.05, 9.4],
];

/** Runder Turm, unten rot und weiß gestreift, oben hell verputzt, mit Schieferhaube, goldener Kugel und Wetterfahne. */
function tower(b, x, z, { red, pale, white, slate, turn = 0 }) {
  const R = 2.9,
    H = 18,
    BAND = 0.62,
    n = 15;
  for (let i = 0; i < n; i++)
    b.add(
      i % 2 ? 'render' : 'stone',
      shell(R - (i % 2) * 0.02, R - (i % 2) * 0.02, BAND),
      x,
      BAND * (i + 0.5),
      z,
      i % 2 ? pale : red,
    );
  const y0 = BAND * n;
  b.add('stone', shell(R + 0.14, R + 0.14, 0.3), x, y0 + 0.1, z, red);
  b.add('render', shell(R - 0.08, R - 0.06, H - y0), x, (H + y0) / 2, z, white);
  // Gesims in drei Stufen
  for (const [r, h, y] of [
    [R + 0.08, 0.3, H - 0.35],
    [R + 0.24, 0.24, H - 0.12],
    [R + 0.42, 0.2, H + 0.08],
  ])
    b.add('stone', new THREE.CylinderGeometry(r, r - 0.08, h, 40), x, y, z, red);
  // kleine Fenster mit rotem Rahmen
  for (const [a, y] of [
    [-0.25, 14.6],
    [0.45, 14.6],
    [0.1, 11.2],
    [-0.1, 5.4],
  ]) {
    const t = a + turn,
      q = { ry: t },
      at = (d) => [x + Math.sin(t) * d, y, z + Math.cos(t) * d];
    // Zurückgesetztes Kreuzstockfenster im Sandsteingewände.
    const tall = y > y0,
      w = tall ? 1 : 0.76,
      h = tall ? 1.36 : 0.64;
    b.box('stone', w + 0.32, h + 0.32, 0.3, ...at(R - 0.09), red, q);
    b.box('wood', w + 0.1, h + 0.1, 0.08, ...at(R + 0.04), '#50443c', q);
    roomBox(b, tall && (a === 0.1 || a * x > 0) ? 'towerLit' : 'tower', w, h, 0.04, ...at(R + 0.075), q);
    b.box('wood', 0.045, h, 0.05, ...at(R + 0.11), '#bdac90', q);
    const [X, Y, Z] = at(R + 0.11);
    if (tall) b.box('wood', w, 0.055, 0.05, X, Y + 0.22, Z, '#bdac90', q);
    b.box('stone', w + 0.42, 0.12, 0.35, X, Y - h / 2 - 0.11, Z, pale, q);
  }
  const y1 = H + 0.15;
  b.add('slate', turned(DOME), x, y1, z, slate);
  b.add('slate', new THREE.CylinderGeometry(1.25, 1.25, 0.14, 24), x, y1 + 3.62, z, slate);
  // offene Laterne mit acht Pfosten
  b.add('stone', new THREE.CylinderGeometry(0.5, 0.5, 1.4, 12), x, y1 + 4.3, z, '#1d1f24');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.box('slate', 0.16, 1.4, 0.16, x + Math.sin(a) * 0.86, y1 + 4.35, z + Math.cos(a) * 0.86, slate, { ry: a });
  }
  b.add('slate', turned(SPIRE, 20), x, y1, z, slate);
  // vier Gauben mit Kugeln auf der Haube
  for (const a of [0.7, 2.3, 3.9, 5.5]) {
    const X = x + Math.sin(a) * 2.3,
      Z = z + Math.cos(a) * 2.3;
    b.add('slate', new THREE.CylinderGeometry(0.06, 0.16, 1, 8), X, y1 + 2.9, Z, slate);
    b.add('slate', new THREE.SphereGeometry(0.17, 10, 8), X, y1 + 3.5, Z, slate);
  }
  b.add('gold', new THREE.SphereGeometry(0.34, 16, 12), x, y1 + 9.4, z);
  b.add('iron', new THREE.CylinderGeometry(0.045, 0.045, 2.3, 6), x, y1 + 10.7, z, '#1c1d20');
  b.box('gold', 1.15, 0.42, 0.05, x + 0.5, y1 + 11.1, z, '#ffffff', { ry: 0.5 });
  b.box('iron', 0.9, 0.07, 0.07, x, y1 + 10.4, z, '#1c1d20', { ry: -0.9 });
}

/**
 * Barockes Brückentor nach dem Vorbild der Alten Brücke: zwei runde Türme, dazwischen das Torhaus aus rotem Sandstein mit Giebel, Bogen und Fallgitter.
 * Vorderseite bei z = 0, Blick nach +z, die Mitte des Bogens bei x = 0. Braucht die Materialien von `streetMaterials` und dazu `gold`.
 */
export function bridgeGate(
  b,
  { red = '#9d7162', pale = '#e6d9ca', white = '#ece4d4', slate = '#3d4048', moss = '#5d5a38' } = {},
) {
  const c = { red, pale, white, slate },
    dark = '#7f5649';
  tower(b, -5.7, -1.4, { ...c, turn: 0.25 });
  tower(b, 5.7, -1.4, { ...c, turn: -0.25 });

  // Torhaus: Block mit Bogen
  const W = 3.7,
    AW = 1.95,
    SPRING = 3.7,
    H = 7.6,
    D = 5.4,
    s = new THREE.Shape([V2(-W, 0), V2(-W, H), V2(W, H), V2(W, 0), V2(AW, 0), V2(AW, SPRING)]);
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI;
    s.lineTo(Math.cos(a) * AW, SPRING + Math.sin(a) * AW);
  }
  s.lineTo(-AW, 0);
  b.add('stone', new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false }), 0, 0, -D, red);
  for (const k of [-1, 1]) b.box('stone', 0.08, SPRING, D - 0.1, k * (AW - 0.02), SPRING / 2, -D / 2, red);
  // Bossenquader: jede zweite Lage springt vor
  for (let i = 0; i < 7; i++)
    for (const k of [-1, 1]) {
      const y = 0.45 + i * 0.92,
        gap = y > SPRING ? Math.sqrt(Math.max(0, (AW + 0.65) ** 2 - (y + 0.3 - SPRING) ** 2)) : AW + 0.65;
      const w = W - gap;
      if (w > 0.25) b.box('stone', w, 0.56, 0.16, k * (gap + w / 2), y, 0.06, i % 2 ? red : dark);
    }
  // Keilsteine um den Bogen
  for (let i = 0; i < 15; i++) {
    const a = ((i + 0.5) / 15) * Math.PI,
      r = AW + 0.32;
    b.box('stone', 0.66, 0.43, 0.26, Math.cos(a) * r, SPRING + Math.sin(a) * r, 0.1, i % 2 ? dark : red, { rz: a });
  }
  for (const k of [-1, 1])
    for (let i = 0; i < 5; i++)
      b.box('stone', i % 2 ? 0.56 : 0.7, 0.72, 0.24, k * (AW + 0.33), 0.38 + i * 0.74, 0.1, i % 2 ? red : dark);
  // Fallgitter: spitze Eisenstäbe oben im Bogen
  for (let x = -1.65; x < 1.8; x += 0.33) {
    const top = SPRING + Math.sqrt(AW * AW - x * x),
      low = SPRING - 0.15;
    b.box('iron', 0.09, top - low, 0.09, x, (top + low) / 2, -0.9, '#17181b');
    b.add('iron', new THREE.ConeGeometry(0.09, 0.32, 4), x, low - 0.14, -0.9, '#17181b', { rx: Math.PI });
  }
  for (const y of [SPRING + 0.2, SPRING + 0.95]) b.box('iron', 3.6, 0.09, 0.1, 0, y, -0.88, '#17181b');

  // Gebälk und Dreiecksgiebel
  b.box('stone', 7.7, 0.34, 0.6, 0, H - 0.1, 0.1, dark);
  b.box('stone', 8, 0.24, 0.85, 0, H + 0.18, 0.16, red);
  for (let x = -3.6; x < 3.7; x += 0.6) b.box('stone', 0.26, 0.24, 0.5, x, H - 0.36, 0.2, red);
  const g = new THREE.Shape([V2(-3.7, 0), V2(3.7, 0), V2(0, 1.75)]);
  b.add('stone', new THREE.ExtrudeGeometry(g, { depth: 1.6, bevelEnabled: false }), 0, H + 0.3, -1.4, dark);
  const L = Math.hypot(4, 1.9);
  for (const k of [-1, 1])
    b.add('stone', box(L, 0.28, 2), (-k * 4) / 2, H + 1.36, -0.55, red, { rz: k * Math.atan2(1.9, 4) });
  b.box('stone', 0.9, 0.7, 0.2, 0, H + 0.85, 0.26, red);

  // Obergeschoss mit zwei Fenstern und geschweiftem Giebel
  const y = H + 0.3;
  b.box('stone', 6.4, 4.1, D - 1.6, 0, y + 2.05, -(D + 1.4) / 2 + 0.6, red);
  for (const x of [-1.35, 1.35]) {
    b.box('render', 0.95, 1.25, 0.12, x, y + 2.95, -1.12, pale);
    roomBox(b, 'towerLit', 0.68, 0.98, 0.08, x, y + 2.95, -1.06);
    b.box('wood', 0.06, 0.98, 0.06, x, y + 2.95, -1, '#f1ece2');
    b.box('wood', 0.68, 0.06, 0.06, x, y + 3.05, -1, '#f1ece2');
  }
  b.box('stone', 6.9, 0.26, 1.2, 0, y + 4.2, -1.5, dark);
  const top = new THREE.Shape([
    V2(-2.3, 0),
    V2(-2.2, 0.5),
    V2(-1.6, 0.75),
    V2(-1.35, 1.35),
    V2(-0.75, 1.5),
    V2(-0.45, 1.95),
  ]);
  for (const p of [V2(0.45, 1.95), V2(0.75, 1.5), V2(1.35, 1.35), V2(1.6, 0.75), V2(2.2, 0.5), V2(2.3, 0)])
    top.lineTo(p.x, p.y);
  b.add('stone', new THREE.ExtrudeGeometry(top, { depth: 0.8, bevelEnabled: false }), 0, y + 4.3, -1.9, moss);
  for (const x of [-2.9, 2.9]) {
    b.box('stone', 0.5, 0.5, 0.5, x, y + 4.55, -1.5, dark);
    b.add('stone', new THREE.SphereGeometry(0.3, 12, 10), x, y + 5.05, -1.5, moss);
  }
  b.add('stone', new THREE.SphereGeometry(0.34, 12, 10), 0, y + 6.55, -1.5, dark);
}
