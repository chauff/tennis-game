import * as THREE from 'three';
import { clamp, fbm, rng } from '../../core/noise.js';
import { Batch } from '../street/batch.js';
import { Ring, extrude as extruded, panel as wallPanel } from '../ring.js';
import { ruinMaterials, wallUV } from './walls.js';

const extrude = (s, depth) => extruded(s, depth, wallUV),
  panel = (w, h, depth, hole, top) => wallPanel(w, h, depth, hole, { top, uv: wallUV });

/** Helle und dunkle Felder, damit die Fassade nicht aus lauter gleichen Teilen besteht. */
const stone = (r, base) => `#${new THREE.Color(base).multiplyScalar(0.8 + r() * 0.34).getHexString()}`;

/** Ein Geschoss aus Bögen mit Halbsäulen und Gesims. `sky(deg)`: durch diesen Bogen sieht man den Himmel. */
function arcade(
  b,
  ring,
  r,
  {
    d = 0,
    from,
    to,
    y,
    h,
    bay = 6.8,
    w = 4.1,
    tall,
    depth = 2.4,
    kind = 'travertine',
    color,
    columns = true,
    sky,
    inside = 'dark',
    cornice = 1.3,
    ragged,
  },
) {
  // prettier-ignore
  const list = ring.bays(from, to, d, bay),
    round = new THREE.CylinderGeometry(0.62, 0.7, h - cornice - 0.9, 9, 1, true, -Math.PI / 2, Math.PI);
  for (const q of list) {
    b.at = q.lay(y);
    const c = stone(r, color);
    b.add(kind, panel(q.w, h, depth, { w, h: tall }, ragged && ((x) => h - ragged * (0.5 + fbm(q.i * 0.9 + x * 0.3, y, 3)))), 0, 0, 0, c); // prettier-ignore
    if (!sky?.(q.deg)) b.box(inside, w + 0.2, tall + 0.2, 0.05, q.w / 2, tall / 2, -depth * 0.86);
    // Kämpfer am Ansatz des Bogens
    for (const s of [-1, 1]) b.box(kind, 0.7, 0.42, 0.5, q.w / 2 + s * (w / 2 + 0.3), tall - w / 2, 0.1, c);
    if (ragged) continue;
    b.box(kind, q.w + 0.5, cornice * 0.62, 0.7, q.w / 2, h - cornice * 0.62, 0.35, c);
    b.box(kind, q.w + 0.9, cornice * 0.34, 1.5, q.w / 2, h - cornice * 0.17, 0.6, c);
    if (!columns) continue;
    b.add(kind, round, 0, (h - cornice + 0.9) / 2, 0.1, c);
    b.box(kind, 1.7, 0.9, 0.9, 0, 0.45, 0.35, c);
    b.box(kind, 1.75, 0.7, 0.95, 0, h - cornice - 0.3, 0.35, c);
  }
}

/** Oberstes Geschoss: geschlossene Wand mit flachen Pfeilern, kleinen Fenstern, Konsolen und Kranzgesims. */
function attic(b, ring, r, { d = 0, from, to, y, h, bay = 6.8, depth = 2, color }) {
  for (const q of ring.bays(from, to, d, bay)) {
    b.at = q.lay(y);
    const c = stone(r, color),
      k = 'travertine';
    b.add(k, panel(q.w, h, depth, q.i % 2 ? { w: 1.7, h: 2.3, y: h * 0.3, square: true } : null), 0, 0, 0, c);
    b.box(k, 1.3, h - 1.6, 0.4, 0, (h - 1.6) / 2, 0.15, c);
    b.box(k, q.w + 0.3, 0.7, 0.6, q.w / 2, 0.6, 0.25, c);
    for (let i = 0; i < 3; i++) b.box(k, 0.6, 0.9, 0.9, q.w * (i / 3 + 0.17), h * 0.68, 0.4, c);
    b.box(k, q.w + 0.8, 0.8, 1.5, q.w / 2, h - 1.2, 0.55, c);
    for (let i = 0; i < 4; i++) {
      const e = r() * 0.8;
      b.box(k, q.w / 4 + 0.05, 0.5 + e, 1.3, (q.w * (i + 0.5)) / 4, h - 0.8 + (0.5 + e) / 2, -0.2, stone(r, color));
    }
  }
}

/**
 * Das Kolosseum von außen, wie man es von der Via Sacra sieht: links steht der hohe Außenring noch, an der Bruchkante stützt ihn
 * ein schräger Ziegelpfeiler, rechts davon ist nur der niedrigere innere Ring übrig. Es entsteht nur die Seite zum Betrachter.
 * `cut`: Winkel der Bruchkante, `tall`: Streckung in der Höhe, `night` 0..1: Bögen von innen beleuchtet.
 */
export function createColosseum(shared, { rx = 78, rz = 84, cut = 197, tall = 1.2, night = 0, fill, tones = {} } = {}) {
  const ring = new Ring(rx, rz),
    b = new Batch(),
    r = rng(31),
    { pale = '#ffffff', warm = '#e6c6a2', brick = '#b98560' } = tones,
    H = [12.2, 12.6, 12.3, 14.6].map((h) => (h * tall) / 1.2),
    Y = H.map((_, i) => H.slice(0, i).reduce((a, h) => a + h, 0)),
    inside = night ? 'vaultLit' : 'vault',
    end = 292;
  // Außenring: unten reicht er weiter nach rechts als oben
  const outer = { color: pale, inside };
  arcade(b, ring, r, { ...outer, from: 166, to: end, y: Y[0], h: H[0], tall: 8.4 });
  arcade(b, ring, r, { ...outer, from: cut - 10, to: end, y: Y[1], h: H[1], tall: 8.2 });
  arcade(b, ring, r, { ...outer, from: cut, to: end, y: Y[2], h: H[2], tall: 8.1, sky: (deg) => deg < cut + 27 });
  attic(b, ring, r, { from: cut, to: end, y: Y[3], h: H[3], color: pale });
  // Bruchkante: Schnitt durch die Mauer und davor der schräge Stützpfeiler
  const top = Y[3] + H[3],
    [edge] = ring.bays(cut - 13, cut, -0.4, 60),
    spur = new THREE.Shape(),
    foot = Y[2] - 0.2,
    n = 9;
  spur.moveTo(0, foot);
  spur.lineTo(edge.w, foot);
  spur.lineTo(edge.w, foot + 1.5);
  for (let i = n; i >= 0; i--) {
    const q = i / n,
      y = foot + 1.5 + (top - 2.6 - foot - 1.5) * (1 - q) ** 1.25;
    spur.lineTo(edge.w * q + 0.2, y);
    if (i) spur.lineTo(edge.w * (q - 0.35 / n), y + 0.6);
  }
  b.at = edge.lay(0);
  // Das Feld blickt nach außen, seine x-Achse läuft von der Bruchkante weg nach rechts
  b.add('travertine', extrude(spur, 5), 0, 0, 0, brick);
  // Innerer Ring: zwei Geschosse Bögen, darüber eine Ziegelwand mit kleinen Fenstern
  const inner = { d: -12, from: 58, to: cut + 6, bay: 6.1, w: 3.5, color: warm, inside, columns: false };
  arcade(b, ring, r, { ...inner, y: 0, h: 12.6, tall: 8.6 });
  arcade(b, ring, r, { ...inner, y: 12.6, h: 11.4, tall: 7.4, sky: (deg) => Math.abs(deg - 181) < 2.5 });
  for (const q of ring.bays(inner.from, inner.to, -12, 6.1)) {
    b.at = q.lay(24);
    // Rechts steht die Wand gleichmäßig hoch, zur Bruchkante hin ist sie stärker ausgebrochen
    const h = 9.5 - 5 * clamp((q.deg - 176) / 14),
      bricked = q.deg > 168 || fbm(q.i * 0.4, 3, 2) > 0.1;
    b.add(
      'travertine',
      panel(q.w, h, 2, q.i % 3 === 1 && h > 7 ? { w: 1.5, h: 2.2, y: 3.4, square: true } : null, (x) =>
        Math.max(6.4 * clamp(h / 7), h - 1.6 * (0.45 + fbm(q.i * 0.7 + x * 0.25, 5, 3))),
      ),
      0,
      0,
      0,
      stone(r, bricked ? brick : warm),
    );
    b.box('travertine', 1.1, h - 2.2, 0.5, 0, (h - 2.2) / 2, 0.15, stone(r, warm));
  }
  b.at = new THREE.Matrix4();
  const g = b.build(ruinMaterials(shared, { fill }), { shadow: false });
  g.traverse((m) => (m.receiveShadow = false));
  return g;
}
