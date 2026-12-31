import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { quality } from '../../core/quality.js';
import { clamp, lerp, rng, smoothstep } from '../../core/noise.js';

/** Länge des Streckenstücks, das sich wiederholt, und Lage von Schlucht und Tunnel darin. */
export const LINE = { length: 900, gorge: [292, 412], tunnel: [604, 716] };
/** Höhe des Bahndamms und wie tief die Schlucht ist. */
export const BED = -1.62,
  DEEP = 34;
const WIDE = 17;

const waves = (() => {
  const r = rng(77);
  return Array.from({ length: 16 }, (_, i) => ({ k: ((1 + ((i * 1.4) | 0)) * 2 * Math.PI) / LINE.length, x: (r() - 0.5) * 0.09, p: r() * 6.28, q: r() * 6.28, h: 1 / (1 + i * 0.35) })); // prettier-ignore
})();
/** Sanfte Hügel, die am Ende des Stücks wieder zum Anfang passen, etwa -1 bis 1. */
const rolls = (x, z) => waves.reduce((s, w) => s + w.h * Math.sin(z * w.k + x * w.x + w.p) * Math.cos(x * 0.012 * (1 + w.q * 0.2) + w.q), 0) / 3; // prettier-ignore

export const gorge = (z) => smoothstep(LINE.gorge[0], LINE.gorge[0] + 34, z) * (1 - smoothstep(LINE.gorge[1] - 34, LINE.gorge[1], z)); // prettier-ignore
/** Berg über dem Tunnel, ohne den Einschnitt für die Gleise. */
export const hill = (x, z) => {
  const [a, b] = LINE.tunnel,
    d = Math.abs(x);
  return (
    (30 + 9 * rolls(x * 1.7, z * 2 + 40) + 26 * smoothstep(20, 130, d)) *
    smoothstep(a - 90, a + 6, z) *
    (1 - smoothstep(b, b + lerp(24, 120, clamp(d / 160)), z)) *
    smoothstep(330, 150, d)
  );
};
/** Höhe des Bodens. `z` läuft von 0 bis `LINE.length`. */
export function floor(x, z) {
  const d = Math.abs(x),
    away = smoothstep(WIDE - 1, WIDE + 22, d),
    land =
      BED +
      away * (1.2 + 5.5 * rolls(x, z) + 0.00042 * d * d * (1 + 0.6 * rolls(z * 0.4, x))) -
      0.7 * smoothstep(12.6, 15, d) * (1 - away),
    inside =
      smoothstep(LINE.tunnel[0] - 12, LINE.tunnel[0], z) * (1 - smoothstep(LINE.tunnel[1], LINE.tunnel[1] + 9, z)),
    cut = smoothstep(WIDE + 0.5, WIDE + lerp(26, 5, inside), d),
    g = gorge(z);
  let y = land + hill(x, z) * cut;
  if (g > 0)
    y = lerp(
      y,
      BED - DEEP + 5 * rolls(x * 2, z * 3) - 3 * Math.exp(-((z - river(x)) ** 2) / 160),
      g * (0.86 + 0.14 * Math.min(1, d / 60)),
    );
  return y;
}
/** Lauf des Flusses quer durch die Schlucht. */
export const river = (x) => 352 + 9 * Math.sin(x * 0.021 + 1);

/** Wiesen, Felder, Herbstlaub am Boden, Schotter am Gleis. */
const GROUND = /* glsl */ `
  vec2 p = vWPos.xz; float d = abs(p.x), px = max(fwidth(p.x), fwidth(p.y));
  vec4 a = texture2D(uNoise, p * .011), n = texture2D(uNoise, p * .06), f = texture2D(uNoise, p * vec2(.42, .3)), g = texture2D(uNoise, p * vec2(2.3, .5));
  vec3 grass = mix(cGrass, cDry, smoothstep(.36, .62, a.r + .25 * (n.g - .5))); grass *= .66 + .4 * n.r + .3 * f.g + .2 * (g.r - .5);
  // Streifenfelder am Hang
  float strip = floor(p.y / 13. + p.x * .012), tone = fract(sin(strip * 57.3) * 97.1), field = smoothstep(34., 44., d) * smoothstep(.5, .56, a.b + .12 * sin(p.x * .01));
  vec3 soil = tone < .35 ? cDry * 1.05 : tone < .7 ? vec3(.2, .125, .07) : cGrass * 1.1; soil *= .72 + .3 * n.r + .22 * sin(p.y * 6.) * smoothstep(.4, .1, px); grass = mix(grass, soil, field * .85);
  grass = mix(grass, vec3(.38, .17, .035) * (.6 + .8 * f.r), smoothstep(.56, .7, n.b * .6 + f.r * .4) * .55);
  // Steile Stellen bekommen ihr Muster von der Seite, sonst zieht es sich in die Länge
  float slope = 1. - vWNor.y; vec2 w = vec2(p.y + p.x * .3, vWPos.y); vec4 r1 = texture2D(uNoise, w * vec2(.05, .11)), r2 = texture2D(uNoise, w * vec2(.21, .5)), r3 = texture2D(uNoise, w * .9);
  vec3 rock = mix(vec3(.3, .265, .23), vec3(.36, .3, .22), r1.g) * (.35 + .6 * r1.r + .6 * r2.r + .25 * r3.g); rock = mix(rock, cDry * .55, smoothstep(.52, .66, r2.b + .3 * (r1.b - .5)) * .7); grass = mix(grass, rock, smoothstep(.3, .5, slope + (r2.g - .5) * .3));
  // Schotter, im Vorbeifahren zu Streifen verwischt, daneben ein Pfad
  vec4 s = texture2D(uNoise, p * vec2(5.5, .35)), t = texture2D(uNoise, p * vec2(1.6, .06)); vec3 gravel = vec3(.3, .27, .245) * (.55 + .55 * s.r + .4 * t.g); gravel = mix(gravel, vec3(.2, .115, .06), .4 * smoothstep(.35, .7, t.r));
  float track = smoothstep(1.35, 1.2, abs(d - 9.3)); gravel = mix(gravel, vec3(.17, .125, .09) * (.7 + .5 * s.g), track * .8);
  float bed = 1. - smoothstep(12.2, 13.4, d + (n.r - .5) * 1.4); bed = max(bed, step(d, 17.4) * step(${(LINE.tunnel[0] + 1).toFixed(1)}, vZl) * step(vZl, ${(LINE.tunnel[1] + 1).toFixed(1)})); bed *= step(-3.4, vWPos.y); col = mix(grass, gravel, bed); bump = mix(f.r * .1 + g.g * .04, r2.r * .5 + r3.g * .12, smoothstep(.3, .5, slope)) * (1. - bed) * smoothstep(.5, .1, px); rough = .97;`;

export function createValley(land, { grass = '#5f6b2a', dry = '#a07f38' } = {}) {
  const g = new THREE.Group(),
    material = surfaceMaterial(land, {
      color: '#ffffff',
      roughness: 0.97,
      side: THREE.DoubleSide,
      key: 'karpaten-tal',
      uniforms: { cGrass: { value: new THREE.Color(grass) }, cDry: { value: new THREE.Color(dry) } },
      vertexPars: 'varying float vZl;',
      vertex: 'vZl = position.z;',
      pars: 'uniform vec3 cGrass, cDry; varying float vZl;',
      surface: GROUND,
    }),
    grid = (xs, z0, z1, nz, y) => {
      const pos = [],
        ix = [],
        nx = xs.length - 1;
      for (let j = 0; j <= nz; j++) for (const x of xs) pos.push(x, y(x, lerp(z0, z1, j / nz)), lerp(z0, z1, j / nz));
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; ix.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); } // prettier-ignore
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(ix);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, material);
      m.receiveShadow = true;
      m.frustumCulled = false;
      g.add(m);
      return m;
    },
    half = [
      0,
      6,
      12,
      13.5,
      15,
      WIDE,
      WIDE + 0.6,
      WIDE + 2,
      WIDE + 5,
      26,
      31,
      37,
      44,
      52,
      62,
      74,
      88,
      104,
      124,
      148,
      178,
      214,
      258,
      310,
      380,
    ],
    xs = [
      ...half
        .slice(1)
        .reverse()
        .map((x) => -x),
      ...half,
    ];
  grid(xs, 0, LINE.length, Math.round(300 * (0.6 + 0.4 * quality.grid)), floor);
  // Deckel über dem Tunnel
  const cap = Array.from({ length: 17 }, (_, i) => ((i - 8) / 8) * (WIDE + 5));
  grid(cap, LINE.tunnel[0] - 2, LINE.tunnel[1] + 1.4, 26, (x, z) => Math.max(hill(x, z) + BED, 25.4));
  return g;
}

/** Steinerne Brücke mit Bögen quer über die Schlucht und der Fluss darunter. */
export function createViaduct(land, stone, water) {
  const g = new THREE.Group(),
    [a, b] = [LINE.gorge[0] - 4, LINE.gorge[1] + 4],
    W = 13.4,
    n = 6,
    span = (b - a) / n,
    s = new THREE.Shape(
      [
        [a, -DEEP - 9],
        [b, -DEEP - 9],
        [b, 0],
        [a, 0],
      ].map((p) => new THREE.Vector2(...p)),
    );
  for (let i = 0; i < n; i++) {
    const c = a + (i + 0.5) * span,
      r = span / 2 - 1.7,
      p = new THREE.Path();
    p.moveTo(c - r, -DEEP - 8.5);
    p.lineTo(c - r, -3 - r);
    p.absarc(c, -3 - r, r, Math.PI, 0, true);
    p.lineTo(c + r, -DEEP - 8.5);
    s.holes.push(p);
  }
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 2 * W, bevelEnabled: false, curveSegments: 14 }).rotateY(-Math.PI / 2).translate(W, BED - 0.02, 0), stone); // prettier-ignore
  g.add(body);
  for (const x of [-W + 0.35, W - 0.35]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.25, b - a), stone);
    wall.position.set(x, BED + 0.6, (a + b) / 2);
    g.add(wall);
  }
  const flow = new THREE.Mesh(new THREE.PlaneGeometry(760, 34, 60, 1).rotateX(-Math.PI / 2), water),
    p = flow.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + river(p.getX(i)));
  flow.position.y = BED - DEEP - 0.6;
  g.add(flow);
  g.traverse((o) => (o.frustumCulled = false));
  return g;
}
