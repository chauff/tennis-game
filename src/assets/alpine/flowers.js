import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceMaterial } from '../../core/materials.js';
import { quality, thin } from '../../core/quality.js';
import { rng } from '../../core/noise.js';

const tinted = (geo, color) => {
  const g = geo.index ? geo.toNonIndexed() : geo,
    c = new THREE.Color(color),
    n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
};
/** Zwei gekreuzte, nach oben schmaler werdende Streifen als Stängel. */
const stem = (h, w = 0.007) => [0, 1.57].map((a) => tinted(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0).rotateY(a), '#4f7a2c')); // prettier-ignore
/** Kranz aus `n` Blütenblättern, `r`: Länge, `up`: wie weit sie sich nach oben schließen. */
const petals = (n, r, width, up, y, color) =>
  Array.from({ length: n }, (_, i) =>
    tinted(
      new THREE.CircleGeometry(1, 5).scale(width, r / 2, 1).translate(0, r / 2, 0).rotateX(-Math.PI / 2 + up).rotateY((i / n) * 6.283).translate(0, y, 0), // prettier-ignore
      color,
    ),
  );
const blob = (r, sy, y, color) => tinted(new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(0, y, 0), color);

/**
 * Blatt aus Streifen, das sich wölbt und an der Spitze neigt. Es liegt im Ursprung und zeigt nach -z.
 *   up: Steigung am Ansatz, droop: wie weit die Spitze sinkt, cup: Wölbung quer, wide: wo es am breitesten ist (0..1), die Farbe läuft von `base` zu `tip`
 */
function blade(
  l,
  w,
  { up = 0.2, droop = 0.2, cup = 0.3, wide = 0.6, base, tip = base, rows = quality.scatter > 0.8 ? 4 : 2 },
) {
  const p = [],
    c = [],
    ix = [],
    a = new THREE.Color(base),
    b = new THREE.Color(tip),
    q = new THREE.Color();
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      half = w * Math.sin(Math.PI * Math.min(0.97, t ** (Math.log(0.5) / Math.log(wide)) * 0.94 + 0.04));
    q.lerpColors(a, b, t);
    for (const e of [-1, 0, 1]) {
      p.push(e * half, l * (up * t - droop * t * t) + cup * half * Math.abs(e), -l * t);
      c.push(q.r, q.g, q.b);
    }
    if (i) for (const k of [0, 1]) { const m = i * 3 + k; ix.push(m - 3, m - 2, m, m - 2, m + 1, m); } // prettier-ignore
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g.toNonIndexed();
}
/** Kranz aus gewölbten Blättern um den Stängel. */
const wreath = (n, y, l, w, o, wild = 0.25) =>
  Array.from({ length: n }, (_, i) => {
    const k = Math.sin(i * 7.3);
    return blade(l * (1 + 0.1 * k), w, { ...o, droop: (o.droop ?? 0.2) + wild * 0.5 * k }).rotateY((i / n) * 6.283 + 0.12 * k).translate(0, y, 0); // prettier-ignore
  });
const foliage = (n, y, l, w, color = '#4c7a2c') =>
  Array.from({ length: n }, (_, i) =>
    blade(l, w, { up: 0.9, droop: 0.8, cup: 0.4, wide: 0.45, base: '#3b6424', tip: color })
      .rotateY(i * 2.4)
      .translate(0, y + i * 0.035, 0),
  );
const stalk = (h, w = 0.0045) => tinted(new THREE.CylinderGeometry(w * 0.8, w, h, 5, 1, true).translate(0, h / 2, 0), '#55802f'); // prettier-ignore

/** Dieselben Blumen für die Nähe, mit gewölbten Blütenblättern und Laub. */
const NEAR = {
  margerite: () => [
    stalk(0.42),
    ...foliage(3, 0.05, 0.11, 0.013),
    ...wreath(15, 0.42, 0.056, 0.0095, { up: 0.32, droop: 0.42, cup: 0.35, wide: 0.7, base: '#e9ead2', tip: '#ffffff' }), // prettier-ignore
    blob(0.0185, 0.55, 0.427, '#eeb11a'),
    blob(0.011, 0.6, 0.436, '#c98a12'),
  ],
  hahnenfuss: () => [
    stalk(0.34),
    ...foliage(3, 0.03, 0.1, 0.018),
    ...wreath(5, 0.34, 0.034, 0.02, { up: 1, droop: 0.45, cup: 0.5, wide: 0.7, base: '#d9a80c', tip: '#ffe02a' }, 0.1),
    blob(0.009, 1, 0.352, '#b9a21a'),
  ],
  glockenblume: () => [
    stalk(0.38),
    ...foliage(4, 0.03, 0.09, 0.009),
    ...[0.23, 0.29, 0.35, 0.39].flatMap((y, i) => {
      const bell = tinted(
        new THREE.LatheGeometry(
          [[0.003, 0.03], [0.014, 0.024], [0.0175, 0.008], [0.019, -0.008], [0.028, -0.02]].map((q) => new THREE.Vector2(...q)), // prettier-ignore
          10,
        ),
        ['#6f66dc', '#5f57cc', '#7b74e4', '#6a5fd0'][i],
      );
      return [bell.rotateZ(i % 2 ? 0.7 : -0.7).translate((i % 2 ? 1 : -1) * 0.022, y - 0.01, 0.012 * (i - 1.5))];
    }),
  ],
  klee: () => [
    stalk(0.24),
    ...foliage(3, 0.06, 0.05, 0.018, '#5f9a3a'),
    // Köpfchen aus vielen schmalen Blüten
    ...Array.from({ length: 26 }, (_, i) => {
      const t = (i + 0.5) / 26,
        lift = 1.45 - t * 2;
      return blade(0.026, 0.0042, { up: 0, droop: 0.1, cup: 0.6, wide: 0.7, base: '#e9b8cf', tip: '#c2558c', rows: 2 })
        .rotateX(lift)
        .rotateY(i * 2.4)
        .translate(0, 0.25, 0);
    }),
  ],
  salbei: () => [
    stalk(0.42),
    ...foliage(4, 0.03, 0.12, 0.022),
    ...[0.2, 0.245, 0.29, 0.33, 0.365, 0.395].flatMap(
      (y, k) =>
      wreath(6, y, 0.03 - k * 0.0025, 0.0065, { up: 0.5, droop: 0.7, cup: 0.8, wide: 0.7, base: '#3f2c86', tip: '#7a5fe0', rows: 3 }).map((g) => g.rotateY(k * 0.5)), // prettier-ignore
    ),
  ],
  mohn: () => [
    stalk(0.4),
    ...foliage(4, 0.03, 0.12, 0.012),
    ...wreath(
      4,
      0.39,
      0.056,
      0.042,
      { up: 1, droop: 0.4, cup: 0.35, wide: 0.72, base: '#5a0f0c', tip: '#e23320' },
      0.15,
    ),
    blob(0.011, 1.1, 0.405, '#25301c'),
  ],
};

/** Wiesenblumen, Höhe in Metern. Etwas größer als in echt, damit man sie vom Platz aus erkennt. */
const KINDS = {
  margerite: () => [
    ...stem(0.42),
    ...petals(9, 0.052, 0.012, 0.12, 0.42, '#fbfaf4'),
    blob(0.02, 0.55, 0.425, '#f0b41c'),
  ],
  hahnenfuss: () => [...stem(0.34), ...petals(5, 0.032, 0.016, 0.5, 0.34, '#f7cf12'), blob(0.01, 1, 0.345, '#c89a10')],
  glockenblume: () => [
    ...stem(0.36),
    ...[0.24, 0.3, 0.36].map((y, i) =>
      tinted(new THREE.ConeGeometry(0.026, 0.05, 6, 1, true).translate(0.02 * (i - 1), y, 0.012 * (i % 2)), '#6a5fd0'),
    ),
  ],
  klee: () => [...stem(0.24), blob(0.026, 1.05, 0.25, '#d0689c')],
  salbei: () => [
    ...stem(0.4),
    ...[0.2, 0.25, 0.3, 0.35, 0.4].map((y, i) => blob(0.021 - i * 0.003, 0.9, y, '#5a3fae')),
  ],
  mohn: () => [...stem(0.4), ...petals(4, 0.05, 0.034, 0.7, 0.39, '#d92a1c'), blob(0.012, 1, 0.41, '#1d1412')],
};

const flowerMaterial = (shared, wind) =>
  surfaceMaterial(shared, {
    vertexColors: true,
    roughness: 0.75,
    side: THREE.DoubleSide,
    key: `meadow-flowers${wind.toFixed(2)}`,
    vertex: `{ vec3 at = instanceMatrix[3].xyz; transformed.x += position.y * position.y * ${(0.9 * wind).toFixed(2)} * (.5 + .6 * sin(uTime * 2.6 + at.x * .9 + at.z * .5)); }`,
    surface: 'totalEmissiveRadiance += col * .07;',
  });

/** Leere Beete: je Art ein Netz mit Platz für `room` Blumen. `fine`: für die Nähe. */
export function flowerBeds(shared, kinds, room, { wind = 0.4, fine = false } = {}) {
  const mat = flowerMaterial(shared, wind);
  return new Map(
    [...new Set(kinds)].map((kind) => {
      const parts = (fine ? NEAR : KINDS)[kind]().map((g) => {
          if (g.attributes.uv) g.deleteAttribute('uv');
          return g;
        }),
        m = new THREE.InstancedMesh(mergeGeometries(parts), mat, typeof room === 'function' ? room(kind) : room);
      m.count = 0;
      m.frustumCulled = false;
      m.receiveShadow = true;
      return [kind, m];
    }),
  );
}

/** Blumen auf einer Wiese. `places`: [x, y, z, Art], Arten siehe `KINDS`. Was `near(x, z)` erfüllt, ist genauer gebaut. */
export function createFlowers(shared, places, { wind = 0.4, size = 1.25, near = () => false } = {}) {
  const group = new THREE.Group(),
    r = rng(31),
    o = new THREE.Object3D();
  for (const fine of [false, true]) {
    const all = places.filter(([x, , z]) => near(x, z) === fine),
      lists = new Map();
    for (const kind of Object.keys(KINDS)) {
      const list = thin(
        all.filter((p) => p[3] === kind),
        quality.scatter,
      );
      if (list.length) lists.set(kind, list);
    }
    if (!lists.size) continue;
    for (const [kind, m] of flowerBeds(shared, [...lists.keys()], (k) => lists.get(k).length, { wind, fine })) {
      for (const [x, y, z] of lists.get(kind)) {
        o.position.set(x, y, z);
        o.rotation.set((r() - 0.5) * 0.5, r() * 6.283, (r() - 0.5) * 0.5);
        o.scale.setScalar(size * (0.75 + r() * 0.5));
        o.updateMatrix();
        m.setMatrixAt(m.count++, o.matrix);
      }
      group.add(m);
    }
  }
  return group;
}

/** Almwiese als Belag: Gras in verschiedenen Tönen, von Weitem schimmern die Blumen als Punkte. `trail`: ausgetretener Weg als Liste [x, z], höchstens 12 Punkte. */
export function meadowMaterial(shared, { grass, light, dry, path = '#a18a63', trail = [] }) {
  const c = (v) => ({ value: new THREE.Color(v) });
  return surfaceMaterial(shared, {
    roughness: 0.95,
    key: `alp-meadow${trail.length}`,
    uniforms: {
      cGrass: c(grass),
      cLight: c(light),
      cDry: c(dry),
      cPath: c(path),
      uTrail: { value: trail.map((p) => new THREE.Vector2(...p)) },
    },
    pars: `uniform vec3 cGrass, cLight, cDry, cPath; ${trail.length ? `uniform vec2 uTrail[${trail.length}];` : ''}`,
    surface: /* glsl */ `
      vec2 p = vWPos.xz; float px = max(fwidth(p.x), fwidth(p.y)), nearF = smoothstep(.12, .02, px), mid = smoothstep(1.2, .1, px);
      vec4 a = texture2D(uNoise, p * .009), b = texture2D(uNoise, p * .047), e = texture2D(uNoise, p * .31), g = texture2D(uNoise, p * vec2(4.6, 3.4)), h = texture2D(uNoise, p * vec2(10., 6.));
      col = mix(cGrass, cLight, smoothstep(.35, .65, a.g * .5 + b.r * .5)); col = mix(col, cDry, smoothstep(.52, .7, b.g * .6 + a.r * .4) * .55);
      col *= mix(1., .68 + .6 * e.r, mid) * mix(1., .55 + .55 * g.r + .35 * h.g, nearF);
      // Blumen in Flecken: jede Zelle trägt höchstens eine
      vec2 cell = floor(p * 5.5); float id = fract(sin(dot(cell, vec2(12.98, 78.23))) * 43758.5), patchy = smoothstep(.42, .62, b.b * .6 + e.g * .4), dot_ = smoothstep(.34, .2, length(fract(p * 5.5) - .5)) * step(1. - .5 * patchy, id);
      vec3 bloom = id * 7. - floor(id * 7.) < .5 ? vec3(.92, .91, .85) : vec3(.93, .74, .1); col = mix(col, bloom, dot_ * smoothstep(.3, .06, px) * smoothstep(.022, .05, px) * .8); col = mix(col, vec3(.8, .75, .5), patchy * smoothstep(.06, .4, px) * .1);
      ${
        trail.length
          ? `float d = 1e3; for (int i = 1; i < ${trail.length}; i++) { vec2 u = uTrail[i - 1], v = uTrail[i] - u, w = p - u; d = min(d, length(w - v * clamp(dot(w, v) / dot(v, v), 0., 1.))); }
      float way = smoothstep(1.15, .55, d + (e.r - .5) * .9); col = mix(col, cPath * (.6 + .5 * g.g + .35 * e.b), way * (1. - .55 * smoothstep(.55, .7, e.g)));`
          : 'float way = 0.;'
      }
      rough = .95; bump = ((g.r * .03 + h.r * .015) * nearF + e.r * .1 * mid) * (1. - way * .6);`,
  });
}
