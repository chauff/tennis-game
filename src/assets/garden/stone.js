import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { Batch } from '../street/batch.js';

/** Heller, leicht verwitterter Kalkstein für Balustraden, Vasen und Stufen. */
export const limestone = (shared, color = '#cfc6b2') =>
  surfaceMaterial(shared, {
    color,
    roughness: 0.85,
    vertexColors: true,
    key: 'limestone',
    surface: /* glsl */ `
    vec3 an = abs(vWNor); vec2 q = an.y > .7 ? vWPos.xz : (an.x > an.z ? vWPos.zy : vWPos.xy); vec4 n = texture2D(uNoise, q * .23), f = texture2D(uNoise, q * 1.7), s = texture2D(uNoise, vec2(q.x * 1.3, q.y * .12));
    col *= .82 + .3 * n.r + .16 * (f.g - .5); col = mix(col, col * vec3(.62, .6, .54), smoothstep(.55, .8, s.r * .6 + n.g * .4) * .6 * (1. - an.y * .5)); col *= 1. - uWet * .3; col = mix(col, vec3(.8, .83, .88), uSnow * smoothstep(.5, .8, vWNor.y)); rough = .85 - uWet * .4; bump = f.g * .004;`,
  });

/** Polierte Steinplatten, `size` Meter groß, mit feinen Fugen. */
export const paving = (shared, color = '#d9cdb6', size = 0.8) =>
  surfaceMaterial(shared, {
    color,
    roughness: 0.5,
    key: `paving${size}`,
    surface: /* glsl */ `
    vec2 q = vWPos.xz / ${size.toFixed(2)}, c = floor(q), b = fract(q), w = fwidth(q) + .001; float id = fract(sin(dot(c, vec2(12.98, 78.2))) * 43758.5), e = min(min(b.x, 1. - b.x), min(b.y, 1. - b.y)), j = (1. - smoothstep(.004, .012 + max(w.x, w.y), e)) * smoothstep(.2, .04, max(w.x, w.y));
    vec4 n = texture2D(uNoise, vWPos.xz * .3 + id * 3.), v = texture2D(uNoise, vWPos.xz * vec2(.06, .5) + id * 5.); col *= .88 + .1 * id + .14 * (n.r - .4); col = mix(col, col * vec3(.86, .78, .66), smoothstep(.5, .7, v.g) * .45); col *= 1. - j * .4; col *= 1. - uWet * .3;
    col = mix(col, vec3(.8, .83, .88), uSnow * smoothstep(.36, .6, n.r) * .85); rough = mix(.42, .6, n.g) - uWet * .25; bump = -j * .004;`,
  });

const ring = (list, seg = 20) =>
  new THREE.LatheGeometry(
    list.map(([x, y]) => new THREE.Vector2(x, y)),
    seg,
  );
/** Ein einzelner Baluster, 64 cm hoch. */
export const BALUSTER = ring([
  [0.075, 0],
  [0.075, 0.05],
  [0.045, 0.08],
  [0.05, 0.12],
  [0.085, 0.24],
  [0.08, 0.31],
  [0.04, 0.46],
  [0.045, 0.5],
  [0.062, 0.52],
  [0.045, 0.55],
  [0.07, 0.59],
  [0.07, 0.64],
]);
/** Grob, für die Ferne. */
export const FAR_BALUSTER = ring(
  [
    [0.07, 0],
    [0.05, 0.1],
    [0.085, 0.26],
    [0.04, 0.48],
    [0.07, 0.64],
  ],
  6,
);
const URN = ring([
  [0.001, 0],
  [0.2, 0],
  [0.2, 0.05],
  [0.12, 0.08],
  [0.07, 0.15],
  [0.09, 0.2],
  [0.17, 0.24],
  [0.3, 0.33],
  [0.36, 0.45],
  [0.34, 0.53],
  [0.37, 0.57],
  [0.42, 0.6],
  [0.42, 0.64],
  [0.34, 0.64],
  [0.3, 0.58],
  [0.001, 0.57],
]);

/** Steinerne Vase in `b` (Batch, Material `stone`) mit Blumen (`Flowers`). */
export function urn(
  b,
  flowers,
  x,
  y,
  z,
  { size = 1, colors = ['#f7f2ea', '#e2473a', '#f3b8c4', '#f7f2ea', '#f0b83a'] } = {},
) {
  b.add('stone', URN, x, y, z, '#ffffff', { s: size });
  // eine Vase, eine Farbe, dazu ein paar Blüten in einer zweiten
  const pair = [0, 1].map(() => colors[(flowers.r() * colors.length) | 0]);
  flowers.ball(b.at, x, y + 0.8 * size, z, 0.42 * size, pair);
  flowers.ball(b.at, x + 0.1, y + 0.68 * size, z + 0.1, 0.4 * size, pair.slice(0, 1));
}

/** Balustrade von `from` nach `to` ([x, z]) mit Pfeilern etwa alle `every` Meter. Auf jedem zweiten steht eine Blumenvase. Höhe rund ein Meter. */
export function balustrade(b, flowers, from, to, { y = 0, every = 4.4, urns = 1, baluster = BALUSTER } = {}) {
  const dx = to[0] - from[0],
    dz = to[1] - from[1],
    L = Math.hypot(dx, dz),
    n = Math.max(1, Math.round(L / every)),
    step = L / n;
  b.at.makeRotationY(-Math.atan2(dz, dx)).setPosition(from[0], y, from[1]);
  b.box('stone', L, 0.16, 0.36, L / 2, 0.08, 0);
  b.box('stone', L, 0.07, 0.34, L / 2, 0.835, 0);
  b.box('stone', L, 0.09, 0.42, L / 2, 0.915, 0);
  for (let i = 0; i <= n; i++) {
    const x = i * step;
    b.box('stone', 0.56, 0.18, 0.56, x, 0.09, 0);
    b.box('stone', 0.46, 0.8, 0.46, x, 0.5, 0);
    b.box('stone', 0.6, 0.1, 0.6, x, 0.95, 0);
    b.box('stone', 0.5, 0.07, 0.5, x, 1.03, 0);
    if (urns && i % urns === 0) {
      b.box('stone', 0.42, 0.12, 0.42, x, 1.12, 0);
      urn(b, flowers, x, 1.18, 0);
    }
    if (i < n) {
      const m = Math.floor((step - 0.6) / 0.27),
        gap = (step - 0.5) / m;
      for (let k = 0; k < m; k++) b.add('stone', baluster, x + 0.25 + gap * (k + 0.5), 0.16, 0);
    }
  }
  b.at.identity();
}
