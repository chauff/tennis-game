import * as THREE from 'three';
import { rng } from '../../core/noise.js';
import { canvas, dab, brushed, INK, COLORS } from '../../map/paint.js';
import { inkLine, toon } from '../../map/ink.js';

const TOWNS = ['PARIS', 'WIEN', 'BUDAPEST', 'ISTANBUL', 'VENEDIG', 'LONDON', 'BUKAREST'],
  LEATHER = [
    ['#b5642c', '#d98a45', '#7d3d18', '#ffc233'],
    ['#1f7f7c', '#45aaa2', '#115250', '#fff0d6'],
    ['#a3282c', '#d1504a', '#6b1418', '#ffc233'],
    ['#d99a34', '#f4c869', '#99641a', '#6b1418'],
    ['#4c3a78', '#7a62ad', '#2f2150', '#ffc233'],
  ];

const texture = (c) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
/** Gemaltes Leder mit Rand, `stickers`: Zahl der Hotelaufkleber. */
function hide([base, light, dark, strap], w, h, { stickers = 0, straps = true, seed = 1, font }) {
  const S = 360,
    [c, g] = canvas(w * S, h * S),
    W = c.width,
    H = c.height,
    r = rng(seed * 17 + 3);
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  brushed(g, 0, 0, W, H, [light, dark, base], { count: 90, len: 90, wide: 22, alpha: 0.32, seed });
  g.strokeStyle = dark;
  g.lineWidth = 26;
  g.strokeRect(14, 14, W - 28, H - 28);
  g.strokeStyle = light;
  g.setLineDash([14, 12]);
  g.lineWidth = 5;
  g.strokeRect(38, 38, W - 76, H - 76);
  g.setLineDash([]);
  if (straps)
    for (const x of [W * 0.2, W * 0.8]) {
      g.fillStyle = INK;
      g.fillRect(x - 27, 0, 54, H);
      g.fillStyle = strap;
      g.fillRect(x - 19, 0, 38, H);
      g.fillStyle = INK;
      g.fillRect(x - 30, H * 0.3, 60, 40);
      g.fillStyle = '#fff0d6';
      g.fillRect(x - 20, H * 0.3 + 9, 40, 22);
    }
  for (let i = 0; i < stickers; i++) {
    const x = W * (0.36 + 0.28 * r()),
      y = H * (0.3 + (0.42 * (i + r() * 0.5)) / stickers + 0.05),
      col = [COLORS.orange, COLORS.teal, '#fff0d6', '#c23f7c'][(r() * 4) | 0],
      town = TOWNS[(seed * 3 + i * 2) % TOWNS.length];
    g.save();
    g.translate(x, y);
    g.rotate((r() - 0.5) * 0.6);
    g.fillStyle = INK;
    g.fillRect(-88, -34, 176, 68);
    g.fillStyle = col;
    g.fillRect(-81, -27, 162, 54);
    g.fillStyle = col === '#fff0d6' ? INK : '#fff0d6';
    g.font = `38px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(town, 0, 3, 146);
    g.restore();
  }
  for (let i = 0; i < 12; i++) dab(g, r() * W, r() * H, 90, 14, r() * 0.4, '#ffffff', 0.13, r);
  return texture(c);
}

/** Maße (halbe Kanten oder [halbe Höhe, Radius]) in Metern, etwas größer als echt, damit man sie über den Platz sieht. */
const KINDS = {
  koffer: { box: [0.56, 0.39, 0.19] },
  tasche: { box: [0.46, 0.32, 0.22] },
  truhe: { box: [0.62, 0.44, 0.4] },
  schachtel: { can: [0.28, 0.42] },
};

/** Gemaltes Gepäckstück mit Tuschelinie, Mitte im Ursprung. `kind`: siehe `KINDS`. Liefert { object, shape }. */
export function createLuggage(kind, n, font = 'sans-serif') {
  const object = new THREE.Group(),
    shape = KINDS[kind],
    line = inkLine(0.026),
    colors = LEATHER[n % LEATHER.length],
    add = (geo, mat, x = 0, y = 0, z = 0, ink = true) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      object.add(m);
      if (!ink) return;
      const h = new THREE.Mesh(geo, line);
      h.position.copy(m.position);
      object.add(h);
    };
  if (shape.can) {
    const [h, r] = shape.can,
      [c, g] = canvas(1024, 256),
      q = rng(n + 4);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? colors[0] : '#fff0d6';
      g.fillRect(i * 64, 0, 64, 256);
    }
    for (let i = 0; i < 60; i++) dab(g, q() * 1024, q() * 256, 50, 16, 1.5, q() < 0.5 ? '#ffffff' : colors[2], 0.16, q);
    const side = toon({ map: texture(c) }),
      lid = toon({ color: colors[1] });
    add(new THREE.CylinderGeometry(r * 0.97, r * 0.97, h * 2, 28), [side, lid, lid]);
    add(new THREE.CylinderGeometry(r, r, 0.14, 28), toon({ color: colors[0] }), 0, h - 0.07);
    add(
      new THREE.TorusGeometry(0.11, 0.035, 8, 18, 4.4).rotateZ(-0.6),
      toon({ color: colors[3] }),
      -0.09,
      h + 0.07,
      0,
      false,
    );
    add(
      new THREE.TorusGeometry(0.11, 0.035, 8, 18, 4.4).rotateZ(1.2),
      toon({ color: colors[3] }),
      0.1,
      h + 0.07,
      0,
      false,
    );
    return { object, shape };
  }
  const [a, b, d] = shape.box,
    face = (w, h, o) => toon({ map: hide(colors, w, h, { font, seed: n + 1, ...o }) }),
    end = face(d * 2, b * 2, { straps: false }),
    top = face(a * 2, d * 2, {});
  add(new THREE.BoxGeometry(a * 2, b * 2, d * 2), [end, end, top, top, face(a * 2, b * 2, { stickers: kind === 'tasche' ? 1 : 2 }), face(a * 2, b * 2, { stickers: 1 })]); // prettier-ignore
  const metal = toon({ color: '#ffd35a' });
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) add(new THREE.BoxGeometry(0.13, 0.13, 0.1), metal, x * (a - 0.05), y * (b - 0.05), z * (d - 0.035), false); // prettier-ignore
  add(new THREE.TorusGeometry(0.13, 0.032, 8, 18, Math.PI), toon({ color: colors[2] }), 0, b, 0);
  return { object, shape };
}
