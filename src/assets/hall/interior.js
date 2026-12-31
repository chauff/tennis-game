import * as THREE from 'three';
import { Batch } from '../street/batch.js';

/** Fläche aus vier Ecken (gegen den Uhrzeigersinn von vorn) mit Texturkoordinaten in Metern. */
export function quad(b, key, p, color, [w, h] = [p[0].distanceTo(p[1]), p[1].distanceTo(p[2])]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      p.flatMap((v) => v.toArray()),
      3,
    ),
  );
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w, 0, w, h, 0, h], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  b.add(key, g, 0, 0, 0, color);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/**
 * Gestaffelte Holzdecke aus gefalteten Bändern quer zum Saal, jedes mit einer Reihe Strahler an der Kante.
 * `z`: von der Bühne bis hinten, `y(z)`: Höhe der Mitte, `fold`: Querschnitt als [Abstand zur Mitte, Absenkung]. Liefert die Plätze der Strahler.
 */
export function ceiling(b, { z: [z0, z1], step = 4, y, fold, color, drop = 0.75 }) {
  const lamps = [];
  let n = 0;
  for (let z = z0; z < z1 - 0.1; z += step, n++) {
    const ya = y(z) - drop,
      yb = y(z + step),
      side = fold.map(([x, d]) => [x, d]),
      pts = [
        ...side
          .slice()
          .reverse()
          .map(([x, d]) => [-x, d]),
        ...side,
      ];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, d0] = pts[i],
        [x1, d1] = pts[i + 1];
      if (x0 === x1) continue;
      const jog = (x) => Math.abs(x) * 0.05 * (n % 2 ? 1 : -1) * 0;
      quad(
        b,
        'ceiling',
        [
          V(x0, ya - d0, z),
          V(x1, ya - d1, z),
          V(x1, yb - d1 + 0.12, z + step + jog(x1)),
          V(x0, yb - d0 + 0.12, z + step),
        ],
        color,
      );
      quad(
        b,
        'ceiling',
        [V(x0, ya - d0, z), V(x0, ya - d0 + drop + 0.2, z), V(x1, ya - d1 + drop + 0.2, z), V(x1, ya - d1, z)],
        color,
      );
      const len = Math.hypot(x1 - x0, d1 - d0),
        m = Math.max(1, Math.round(len / 3));
      for (let k = 0; k < m; k++) {
        const t = (k + 0.5) / m;
        lamps.push(V(x0 + (x1 - x0) * t, ya + (yb - ya) * 0.16 - d0 + (d0 - d1) * t - 0.03, z + step * 0.16));
      }
    }
  }
  return lamps;
}

/** Kleine helle Deckenstrahler. */
export function downlights(points, { color = '#fff1cf', power = 3, size = 0.11 } = {}) {
  const m = new THREE.InstancedMesh(
    new THREE.CircleGeometry(size, 12).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }),
    points.length,
  );
  points.forEach((p, i) => m.setMatrixAt(i, new THREE.Matrix4().setPosition(p)));
  m.frustumCulled = false;
  return m;
}

/** Sammelt Konzertsessel: `add(x, y, z, turn)`, bei turn = 0 schaut man nach -z. `build()` macht ein einziges Netz daraus. */
export class Seats {
  constructor({ cloth = '#17151a', side = '#a8412a' } = {}) {
    this.list = [];
    this.cloth = cloth;
    this.side = side;
  }
  add(x, y, z, turn = 0) {
    this.list.push([x, y, z, turn]);
  }
  /** Gerade Reihe von `n` Sesseln mit Mitte (x, z), `gap`: so weit bleibt sie in der Mitte zu beiden Seiten frei. */
  row(x, y, z, n, turn = 0, pitch = 0.58, gap = 0) {
    for (let i = 0; i < n; i++) {
      const d = (i - (n - 1) / 2) * pitch;
      if (Math.abs(d) < gap) continue;
      this.add(x + Math.cos(turn) * d, y, z - Math.sin(turn) * d, turn);
    }
  }
  build() {
    const b = new Batch();
    b.box('m', 0.46, 0.62, 0.09, 0, 0.72, 0.24, this.cloth, { rx: 0.16 });
    b.box('m', 0.44, 0.13, 0.42, 0, 0.42, 0, this.cloth);
    for (const s of [-1, 1]) b.box('m', 0.05, 0.34, 0.42, s * 0.265, 0.45, 0.04, this.side);
    b.box('m', 0.4, 0.3, 0.06, 0, 0.17, 0.1, '#1c120c');
    const geo = b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }) }).children[0],
      mesh = new THREE.InstancedMesh(geo.geometry, geo.material, this.list.length),
      o = new THREE.Object3D();
    this.list.forEach(([x, y, z, t], i) => {
      o.position.set(x, y, z);
      o.rotation.y = t;
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }
}

/** Große Orgel, Mitte unten bei (0, y, z). Pfeifen in fünf Türmen und vier Feldern, dazwischen Holzgehäuse. */
export function organ(b, y, z, { w = 11, h = 6.4, wood = '#b87a3a' } = {}) {
  const pipe = (x, len, r, zz, c) => {
    b.add('pipe', new THREE.CylinderGeometry(r, r, len, 12), x, y + 1.5 + len / 2, zz, c);
    b.add('pipe', new THREE.CylinderGeometry(r, r * 0.25, 0.5, 12), x, y + 1.25, zz, c);
    b.box('dark', r * 1.1, r * 0.7, 0.02, x, y + 1.72, zz + r * 0.98, '#000000');
  };
  b.box('panel', w + 0.4, 1.1, 1.6, 0, y + 0.5, z - 0.4, wood);
  b.box('edge', w + 0.6, 0.12, 1.8, 0, y + 1.08, z - 0.4, '#e0b06a');
  const groups = [
    [-0.43, 0.13, 7, 0.95, 1],
    [-0.27, 0.15, 11, 0.62, -1],
    [-0.11, 0.12, 6, 0.8, 1],
    [0.0, 0.08, 5, 1, 0],
    [0.11, 0.12, 6, 0.8, -1],
    [0.27, 0.15, 11, 0.62, 1],
    [0.43, 0.13, 7, 0.95, -1],
  ];
  for (const [cx, cw, n, tall, lean] of groups)
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0.5,
        X = (cx + (t - 0.5) * cw * 0.92) * w,
        k = lean ? 1 - 0.38 * (lean > 0 ? t : 1 - t) : 1 - 0.3 * Math.abs(t - 0.5) * 2,
        r = (cw * w * 0.92) / n / 2.15;
      pipe(
        X,
        h * tall * k * 0.82,
        r,
        z + (n < 8 ? 0.32 : 0.1) + 0.1 * Math.cos((t - 0.5) * 3),
        i % 2 ? '#e8d6b0' : '#f4e8cc',
      );
    }
  for (const x of [-0.5, -0.355, -0.19, -0.05, 0.05, 0.19, 0.355, 0.5])
    b.box(
      'panel',
      0.16,
      h * (Math.abs(x) < 0.1 ? 1.02 : Math.abs(x) > 0.3 ? 0.96 : 0.8),
      0.7,
      x * w,
      y + 1.1 + (h * (Math.abs(x) < 0.1 ? 1.02 : Math.abs(x) > 0.3 ? 0.96 : 0.8)) / 2,
      z - 0.1,
      wood,
    );
  for (const [cx, cw, , tall] of groups)
    b.box('edge', cw * w, 0.14, 0.8, cx * w, y + 1.55 + h * tall * 0.86, z, '#e0b06a', { rz: 0 });
  for (let i = 0; i < 9; i++)
    b.box(
      'panel',
      w / 9 - 0.03,
      h + 0.6,
      0.08,
      ((i - 4) * w) / 9,
      y + 1 + h / 2,
      z - 0.55,
      i % 2 ? '#5a3218' : '#66391b',
    );
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++)
      b.add('edge', new THREE.TorusGeometry(0.09, 0.025, 6, 12), s * (0.6 + i * 0.6), y + 0.55, z + 0.42, '#d9a55c'); // Rückwand und Schnitzwerk
  // Spieltisch mit Manualen, Notenpult und Bank
  b.box('panel', 1.9, 1.15, 0.7, 0, y + 0.57, z + 0.75, wood);
  for (let i = 0; i < 3; i++) b.box('cloth', 1.3, 0.035, 0.16, 0, y + 0.78 + i * 0.09, z + 1.14 - i * 0.11, '#f3efe4');
  b.box('edge', 1.0, 0.42, 0.03, 0, y + 1.32, z + 0.72, '#e0b06a', { rx: -0.25 });
  b.box('panel', 1.3, 0.07, 0.34, 0, y + 0.5, z + 1.75, wood);
}

/** Abstand der Klavierbank von der Mitte des Flügels, Lage und Breite der Tasten, Höhe des Sitzes. */
export const BENCH = 1.5,
  KEYS = { x: 0.92, y: 0.84, width: 1.24, seat: 0.58 };

/** Konzertflügel, Tastatur zeigt nach +x. */
export function grandPiano(b, x, z, turn = 0) {
  const keep = b.at.clone();
  b.at = new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z);
  const s = new THREE.Shape();
  s.moveTo(0.75, -0.75);
  s.lineTo(0.75, 0.75);
  s.lineTo(-0.1, 0.75);
  s.bezierCurveTo(-0.9, 0.7, -0.9, -0.05, -1.5, -0.05);
  s.bezierCurveTo(-2.05, -0.1, -2.0, -0.75, -1.5, -0.75);
  s.closePath();
  const plate = (d) =>
      new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 14 }).rotateX(-Math.PI / 2),
    black = '#0b0b0d';
  b.add('lacquer', plate(0.3), 0, 0.72, 0, black);
  b.add('lacquer', plate(0.03), 0, 1.06, -0.72, black, { rx: -0.62 });
  b.box('lacquer', 0.32, 0.1, 1.42, 0.9, 0.76, 0, black);
  b.box('cloth', 0.15, 0.025, 1.24, 0.92, 0.82, 0, '#f3efe4');
  for (let i = 0; i < 25; i++)
    if (i % 7 !== 2 && i % 7 !== 6) b.box('lacquer', 0.09, 0.02, 0.022, 0.89, 0.84, -0.6 + i * 0.05, black);
  for (const [px, pz] of [
    [0.55, 0.6],
    [0.55, -0.6],
    [-1.45, -0.42],
  ])
    b.box('lacquer', 0.12, 0.74, 0.12, px, 0.37, pz, black);
  b.box('lacquer', 0.4, 0.07, 0.85, BENCH, 0.5, 0, black);
  b.box('cloth', 0.38, 0.05, 0.83, BENCH, 0.56, 0, '#3a1216');
  for (const q of [-1, 1])
    for (const r of [-1, 1]) b.box('lacquer', 0.05, 0.48, 0.05, BENCH + q * 0.15, 0.24, r * 0.36, black);
  b.box('lacquer', 0.03, 0.62, 0.03, -0.2, 1.3, 0.2, black, { rx: -0.3 });
  b.at = keep;
}

/** Notenpult mit Notenblättern. */
export function musicStand(b, x, z, turn = 0) {
  const keep = b.at.clone();
  b.at = new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z);
  b.box('lacquer', 0.03, 1.1, 0.03, 0, 0.55, 0, '#141416');
  for (let i = 0; i < 3; i++)
    b.box('lacquer', 0.34, 0.025, 0.03, Math.cos(i * 2.1) * 0.14, 0.03, Math.sin(i * 2.1) * 0.14, '#141416', {
      ry: -i * 2.1,
    });
  b.box('lacquer', 0.52, 0.36, 0.02, 0, 1.18, 0, '#141416', { rx: -0.45 });
  for (const s of [-1, 1]) b.box('cloth', 0.21, 0.29, 0.012, s * 0.11, 1.19, 0.018, '#f6f1e4', { rx: -0.45 });
  b.at = keep;
}
