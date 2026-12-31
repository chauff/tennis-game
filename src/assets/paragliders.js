import * as THREE from 'three';
import { clamp, lerp, rng } from '../core/noise.js';
import { V, limbGeometry, span } from './animal.js';

const FLAT = 5.6, // halbe Spannweite entlang des Tuchs
  BOW = 0.86, // Winkel vom Scheitel bis zur Flügelspitze
  HIGH = 7.1, // so hoch steht der Schirm über den Tragegurten
  CELLS = 42,
  SPLIT = 3,
  /** Flügelprofil: [Tiefe 0 vorn bis 1 hinten, Höhe], oben von hinten nach vorn, dann unten zurück. */
  PROFILE = [
    [1, 0],
    [0.86, 0.035],
    [0.7, 0.075],
    [0.52, 0.115],
    [0.35, 0.142],
    [0.2, 0.145],
    [0.1, 0.12],
    [0.035, 0.075],
    [0, 0.02],
    [0.03, -0.018],
    [0.12, -0.03],
    [0.35, -0.028],
    [0.65, -0.012],
    [1, 0],
  ];

/** Stoff, durch den die Sonne scheint: leuchtet ein wenig in seiner eigenen Farbe. */
const sailcloth = (glow = 0.24) => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62 });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `totalEmissiveRadiance += vColor.rgb * ${glow.toFixed(2)};`,
    );
  };
  m.customProgramCacheKey = () => `sail${glow}`;
  return m;
};

/** Netz aus `cols` mal `rows` Punkten. `at(i, k)` liefert Punkt und Farbe. */
function grid(cols, rows, at) {
  const pos = [],
    col = [],
    ix = [];
  for (let i = 0; i < cols; i++)
    for (let k = 0; k < rows; k++) {
      const [p, c] = at(i, k);
      pos.push(...p);
      col.push(c.r, c.g, c.b);
      if (i < cols - 1 && k < rows - 1) {
        const a = i * rows + k;
        ix.push(a, a + rows, a + 1, a + 1, a + rows, a + rows + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

const cords = (points, opacity = 0.5) =>
    new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)),
      new THREE.LineBasicMaterial({ color: '#2a2d33', transparent: true, opacity }),
    ),
  std = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });

/** Legt Glieder zwischen zwei Punkte in `group`. */
const limbs = (group) => (r0, r1, from, to, mat) => {
  const m = new THREE.Mesh(limbGeometry(r0, r1, 2), mat);
  span(m, V(...from), V(...to));
  group.add(m);
};

/** Mitte und Tiefe einer Rippe bei `u` (-1..1). */
function rib(u) {
  const arc = u * BOW,
    r = FLAT / BOW;
  return {
    arc,
    x: Math.sin(arc) * r,
    y: HIGH + (Math.cos(arc) - 1) * r,
    chord: 2.7 * Math.sqrt(1 - 0.9 * u * u),
    // Die Spitzen sind etwas nach hinten gezogen
    z: 0.35 * u * u,
  };
}

/**
 * Gleitschirm: ein schlanker Flügel aus prallen Kammern, Leinen, die sich nach unten bündeln, und ein Pilot im Liegegurtzeug (`pilot`).
 * Spannweite 10 m, fliegt nach -z. `hang`: [x, y, z] der Tragegurte.
 */
export function createWing([a, b, c], { pilot = true, hang = pilot ? [0.22, 1.02, 0.12] : [0.22, 0.55, 0] } = {}) {
  const g = new THREE.Group(),
    tones = [a, b, c].map((v) => new THREE.Color(v)),
    seam = new THREE.Color(),
    cols = CELLS * SPLIT + 1;
  const cloth = grid(cols, PROFILE.length, (i, k) => {
    const u = (i / (cols - 1)) * 2 - 1,
      { arc, x, y, z, chord } = rib(u),
      [t, h] = PROFILE[k],
      // Zwischen zwei Rippen bläht sich die Kammer
      full = Math.sin(((i % SPLIT) / SPLIT) * Math.PI),
      up = (h * (1 + 0.16 * full) + Math.sign(h) * 0.006 * full) * chord,
      s = Math.abs(u);
    // Farben: Grundton, helle Spitzen, dazwischen ein Streifen, vorn eine Kante
    const tone = s > 0.74 ? tones[1] : s > 0.62 || (t < 0.08 && h > 0) ? tones[2] : tones[0];
    seam.copy(tone).multiplyScalar(i % SPLIT ? 1 : 0.8);
    return [[x + Math.sin(arc) * up, y + Math.cos(arc) * up, z + (t - 0.4) * chord], seam];
  });
  g.add(new THREE.Mesh(cloth, sailcloth()));
  // Leinen: aus je zwei Rippen und drei Reihen zu Knoten, von dort zum Tragegurt
  const lines = [];
  for (const s of [-1, 1])
    for (const row of [0.08, 0.36, 0.72])
      for (let n = 0; n < 4; n++) {
        const root = [s * hang[0], hang[1], hang[2] + (row - 0.36) * 0.12],
          mid = rib(s * (0.17 + n * 0.23)),
          knot = [0, 1, 2].map((q) => lerp(root[q], [mid.x, mid.y, mid.z + (row - 0.4) * mid.chord][q], 0.66));
        lines.push(...root, ...knot);
        for (const d of [-0.075, 0.075]) {
          const e = rib(s * (0.17 + n * 0.23 + d));
          lines.push(...knot, e.x, e.y - 0.02, e.z + (row - 0.4) * e.chord);
        }
      }
  g.add(cords(lines, 0.42));
  if (!pilot) return g;
  const put = limbs(g),
    suit = std(b),
    dark = std('#20242c'),
    pod = std(a, 0.55);
  // Halb liegend: der Rücken im Protektor, die Beine im Sack nach vorn
  put(0.25, 0.23, [0, 0.12, 0.42], [0, 0.42, 0.52], dark);
  put(0.24, 0.2, [0, 0.12, 0.3], [0, 0.14, -0.35], pod);
  put(0.2, 0.09, [0, 0.14, -0.35], [0, 0.24, -1.1], pod);
  put(0.18, 0.17, [0, 0.2, 0.22], [0, 0.58, 0.36], suit);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12).scale(1, 1.05, 1.15), std(c, 0.35)),
    visor = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10).scale(0.95, 0.6, 0.8), std('#11151c', 0.15));
  helmet.position.set(0, 0.85, 0.3);
  visor.position.set(0, 0.83, 0.2);
  g.add(helmet, visor);
  for (const s of [-1, 1]) {
    put(0.018, 0.018, [s * 0.16, 0.5, 0.26], [s * hang[0], hang[1], hang[2]], dark);
    put(0.06, 0.05, [s * 0.2, 0.56, 0.32], [s * 0.4, 0.62, 0.12], suit);
    put(0.05, 0.04, [s * 0.4, 0.62, 0.12], [s * 0.34, 0.95, 0.06], suit);
  }
  return g;
}

/** Drachen: gespanntes Dreieckssegel mit Kielrohr, Steuerbügel und einem Piloten, der bäuchlings darunter liegt. Fliegt nach -z. */
export function createDelta([a, b, c]) {
  const g = new THREE.Group(),
    tones = [a, b, c].map((v) => new THREE.Color(v)),
    tone = new THREE.Color(),
    COLS = 61,
    ROWS = 9,
    TOP = 1.75,
    edge = (u) => {
      const w = Math.abs(u);
      return {
        front: -1.75 + 3.05 * w ** 0.94,
        back: 0.95 + 0.62 * w - 0.3 * Math.sin(w * Math.PI),
        y: TOP + 0.42 * w,
      };
    },
    sail = grid(COLS, ROWS, (i, k) => {
      const u = (i / (COLS - 1)) * 2 - 1,
        w = Math.abs(u),
        t = k / (ROWS - 1),
        { front, back, y } = edge(u),
        // Das Tuch bauscht sich beiderseits des Kiels nach oben, zwischen den Latten steht es straff
        belly = Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.8) * 0.2 * (1 - w * 0.75) * clamp(w * 6),
        batten = i % 6 === 0 ? 0.84 : 1;
      tone.copy(t < 0.2 ? tones[1] : t + w * 0.75 > 1.05 ? tones[2] : tones[0]).multiplyScalar(batten);
      return [[u * 4.9, y + belly, lerp(front, back, t)], tone];
    });
  g.add(new THREE.Mesh(sail, sailcloth()));
  const put = limbs(g),
    pipe = std('#c9ced6', 0.35),
    dark = std('#20242c'),
    suit = std(c),
    tip = edge(1),
    bar = [0.72, 0.1, -0.35];
  put(0.03, 0.03, [0, TOP - 0.03, -1.8], [0, TOP - 0.03, 1.3], pipe);
  for (const s of [-1, 1]) {
    put(0.045, 0.03, [0, TOP - 0.02, -1.75], [s * 4.9, tip.y - 0.02, tip.front], pipe);
    put(0.03, 0.03, [0, TOP - 0.02, -0.1], [s * 3, TOP + 0.22, 0.12], pipe);
    put(0.022, 0.022, [0, TOP, -0.1], [s * bar[0], bar[1], bar[2]], pipe);
    put(0.07, 0.05, [s * 0.18, 0.72, -0.28], [s * 0.34, 0.42, -0.2], suit);
    put(0.05, 0.04, [s * 0.34, 0.42, -0.2], [s * 0.36, 0.12, -0.35], suit);
  }
  put(0.022, 0.022, [-bar[0], bar[1], bar[2]], [bar[0], bar[1], bar[2]], pipe);
  // Bäuchlings im Liegesack, der Kopf vorn
  put(0.2, 0.22, [0, 0.72, -0.3], [0, 0.7, 0.35], suit);
  put(0.22, 0.1, [0, 0.7, 0.35], [0, 0.78, 1.35], dark);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), std(b, 0.35));
  helmet.position.set(0, 0.82, -0.56);
  g.add(helmet);
  const wires = [];
  for (const s of [-1, 1])
    for (const to of [
      [0, TOP, -1.7],
      [0, TOP, 1.25],
      [s * 3, TOP + 0.2, 0.12],
    ])
      wires.push(s * bar[0], bar[1], bar[2], ...to);
  wires.push(0, 0.9, 0.05, 0, TOP, 0);
  g.add(cords(wires, 0.6));
  return g;
}

const KINDS = { wing: createWing, delta: createDelta };

/**
 * Gleitschirme und Drachen, die in weiten Bögen in der Thermik kreisen.
 *   flights: [{ at: [x, y, z] Mitte des Kreises, radius, seconds: eine Runde, kind: 'wing' oder 'delta' }]
 *   colors: Farben je Flieger, size: Größe, rise: Auf und Ab in Metern
 */
export function createParagliders({
  flights,
  colors = [
    ['#e9501f', '#f7f1e4', '#f6b72a'],
    ['#1f5fc4', '#f2f4f7', '#e8342f'],
    ['#f3c61d', '#ffffff', '#1c8f8a'],
  ],
  size = 1.6,
  rise = 5,
}) {
  const object = new THREE.Group(),
    r = rng(5),
    all = flights.map(({ at, radius = 40, seconds = 46, kind = 'wing' }, i) => {
      const wing = KINDS[kind](colors[i % colors.length]);
      wing.scale.setScalar(size);
      wing.rotation.order = 'YXZ';
      object.add(wing);
      return { wing, at, radius, w: ((i % 2 ? -1 : 1) * 6.283) / seconds, a: r() * 6.283, phase: r() * 6 };
    });
  return {
    object,
    update(dt, time) {
      for (const f of all) {
        f.a += f.w * dt;
        f.wing.position.set(
          f.at[0] + Math.cos(f.a) * f.radius,
          f.at[1] + Math.sin(f.a * 0.5 + f.phase) * rise,
          f.at[2] + Math.sin(f.a) * f.radius * 0.7,
        );
        fly(f.wing, -Math.sin(f.a) * f.w * f.radius, Math.cos(f.a) * f.w * f.radius * 0.7, f.w, time + f.phase);
      }
    },
  };
}

/** Dreht einen Flieger in seine Flugrichtung (`vx`, `vz`) und legt ihn in die Kurve: `turn` > 0 heißt rechtsherum. */
export function fly(wing, vx, vz, turn, time, bank = 0.3) {
  wing.rotation.set(
    0.035 * Math.sin(time * 0.9),
    Math.atan2(-vx, -vz),
    -Math.sign(turn) * bank + 0.05 * Math.sin(time * 0.7),
  );
}
