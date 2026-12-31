import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';
import { clamp, lerp } from '../../core/noise.js';
import { EYE } from './shape.js';
import { createStrips } from './strips.js';

/** Augäpfel und Lider. Beide Augen und die Wimpern sind ein Netz, die Lider kommen zur Haut. */

const SPAN = 1.45, // Winkel vom Mittelpunkt des Bildes zum Rand, Bogenmaß
  LASH = 0.94; // unterhalb dieser Zeile ist das Bild schwarz, für die Wimpern
const cache = new Map();
/** Auge einer Farbe: Iris mit Fasern und dunklem Rand, rötliche Augenwinkel. */
function eyeTexture(color) {
  if (cache.has(color)) return cache.get(color);
  const map = canvasTexture(
    512,
    512,
    (c, r, W) => {
      const m = W / 2,
        k = W / 2 / SPAN,
        R = Math.asin(0.0061 / EYE.r) * k,
        q = new THREE.Color(color).convertLinearToSRGB(),
        tone = (f, o = 1) => `rgba(${[q.r, q.g, q.b].map((v) => Math.round(clamp(v * f) * 255)).join()},${o})`;
      c.fillStyle = '#ddd5cc';
      c.fillRect(0, 0, W, W);
      for (const s of [0, W]) {
        const g = c.createRadialGradient(s, m, 0, s, m, W * 0.3);
        g.addColorStop(0, 'rgba(186,92,80,.95)');
        g.addColorStop(0.5, 'rgba(196,120,106,.4)');
        g.addColorStop(1, 'rgba(200,130,120,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, W, W);
      }
      for (let i = 0; i < 26; i++) {
        const s = i % 2 ? -1 : 1,
          y = m + (r() - 0.5) * W * 0.3;
        c.strokeStyle = 'rgba(178,70,62,.2)';
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(m + s * W * 0.32, y);
        c.quadraticCurveTo(
          m + s * W * 0.25,
          y + (r() - 0.5) * 26,
          m + s * W * (0.17 + r() * 0.05),
          y + (r() - 0.5) * 30,
        );
        c.stroke();
      }
      const g = c.createRadialGradient(m, m, R * 0.3, m, m, R * 1.06);
      g.addColorStop(0, tone(1.5));
      g.addColorStop(0.45, tone(1.25));
      g.addColorStop(0.8, tone(0.8));
      g.addColorStop(0.94, tone(0.36));
      g.addColorStop(1, tone(0.36, 0));
      c.fillStyle = g;
      c.beginPath();
      c.arc(m, m, R * 1.06, 0, 7);
      c.fill();
      for (let i = 0; i < 150; i++) {
        const a = r() * 6.2832,
          l = lerp(0.6, 0.93, r());
        c.strokeStyle = r() < 0.55 ? tone(2.1, 0.3) : tone(0.35, 0.3);
        c.lineWidth = 1.1;
        c.beginPath();
        c.moveTo(m + Math.cos(a) * R * 0.42, m + Math.sin(a) * R * 0.42);
        c.lineTo(m + Math.cos(a + 0.05) * R * l, m + Math.sin(a + 0.05) * R * l);
        c.stroke();
      }
      c.fillStyle = '#070505';
      c.beginPath();
      c.arc(m, m, R * 0.44, 0, 7);
      c.fill();
      // Schatten des Oberlids, Lichtpunkt
      const s = c.createLinearGradient(0, m - k * 0.42, 0, m + k * 0.02);
      s.addColorStop(0, 'rgba(40,18,12,.78)');
      s.addColorStop(1, 'rgba(40,18,12,0)');
      c.fillStyle = s;
      c.fillRect(0, 0, W, W / 2 + 10);
      c.fillStyle = 'rgba(255,255,255,.92)';
      c.beginPath();
      c.ellipse(m - R * 0.34, m - R * 0.36, R * 0.15, R * 0.18, 0, 0, 7);
      c.fill();
      c.fillStyle = '#150d0a';
      c.fillRect(0, W * LASH, W, W);
    },
    5,
  );
  map.userData.shared = true;
  cache.set(color, map);
  return map;
}

/** Punkt über dem Augapfel: `az` nach außen, `el` nach oben, `r` Abstand von der Mitte. */
const onBall = (s, az, el, r) => [
  s * (EYE.x + r * Math.sin(az) * Math.cos(el)),
  EYE.y + r * Math.sin(el),
  -(EYE.z + r * Math.cos(az) * Math.cos(el)),
];

const N = 18,
  D = Math.PI / 180;
/** Beide Augäpfel, dazu ein dunkler Rand aus Wimpern. */
export function createEyes(shape, color = '#5a4630') {
  const { lids, T } = shape,
    g = createStrips();
  for (const s of [-1, 1]) {
    g.fresh();
    for (let j = 0; j <= 7; j++) {
      const k = j / 7,
        list = [],
        uvs = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N,
          az = lids.side(t),
          el = lerp(lids.low(t) - 4 * D, lids.up(t) + 4 * D, k);
        list.push(onBall(s, az, el, EYE.r));
        uvs.push([0.5 + (s * az) / SPAN / 2, 0.5 + el / SPAN / 2]);
      }
      g.row(list, uvs, s > 0);
    }
    const dark = Array.from({ length: N + 1 }, () => [0.5, 0.02]);
    for (const [dir, long] of [[1, T.f ? 0.0036 : 0.0018]]) {
      g.fresh();
      for (const k of [0, 0.5, 1])
        g.row(
          dark.map((_, i) => {
            const t = i / N,
              l = long * k * Math.sin(Math.PI * clamp(t * 0.94 + 0.03)) ** 0.5 * (0.35 + 0.8 * t) * (i % 2 ? 1 : 0.86),
              el = dir > 0 ? lids.up(t) : lids.low(t);
            return onBall(
              s,
              lids.side(t),
              el + (dir * (0.3 + k * 0.5) * l) / EYE.r,
              EYE.r + 0.0012 + l * (1 - 0.3 * k),
            );
          }),
          dark,
          s * dir > 0,
        );
    }
  }
  const mesh = new THREE.Mesh(
    g.build(),
    new THREE.MeshStandardMaterial({ map: eyeTexture(color), roughness: 0.16, side: THREE.DoubleSide }),
  );
  mesh.receiveShadow = true;
  return mesh;
}

/** Lidränder, die die Lidspalte sauber einfassen. Gehen mit in das Netz der Haut, darum mit deren Texturkoordinaten. */
export function addLids(g, shape) {
  const { lids } = shape;
  for (const s of [-1, 1])
    for (const dir of [1, -1]) {
      g.fresh();
      for (const [out, more] of [
        [-0.0008, 0],
        [0.0013, 0.4],
        [0.0022, 3],
        [0.0021, 9],
        [0.0015, 16],
        [-0.0012, 24],
      ]) {
        const list = [],
          uvs = [];
        for (let i = 0; i <= N; i++) {
          const t = i / N,
            fade = 0.35 + 0.65 * Math.sin(Math.PI * t) ** 0.6,
            ends = clamp(8 * Math.min(t, 1 - t)) ** 0.7,
            el = (dir > 0 ? lids.up(t) : lids.low(t)) + dir * more * fade * D,
            q = onBall(
              s,
              lids.side(t),
              el,
              EYE.r + out * (more && out > 0 ? ends * (dir < 0 && more > 1 ? 0.8 : 1) : 1),
            );
          list.push(q);
          const [u, v] = shape.uv(q[0], q[1]);
          uvs.push([u, 1 - v]);
        }
        g.row(list, uvs, s * dir > 0);
      }
    }
}
