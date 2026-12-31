import * as THREE from 'three';
import { fbm } from '../../core/noise.js';

/**
 * Schnee, der auf Mauern liegt oder sich an ihrem Fuß türmt: ein gewölbtes Polster mit unruhiger Kante.
 * `runs`: { from: [x, z], to: [x, z], y, w: Breite, h: Höhe, lean } als Liste, `lean` -1..1 schiebt den Rücken zur Seite (Wehe an einer Wand).
 */
export function createSnowCaps(runs, { color = '#e6edf6', step = 0.3 } = {}) {
  const pos = [],
    ix = [],
    COLS = 9;
  for (const {
    from: [x0, z0],
    to: [x1, z1],
    y,
    w,
    h,
    lean = 0,
  } of runs) {
    const L = Math.hypot(x1 - x0, z1 - z0),
      n = Math.max(2, Math.round(L / step)),
      dx = (x1 - x0) / L,
      dz = (z1 - z0) / L,
      base = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * L,
        X = x0 + dx * s,
        Z = z0 + dz * s,
        // An beiden Enden läuft das Polster rund aus
        end = Math.sqrt(Math.min(1, Math.min(s, L - s) / 0.25)),
        high = h * (0.62 + 0.8 * fbm(X * 0.9 + 7, Z * 0.9, 3)) * end,
        wide = w * (0.9 + 0.3 * fbm(X * 1.7, Z * 1.7 + 3, 2)) * (0.6 + 0.4 * end);
      for (let k = 0; k < COLS; k++) {
        const u = (k / (COLS - 1)) * 2 - 1,
          bow = lean ? Math.max(0, (1 - lean * u) / 2) ** 1.4 : (1 - Math.abs(u) ** 2.6) ** 0.6,
          o = (u * wide) / 2;
        pos.push(X - dz * o, y + high * bow, Z + dx * o);
        if (i < n && k < COLS - 1) {
          const a = base + i * COLS + k;
          ix.push(a, a + 1, a + COLS, a + 1, a + COLS + 1, a + COLS);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true;
  return m;
}
