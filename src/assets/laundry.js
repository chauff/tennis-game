import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';
import { rng } from '../core/noise.js';

const COLORS = ['#2f5f8f', '#c8873a', '#a83a3a', '#5a7a5a', '#d9c9a4', '#7a4a6a', '#3f7f8a', '#e0b04a'],
  COLS = 5;

/** Stoff mit Umrissen: Hemd, Hose, Laken, Handtuch. */
const PIECES = {
  shirt: { w: 0.78, h: 0.72, path: [[0.3, 0], [0.42, 0.05], [0.58, 0.05], [0.7, 0], [1, 0.2], [0.9, 0.42], [0.76, 0.33], [0.76, 1], [0.24, 1], [0.24, 0.33], [0.1, 0.42], [0, 0.2]] }, // prettier-ignore
  trousers: {
    w: 0.44,
    h: 0.95,
    path: [
      [0.04, 0],
      [0.96, 0],
      [1, 1],
      [0.6, 1],
      [0.5, 0.3],
      [0.4, 1],
      [0, 1],
    ],
  },
  sheet: {
    w: 1.15,
    h: 0.95,
    path: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  },
  towel: {
    w: 0.5,
    h: 0.8,
    path: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  },
};
const KINDS = Object.keys(PIECES);

/** Alle Wäschestücke auf einem Bild: Spalten sind Formen, Zeilen sind Farben. */
function atlas() {
  return canvasTexture(512, 1024, (g, r, w, h) => {
    COLORS.forEach((c, j) =>
      KINDS.forEach((k, i) => {
        const x0 = (i * w) / KINDS.length + 5,
          y0 = (j * h) / COLORS.length + 5,
          W = w / KINDS.length - 10,
          H = h / COLORS.length - 10;
        g.save();
        g.beginPath();
        PIECES[k].path.forEach(([x, y], n) => g[n ? 'lineTo' : 'moveTo'](x0 + x * W, y0 + y * H));
        g.closePath();
        g.clip();
        g.fillStyle = c;
        g.fillRect(x0, y0, W, H);
        g.fillStyle = 'rgba(255,250,235,.75)';
        if ((i + j) % 3 === 0) for (let q = 0; q < 6; q++) g.fillRect(x0, y0 + (q + 0.3) * (H / 6), W, H / 16);
        if ((i + j) % 3 === 1 && k !== 'trousers') for (let q = 0; q < 26; q++) (g.beginPath(), g.arc(x0 + r() * W, y0 + r() * H, 4, 0, 7), g.fill()); // prettier-ignore
        g.restore();
      }),
    );
  });
}

/**
 * Wäsche auf der Leine. Sie bewegt sich mit dem Wind aus `atmosphere.air`: bei Flaute hängt sie, in Böen fliegt sie hoch.
 *   lines: [{ from: [x, y, z], to: [x, y, z], n }], sag: Durchhang in Metern
 */
export function createLaundry({ lines, sag = 0.16 }, { atmosphere }) {
  const r = rng(12),
    pos = [],
    uv = [],
    hang = [],
    ix = [],
    cord = [],
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    at = (from, to, t, out) => {
      out.set(...from).lerp(b.set(...to), t);
      out.y -= sag * 4 * t * (1 - t);
      return out;
    };
  for (const { from, to, n } of lines) {
    const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
    for (let i = 0; i < 24; i++) for (const q of [i, i + 1]) cord.push(...at(from, to, q / 24, a));
    let s = 0.25;
    for (let k = 0; k < n && s < long - 0.5; k++) {
      const kind = KINDS[[0, 3, 1, 0, 2, 3, 0, 1][(k + n) % 8]],
        { w, h } = PIECES[kind],
        color = Math.floor(r() * COLORS.length),
        seed = r() * 6;
      const base = pos.length / 3;
      for (let j = 0; j <= COLS; j++)
        for (let i = 0; i <= COLS; i++) {
          at(from, to, (s + (i / COLS) * w) / long, a);
          pos.push(a.x, a.y - (j / COLS) * h, a.z);
          uv.push((KINDS.indexOf(kind) + 0.04 + (0.92 * i) / COLS) / KINDS.length, 1 - (color + 0.03 + (0.94 * j) / COLS) / COLORS.length); // prettier-ignore
          hang.push((j / COLS) * h, seed);
          if (i < COLS && j < COLS) {
            const q = base + j * (COLS + 1) + i;
            ix.push(q, q + COLS + 1, q + 1, q + 1, q + COLS + 1, q + COLS + 2);
          }
        }
      s += w + 0.12 + r() * 0.12;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('hang', new THREE.Float32BufferAttribute(hang, 2));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  const u = { uT: { value: 0 }, uGust: { value: 0.3 } },
    mat = new THREE.MeshStandardMaterial({ map: atlas(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 hang; uniform float uT, uGust;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        // Der Stoff dreht sich um die Leine nach hinten und oben, unten flattert er am stärksten
        float lift = uGust * (1.05 + .3 * sin(uT * 2.1 + hang.y)) + .05 * sin(uT * 1.3 + hang.y), l = hang.x;
        float ripple = (.03 + .1 * uGust) * l * sin(uT * (4. + 5. * uGust) - l * 7. + position.x * 5. + hang.y);
        transformed.y += l * (1. - cos(lift)) + ripple * sin(lift); transformed.z -= l * sin(lift) - ripple * cos(lift); transformed.x += .22 * uGust * l * sin(uT * 1.7 + hang.y);`,
      );
  };
  const object = new THREE.Group(),
    cloth = new THREE.Mesh(geo, mat),
    line = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(cord, 3)),
      new THREE.LineBasicMaterial({ color: '#2a2622' }),
    );
  cloth.frustumCulled = false;
  object.add(cloth, line);
  return {
    object,
    update(dt) {
      u.uGust.value = atmosphere.air.gust;
      u.uT.value += dt * (0.7 + atmosphere.air.gust);
    },
  };
}
