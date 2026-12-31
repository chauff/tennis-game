import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';
import { clamp, lerp, rng, smoothstep as smooth } from '../../core/noise.js';
import { TALL, angleOf, beardMask, hairline, heightOf, rowOf } from './shape.js';
import { createStrips } from './strips.js';

/**
 * Haare aus vielen schmalen Bändern mit ausgefransten Spitzen über einer weichen Haube. Jede Frisur ist ein Eintrag in `STYLES`.
 * Alles zusammen ist ein Netz.
 */

const LANES = 4,
  SOLID = 0.86; // rechts davon ist das Bild deckend, für Hauben und Zopfgummi
let strandMap;
/** Vier Bahnen mit Haaren, oben die Wurzel, unten laufen sie in Spitzen aus. Die Farbe kommt aus dem Material. */
const strands = () => {
  if (strandMap) return strandMap;
  strandMap = canvasTexture(
    1024,
    512,
    (c, r, W, H) => {
      c.clearRect(0, 0, W, H);
      const lane = (W * SOLID) / LANES;
      c.lineCap = 'round';
      const hairs = (x0, x1, n, taper) => {
        for (let i = 0; i < n; i++) {
          const k = r(),
            x = lerp(x0, x1, k),
            mid = (x0 + x1) / 2,
            edge = 1 - Math.abs(k * 2 - 1),
            end = taper ? H * lerp(0.42, 1, r() ** 0.7) * lerp(0.62, 1, edge) : H * 1.1,
            l = Math.round(lerp(96, 235, r() ** 1.1) * (i < n * 0.4 ? 0.62 : 1)),
            to = taper ? lerp(x, mid, 0.3 * r()) + (r() - 0.5) * 16 : x + (r() - 0.5) * 8;
          c.strokeStyle = `rgb(${l},${l},${l})`;
          // zur Spitze hin dünner: drei Stücke mit abnehmender Breite
          const w = 1.1 + r() * 1.5,
            from = taper ? r() ** 1.4 * 0.2 : 0;
          for (const [a, b, f] of [
            [0, 0.62, 1],
            [0.55, 0.86, 0.66],
            [0.82, 1, 0.36],
          ]) {
            c.lineWidth = w * f;
            c.beginPath();
            for (let q = 0; q <= 5; q++) {
              const t = Math.max(from, lerp(a, b, q / 5));
              c.lineTo(lerp(x, to, t * t) + Math.sin(t * 5 + i) * 1.6, t * end - 4);
            }
            c.stroke();
          }
        }
      };
      for (let i = 0; i < LANES; i++) hairs(i * lane + 12, (i + 1) * lane - 12, 230, true);
      c.fillStyle = '#8c8c8c';
      c.fillRect(W * SOLID, 0, W, H);
      hairs(W * SOLID + 2, W + 4, 330, false);
    },
    9,
  );
  strandMap.wrapT = THREE.MirroredRepeatWrapping;
  strandMap.anisotropy = 8;
  strandMap.userData.shared = true;
  return strandMap;
};

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Mitte der Kopfkugel in Einheiten: Punkt im Raum zur Richtung auf der Einheitskugel. */
const BALL = V(0.0835, TALL, 0.104);
const KNOT = V(0, 0.028, 0.115);

/**
 * Frisuren. root(q): Dichte 0..1 an der Stelle q der Einheitskugel, flow(q, r): Richtung, in die das Haar wächst (Raum),
 * long(q): Länge in Metern, low, high: Abstand von der Kopfhaut am Ansatz und in der Mitte, fall: wie stark es nach unten hängt,
 * wide: Breite der Strähnen, count: Zahl, cap: Dicke der Haube darunter, curl: Locken, high am Ansatz: siehe `hairline`.
 */
const top = (q) => smooth(0.28, 0.68, q.y);
export const STYLES = {
  /** Kurz mit Seitenscheitel. */
  kurz: {
    count: 620,
    wide: 0.0095,
    cap: 0.0045,
    flow: (q, r) => {
      const t = top(q),
        part = smooth(0.24, 0.4, q.x);
      return V(
        lerp(0.1 * Math.sign(q.x), lerp(-1, 0.9, part), t) + (r() - 0.5) * 0.5,
        lerp(-0.9, 0.25, t),
        lerp(q.z < 0 ? 0.55 : 0.25, -0.35, t) + (r() - 0.5) * 0.4,
      );
    },
    long: (q) => lerp(0.022, 0.058, top(q)),
    low: 0.004,
    high: (q) => lerp(0.0055, 0.0145 + 0.006 * smooth(0.1, -0.6, q.z), top(q)),
    fall: 0.25,
  },
  /** Zurückgekämmt, oben länger. */
  zurueck: {
    count: 520,
    wide: 0.0105,
    cap: 0.005,
    edge: { high: 0.03 },
    flow: (q, r) => {
      const t = top(q);
      return V(0.35 * q.x * (1 - t) + (r() - 0.5) * 0.3, lerp(-0.75, 0.35 * smooth(0.2, -0.6, q.z), t), 1);
    },
    long: (q) => lerp(0.024, 0.078, top(q)),
    low: 0.004,
    high: (q) => lerp(0.0055, 0.012 + 0.012 * smooth(0, -0.7, q.z), top(q)),
    fall: 0.3,
  },
  /** Etwas länger und locker, fällt in die Stirn. */
  wild: {
    count: 640,
    wide: 0.0115,
    cap: 0.006,
    flow: (q, r) => {
      const t = top(q);
      return V(
        lerp(0.2 * q.x, q.x * 0.9 + 0.35, t) + (r() - 0.5) * 0.9,
        lerp(-1, 0.1, t),
        lerp(q.z < 0 ? 0.3 : 0.1, q.z + 0.05, t) + (r() - 0.5) * 0.7,
      );
    },
    long: (q) => lerp(0.05, 0.064, top(q)),
    low: 0.005,
    high: (q) => lerp(0.0095, 0.017, top(q)),
    fall: 0.55,
  },
  /** Kurze Locken. */
  locken: {
    count: 760,
    wide: 0.0085,
    cap: 0.012,
    curl: 1,
    flow: (q, r) => V(r() - 0.5, r() - 0.5, r() - 0.5),
    long: (q) => lerp(0.026, 0.044, top(q)),
    low: 0.007,
    high: (q) => lerp(0.012, 0.024, top(q)),
    fall: 0.1,
  },
  /** Sehr kurz geschoren. */
  stoppel: { count: 0, cap: 0.0026, flow: () => V(0, -1, 0), long: () => 0, low: 0, high: () => 0, fall: 0 },
  /** Haarkranz. */
  glatze: {
    count: 260,
    wide: 0.009,
    cap: 0.003,
    root: (q) => smooth(0.36, 0.2, q.y) * smooth(-0.5, -0.15, q.z + 0.25),
    flow: (q, r) => V(0.1 * q.x, -0.8, 0.5 + (r() - 0.5) * 0.5),
    long: () => 0.02,
    low: 0.003,
    high: () => 0.005,
    fall: 0.3,
  },
  /** Zum Pferdeschwanz gebunden. */
  zopf: {
    count: 420,
    wide: 0.012,
    cap: 0.0018,
    tied: true,
    flow: (q) => KNOT.clone().sub(q.clone().multiply(BALL)),
    long: (q) => Math.min(0.16, KNOT.distanceTo(q.clone().multiply(BALL)) * 1.12),
    low: 0.0045,
    high: () => 0.0085,
    fall: 0,
    tail: { count: 130, long: 0.23, wide: 0.012, spread: 0.018 },
  },
  /** Dutt am Hinterkopf. */
  dutt: {
    count: 420,
    wide: 0.012,
    cap: 0.0018,
    tied: true,
    flow: (q) => KNOT.clone().sub(q.clone().multiply(BALL)),
    long: (q) => Math.min(0.16, KNOT.distanceTo(q.clone().multiply(BALL)) * 1.12),
    low: 0.0045,
    high: () => 0.0095,
    fall: 0,
    bun: 0.031,
  },
  /** Offen bis über die Schultern, Seitenscheitel. */
  offen: {
    count: 760,
    wide: 0.0135,
    cap: 0.007,
    flow: (q, r) =>
      V(
        (q.x > 0.16 ? 1 : -1) + (r() - 0.5) * 0.3,
        0.15 + 0.5 * smooth(-0.55, -0.85, q.z),
        0.5 + 0.9 * smooth(-0.4, -0.85, q.z) + (r() - 0.5) * 0.4,
      ),
    long: (q) => lerp(0.17, 0.27, smooth(-0.5, 0.7, q.y)),
    low: 0.006,
    high: (q) => lerp(0.011, 0.016, top(q)),
    fall: 1,
    drape: 0.02,
  },
  /** Kinnlang. */
  bob: {
    count: 520,
    wide: 0.013,
    cap: 0.007,
    flow: (q, r) =>
      V(
        (q.x > -0.12 ? 1 : -1) + (r() - 0.5) * 0.25,
        0.15 + 0.5 * smooth(-0.55, -0.85, q.z),
        0.2 + 0.5 * smooth(-0.4, -0.85, q.z) + (r() - 0.5) * 0.3,
      ),
    long: (q) => lerp(0.055, 0.165, smooth(-0.5, 0.75, q.y)),
    low: 0.006,
    high: (q) => lerp(0.013, 0.017, top(q)),
    fall: 1,
    drape: 0.012,
  },
};

/** Schiebt einen Punkt so weit nach außen, dass er mindestens `lift` über der Kopfhaut liegt. Liefert die Richtung nach außen in `n`. */
function outside(shape, p, lift, n) {
  const q = n.copy(p).divide(BALL),
    len = q.length() || 1;
  q.divideScalar(len);
  const s = shape.at(Math.atan2(q.x, -q.z), clamp(q.y, -0.999, 0.999), 0, tmp, true),
    r = s.length() + lift,
    d = p.length();
  // unterhalb des Kiefers nach außen drücken, nicht nach unten
  if (d < r) p.multiplyScalar(r / d);
  return q;
}
const tmp = V();

/** Haare eines Kopfes als Geometrie. `share`: Anteil der Strähnen, `covered`: unter Mütze oder Hut, `beard`: Vollbart. */
export function hairGeometry(shape, { style = 'kurz', share = 1, covered, beard, seed = 1, fine = 1 }) {
  const S = STYLES[style],
    r = rng(seed + 7),
    g = createStrips(),
    f = shape.T.f,
    edgeAt = (a) => hairline(a, { ...S.edge, f }),
    root = (a, n, q) =>
      smooth(edgeAt(a) - 0.01, edgeAt(a) + 0.07, n) * (S.root?.(q) ?? 1) * (covered ? smooth(0.32, 0.12, q.y) : 1);
  const n = V(),
    p = V(),
    d = V(),
    side = V(),
    e = V(),
    q = V();
  const solid = (u) => SOLID + 0.02 + 0.1 * u;

  // Haube: weiche Fläche unter den Strähnen, außerhalb des Haaransatzes verschwindet sie in der Haut
  const cols = Math.round(56 * lerp(0.6, 1, fine)),
    rows = Math.round(34 * lerp(0.6, 1, fine)),
    lastRow = rowOf(-0.75);
  for (let j = 0; j <= rows; j++) {
    const m = heightOf((j / rows) * lastRow),
      list = [],
      uvs = [],
      shades = [];
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        a = angleOf(u);
      q.set(Math.sin(a) * Math.sqrt(1 - m * m), m, -Math.cos(a) * Math.sqrt(1 - m * m));
      const k = root(a, m - 0.05, q) * (covered && m > 0.2 ? 0 : 1),
        wave = S.curl ? 0.004 * Math.sin(a * 11 + m * 9) * Math.sin(m * 17 + a * 3) : 0.0008 * Math.sin(a * 37),
        t = top(q);
      shape.at(a, m, lerp(-0.024, S.cap * lerp(0.8, 1.35, t) * smooth(0.02, 0.3, m - edgeAt(a)) + wave, k), p, true);
      list.push(p.toArray());
      if (!S.count) uvs.push([solid(Math.abs(((u * 60) % 2) - 1)), m * 9 + Math.sin(u * 90)]);
      else uvs.push(S.tied ? [solid(0.5 + 0.5 * Math.sin(Math.atan2(p.x, p.y - KNOT.y) * 3)), p.z * 5] : [solid(Math.abs(((u * 14) % 2) - 1)), m * 1.1]); // prettier-ignore
      shades.push(S.count ? 0.62 : 0.9);
    }
    g.row(list, uvs, false, shades);
  }

  const seg = fine < 1 ? 4 : 7;
  /** Eine Strähne ab Punkt `p` in Richtung `d`. `lift(t)`: Abstand vom Kopf, `free`: hängt frei. */
  const ribbon = ({ long, wide, lift, fall, curl = 0, drape = 0, tint, bow = 0.0016, end = 1 }) => {
    g.fresh();
    const lane = Math.floor(r() * LANES),
      u0 = (lane * SOLID) / LANES,
      step = long / seg,
      phase = r() * 6.3,
      turn = (r() < 0.5 ? -1 : 1) * curl;
    d.normalize();
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      outside(shape, p, lift(t), n);
      if (p.y < -0.06 && drape) {
        // Hals und Schultern: das Haar weicht nach außen und hinten aus
        const R = Math.hypot(p.x, p.z - 0.012),
          need = 0.066 + drape * smooth(-0.06, -0.2, p.y) + lift(t);
        if (R < need) {
          p.x *= need / R;
          p.z = 0.012 + ((p.z - 0.012) * need) / R;
        }
        n.set(p.x, 0.02, p.z - 0.012).normalize();
      }
      // Das Gesicht bleibt frei
      if (drape && p.z < -0.02 && p.y < 0.05 && Math.abs(p.x) < 0.076) p.x = Math.sign(p.x || 1) * 0.076;
      side.crossVectors(d, n).normalize();
      if (curl) side.applyAxisAngle(n, 0.5 * Math.sin(phase + t * 9));
      const w = wide * lerp(0.75, 1, smooth(0, 0.3, t)) * lerp(1, 0.72, t ** 2) * 0.5,
        list = [],
        uvs = [],
        shades = [];
      for (const k of [-1, 0, 1]) {
        e.copy(p)
          .addScaledVector(side, k * w)
          .addScaledVector(n, k ? -bow : 0);
        list.push(e.toArray());
        uvs.push([u0 + ((k + 1) / 2) * (SOLID / LANES) * 0.94 + 0.006, 1 - t * end]);
        shades.push(tint * lerp(0.72, 1.05, smooth(0, 0.45, t)));
      }
      g.row(list, uvs, false, shades);
      if (curl) d.applyAxisAngle(n, turn * (1.1 + 0.5 * Math.sin(phase + i)));
      d.y -= fall * lerp(0.15, 1, smooth(0.35, -0.1, n.y)) * 0.75;
      d.addScaledVector(n, -d.dot(n)).normalize();
      p.addScaledVector(d, step);
    }
  };
  /** Zufällige Stelle der Kopfhaut. */
  const spot = (mask) => {
    for (let i = 0; i < 160; i++) {
      q.set(r() * 2 - 1, r() * 1.65 - 0.65, r() * 2 - 1);
      const l = q.length();
      if (l > 1 || l < 0.2) continue;
      q.divideScalar(l);
      const a = Math.atan2(q.x, -q.z);
      if (mask(a, q.y, q) > r() * 0.9 + 0.1) return a;
    }
    return null;
  };

  const total = Math.round(S.count * share);
  for (let i = 0; i < total; i++) {
    // ein Teil sitzt genau am Haaransatz, damit der Rand dicht und fein ist
    const rim = i % 2 < 1,
      a = spot(rim ? (w, m, v) => root(w, m, v) * smooth(0.24, 0.1, m - edgeAt(w)) : root);
    if (a === null) continue;
    const c = q.clone(),
      layer = (i + r()) / total, // spätere liegen weiter außen
      hi = S.high(c) * lerp(0.62, 1.12, layer);
    d.copy(S.flow(c, r));
    shape.at(a, c.y, rim ? 0.0004 : S.low * 0.6, p, true);
    ribbon({
      long: S.long(c) * lerp(0.8, 1.2, r()),
      wide: (S.wide * lerp(0.75, 1.25, r()) * (rim ? 0.8 : 1)) / share ** 0.45,
      lift: (t) => lerp(rim ? 0.0008 : S.low * 0.7, hi, smooth(0, 0.35, t)) - (S.tied ? 0.003 * t ** 4 : 0.001 * t),
      fall: S.fall * lerp(0.7, 1.2, r()),
      curl: S.curl,
      drape: S.drape && !covered ? S.drape * lerp(0.6, 1.3, layer) : S.drape && 0.01,
      tint: lerp(0.8, 1.14, r()),
      end: S.tied ? 0.55 : 1,
    });
  }
  // Pferdeschwanz: Strähnen, die ab dem Zopfgummi in einem Bogen nach unten schwingen
  if (S.tail) {
    const T = S.tail,
      m = Math.round(T.count * lerp(0.45, 1, share));
    for (let i = 0; i < m; i++) {
      const w = r() * 6.2832,
        k = Math.sqrt(r()),
        dx = Math.cos(w) * k,
        dy = Math.sin(w) * k,
        long = T.long * lerp(0.72, 1.05, r());
      g.fresh();
      const lane = Math.floor(r() * LANES),
        u0 = (lane * SOLID) / LANES,
        tint = lerp(0.78, 1.12, r()) * lerp(0.8, 1.05, k);
      for (let j = 0; j <= seg + 1; j++) {
        const t = j / (seg + 1),
          fat = lerp(0.0085, T.spread, smooth(0, 0.35, t)) * lerp(1, 0.5, smooth(0.6, 1, t)),
          ang = lerp(-0.35, 1.72, smooth(0, 0.42, t)),
          // Weg des Zopfs: erst nach hinten, dann nach unten
          y = KNOT.y + 0.012 * Math.sin(Math.PI * clamp(t * 3)) - long * Math.max(0, t - 0.1) ** 1.1,
          z = KNOT.z + 0.045 * smooth(0, 0.28, t) - 0.03 * smooth(0.4, 1, t);
        n.set(dx, dy * Math.cos(ang), dy * Math.sin(ang)).normalize();
        p.set(n.x * fat * k, y + n.y * fat * k, z + n.z * fat * k);
        side.set(-n.z, 0, n.x);
        if (side.lengthSq() < 0.01) side.set(1, 0, 0);
        side.normalize();
        const half = (T.wide / 2) * lerp(1, 0.7, t),
          list = [],
          uvs = [];
        for (const h of [-1, 0, 1]) {
          e.copy(p)
            .addScaledVector(side, h * half)
            .addScaledVector(n, h ? -0.002 : 0);
          list.push(e.toArray());
          uvs.push([u0 + ((h + 1) / 2) * (SOLID / LANES) * 0.94 + 0.006, 1 - t]);
        }
        g.row(list, uvs, false, [tint, tint, tint]);
      }
    }
  }
  if (S.bun) {
    const R = S.bun;
    for (let i = 0; i < 54; i++) {
      g.fresh();
      const w = r() * 6.2832,
        tilt = (r() - 0.5) * 0.9,
        lane = (Math.floor(r() * LANES) * SOLID) / LANES,
        tint = lerp(0.78, 1.12, r()),
        len = 1.6 + r();
      for (let j = 0; j <= 8; j++) {
        const t = j / 8,
          a = w + t * len,
          up = tilt + 0.55 * Math.sin(a * 1.5 + i);
        // Achse zeigt nach hinten
        n.set(Math.cos(a) * Math.cos(up), Math.sin(a) * Math.cos(up), Math.sin(up)).normalize();
        side.set(-Math.cos(a) * Math.sin(up), -Math.sin(a) * Math.sin(up), Math.cos(up));
        const rr = R * (1 + 0.06 * Math.sin(t * Math.PI));
        p.set(KNOT.x, KNOT.y + 0.012, KNOT.z + 0.014).addScaledVector(n, rr * (0.92 + 0.08 * Math.abs(n.y)));
        const list = [],
          uvs = [];
        for (const h of [-1, 0, 1]) {
          e.copy(p)
            .addScaledVector(side, h * 0.0085)
            .addScaledVector(n, h ? -0.003 : 0);
          list.push(e.toArray());
          uvs.push([lane + ((h + 1) / 2) * (SOLID / LANES) * 0.94 + 0.006, 1 - t * 0.6]);
        }
        g.row(list, uvs, false, [tint, tint, tint]);
      }
    }
  }
  if (beard) {
    const mask = (a, m) => beardMask(a, m, shape.mouth);
    const m = Math.round(700 * lerp(0.5, 1, share));
    for (let i = 0; i < m; i++) {
      let a, h;
      for (let k = 0; k < 60; k++) {
        a = (r() - 0.5) * 3.1;
        h = lerp(-0.985, 0.05, r());
        if (mask(a, h) > 0.35 + 0.6 * r()) break;
        a = null;
      }
      if (a === null) continue;
      const stache = h > -0.55 && Math.abs(a) < 0.42;
      shape.at(a, h, 0.0005, p);
      n.set(p.x / 0.08, h * 0.7, p.z / 0.1).normalize();
      d.set(stache ? Math.sign(a) * 0.9 : -p.x * 4, -1, stache ? 0 : -0.15);
      d.addScaledVector(n, -d.dot(n)).normalize();
      const long = stache ? 0.0095 : lerp(0.014, 0.021, smooth(-0.6, -0.95, h)),
        half = stache ? 0.0026 : 0.0042,
        lane = (Math.floor(r() * LANES) * SOLID) / LANES,
        tint = lerp(0.75, 1.1, r()),
        rise = stache ? 0.003 : lerp(0.0035, 0.0062, smooth(-0.55, -0.9, h));
      g.fresh();
      for (let j = 0; j <= 3; j++) {
        const t = j / 3;
        side.crossVectors(d, n).normalize();
        const list = [],
          uvs = [];
        for (const k of [-1, 0, 1]) {
          e.copy(p)
            .addScaledVector(d, long * t)
            .addScaledVector(n, rise * Math.sin(t * 2.2) - (k ? 0.0008 : 0))
            .addScaledVector(side, k * half);
          list.push(e.toArray());
          uvs.push([lane + ((k + 1) / 2) * (SOLID / LANES) * 0.94 + 0.006, 1 - t]);
        }
        g.row(list, uvs, false, [tint, tint, tint]);
      }
    }
  }
  const geo = g.build();
  round(geo);
  return geo;
}

/** Weiche Schattierung: Die Normalen zeigen überwiegend von der Kopfmitte weg, damit einzelne Bänder nicht wie Blätter aufblitzen. */
function round(geo) {
  const p = geo.attributes.position,
    n = geo.attributes.normal,
    a = V(),
    b = V();
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(p, i);
    if (a.y < -0.05) a.y = -0.05 - (a.y + 0.05) * -0.15;
    a.divide(BALL).normalize();
    b.fromBufferAttribute(n, i);
    if (b.dot(a) < 0) b.negate();
    b.multiplyScalar(0.55).add(a).normalize();
    n.setXYZ(i, b.x, b.y, b.z);
  }
}

export const hairMaterial = (color) =>
  new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).multiplyScalar(1.75),
    map: strands(),
    bumpMap: strands(),
    bumpScale: 1.4,
    vertexColors: true,
    alphaTest: 0.42,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
