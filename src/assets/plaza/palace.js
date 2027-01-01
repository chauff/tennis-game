import { roomMaterial, roomBox } from '../interiors.js';
import * as THREE from 'three';
import { Batch } from '../street/batch.js';
import { Ring, panel } from '../ring.js';
import { plazaMaterials } from './materials.js';
import { rng } from '../../core/noise.js';

/** Farben, die über die Fassaden wechseln. */
const BRICK = '#c68a60',
  DEEP = '#a96b46',
  TRIM = '#e0b283',
  WHITE = '#f3ede0',
  ROOF = '#9a8f78',
  BLUE = '#3a5f92',
  SHADE = '#4a2c1a';

const lathe = (list, seg = 8) =>
  new THREE.LatheGeometry(
    list.map(([x, y]) => new THREE.Vector2(x, y)),
    seg,
  );

/** Stellt nacheinander die vier Seiten eines Quaders ein: x läuft von 0 bis zur Breite, +z zeigt nach außen. `fn(breite, seite)`. */
function faces(b, w, d, fn, sides = [0, 1, 2, 3]) {
  const keep = b.at.clone();
  for (const s of sides) {
    const wide = s % 2 ? d : w,
      deep = s % 2 ? w : d;
    b.at
      .copy(keep)
      .multiply(new THREE.Matrix4().makeRotationY((s * Math.PI) / 2))
      .multiply(new THREE.Matrix4().makeTranslation(-wide / 2, 0, deep / 2));
    fn(wide, s);
  }
  b.at.copy(keep);
}

/** Schlanke weiße Säule mit Fuß und Kapitell. */
function shaft(b, x, y, z, h, r = 0.17) {
  b.box('marble', r * 2.8, 0.2, r * 2.8, x, y + 0.1, z, WHITE);
  b.add('marble', new THREE.CylinderGeometry(r * 0.85, r, h - 0.5, 9, 1, true), x, y + 0.2 + (h - 0.5) / 2, z, WHITE);
  b.add('marble', new THREE.CylinderGeometry(r * 1.7, r * 0.85, 0.32, 8), x, y + h - 0.14, z, WHITE);
}

/** Gesims aus Platte und Unterglied, `y`: Oberkante. */
function ledge(b, w, y, out = 0.5, color = TRIM, deep = 0.5) {
  b.box('clay', w + out * 2, 0.24, out + deep, w / 2, y - 0.12, (out - deep) / 2, color);
  b.box('clay', w + out, 0.3, out * 0.55 + deep, w / 2, y - 0.38, (out * 0.55 - deep) / 2, BRICK);
}

/** Kleine Balustrade mit Pfosten und Kugeln. */
function railing(b, w, y, z, { h = 1, every = 0.42, posts = 4, color = TRIM } = {}) {
  b.box('clay', w, 0.16, 0.34, w / 2, y + 0.08, z, color);
  b.box('clay', w, 0.16, 0.36, w / 2, y + h - 0.08, z, color);
  const n = Math.round(w / every);
  for (let i = 0; i < n; i++) b.box('clay', 0.17, h - 0.3, 0.17, ((i + 0.5) * w) / n, y + h / 2, z, color);
  for (let i = 0; i <= posts; i++) {
    const x = (i * w) / posts;
    b.box('clay', 0.5, h + 0.12, 0.5, x, y + h / 2, z, BRICK);
    b.add('clay', FINIAL, x, y + h, z, color, { s: 0.9 });
  }
}
const FINIAL = lathe(
  [
    [0.22, 0],
    [0.22, 0.1],
    [0.1, 0.18],
    [0.26, 0.5],
    [0.24, 0.72],
    [0.08, 0.95],
    [0.12, 1.05],
    [0.02, 1.35],
  ],
  7,
);

/** Türmchen: achteckige Laterne mit Säulen, Haube und Spitze. `r` Radius, `h` ganze Höhe. */
function lantern(b, x, y, z, r, h, { cap = ROOF, key = 'tiles' } = {}) {
  const c = (r0, r1, l, at, k = 'clay', color = BRICK, seg = 8) =>
    b.add(k, new THREE.CylinderGeometry(r0 * r, r1 * r, l * h, seg), x, y + (at + l / 2) * h, z, color, {
      ry: Math.PI / 8,
    });
  c(1.1, 1.15, 0.1, 0);
  c(1.3, 1.3, 0.025, 0.1, 'clay', TRIM);
  c(0.62, 0.62, 0.26, 0.125, 'gallery', SHADE);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    b.add(
      'marble',
      new THREE.CylinderGeometry(0.1 * r, 0.12 * r, 0.26 * h, 6),
      x + Math.sin(a) * 0.92 * r,
      y + 0.255 * h,
      z + Math.cos(a) * 0.92 * r,
      WHITE,
    );
  }
  c(1.15, 1, 0.05, 0.385, 'clay', BRICK);
  c(1.35, 1.35, 0.025, 0.435, 'clay', TRIM);
  b.add(
    key,
    lathe(
      [
        [1.08, 0],
        [1.12, 0.05],
        [1.0, 0.13],
        [0.72, 0.2],
        [0.36, 0.25],
        [0.3, 0.27],
      ].map(([p, q]) => [p * r, q * h]),
      12,
    ),
    x,
    y + 0.46 * h,
    z,
    cap,
  );
  c(0.32, 0.32, 0.08, 0.72);
  c(0.42, 0.42, 0.015, 0.8, 'clay', TRIM);
  c(0.02, 0.34, 0.1, 0.815, key, cap);
  c(0.02, 0.05, 0.09, 0.91, 'metal', '#3a3530', 5);
}

/** Ein Feld des Flügels: Bogen auf Doppelsäulen, darüber kleine Fenster, Balustrade und Dach. */
function wing(b, w, i, r) {
  const tone = `#${new THREE.Color(BRICK).multiplyScalar(0.92 + r() * 0.16).getHexString()}`,
    arch = w - 1.35,
    foot = 1.75,
    top = 7.6;
  // Sockel mit Kachelbank, wie sie um den ganzen Platz läuft
  b.box('brick', w, foot, 0.7, w / 2, foot / 2, -0.35, DEEP);
  b.box('azulejo', w - 1.5, 1.05, 0.12, w / 2, 0.75, 0.04, i % 2 ? BLUE : '#4a6f96');
  b.box('clay', w - 1.1, 0.22, 0.5, w / 2, 0.24, 0.24, TRIM);
  b.box('clay', 0.9, foot + 0.1, 0.5, 0, foot / 2, 0.1, tone);
  b.box('clay', w, 0.2, 1, w / 2, foot + 0.02, -0.1, TRIM);
  // Bogen
  b.add('brick', panel(w, 9 - 4.6, 0.75, { w: arch, h: top - 4.6, y: -0.02 }), 0, 4.6, 0, tone);
  const ringGeo = new THREE.TorusGeometry(arch / 2 + 0.16, 0.17, 5, 16, Math.PI);
  b.add('clay', ringGeo, w / 2, top - arch / 2, 0.02, TRIM);
  for (const q of [-1, 1]) {
    b.add('azulejo', new THREE.CircleGeometry(0.34, 12), w / 2 + q * (arch / 2 + 0.12), 7.55, 0.03, BLUE);
    for (const z of [-0.18, -0.6]) shaft(b, w / 2 + q * (arch / 2 + 0.3), foot + 0.1, z, 4.6 - foot - 0.1, 0.16);
  }
  b.box('clay', 1.35, 0.3, 0.95, 0, 4.7, -0.3, TRIM);
  // Galerie dahinter
  b.box('gallery', w + 0.3, 7, 0.1, w / 2, 4.6, -5, '#7a4d30');
  b.box('gallery', 1.3, 3.6, 0.12, w / 2, 3.6, -4.9, '#241309');
  ledge(b, w, 9.2, 0.35);
  // Fensterreihe
  b.add(
    'brick',
    panel(
      w,
      2.9,
      0.5,
      [-1, 0, 1].map((k) => ({ x: w / 2 + k * 1.32, w: 0.72, h: 1.5, y: 0.62 })),
    ),
    0,
    9.1,
    0,
    tone,
  );
  for (const k of [-1, 0, 1]) roomBox(b, 'sala', 0.78, 1.56, 0.04, w / 2 + k * 1.32, 10.47, -0.53);
  for (const k of [-1.98, -0.66, 0.66, 1.98]) shaft(b, w / 2 + k, 9.72, 0.05, 1.3, 0.085);
  b.box('clay', 0.55, 2.7, 0.24, 0, 10.4, 0.08, TRIM);
  ledge(b, w, 12.4, 0.6);
  railing(b, w, 12.4, 0.25, { posts: 1, every: 0.5, h: 0.95 });
  // Dach
  const rise = 5.2,
    run = 9.5,
    L = Math.hypot(rise, run),
    g = new THREE.PlaneGeometry(w + 0.9, L),
    t = g.attributes.uv;
  for (let k = 0; k < 4; k++) t.setXY(k, t.getX(k) * w + i * w, t.getY(k) * L);
  b.add('tiles', g, w / 2, 12.7 + rise / 2, -0.4 - run / 2, ROOF, { rx: -Math.atan2(run, rise) });
  b.box('tiles', w + 0.9, 0.3, 0.5, w / 2, 12.75 + rise, -0.4 - run, '#8a7d66');
  if (i % 2) {
    b.box('clay', 0.8, 1.3, 1.2, 0, 13.6, -1.4, BRICK);
    b.add('clay', FINIAL, 0, 14.2, -1.2, TRIM);
  }
}

/** Fassade eines Geschosses mit `n` Bögen. */
function storey(b, w, y, h, n, { arch = 0.62, tall = 0.78, base = 0, columns = true, color = BRICK, rail = false }) {
  const step = w / n,
    hole = Math.min(step * arch, h * 0.8);
  b.add(
    'brick',
    panel(
      w,
      h,
      0.8,
      Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * step, w: hole, h: h * tall - base, y: base + 0.02 })),
    ),
    0,
    y,
    0,
    color,
  );
  b.box('gallery', w - 1, h - 0.5, 0.1, w / 2, y + h / 2, -2.4, SHADE);
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * step;
    // Durch die Loggia blickt man auf die verglaste Wand des Saals. Der Durchgang unten bleibt offen.
    if (y > 0 && base > 0) {
      const height = h * tall - base;
      roomBox(b, 'sala', hole, height, 0.06, x, y + base + height / 2, -2.3);
      b.box('clay', 0.065, height, 0.08, x, y + base + height / 2, -2.23, TRIM);
      b.box('clay', hole, 0.065, 0.08, x, y + base + height * 0.69, -2.23, TRIM);
    }
    b.add('clay', new THREE.TorusGeometry(hole / 2 + 0.14, 0.15, 5, 14, Math.PI), x, y + h * tall - hole / 2, 0.03, TRIM); // prettier-ignore
    if (columns)
      for (const q of [-1, 1]) shaft(b, x + q * (hole / 2 + 0.28), y + base, 0.2, h * tall - hole / 2 - base, 0.15);
    if (rail) b.box('clay', hole, 0.9, 0.3, x, y + 0.45, 0.05, TRIM);
  }
  for (const x of [0.5, w - 0.5]) b.box('clay', 0.9, h, 0.3, x, y + h / 2, 0.12, TRIM);
}

/** Mittelbau und Eckbauten: drei Geschosse, Balustrade, Türmchen an den Ecken und ein flaches Zeltdach. Mitte bei (0, 0), Front bei +z. */
function pavilion(b, { w = 22, d = 16, n = 3, H = [8.8, 6.4, 5.2], turrets = 8, roof = 5.5, sides = [0, 1, 3] }) {
  const top = H.reduce((a, h) => a + h, 0);
  faces(
    b,
    w,
    d,
    (W, s) => {
      const k = Math.max(1, Math.round((n * W) / w));
      storey(b, W, 0, H[0], k, { arch: 0.58, tall: 0.84 });
      ledge(b, W, H[0] + 0.2, 0.6);
      if (s === 0) {
        b.box('clay', W * 0.96, 0.25, 1.5, W / 2, H[0] + 0.3, 0.6, TRIM);
        b.at.multiply(new THREE.Matrix4().makeTranslation(W * 0.02, 0, 1.2));
        railing(b, W * 0.96, H[0] + 0.4, 0, { posts: n, h: 0.95 });
        b.at.multiply(new THREE.Matrix4().makeTranslation(-W * 0.02, 0, -1.2));
      }
      storey(b, W, H[0], H[1], k, { arch: 0.5, tall: 0.84, base: 0.2 });
      ledge(b, W, H[0] + H[1] + 0.15, 0.45);
      storey(b, W, H[0] + H[1], H[2], k * 2, { arch: 0.52, tall: 0.78, base: 0.9 });
      // Kachelfries unter dem Dach
      b.box('azulejo', W - 2.4, 0.55, 0.1, W / 2, top - 0.85, 0.03, BLUE);
      ledge(b, W, top + 0.3, 0.8);
      railing(b, W, top + 0.3, 0.2, { posts: n * 2, h: 1.2 });
    },
    sides,
  );
  // Zeltdach
  const g = new THREE.ConeGeometry(0.5, 1, 4, 1, true).rotateY(Math.PI / 4).toNonIndexed(),
    p = g.attributes.position,
    t = g.attributes.uv;
  g.scale((w - 2) * Math.SQRT2, roof, (d - 2) * Math.SQRT2);
  g.computeVertexNormals();
  const nor = g.attributes.normal;
  for (let i = 0; i < p.count; i++)
    t.setXY(i, Math.abs(nor.getX(i)) > Math.abs(nor.getZ(i)) ? p.getZ(i) : p.getX(i), p.getY(i) * 1.8);
  b.add('tiles', g, 0, top + 0.6 + roof / 2, 0, ROOF);
  b.add('clay', FINIAL, 0, top + roof + 0.3, 0, TRIM, { s: 1.4 });
  if (turrets)
    for (const x of [-1, 1]) {
      lantern(b, x * (w / 2 - 1.2), top + 0.3, d / 2 - 1.2, 1.35, turrets);
      lantern(b, x * (w / 2 - 1.2), top + 0.3, -d / 2 + 1.2, 1.1, turrets * 0.7);
    }
}

/** Der schlanke Turm: Sockel mit Bögen, hoher Schaft, Säulengeschoss, Achteck, Kuppel und Laterne. Rund 60 m hoch. */
function tower(b) {
  const tier = (w, y, h, fn) =>
    faces(b, w, w, (W) => {
      fn(W, y, h);
    });
  const corners = (w, y, s) => {
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        b.box('clay', 0.9 * s, 1.5 * s, 0.9 * s, (x * w) / 2, y + 0.75 * s, (z * w) / 2, BRICK);
        b.add('clay', FINIAL, (x * w) / 2, y + 1.5 * s, (z * w) / 2, TRIM, { s: 1.7 * s });
      }
  };
  // Sockel
  tier(19, 0, 9.5, (W, y, h) => {
    storey(b, W, y, h, 3, { arch: 0.5, tall: 0.72, columns: false });
    b.box('azulejo', W - 3, 0.6, 0.1, W / 2, h - 1.1, 0.03, BLUE);
    ledge(b, W, h + 0.2, 0.6);
    railing(b, W, h + 0.2, 0.1, { posts: 4, h: 1.3 });
  });
  corners(17.6, 9.7, 1.2);
  // Schaft mit Fenstern zwischen Pilastern
  tier(12.4, 9.5, 20, (W, y, h) => {
    b.add('brick', panel(W, h, 0.6, [
      { w: 1.8, h: 3.6, y: 2 },
      { w: 1.5, h: 2.6, y: 8.2 },
      { w: 1.7, h: 3.2, y: 13.4 },
    ]), 0, y, 0, BRICK); // prettier-ignore
    for (const [bottom, w0, h0] of [
      [2, 1.8, 3.6],
      [8.2, 1.5, 2.6],
      [13.4, 1.7, 3.2],
    ])
      roomBox(b, 'sala', w0 + 0.06, h0 + 0.06, 0.05, W / 2, y + bottom + h0 / 2, -0.64);
    for (const x of [0.7, W * 0.29, W * 0.71, W - 0.7]) b.box('clay', 0.9, h, 0.34, x, y + h / 2, 0.12, '#d79a66');
    for (const q of [-1, 1])
      for (const [yy, hh] of [
        [2, 3],
        [8, 2.6],
        [13.4, 3],
      ]) {
        roomBox(b, 'sala', 0.9, hh, 0.1, W / 2 + q * W * 0.33, y + yy + hh / 2, 0.03);
        b.box('clay', 1.5, 0.25, 0.45, W / 2 + q * W * 0.33, y + yy + hh + 0.2, 0.15, TRIM);
      }
    ledge(b, W, y + 7.2, 0.45);
    b.box('clay', 3.6, 0.3, 1.1, W / 2, y + 7.6, 0.5, TRIM);
    ledge(b, W, y + 12.6, 0.4);
    b.box('azulejo', W - 2, 0.7, 0.1, W / 2, y + h - 1.4, 0.3, BLUE);
    ledge(b, W, y + h + 0.2, 1);
    railing(b, W, y + h + 0.2, 0.5, { posts: 4, h: 1.2 });
  });
  corners(13, 29.7, 1.1);
  // Säulengeschoss
  tier(9.6, 29.5, 8.6, (W, y, h) => {
    storey(b, W, y, h, 3, { arch: 0.5, tall: 0.8, base: 0.4 });
    ledge(b, W, y + h + 0.2, 0.9);
    railing(b, W, y + h + 0.2, 0.4, { posts: 3, h: 1 });
  });
  corners(9.8, 38.2, 0.95);
  // Achteck in zwei Stufen, Kuppel, Laterne
  const oct = (r0, r1, h, y, key = 'brick', color = BRICK, seg = 8) =>
    b.add(key, new THREE.CylinderGeometry(r0, r1, h, seg), 0, y + h / 2, 0, color, { ry: Math.PI / 8 });
  const colonnade = (R, y, h, r) => {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      shaft(b, Math.sin(a) * R, y, Math.cos(a) * R, h, r);
      b.box('gallery', R * 0.36, h * 0.7, R * 0.36, Math.sin(a + Math.PI / 8) * R * 0.72, y + h * 0.42, Math.cos(a + Math.PI / 8) * R * 0.72, SHADE, { ry: a + Math.PI / 8 }); // prettier-ignore
    }
  };
  oct(3.2, 3.3, 7, 38.1);
  colonnade(3.5, 39.2, 5, 0.2);
  oct(4.1, 4, 0.5, 44.6, 'clay', TRIM);
  oct(2.6, 2.9, 5.4, 45);
  colonnade(2.8, 45.4, 4, 0.16);
  oct(3.4, 3.2, 0.45, 50, 'clay', TRIM);
  b.add(
    'azulejo',
    lathe(
      [
        [2.9, 0],
        [3, 0.6],
        [2.7, 1.7],
        [2, 2.7],
        [1.2, 3.2],
        [1.1, 3.4],
      ],
      16,
    ),
    0,
    50.4,
    0,
    '#8fa0a8',
  );
  lantern(b, 0, 53.6, 0, 1.2, 10, { cap: '#8fa0a8', key: 'azulejo' });
}

/**
 * Halbrunder Palast um einen großen Platz, nach dem Vorbild der Plaza de España in Sevilla: Flügel mit Bogengang, Mittelbau, Eckbau und Turm.
 * Winkel wie bei `Ring` (0 = hinten, 270 = links, größer als 360 = rechts hinten), die Fassaden blicken zur Mitte bei (0, 0).
 *   wings: Liste von [von, bis], pavilions: [{ deg, w, ... }] wie bei `pavilion`, spire: { deg, d, size }
 */
export function createPlazaPalace(shared, { rx, rz, wings, pavilions, spire, bay = 5.4, night = 0 }) {
  const ring = new Ring(rx, rz, { inward: true }),
    b = new Batch(),
    r = rng(12),
    toward = (deg, d, turn = 0) => {
      const [x, z] = ring.at(deg, d);
      return new THREE.Matrix4().makeRotationY(Math.atan2(-x, -z) + turn).setPosition(x, 0, z);
    };
  for (const [from, to] of wings)
    for (const q of ring.bays(from, to, 0, bay)) {
      b.at = q.lay(0);
      wing(b, q.w, q.i, r);
    }
  for (const { deg, d = 1, turn = 0, ...o } of pavilions) {
    b.at = toward(deg, d, turn);
    pavilion(b, o);
  }
  if (spire) {
    b.at = toward(spire.deg, spire.d ?? 0, spire.turn ?? 0).scale(new THREE.Vector3().setScalar(spire.size ?? 1));
    tower(b);
  }
  b.at = new THREE.Matrix4();
  const g = b.build(
    { ...plazaMaterials(shared, { night }), sala: roomMaterial(shared, 'gallery', night) },
    { shadow: false },
  );
  g.traverse((m) => (m.receiveShadow = false));
  return g;
}
