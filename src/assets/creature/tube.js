import * as THREE from 'three';
import { clamp } from '../../core/noise.js';
import { quality } from '../../core/quality.js';

const V = () => new THREE.Vector3(),
  SIDE = new THREE.Vector3(1, 0, 0),
  // Runde Enden: [Anteil des Radius, Anteil des Überstands]
  CAP = [
    [0.02, 1],
    [0.55, 0.84],
    [0.87, 0.5],
  ];

/** Werte zwischen den Zeilen einer Tabelle, weich verbunden. */
function smooth(rows, t, k) {
  let i = 0;
  while (i < rows.length - 2 && rows[i + 1][0] < t) i++;
  const at = (j) => rows[clamp(j, 0, rows.length - 1)],
    [p0, p1, p2, p3] = [-1, 0, 1, 2].map((o) => at(i + o)),
    h = p2[0] - p1[0] || 1,
    u = clamp((t - p1[0]) / h, 0, 1),
    g = (a, b) => (a === b ? 0 : ((b[k] ?? 0) - (a[k] ?? 0)) / (b[0] - a[0] || 1)) * h,
    a = p1[k] ?? 0,
    b = p2[k] ?? 0,
    m0 = p0 === p1 ? b - a : g(p0, p2),
    m1 = p2 === p3 ? b - a : g(p1, p3),
    u2 = u * u,
    u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b + (u3 - u2) * m1;
}

const a = V(),
  b = V(),
  T = V(),
  S = V(),
  F = V();
/** Punkt auf dem Streckenzug, an den Enden gerade verlängert. */
const along = (points, t, out) => {
  const i = clamp(Math.floor(t), 0, points.length - 2);
  return out.lerpVectors(points[i], points[i + 1], t - i);
};
/** Lage auf der Kette: T zeigt entlang, S zur Seite, F nach hinten. Das Mittel aus drei Nachbarn rundet den Knick am Gelenk. */
function frame(points, t, soft, out) {
  along(points, t - soft, a);
  along(points, t + soft, b);
  T.subVectors(b, a).normalize();
  along(points, t, out).multiplyScalar(2).add(a).add(b).multiplyScalar(0.25);
  S.copy(SIDE).addScaledVector(T, -T.x).normalize();
  F.crossVectors(T, S);
  return out;
}

/**
 * Ein durchgehendes Glied entlang einer Kette von Gelenken: Bein, Hals oder Schwanz ohne sichtbare Nahtstellen.
 *   profile: Zeilen [t, halbe Breite, halbe Tiefe, Versatz]; t = 0 ist das erste Gelenk, 1 das zweite …; der Versatz schiebt den Querschnitt nach hinten
 *   seg: Ecken je Ring, rings: Ringe je Gelenkabschnitt, soft: wie weit sich die Biegung um ein Gelenk verteilt
 * `pose(points)` legt das Glied durch die Gelenke. Das Attribut `rest` merkt sich die erste Haltung, damit das Fell nicht wandert.
 */
export function createTube(profile, { seg = 12, rings = 6, soft = 0.2, cap = 0.8 } = {}) {
  // Jedes Glied rechnet der Prozessor in jedem Bild neu, schwächere Geräte bekommen weniger Ringe
  const fine = 0.62 + 0.38 * quality.scatter;
  seg = Math.max(8, Math.round((seg * fine) / 2) * 2);
  rings *= fine;
  const t0 = profile[0][0],
    t1 = profile.at(-1)[0],
    n = Math.max(2, Math.round((t1 - t0) * rings)),
    row = (t, r = 1, over = 0) => ({ t, w: smooth(profile, t, 1) * r, d: smooth(profile, t, 2) * r, off: smooth(profile, t, 3), over }), // prettier-ignore
    rows = [];
  for (const [r, o] of CAP) rows.push(row(t0, r, -o * cap));
  for (let i = 0; i <= n; i++) rows.push(row(t0 + ((t1 - t0) * i) / n));
  for (const [r, o] of [...CAP].reverse()) rows.push(row(t1, r, o * cap));
  const N = rows.length,
    pos = new Float32Array(N * seg * 3),
    nor = new Float32Array(N * seg * 3),
    ix = [],
    trig = Array.from({ length: seg }, (_, j) => [Math.cos((j / seg) * 6.28319), Math.sin((j / seg) * 6.28319)]);
  for (let i = 0; i < N - 1; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * seg + j,
        b = i * seg + ((j + 1) % seg);
      ix.push(a, b, a + seg, b, b + seg, a + seg);
    }
  const geometry = new THREE.BufferGeometry(),
    P = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage),
    M = new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', P);
  geometry.setAttribute('normal', M);
  geometry.setIndex(ix);

  const mid = rows.map(V);
  function pose(points) {
    rows.forEach((r, i) => {
      const c = frame(points, r.t, soft, mid[i]);
      const thick = Math.max(r.w, r.d) / (r.over ? CAP[r.over < 0 ? i : N - 1 - i][0] : 1);
      c.addScaledVector(F, r.off).addScaledVector(T, r.over * thick);
      const end = r.over / cap,
        flat = Math.sqrt(1 - end * end);
      for (let j = 0; j < seg; j++) {
        const [x, y] = trig[j],
          o = (i * seg + j) * 3,
          wx = x * r.w,
          wy = y * r.d,
          nx = x * r.d,
          ny = y * r.w,
          l = flat / (Math.hypot(nx, ny) || 1);
        pos[o] = c.x + S.x * wx + F.x * wy;
        pos[o + 1] = c.y + S.y * wx + F.y * wy;
        pos[o + 2] = c.z + S.z * wx + F.z * wy;
        nor[o] = (S.x * nx + F.x * ny) * l + T.x * end;
        nor[o + 1] = (S.y * nx + F.y * ny) * l + T.y * end;
        nor[o + 2] = (S.z * nx + F.z * ny) * l + T.z * end;
      }
    });
    P.needsUpdate = M.needsUpdate = true;
    if (!geometry.attributes.rest) geometry.setAttribute('rest', new THREE.BufferAttribute(pos.slice(), 3));
  }
  return { geometry, pose };
}

/** Hängt eine Form an eine Kette von Gelenken, etwa lange Haare an eine Rute. In der Form ist y die Stelle auf der Kette (1 = zweites Gelenk), x und z der Abstand davon in Metern. */
export function bindToChain(geometry, { soft = 0.5 } = {}) {
  const P = geometry.attributes.position.setUsage(THREE.DynamicDrawUsage),
    N = geometry.attributes.normal.setUsage(THREE.DynamicDrawUsage),
    p0 = P.array.slice(),
    n0 = N.array.slice(),
    c = V(),
    q = V(),
    ix = geometry.index.array;
  // An der Kette ist die Form gespiegelt, deshalb zeigen die Dreiecke andersherum
  for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  return {
    geometry,
    pose(points) {
      for (let i = 0; i < P.count; i++) {
        const o = i * 3;
        frame(points, p0[o + 1], soft, c);
        c.addScaledVector(S, p0[o]).addScaledVector(F, p0[o + 2]);
        P.setXYZ(i, c.x, c.y, c.z);
        q.set(0, 0, 0).addScaledVector(S, n0[o]).addScaledVector(T, n0[o + 1]).addScaledVector(F, n0[o + 2]); // prettier-ignore
        N.setXYZ(i, q.x, q.y, q.z);
      }
      P.needsUpdate = N.needsUpdate = true;
    },
  };
}
