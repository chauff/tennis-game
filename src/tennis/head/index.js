import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { quality } from '../../core/quality.js';
import { clamp, lerp, smoothstep as smooth } from '../../core/noise.js';
import { angleOf, beardMask, columnOf, createShape, createTraits, hairline, heightOf, rowOf, seedOf } from './shape.js'; // prettier-ignore
import { addEars } from './ear.js';
import { addLids, createEyes } from './eye.js';
import { STYLES, hairGeometry, hairMaterial } from './hair.js';
import { greyness, skinTexture } from './skin.js';
import { createStrips } from './strips.js';

const pick = (list, seed) => list[seed % list.length];
/** Frisur, wenn keine angegeben ist: nach Person verschieden. */
const styleOf = ({ long, hair, covered }, seed) =>
  long
    ? pick(covered ? ['offen', 'zopf', 'bob'] : ['zopf', 'offen', 'bob', 'dutt', 'offen'], seed)
    : greyness(hair) > 0.5 && !covered
      ? pick(['kurz', 'glatze', 'zurueck', 'stoppel'], seed)
      : pick(['kurz', 'zurueck', 'wild', 'locken', 'stoppel', 'kurz'], seed);

/** Netz der Haut: Gitter über dem ganzen Kopf, dazu Ohren und Lidränder. `puff(a, n)`: Haare, die für Leute im Hintergrund gleich mit zum Netz gehören. */
function skinGeometry(shape, cols, rows, { ears, lids, puff }) {
  const g = createStrips(),
    p = new THREE.Vector3();
  for (let j = 0; j <= rows; j++) {
    const v = j / rows,
      n = clamp(heightOf(v), -0.9999, 0.9999),
      list = [],
      uvs = [];
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        a = angleOf(u);
      list.push(shape.at(a, n, puff ? puff(a, n) : 0, p).toArray());
      uvs.push([u, 1 - v]);
    }
    g.row(list, uvs, false);
  }
  const seam = (cols + 1) * (rows + 1);
  if (ears) addEars(g, shape, [columnOf(1.15), 1 - rowOf(-0.42)], ears);
  if (lids) addLids(g, shape);
  const geo = g.build(),
    q = geo.attributes.normal,
    m = new THREE.Vector3();
  // Naht am Hinterkopf glätten
  for (let i = 0; i < seam; i += cols + 1) {
    p.fromBufferAttribute(q, i)
      .add(m.fromBufferAttribute(q, i + cols))
      .normalize();
    q.setXYZ(i, p.x, p.y, p.z);
    q.setXYZ(i + cols, p.x, p.y, p.z);
  }
  return geo;
}

const crowdFaces = new Map();

/**
 * Kopf mit Gesicht, Ohren und Haaren, jede Person mit eigenen Zügen. Blickrichtung ist -z, die Augen liegen auf Höhe 0.
 * long: weiblicher Kopf mit langen Haaren (`f` überschreibt), style: Frisur aus `STYLES` in hair.js, sonst je nach Person,
 * beard: Vollbart, eyes: Augenfarbe, smile: lacht, covered: Mütze oder Hut darüber, child: Kind, seed: andere Person bei gleichen Farben.
 * tufts: Anteil der Haarsträhnen, fine: Feinheit, 1 für Spieler. Unter 1 für viele Leute im Hintergrund: ein einziges Netz mit kleinem Bild.
 */
export function createHead({
  skin,
  hair,
  beard,
  long,
  f = !!long,
  eyes,
  covered,
  smile,
  style,
  seed,
  child,
  fine = 1,
  tufts = 1,
}) {
  const group = new THREE.Group(),
    id = seed ?? seedOf(`${skin}${hair}${!!beard}${!!long}`),
    shape = createShape(createTraits(id, f, smile, child)),
    look = style ?? styleOf({ long, hair, covered }, id),
    S = STYLES[look],
    crowd = fine < 1;
  if (crowd) return crowdHead({ skin, hair, beard, eyes, shape, look, covered, fine, id, group });
  const near = tufts >= 1,
    // auf schwächeren Geräten gröber
    level = lerp(0.68, 1, clamp((quality.scatter - 0.4) / 0.6)),
    add = (geo, m, shadow = true) => {
      const o = new THREE.Mesh(geo, m);
      o.castShadow = shadow;
      o.receiveShadow = true;
      group.add(o);
      return o;
    };
  add(
    skinGeometry(shape, Math.round((near ? 128 : 84) * level), Math.round((near ? 112 : 76) * level), {
      ears: 0.92,
      lids: true,
    }),
    new THREE.MeshStandardMaterial({
      map: skinTexture({ skin, hair, beard, eyes, shape, size: near ? 1024 : 512, style: S, seed: id }),
      vertexColors: true,
      roughness: 0.55,
    }),
  );
  group.add(createEyes(shape, eyes));
  add(hairGeometry(shape, { style: look, share: tufts * level, covered, beard, seed: id }), hairMaterial(hair));
  return group;
}

/** Kopf für viele Leute: Haare und Bart sind eine Verdickung der Haut, lange Haare ein Tuch oder ein Zopf am selben Netz. */
function crowdHead({ skin, hair, beard, eyes, shape, look, covered, fine, id, group }) {
  const S = STYLES[look],
    { f } = shape.T,
    q = new THREE.Vector3(),
    cols = Math.round(26 + 40 * (fine - 0.3)),
    rows = Math.round(24 + 36 * (fine - 0.3)),
    puff = (a, n) => {
      const s = Math.sqrt(1 - n * n),
        e = hairline(a, { ...S.edge, f });
      q.set(Math.sin(a) * s, n, -Math.cos(a) * s);
      const k = smooth(e - 0.02, e + 0.12, n) * (S.root?.(q) ?? 1) * (covered ? smooth(0.34, 0.16, n) : 1),
        lump = 1 + 0.18 * Math.sin(a * 7 + id) * Math.sin(n * 9 + id);
      return k * lump * (S.high(q) * 0.92 + 0.002) + (beard ? 0.008 * beardMask(a, n, shape.mouth) : 0);
    },
    geo = [skinGeometry(shape, cols, rows, { ears: S.fall < 0.9 && fine > 0.3 ? 1 : 0, puff })],
    back = (t) => [0.02 + 0.06 * Math.abs(((t * 3) % 2) - 1), 1 - rowOf(0.35)];
  if (S.tail || S.drape) {
    const g = createStrips(),
      N = 10,
      M = 6;
    for (let j = 0; j <= M; j++) {
      const t = j / M,
        list = [],
        uvs = [];
      for (let i = 0; i <= N; i++) {
        const w = i / N;
        if (S.tail) {
          const a = w * Math.PI * 2,
            r = 0.022 * Math.sin(Math.PI * lerp(0.2, 0.94, t)) ** 0.7;
          list.push([Math.cos(a) * r, 0.03 - 0.2 * t ** 1.2 + 0.01 * Math.sin(t * 6), 0.112 + 0.045 * Math.sin(Math.PI * Math.min(1, t * 1.3 + 0.1)) ** 0.8 + Math.sin(a) * r]); // prettier-ignore
        } else {
          // Tuch von Ohr zu Ohr um den Hinterkopf
          const a = lerp(-1.95, 1.95, w),
            r = lerp(0.094, 0.088 + S.drape * 0.6, t);
          list.push([Math.sin(a) * r, lerp(0.03, look === 'bob' ? -0.095 : -0.185, t) - 0.012 * Math.cos(a * 2.2), 0.012 + Math.cos(a) * r * 1.1]); // prettier-ignore
        }
        uvs.push(back(w));
      }
      g.row(list, uvs, !S.tail);
    }
    geo.push(g.build());
  }
  const key = [skin, hair, !!beard, f, eyes, look, id % 4].join();
  if (!crowdFaces.has(key)) {
    const map = skinTexture({ skin, hair, beard, eyes, shape, size: 160, style: S, seed: id });
    map.userData.shared = true;
    crowdFaces.set(key, map);
  }
  const head = new THREE.Mesh(
    geo.length > 1 ? mergeGeometries(geo) : geo[0],
    new THREE.MeshStandardMaterial({ map: crowdFaces.get(key), vertexColors: true, roughness: 0.65, side: S.drape ? THREE.DoubleSide : THREE.FrontSide }), // prettier-ignore
  );
  head.receiveShadow = true;
  group.add(head);
  return group;
}
