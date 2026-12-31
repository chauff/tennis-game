import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../core/materials.js';
import { clamp, lerp, rng, smoothstep as smooth } from '../core/noise.js';

/** Bausteine für Spielfiguren: Rumpf und Glieder, Mützen, Hand, Schuh, Stoff. Der Kopf liegt in head/. Blickrichtung ist -z, Maße in Metern. */

/**
 * Körpermaße der Figuren in Metern: ein männlicher (1,80 m) und ein weiblicher Körperbau (1,71 m), sportlich. Einzige Stelle für alle Längen und Dicken.
 * Längen nach Drillis/Winter und DIN 33402: Kopf 1/7,6 der Größe, Hüftgelenk auf 52 %, Schultergelenk auf 80 %, Ellbogen bis Griffmitte 18 %.
 *  hip: Abstand der Hüftgelenke von der Mitte, Höhe im Stand, shoulder: Schultergelenk im Rumpf, upper, fore: Oberarm, Ellbogen bis Faustmitte
 *  thigh, shank: Ober- und Unterschenkel, foot, hand, head: Maßstab der Grundform, cap: Radius der Schulterkappe
 *  sleeve, short: Ärmel und Hosenbein als Querschnitte ab dem Gelenk, pelvis: halbe Breite, Höhe, Tiefe, jacket: Maßstab der Daunenjacke
 *  form: Querschnitte [Höhe, halbe Breite, Tiefe vorn, Tiefe hinten]. Rumpf und Hals in Metern über dem Hosenbund,
 *  Glieder von 0 (oben) bis 1 (unten), „vorn“ ist dort die Seite, zu der Knie oder Ellbogen zeigen.
 */
export const BUILDS = {
  m: {
    hip: { x: 0.092, y: 0.935 },
    shoulder: { x: 0.187, y: 0.455 },
    upper: 0.295,
    fore: 0.32,
    thigh: 0.435,
    shank: 0.435,
    foot: 1.02,
    hand: 1.1,
    head: { y: 0.712, scale: [0.93, 0.965, 0.955] },
    cap: 0.056,
    sleeve: [
      [-0.17, 0.069, 0.069, 0.066],
      [-0.08, 0.063, 0.063, 0.062],
      [0, 0.058, 0.058, 0.058],
    ],
    short: [
      [-0.24, 0.1, 0.107, 0.105],
      [-0.1, 0.097, 0.1, 0.112],
      [0, 0.093, 0.09, 0.106],
    ],
    pelvis: [0.16, 0.108, 0.114],
    jacket: [1, 1],
    form: {
      torso: [
        [0, 0.15, 0.102, 0.108],
        [0.07, 0.146, 0.102, 0.099],
        [0.16, 0.143, 0.1, 0.092],
        [0.27, 0.158, 0.111, 0.105],
        [0.36, 0.172, 0.12, 0.117],
        [0.43, 0.177, 0.11, 0.115],
        [0.478, 0.178, 0.084, 0.099],
        [0.505, 0.166, 0.069, 0.087],
        [0.533, 0.118, 0.058, 0.077],
        [0.56, 0.067, 0.052, 0.068],
      ],
      neck: [
        [0.5, 0.085, 0.052, 0.072],
        [0.55, 0.064, 0.05, 0.066],
        [0.6, 0.057, 0.05, 0.062],
        [0.67, 0.055, 0.05, 0.064],
      ],
      upper: [
        [0, 0.052, 0.052, 0.052],
        [0.2, 0.054, 0.054, 0.053],
        [0.5, 0.045, 0.049, 0.05],
        [0.82, 0.038, 0.041, 0.041],
        [1, 0.038, 0.038, 0.037],
      ],
      fore: [
        [0, 0.038, 0.038, 0.037],
        [0.2, 0.046, 0.042, 0.044],
        [0.42, 0.042, 0.037, 0.039],
        [0.66, 0.032, 0.028, 0.029],
        [0.82, 0.029, 0.023, 0.023],
        [1, 0.027, 0.024, 0.024],
      ],
      thigh: [
        [0, 0.084, 0.082, 0.088],
        [0.22, 0.086, 0.09, 0.088],
        [0.5, 0.077, 0.086, 0.078],
        [0.8, 0.057, 0.065, 0.059],
        [1, 0.052, 0.056, 0.053],
      ],
      shank: [
        [0, 0.052, 0.056, 0.053],
        [0.1, 0.051, 0.051, 0.055],
        [0.29, 0.059, 0.047, 0.072],
        [0.47, 0.052, 0.044, 0.061],
        [0.72, 0.036, 0.038, 0.04],
        [0.88, 0.031, 0.034, 0.035],
        [1, 0.034, 0.034, 0.036],
      ],
    },
  },
  f: {
    hip: { x: 0.088, y: 0.89 },
    shoulder: { x: 0.163, y: 0.44 },
    upper: 0.275,
    fore: 0.293,
    thigh: 0.415,
    shank: 0.413,
    foot: 0.93,
    hand: 0.96,
    head: { y: 0.678, scale: [0.9, 0.93, 0.93] },
    cap: 0.047,
    sleeve: [
      [-0.13, 0.059, 0.059, 0.056],
      [-0.06, 0.054, 0.054, 0.053],
      [0, 0.049, 0.049, 0.049],
    ],
    short: [
      [-0.17, 0.098, 0.104, 0.104],
      [-0.08, 0.094, 0.097, 0.11],
      [0, 0.089, 0.088, 0.108],
    ],
    pelvis: [0.166, 0.108, 0.117],
    jacket: [0.91, 0.95],
    form: {
      torso: [
        [0, 0.149, 0.097, 0.108],
        [0.06, 0.137, 0.094, 0.097],
        [0.15, 0.122, 0.087, 0.08],
        [0.25, 0.134, 0.098, 0.087],
        [0.33, 0.145, 0.114, 0.097],
        [0.4, 0.152, 0.1, 0.098],
        [0.45, 0.154, 0.077, 0.089],
        [0.478, 0.146, 0.062, 0.078],
        [0.502, 0.103, 0.052, 0.068],
        [0.53, 0.058, 0.045, 0.058],
      ],
      neck: [
        [0.475, 0.07, 0.044, 0.062],
        [0.52, 0.052, 0.042, 0.054],
        [0.57, 0.047, 0.042, 0.051],
        [0.64, 0.047, 0.042, 0.053],
      ],
      upper: [
        [0, 0.044, 0.044, 0.044],
        [0.2, 0.045, 0.045, 0.045],
        [0.5, 0.038, 0.042, 0.042],
        [0.82, 0.032, 0.035, 0.035],
        [1, 0.032, 0.033, 0.032],
      ],
      fore: [
        [0, 0.032, 0.033, 0.032],
        [0.2, 0.038, 0.035, 0.037],
        [0.42, 0.035, 0.031, 0.033],
        [0.66, 0.027, 0.024, 0.025],
        [0.82, 0.0245, 0.02, 0.02],
        [1, 0.023, 0.021, 0.021],
      ],
      thigh: [
        [0, 0.083, 0.08, 0.089],
        [0.22, 0.084, 0.084, 0.087],
        [0.5, 0.073, 0.079, 0.074],
        [0.8, 0.052, 0.059, 0.054],
        [1, 0.047, 0.051, 0.048],
      ],
      shank: [
        [0, 0.047, 0.051, 0.048],
        [0.1, 0.046, 0.046, 0.05],
        [0.29, 0.053, 0.042, 0.064],
        [0.47, 0.046, 0.039, 0.053],
        [0.72, 0.031, 0.034, 0.036],
        [0.88, 0.027, 0.03, 0.031],
        [1, 0.031, 0.031, 0.033],
      ],
    },
  },
};
/** Körperbau zu einem Aussehen: `build` 'f' oder 'm', ohne Angabe weiblich bei langen Haaren. */
export const buildOf = (look = {}) => BUILDS[look.build ?? (look.long ? 'f' : 'm')];

/** Weiche Kurve durch Querschnitte [Höhe, halbe Breite, vorn, hinten], ohne Überschwinger. Liefert `(Höhe) => [Breite, vorn, hinten]`. */
export function section(keys) {
  const k = [...keys].sort((a, b) => a[0] - b[0]),
    n = k.length,
    secant = (i, c) => (k[i + 1][c] - k[i][c]) / (k[i + 1][0] - k[i][0]),
    slope = (i, c) => {
      if (!i) return secant(0, c);
      if (i === n - 1) return secant(n - 2, c);
      const a = secant(i - 1, c),
        b = secant(i, c);
      return a * b > 0 ? (2 * a * b) / (a + b) : 0;
    };
  return (y) => {
    let i = 0;
    while (i < n - 2 && y > k[i + 1][0]) i++;
    const h = k[i + 1][0] - k[i][0],
      t = clamp((y - k[i][0]) / h),
      u = 1 - t;
    return [1, 2, 3].map(
      (c) =>
        k[i][c] * u * u * (1 + 2 * t) +
        k[i + 1][c] * t * t * (3 - 2 * t) +
        slope(i, c) * h * t * u * u -
        slope(i + 1, c) * h * t * t * u,
    );
  };
}
/** Ausschnitt aus Querschnitten zwischen zwei Höhen, `more` weiter als der Körper, mindestens `min` dick. */
export function slice(keys, from, to, more = 0, min = 0) {
  const at = section(keys);
  return [from, ...keys.map((k) => k[0]).filter((y) => y > from + 0.02 && y < to - 0.02), to].map((y) => [
    y,
    ...at(y).map((r) => Math.max(r, min) + more),
  ]);
}

/**
 * Körperteil aus Querschnitten [Höhe, halbe Breite, vorn, hinten]. Vorn ist -z und liegt in der Mitte der Textur.
 * `more`: Zugabe nach außen, `cap`: Reihen je rundem Ende (0 = offen, `[unten, oben]`), `box` unter 1 macht den Querschnitt eckiger,
 * `puffs`: Zahl der Steppwülste, `shape(punkt)` verschiebt einzelne Punkte.
 */
export function loft(keys, { rows = 14, around = 20, cap = 0, more = 0, box = 1, puffs = 0, shape } = {}) {
  const at = section(keys),
    ys = keys.map((k) => k[0]),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys),
    list = [],
    ends = [cap].flat(),
    end = (y, dir) => {
      const r = at(y).map((v) => v + more),
        h = (r[1] + r[2]) / 2;
      const count = ends.at(dir > 0 ? -1 : 0);
      return Array.from({ length: count }, (_, i) => {
        const a = ((i + (dir > 0 ? 1 : 0)) / count) * 1.5708,
          s = dir > 0 ? a : a - 1.5708;
        return [y + h * Math.sin(s), ...r.map((v) => v * Math.cos(s) + 1e-4)];
      });
    };
  // Reihen in gleichen Abständen entlang der Oberfläche, damit Muster nicht verzerren
  const fine = Array.from({ length: 121 }, (_, i) => lerp(y0, y1, i / 120)),
    way = [0];
  for (let i = 1; i <= 120; i++)
    way.push(way[i - 1] + Math.hypot(fine[i] - fine[i - 1], at(fine[i])[0] - at(fine[i - 1])[0]));
  list.push(...end(y0, -1));
  for (let i = 0, j = 0; i <= rows; i++) {
    const w = (way[120] * i) / rows;
    while (j < 119 && way[j + 1] < w) j++;
    const y = lerp(fine[j], fine[j + 1], clamp((w - way[j]) / (way[j + 1] - way[j]))),
      puff = puffs ? 0.009 * Math.abs(Math.sin(((y - y0) / (y1 - y0)) * Math.PI * puffs)) ** 0.5 - 0.004 : 0;
    list.push([y, ...at(y).map((v) => v + more + puff)]);
  }
  list.push(...end(y1, 1));
  const g = new THREE.LatheGeometry(
      list.map(([y]) => new THREE.Vector2(1, y)),
      around,
    ),
    p = g.attributes.position,
    v = new THREE.Vector3(),
    bend = (q) => Math.sign(q) * Math.abs(q) ** box;
  for (let i = 0; i < p.count; i++) {
    const a = (Math.floor(i / list.length) / around) * Math.PI * 2,
      [y, w, front, back] = list[i % list.length],
      z = Math.cos(a);
    v.set(bend(Math.sin(a)) * w, y, bend(z) * (z > 0 ? back : front));
    shape?.(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  // Naht hinten glätten
  const n = g.attributes.normal,
    last = around * list.length,
    m = new THREE.Vector3();
  for (let j = 0; j < list.length; j++) {
    v.fromBufferAttribute(n, j)
      .add(m.fromBufferAttribute(n, last + j))
      .normalize();
    n.setXYZ(j, v.x, v.y, v.z);
    n.setXYZ(last + j, v.x, v.y, v.z);
  }
  return g;
}

/** Oberkörper eines Körperbaus. `from`, `to`: unterer und oberer Rand über dem Hosenbund, `more`: Zugabe für dickere Stoffe. */
export function torsoGeometry(build, { more = 0, from = 0, to = 1, rows = 34, around = 40 } = {}) {
  const keys = build.form.torso,
    top = keys.at(-1)[0],
    bust = build === BUILDS.f;
  return loft(slice(keys, from, Math.min(to, top)), {
    rows,
    around,
    more,
    box: 0.88,
    shape: (v) => {
      if (v.z > 0)
        // Mulde entlang der Wirbelsäule
        v.z -= 0.008 * bell(v.x, v.y, 0, 0.27, 0.035, 0.17);
      else if (bust)
        v.z -=
          0.014 * bell(Math.abs(v.x), v.y, 0.066, 0.325, 0.045, 0.05) - 0.006 * bell(v.x, v.y, 0, 0.325, 0.028, 0.05);
      else v.z -= 0.006 * bell(Math.abs(v.x), v.y, 0.075, 0.37, 0.05, 0.045);
    },
  });
}

const bell = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);

/** Kugel, deren Punkte über `at(x, y, z, u, v)` verschoben werden. */
function molded(w, h, at) {
  const g = new THREE.SphereGeometry(1, w, h),
    p = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const v = at(p.getX(i), p.getY(i), p.getZ(i), uv.getX(i), uv.getY(i));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Wollmütze mit umgeschlagenem Rand und Bommel. */
export function createBeanie(color, trim = '#efe9dc') {
  const g = new THREE.Group(),
    wool = new THREE.MeshStandardMaterial({ color, roughness: 1 }),
    band = new THREE.MeshStandardMaterial({ color: trim, roughness: 1 });
  for (const [geo, mat, y] of [
    [new THREE.SphereGeometry(0.115, 24, 12, 0, 7, 0, 1.5).scale(0.93, 1.22, 1.04), wool, 0.022],
    [new THREE.TorusGeometry(0.098, 0.02, 10, 28).rotateX(Math.PI / 2).scale(0.98, 1.3, 1.1), band, 0.038],
    [new THREE.IcosahedronGeometry(0.036, 1), band, 0.172],
  ]) {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

/** Schirmmütze: sechs Stoffbahnen mit Nähten, Knopf und gewölbtem Schirm. `seams: false` lässt Nähte und Knopf weg. */
export function createCap(color, { seams = true, open = false } = {}) {
  const g = new THREE.Group(),
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide }),
    seam = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.7), roughness: 0.9 }),
    add = (geo, mat) => {
      const o = new THREE.Mesh(geo, mat);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
      return o;
    };
  const at = (a, t, out = 0) => {
    const s = Math.sin(t),
      c = Math.cos(t);
    return new THREE.Vector3(
      Math.sin(a) * s * (0.092 + out),
      0.034 + (0.108 + out) * c * (1 - 0.12 * smooth(1, 0.3, t)),
      -Math.cos(a) * s * (0.107 + out),
    );
  };
  // Oben offen bleibt von der Kappe nur ein Band um die Stirn
  if (open) seams = false;
  const dome = new THREE.PlaneGeometry(1, 1, 48, open ? 3 : 12),
    p = dome.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = 0.5 - p.getY(i),
      v = at((p.getX(i) + 0.5) * 6.2832, open ? 1.16 + t * 0.3 : 0.001 + t * 1.5, open ? 0.004 : 0);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  dome.computeVertexNormals();
  add(dome, m);
  for (let k = 0; seams && k < 6; k++)
    add(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          Array.from({ length: 8 }, (_, i) => at((k * Math.PI) / 3 + 0.0001, 0.05 + (i / 7) * 1.45, 0.0003)),
        ),
        14,
        0.0012,
        4,
      ),
      seam,
    );
  if (seams) add(new THREE.SphereGeometry(0.007, 10, 8).scale(1, 0.6, 1), m).position.y = 0.129;
  const brim = new THREE.PlaneGeometry(1, 1, 24, 8),
    q = brim.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const a = q.getX(i) * 2.3,
      r = q.getY(i) + 0.5,
      e = r * 0.075 * Math.cos(a * 0.62) ** 0.8;
    const b = at(a, 1.3, 0.001);
    q.setXYZ(i, b.x * (1 + e * 1.2), b.y - 0.004 - e * 0.22 - 0.026 * (a / 1.15) ** 2 * (0.4 + r * 0.6), b.z - e);
  }
  brim.computeVertexNormals();
  add(brim, m);
  return g;
}

/** Sonnenblende: Schirm und Stirnband, die Haare bleiben zu sehen. */
export const createVisor = (color) => createCap(color, { open: true });

/** Strohhut mit breiter, leicht gewellter Krempe und Stoffband. */
export function createStrawHat({ color = '#dcbf83', band = '#1f2f57' }) {
  const g = new THREE.Group(),
    map = canvasTexture(512, 512, (c, r, w) => {
      c.fillStyle = color;
      c.fillRect(0, 0, w, w);
      for (let y = 0; y < w; y += 16)
        for (let x = 0; x < w; x += 16) {
          const over = (x / 16 + y / 16) % 2;
          c.fillStyle = over ? `rgba(90,58,20,${0.16 + r() * 0.16})` : `rgba(255,244,205,${0.1 + r() * 0.2})`;
          c.fillRect(x + 1, y + 1, over ? 14 : 15, over ? 15 : 14);
        }
    });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(5, 2);
  const straw = new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide });
  const add = (profile, m) => {
    const o = new THREE.Mesh(
      new THREE.LatheGeometry(
        profile.map(([x, y]) => new THREE.Vector2(x, y)),
        56,
      ).scale(0.94, 1, 1.08),
      m,
    );
    o.castShadow = o.receiveShadow = true;
    g.add(o);
    return o;
  };
  const hat = add(
      [
        [0.21, 0.018],
        [0.206, 0.024],
        [0.17, 0.034],
        [0.13, 0.042],
        [0.106, 0.047],
        [0.101, 0.056],
        [0.098, 0.1],
        [0.09, 0.135],
        [0.072, 0.152],
        [0.04, 0.15],
        [0.001, 0.146],
      ],
      straw,
    ),
    p = hat.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      out = smooth(0.11, 0.21, Math.hypot(x, z)),
      a = Math.atan2(x, z);
    p.setY(i, p.getY(i) + out * (0.012 * Math.sin(a * 2 + 0.6) + 0.006 * Math.sin(a * 3)));
  }
  hat.geometry.computeVertexNormals();
  add(
    [
      [0.1035, 0.05],
      [0.1025, 0.062],
      [0.101, 0.078],
    ],
    new THREE.MeshStandardMaterial({ color: band, roughness: 0.8, side: THREE.DoubleSide }),
  );
  g.rotation.x = -0.06;
  return g;
}

/** Tennisschuh mit Kappe, Ferse und Streifen. Ferse bei +z, Spitze bei -z, Sohle auf y = 0. Liefert [Obermaterial, Sohle, Streifen]. `fine`: Feinheit, 1 = Spieler. */
export function shoeGeometries(fine = 1) {
  const plan = (t) => lerp(0.036, 0.046, smooth(0.1, 0.72, t)) * Math.sqrt(clamp(1 - ((t - 0.5) / 0.505) ** 6)),
    len = 0.285,
    z = (t) => 0.082 - t * len,
    top = (t) => lerp(0.094, 0.043, smooth(0.32, 0.88, t)) - 0.012 * smooth(0.12, 0, t);
  const upper = molded(Math.round(28 * fine), Math.round(20 * fine), (x, y, q) => {
    const t = clamp(0.5 - q * 0.5, 0.004, 0.996),
      s = Math.sqrt(Math.max(1e-6, 1 - q * q)),
      nx = x / s,
      ny = y / s,
      w = plan(t) * (1 - 0.32 * clamp(ny) ** 1.5);
    return new THREE.Vector3(
      Math.sign(nx) * Math.abs(nx) ** 0.75 * w,
      0.022 + (ny > 0 ? (top(t) - 0.022) * ny ** 0.85 : ny * 0.012),
      z(t),
    );
  });
  const sole = (() => {
    const s = new THREE.Shape(),
      n = Math.round(26 * fine);
    for (let i = 0; i <= n; i++) {
      const t = clamp(i / n, 0.004, 0.996);
      s[i ? 'lineTo' : 'moveTo'](plan(t) * 1.07, z(t));
    }
    for (let i = n; i >= 0; i--) {
      const t = clamp(i / n, 0.004, 0.996);
      s.lineTo(-plan(t) * 1.07, z(t));
    }
    return new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: false })
      .rotateX(Math.PI / 2)
      .translate(0, 0.024, 0);
  })();
  const trim = [];
  for (let i = 0; i < 4; i++) {
    const t = 0.42 + i * 0.085;
    trim.push(
      new THREE.CapsuleGeometry(0.0032, 0.036, 3, 6)
        .rotateZ(Math.PI / 2 + (i % 2 ? 0.16 : -0.16))
        .translate(0, top(t) + 0.001, z(t)),
    );
  }
  for (const s of [-1, 1])
    for (const o of [0, 0.022])
      trim.push(
        new THREE.CapsuleGeometry(0.0042, 0.03, 3, 6)
          .scale(0.5, 1, 1)
          .rotateX(0.55)
          .translate(s * 0.0405, 0.045, z(0.5) + o),
      );
  return [upper, sole, mergeGeometries(trim)];
}

/** Weiche Falten als Höhenkarte für Kleidung. */
let foldMap;
export const folds = () => {
  if (!foldMap) {
    foldMap = canvasTexture(256, 256, (c, r, W) => {
      c.fillStyle = '#808080';
      c.fillRect(0, 0, W, W);
      for (let i = 0; i < 70; i++) {
        const x = r() * W,
          y = r() * W,
          l = 30 + r() * 90,
          a = 1.57 + (r() - 0.5) * 1.5,
          w = 5 + r() * 12,
          k = r() < 0.5;
        for (const ox of [-W, 0, W])
          for (const oy of [-W, 0, W]) {
            c.save();
            c.translate(x + ox, y + oy);
            c.rotate(a);
            c.scale(l, w);
            const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
            g.addColorStop(0, k ? 'rgba(255,255,255,.4)' : 'rgba(0,0,0,.4)');
            g.addColorStop(1, k ? 'rgba(255,255,255,0)' : 'rgba(0,0,0,0)');
            c.fillStyle = g;
            c.fillRect(-1, -1, 2, 2);
            c.restore();
          }
      }
    });
    foldMap.colorSpace = THREE.NoColorSpace;
    foldMap.wrapS = foldMap.wrapT = THREE.RepeatWrapping;
    foldMap.repeat.set(2, 1);
    foldMap.userData.shared = true;
  }
  return foldMap;
};
/** Stoff in einer Farbe mit leichten Falten. */
export const cloth = (color, roughness = 0.9, depth = 3) =>
  new THREE.MeshStandardMaterial({ color, roughness, bumpMap: folds(), bumpScale: depth });

/**
 * Macht aus einem Rock ein Tuch, das über den Oberschenkeln liegt statt hindurchzugehen.
 * Liefert `drape(legs)`: `legs` sind Oberschenkel als [Hüfte, Knie] in den Koordinaten von `mesh`, `radius` ihre Dicke.
 */
export function createDrape(mesh, radius) {
  const p = mesh.geometry.attributes.position,
    rest = p.array.slice(),
    around = mesh.geometry.parameters?.radialSegments ?? 1,
    push = new Float32Array(p.count),
    soft = new Float32Array(p.count),
    row = around + 1,
    rows = p.count / row,
    q = new THREE.Vector3(),
    d = new THREE.Vector3(),
    axis = new THREE.Vector3(),
    rel = new THREE.Vector3();
  /** Wie weit ein Punkt nach außen muss, damit er vor dem Bein liegt. */
  const exit = (hip, knee) => {
    const len = axis.subVectors(knee, hip).length(),
      r = radius;
    axis.divideScalar(len);
    rel.subVectors(q, hip);
    const da = d.dot(axis),
      ra = rel.dot(axis),
      a = 1 - da * da,
      b = rel.dot(d) - ra * da,
      c = rel.lengthSq() - ra * ra - r * r,
      D = b * b - a * c;
    if (a > 1e-4 && D > 0) {
      const t = (-b + Math.sqrt(D)) / a,
        s = ra + t * da;
      if (s >= 0 && s <= len) return t;
    }
    // Kugel am Knie
    rel.subVectors(q, knee);
    const k = rel.dot(d),
      K = k * k - rel.lengthSq() + r * r;
    return K > 0 ? -k + Math.sqrt(K) : 0;
  };
  return (legs) => {
    for (let i = 0; i < p.count; i++) {
      q.fromArray(rest, i * 3);
      d.set(q.x, 0, q.z).normalize();
      push[i] = 0; // läuft in jedem Bild über jeden Punkt, darum ohne neue Listen
      for (const leg of legs) push[i] = Math.max(push[i], exit(leg[0], leg[1]));
    }
    // Der Stoff spannt sich weich zwischen den Beinen, unten fällt er nie weiter nach innen als oben
    for (let y = 1; y < rows; y++)
      for (let x = 0; x < row; x++) push[y * row + x] = Math.max(push[y * row + x], push[(y - 1) * row + x] * 0.92);
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < around; x++) {
          let sum = 0,
            weight = 0;
          for (let k = -4; k <= 4; k++) {
            const w = 5 - Math.abs(k);
            sum += w * push[y * row + ((x + k + around) % around)];
            weight += w;
          }
          soft[y * row + x] = Math.max(push[y * row + x], sum / weight);
        }
      for (let y = 0; y < rows; y++) soft[y * row + around] = soft[y * row];
      push.set(soft);
    }
    for (let i = 0; i < p.count; i++) {
      const x = rest[i * 3],
        z = rest[i * 3 + 2],
        // Ein hohes Knie hebt den Stoff eher an, als ihn weit wegzudrücken
        // und am Bund sitzt er fest
        out = Math.min(push[i], 0.1 + push[i] * 0.2) * Math.min(1, 0.15 + Math.floor(i / row) * 0.5),
        k = out / Math.hypot(x, z);
      p.setXYZ(i, x + x * k, rest[i * 3 + 1] + out * 0.5, z + z * k);
    }
    p.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  };
}
