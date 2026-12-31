import * as THREE from 'three';
import { lerp } from '../../core/noise.js';
import { createStrips } from '../../tennis/head/strips.js';

const p = new THREE.Vector3(),
  n = new THREE.Vector3();

/** Formt ein Netz mit weichen Beulen: `lumps` = [[x, y, z], Reichweite (Zahl oder [x, y, z]), Höhe]; negative Höhe drückt ein. Alles gilt links und rechts. */
export function sculpt(geometry, lumps) {
  const P = geometry.attributes.position,
    N = geometry.attributes.normal,
    move = new Float32Array(P.count);
  for (let i = 0; i < P.count; i++)
    for (const [[x, y, z], r, h] of lumps) {
      const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r],
        d = ((Math.abs(P.getX(i)) - x) / rx) ** 2 + ((P.getY(i) - y) / ry) ** 2 + ((P.getZ(i) - z) / rz) ** 2;
      if (d < 6) move[i] += h * Math.exp(-d);
    }
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i).addScaledVector(n.fromBufferAttribute(N, i), move[i]);
    P.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Ohrmuschel, steht auf dem Ursprung und zeigt nach +y, offen nach -z. `cup` 0..1 rollt sie ein, `point` 0..1 macht die Spitze schmal. */
export function earGeometry(length, width, { cup = 0.6, point = 0.2, bend = 0 } = {}) {
  const pos = [],
    ix = [],
    U = 9,
    K = 8;
  for (let i = 0; i <= U; i++)
    for (let j = 0; j <= K; j++) {
      const u = i / U,
        a = (j / K - 0.5) * (1 + cup * 3.2),
        w =
          width *
            0.5 *
            lerp((0.5 + 1.15 * u) * Math.max(0, 1 - u ** 2.6) ** 0.62, (0.62 + 1.4 * u) * (1 - u) ** 0.85, point) +
          width * 0.02;
      const r = (w * 2) / (1 + cup * 3.2) + 1e-5;
      pos.push(
        Math.sin(a) * r * 1.5,
        u * length - Math.abs(j / K - 0.5) * 0.12 * length * (1 - u),
        (1 - Math.cos(a)) * -r * 1.5 + bend * length * u * u,
      );
      if (i < U && j < K) {
        const o = i * (K + 1) + j;
        ix.push(o, o + 1, o + K + 1, o + 1, o + K + 2, o + K + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** Strähnen aus Haar: jede ist { path: Punkte von der Wurzel zur Spitze, width, out: Richtung, in die die Fläche zeigt, shade }. Passt zu `hairMaterial`. */
export function lockGeometry(locks) {
  const s = createStrips(),
    d = new THREE.Vector3(),
    side = new THREE.Vector3();
  locks.forEach(({ path, width, out, shade = 1 }, q) => {
    const curve = new THREE.CatmullRomCurve3(path),
      u0 = (q % 4) * 0.215;
    s.fresh();
    for (let i = 0; i <= 9; i++) {
      const t = i / 9,
        c = curve.getPoint(t);
      side.crossVectors(curve.getTangent(t, d), out).normalize();
      const w = width * (0.72 + 0.6 * Math.sin(t * 2.6)) * (1 - 0.45 * t * t);
      s.row(
        [-0.5, 0, 0.5].map((k) => [
          c.x + side.x * k * w + out.x * (k ? 0 : w * 0.18),
          c.y + side.y * k * w + out.y * (k ? 0 : w * 0.18),
          c.z + side.z * k * w + out.z * (k ? 0 : w * 0.18),
        ]),
        [0.006, 0.107, 0.208].map((k) => [u0 + k, 1 - t]),
        false,
        [0, 0, 0].map(() => shade * (0.72 + 0.28 * t)),
      );
    }
  });
  return s.build();
}
