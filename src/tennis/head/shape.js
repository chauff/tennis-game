import * as THREE from 'three';
import { clamp, lerp, rng, smoothstep as smooth } from '../../core/noise.js';

/**
 * Form des Kopfes in Metern: Querschnitte je Höhe, darauf Augenhöhlen, Lider, Nase, Lippen und Kinn. Blickrichtung ist -z, die Augen liegen auf Höhe 0.
 * Ein Punkt der Haut hat zwei Koordinaten: `a`, den Winkel um die Hochachse (0 = vorn, positiv nach +x), und `n`, die Höhe von -1 (Kinn) bis 1 (Scheitel).
 */

export const TALL = 0.118;
/** Augapfel: Abstand von der Mitte, Höhe, Tiefe der Mitte, Radius. LID: Dicke der Lider. */
export const EYE = { x: 0.0335, y: 0.0005, z: 0.0728, r: 0.0142 };
const LID = 0.0012;

const bell = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
/** Weiches Maximum mit Übergang `k`. */
const over = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (a - b)) / k);
  return lerp(b, a, h) + k * h * (1 - h);
};
/** Weiche Kurve durch Stützstellen [x, …werte], aufsteigend. */
const curve = (keys) => (x) => {
  let i = 0;
  while (i < keys.length - 2 && x > keys[i + 1][0]) i++;
  const p = keys[Math.max(0, i - 1)],
    q = keys[i],
    r = keys[i + 1],
    s = keys[Math.min(keys.length - 1, i + 2)],
    h = r[0] - q[0],
    t = clamp((x - q[0]) / h);
  return q.slice(1).map((v, c) => {
    const k = c + 1,
      m0 = r[0] > p[0] ? ((r[k] - p[k]) / (r[0] - p[0])) * h : 0,
      m1 = s[0] > q[0] ? ((s[k] - q[k]) / (s[0] - q[0])) * h : 0,
      t2 = t * t,
      t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * r[k] + (t3 - t2) * m1;
  });
};

/** Querschnitte: [Höhe n, halbe Breite, Tiefe vorn, Tiefe hinten], alle geteilt durch den Kreis der Kugel auf dieser Höhe. */
const SECTIONS = curve([
  [-1, 0.078, 0.185, 0.08],
  [-0.89, 0.081, 0.176, 0.077],
  [-0.72, 0.0855, 0.131, 0.074],
  [-0.508, 0.0795, 0.1065, 0.082],
  [-0.254, 0.0752, 0.0945, 0.096],
  [0, 0.0772, 0.09, 0.105],
  [0.254, 0.0815, 0.0965, 0.111],
  [0.593, 0.0865, 0.102, 0.117],
  [0.85, 0.085, 0.095, 0.113],
  [1, 0.084, 0.092, 0.11],
]);
/** Wie eckig der Querschnitt ist: 1 = Ellipse, kleiner = flacheres Gesicht. */
const boxy = (n) => lerp(lerp(0.9, 0.82, smooth(-0.75, -0.3, n)), 0.95, smooth(0.15, 0.6, n));

/** Zahl aus einem Text, damit dieselbe Person immer gleich aussieht. */
export const seedOf = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) % 100000;
};

/** Eigene Gesichtszüge einer Person. `f`: weiblicher Kopf, `child`: Kind mit runden Backen und kleiner Nase. */
export function createTraits(seed, f, smile, child) {
  const r = rng(seed + 1),
    v = (k) => (r() - 0.5) * 2 * k;
  r();
  const T = {
    f,
    smile: smile ? 1 : 0,
    jaw: (f ? 0.91 : 1.03) + v(0.045),
    chin: (f ? 0.8 : 1.1) + v(0.35),
    brow: (f ? 0.1 : 1) + v(0.25),
    browY: (f ? 0.0015 : 0) + v(0.0015),
    noseLong: 1 + v(0.12),
    noseWide: (f ? 0.82 : 1.02) + v(0.13),
    noseBase: v(0.0025),
    hook: (f ? -0.25 : 0.25) + v(0.6),
    lips: (f ? 1.05 : 0.82) + v(0.22),
    mouth: 1 + v(0.07),
    cheek: (f ? 1.1 : 0.9) + v(0.35),
    lean: (f ? 0.3 : 0.8) + v(0.6),
    open: (f ? 1.06 : 0.98) + v(0.09),
    tilt: (f ? 1.3 : 0.7) + v(0.8),
  };
  return child
    ? {
        ...T,
        f: true,
        jaw: 0.97 + v(0.03),
        chin: 0.4,
        brow: -0.2,
        noseLong: 0.86,
        noseWide: 0.86,
        hook: -1,
        lips: 0.95,
        cheek: 1.5,
        lean: -0.5,
        open: 1.14,
      }
    : T;
}

/** Mund: Mittellinie, Ober- und Unterkante der Lippen über `t` von -1 bis 1. */
export function mouthOf(T) {
  const half = 0.0262 * T.mouth * (1 + 0.16 * T.smile),
    line = -0.0675;
  return {
    half,
    /** Höhe der Linie zwischen den Lippen, beim Lachen gehen die Winkel nach oben. */
    line: (t) => line + 0.0006 * Math.cos(t * 6) * (1 - T.smile) + T.smile * (0.0065 * t * t - 0.001) - 0.0006 * t ** 4,
    /** Wie weit der Mund offen steht. */
    gap: (t) => T.smile * 0.0075 * Math.max(0, 1 - t * t) ** 0.8,
    up: (t) =>
      T.lips *
      0.0078 *
      Math.max(0, 1 - Math.abs(t) ** 1.7) ** 0.95 *
      (1 + 0.16 * Math.cos(t * 9) - 0.2 * bell(t, 0, 0, 0, 0.13, 1)),
    low: (t) => T.lips * 0.0092 * Math.max(0, 1 - Math.abs(t) ** 2.1) ** 0.85,
  };
}

const RAD = Math.PI / 180;
/** Lidspalte: Winkel auf dem Augapfel, `t` läuft vom inneren (0) zum äußeren Augenwinkel (1). */
export const lidsOf = (T) => {
  const squint = 1 - 0.32 * T.smile;
  return {
    side: (t) => lerp(-60, 68, t) * RAD,
    up: (t) => (lerp(-4, 3 * T.tilt, t) + 21 * T.open * squint * Math.sin(Math.PI * clamp(t) ** 0.86) ** 0.75) * RAD,
    low: (t) => (lerp(-4, 3 * T.tilt, t) - 17.5 * squint * Math.sin(Math.PI * clamp(t) ** 1.12) ** 0.8) * RAD,
  };
};

const COLUMNS = 0.4;
/** Spalte der Textur 0..1 aus dem Winkel und zurück. Das Gesicht bekommt den größten Teil des Bildes. */
export const angleOf = (u) => {
  const s = 2 * u - 1;
  return Math.PI * (COLUMNS * s + (1 - COLUMNS) * s ** 3);
};
export const columnOf = (a) => {
  let s = a / Math.PI;
  for (let i = 0; i < 12; i++)
    s -= (COLUMNS * s + (1 - COLUMNS) * s ** 3 - a / Math.PI) / (COLUMNS + 3 * (1 - COLUMNS) * s * s);
  return (s + 1) / 2;
};
const TOP = 0.2,
  LOW = 0.95,
  N0 = 0.28,
  N1 = -0.915;
/** Höhe n aus der Zeile 0 (oben) bis 1 und zurück. */
export const heightOf = (v) =>
  v < TOP
    ? Math.cos((v / TOP) * Math.acos(N0))
    : v < LOW
      ? lerp(N0, N1, (v - TOP) / (LOW - TOP))
      : Math.cos(lerp(Math.acos(N1), Math.PI, (v - LOW) / (1 - LOW)));
export const rowOf = (n) =>
  n > N0
    ? (Math.acos(Math.min(1, n)) / Math.acos(N0)) * TOP
    : n > N1
      ? TOP + ((N0 - n) / (N0 - N1)) * (LOW - TOP)
      : LOW + ((Math.acos(Math.max(-1, n)) - Math.acos(N1)) / (Math.PI - Math.acos(N1))) * (1 - LOW);

/** Haut einer Person: `at(a, n, lift, out)` liefert den Punkt im Raum, `lift` ist der Abstand nach außen. */
export function createShape(T) {
  const M = mouthOf(T),
    lids = lidsOf(T),
    size = (n) => {
      const [w, f, b] = SECTIONS(n),
        s = Math.sqrt(Math.max(1e-6, 1 - n * n));
      return [w * s * lerp(1, T.jaw, smooth(-0.1, -0.5, n)), f * s, b * s, boxy(n)];
    };

  /** Relief des Gesichts, in Metern nach vorn. */
  const relief = (x, y) => {
    const A = Math.abs(x),
      t = x / M.half,
      ml = M.line(clamp(t, -1, 1)),
      inside = Math.max(0, 1 - t * t),
      gap = M.gap(clamp(t, -1, 1));
    let z =
      0.0042 * T.brow * bell(A, y, 0.024, 0.0215 + T.browY, 0.024, 0.0085) +
      0.0015 * bell(A, y, 0, 0.022, 0.012, 0.012) -
      0.0088 * bell(A, y, 0.0295, -0.0015, 0.0165, 0.0125) -
      0.003 * bell(A, y, 0.019, 0.004, 0.006, 0.009) +
      (0.0048 * T.cheek + 0.003 * T.smile) * bell(A, y, 0.045, -0.026 + 0.004 * T.smile, 0.019, 0.015) -
      0.0034 * T.lean * bell(A, y, 0.05, -0.058, 0.014, 0.018) +
      0.0032 * bell(A, y, 0, -0.064, 0.027, 0.018) -
      0.0034 * bell(A, y, 0, -0.0865, 0.019, 0.0055) +
      0.0058 * T.chin * bell(A, y, 0, -0.103, 0.019, 0.0115);
    // Falte von der Nase zum Mundwinkel
    {
      const k = clamp((-0.04 - y) / 0.03),
        fold = lerp(0.0205, 0.0345, k) - A;
      z -= (0.001 + 0.0016 * T.smile) * Math.exp(-((fold / 0.0035) ** 2)) * smooth(-0.036, -0.046, y) * smooth(-0.076, -0.066, y); // prettier-ignore
    }
    // Lippen und Mundspalte
    if (inside > 0) {
      const w = inside ** 0.6,
        up = M.up(t),
        low = M.low(t);
      z +=
        w *
        (0.0034 * T.lips * bell(0, y, 0, ml + gap * 0.3 + up * 0.5, 1, 0.0042) +
          0.0042 * T.lips * bell(0, y, 0, ml - gap * 0.7 - low * 0.52, 1, 0.0048));
      z -= 0.0042 * inside ** 0.35 * bell(0, y, 0, ml - gap * 0.2, 1, 0.0015 + gap * 0.45);
    }
    z -= 0.0022 * bell(A, y, M.half + 0.002, M.line(1) - 0.0005, 0.005, 0.005);
    // Rinne unter der Nase
    z -= 0.0008 * bell(A, y, 0, -0.054, 0.003, 0.006);
    // Nase: Rücken von der Wurzel zur Spitze, dann steil zurück zur Oberlippe
    {
      const root = 0.009,
        tip = -0.0345 * T.noseLong,
        base = -0.0475 * lerp(1, T.noseLong, 0.6),
        k = clamp((root - y) / (root - tip)),
        high = lerp(0.0045, 0.0215, k ** 1.15) + 0.0022 * T.hook * Math.sin(Math.PI * k),
        w = lerp(0.0072, 0.0108 * T.noseWide, k),
        under = base + 0.0035 * smooth(0.0015, 0.0115, A),
        end = smooth(under - 0.002, under + 0.0095, y);
      z += high * Math.exp(-((A / w) ** 2.2)) * end * smooth(root + 0.021, root - 0.004, y);
      z += 0.0026 * bell(A, y, 0, tip + 0.0005, 0.0075, 0.0065);
      z += 0.0085 * bell(A, y, 0.0128 * T.noseWide, base + 0.0072, 0.0052, 0.0058) * smooth(base - 0.002, base + 0.004, y); // prettier-ignore
      z -= 0.0035 * bell(A, y, 0.0068 * T.noseWide, base + 0.0012, 0.0032, 0.0022);
    }
    return z;
  };

  /** Setzt die Lider auf den Augapfel und öffnet die Lidspalte. `d`: Tiefe nach vorn. */
  const eyelids = (A, y, d) => {
    const dx = A - EYE.x,
      dy = y - EYE.y,
      R = EYE.r + LID,
      q = R * R - dx * dx - dy * dy;
    if (q <= 0) return d;
    const front = EYE.z + Math.sqrt(q);
    const out = over(d, front, 0.0022);
    const el = Math.asin(clamp(dy / R, -1, 1)),
      az = Math.atan2(dx, Math.sqrt(q)),
      t = (az / RAD + 60) / 128;
    if (t > -0.02 && t < 1.02 && el < lids.up(t) + 7 * RAD && el > lids.low(t) - 7 * RAD)
      return EYE.z + Math.sqrt(q) - lerp(0.0014, 0.0045, Math.sin(Math.PI * clamp(t)) ** 0.7);
    return out;
  };

  const at = (a, n, lift = 0, out = new THREE.Vector3(), plain = false) => {
    const [W, F, B, e] = size(n),
      sa = Math.sin(a),
      ca = Math.cos(a),
      x = Math.sign(sa) * Math.abs(sa) ** e * W;
    let y = n * TALL,
      d = Math.sign(ca) * Math.abs(ca) ** e * (ca > 0 ? F : B);
    const front = smooth(0.12, 0.45, ca);
    if (front > 0 && !plain) {
      d += front * relief(x, y);
      if (y < 0.018 && y > -0.018) d = eyelids(Math.abs(x), y, d);
    }
    // Der Unterkiefer steigt zum Ohr hin an, darunter beginnt der Hals
    const jaw = smooth(0.07, -0.035, d) * smooth(-0.03, -0.112, y);
    y += 0.046 * jaw;
    out.set(x, y, -d);
    if (lift) {
      const nx = x / 0.083 ** 2,
        ny = (n * TALL) / TALL ** 2,
        nz = -d / 0.1 ** 2,
        L = Math.hypot(nx, ny, nz) || 1;
      out.x += (lift * nx) / L;
      out.y += (lift * ny) / L;
      out.z += (lift * nz) / L;
    }
    return out;
  };
  /** Texturkoordinate zu einem Punkt des Gesichts von vorn gesehen, in Metern. */
  const uv = (x, y) => {
    const n = clamp(y / TALL, -0.999, 0.999),
      [W, , , e] = size(n),
      s = clamp(Math.abs(x) / W, 0, 0.9999) ** (1 / e);
    return [columnOf(Math.sign(x) * Math.asin(s)), rowOf(n)];
  };
  return { at, uv, size, T, mouth: M, lids };
}

/** Haaransatz: Höhe n über dem Winkel (0 = Stirn, 180 = Nacken). Vor dem Ohr eine Kotelette, über dem Ohr ein Bogen. */
const EDGE = curve([
  [0, 0.64],
  [24, 0.655],
  [40, 0.6],
  [54, 0.4],
  [64, 0.22],
  [72, -0.06],
  [80, -0.12],
  [88, 0.06],
  [100, 0.14],
  [112, 0.05],
  [122, -0.3],
  [145, -0.52],
  [181, -0.56],
]);
export const hairline = (a, { high = 0, f = false } = {}) => {
  const deg = Math.abs(a) / RAD,
    n = EDGE(deg)[0];
  // Frauen: runder Ansatz ohne Koteletten
  return n + high * smooth(70, 20, deg) + (f ? 0.1 * bell(deg, 0, 76, 0, 9, 1) - 0.05 * bell(deg, 0, 40, 0, 16, 1) : 0);
};
/** Bart 0..1: von der Kotelette am Kiefer entlang zum Kinn, dazu der Schnurrbart. Die Lippen bleiben frei. */
export function beardMask(a, n, M) {
  const deg = Math.abs(a) / RAD,
    y = n * TALL,
    x = Math.abs(0.075 * Math.sin(a)),
    cheek = lerp(-0.4, 0.02, smooth(26, 74, deg)) - 0.16 * bell(deg, 0, 34, 0, 14, 1),
    beard = smooth(cheek + 0.03, cheek - 0.07, n) * smooth(92, 80, deg),
    stache =
      smooth(M.half + 0.009, M.half - 0.002, x) * smooth(-0.0495, -0.0535, y) * (1 - 0.6 * bell(x, 0, 0, 0, 0.0035, 1)),
    t = clamp(x / M.half, 0, 1),
    lips =
      x < M.half + 0.002
        ? smooth(M.line(t) + M.up(t) + 0.0015, M.line(t) + M.up(t) - 0.0005, y) *
          smooth(M.line(t) - M.gap(t) - M.low(t) - 0.0025, M.line(t) - M.gap(t) - M.low(t) + 0.0005, y)
        : 0,
    // unter der Unterlippe bleiben links und rechts vom Kinnbart kleine Lücken
    gaps = 0.55 * bell(x, y, 0.014, -0.083, 0.006, 0.004);
  return clamp(Math.max(beard * smooth(-0.044, -0.05, y + 0.02 * smooth(24, 60, deg)), stache) * (1 - lips) - gaps);
}
