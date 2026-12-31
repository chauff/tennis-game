import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { fbm, perlin, rng, smoothstep, lerp } from '../../core/noise.js';
import { quality } from '../../core/quality.js';

/**
 * Felsnadeln wie in Meteora: hohe, rund gewaschene Türme aus Sandstein, senkrecht gefurcht, mit dunklen Wasserstreifen, Höhlen und Buschwerk.
 * `list`: { x, z, r, top, wide, seed }, `r`: Radius am Fuß, `wide`: Radius oben im Verhältnis dazu. `from`: So tief stecken sie in den Wolken, `mist`: Höhe, unter der sie im Dunst (`fog`) verschwinden, `base`: { value } wie weit alles gerade verschoben ist.
 * `ledges(n)` liefert Stellen für Büsche [x, y, z, waagerecht 0..1], `crown(i)` die Höhe oben auf einer Nadel.
 */
export function createPillars(
  shared,
  list,
  { from = -70, mist = -6, color = '#8d8172', fog = '#ffffff', base = { value: 0 } } = {},
) {
  const pos = [],
    ix = [],
    spots = [];
  for (const p of list) {
    const { x, z, r, top, wide = 0.8, seed = 1 } = p,
      rows = Math.round(46 * Math.sqrt(quality.grid)),
      cols = Math.round(72 * Math.sqrt(quality.grid)),
      base = pos.length / 3,
      H = top - from,
      cap = Math.min(0.24, (r * wide * 0.7) / H);
    for (let j = 0; j <= rows; j++) {
      // Oben dichter, dort sieht man genau hin
      const t = 1 - (1 - j / rows) ** 1.5,
        dome = smoothstep(1 - cap, 1, t),
        y = from + H * (t < 1 - cap ? t : 1 - cap + (cap * Math.sin(dome * 1.45)) / 0.993),
        shrink = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - (1 - cap)) / cap) ** 2.6)),
        trunk = lerp(1, wide, smoothstep(0.25, 0.95, t)) * (1 + 0.09 * Math.sin(t * 7 + seed));
      for (let i = 0; i <= cols; i++) {
        const u = i / cols,
          a = u * Math.PI * 2,
          rib = Math.abs(perlin(u * 14, t * 1.1 + seed, 14, seed)),
          n =
            0.2 * fbm(u * 4, t * 2.2 + seed * 0.7, 4, 4, seed) +
            0.13 * rib +
            0.05 * fbm(u * 24, t * 11, 3, 24, seed + 4),
          belt = 0.035 * Math.sin(t * 38 + 3 * perlin(u * 4, t * 3, 4, seed)) * (1 - dome),
          q = r * trunk * shrink * (1 + n + belt) * (p.oval ? 1 + p.oval * Math.cos(2 * a) : 1);
        pos.push(x + Math.sin(a) * q, y + (dome > 0.4 ? fbm(Math.sin(a) * 1.3 * shrink + seed, Math.cos(a) * 1.3 * shrink, 3) * r * 0.16 : 0), z + Math.cos(a) * q); // prettier-ignore
        if (i < cols && j < rows) {
          const k = base + j * (cols + 1) + i;
          ix.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
        }
      }
    }
    spots.push({ base, rows, cols, p });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  // Naht: erste und letzte Spalte teilen sich ihre Normalen
  const N = geo.attributes.normal,
    v = new THREE.Vector3(),
    w = new THREE.Vector3();
  for (const { base, rows, cols } of spots)
    for (let j = 0; j <= rows; j++) {
      const a = base + j * (cols + 1),
        b = a + cols;
      v.fromBufferAttribute(N, a).add(w.fromBufferAttribute(N, b)).normalize();
      N.setXYZ(a, v.x, v.y, v.z);
      N.setXYZ(b, v.x, v.y, v.z);
    }
  const material = surfaceMaterial(shared, {
    color,
    roughness: 0.96,
    key: `pillars${mist}`,
    uniforms: { uFogCol: { value: new THREE.Color(fog) }, uBase: base },
    pars: 'uniform vec3 uFogCol; uniform float uBase;',
    surface: /* glsl */ `
      vec3 an = abs(vWNor); vec2 q = vec2(an.x > an.z ? vWPos.z : vWPos.x, vWPos.y); float px = fwidth(q.y), near = smoothstep(.9, .1, px);
      vec4 big = texture2D(uNoise, q * vec2(.012, .006)), run = texture2D(uNoise, q * vec2(.05, .0045)), fine = texture2D(uNoise, q * vec2(.16, .07)), grit = texture2D(uNoise, q * .42), bed = texture2D(uNoise, vec2(q.x * .004, q.y * .05));
      float wall = 1. - smoothstep(.45, .75, vWNor.y);
      col *= .62 + .55 * big.r + .3 * (fine.r - .5) + .28 * (grit.g - .5) * near;
      col = mix(col, col * vec3(1.28, 1.04, .78), smoothstep(.48, .64, big.g) * .7);
      // helle Bänder der Schichten, dunkle Streifen vom ablaufenden Wasser
      col = mix(col, col * 1.28, smoothstep(.55, .66, bed.g) * wall * .6); col *= 1. - .62 * smoothstep(.52, .68, run.r * .7 + fine.g * .3) * wall;
      float cave = smoothstep(.7, .78, texture2D(uNoise, q * vec2(.021, .033) + .37).g) * wall; col *= 1. - cave * .75;
      vec3 green = mix(vec3(.055, .07, .025), vec3(.16, .15, .06), grit.r); col = mix(col, green, smoothstep(.42, .62, vWNor.y * .75 + (fine.g - .5) * .9 + (grit.g - .5) * .35));
      bump = (fine.r * .9 + grit.g * .22 * near - cave * 1.6) * (.35 + .65 * near);`,
  });
  // Unten verschwindet der Fels im Dunst. Das wird nach dem Licht gemischt, damit er dort genauso hell ist wie die Wolken
  material.transparent = true;
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = (s) => {
    compile(s);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{ float up = vWPos.y - uBase + (texture2D(uNoise, vec2((vWPos.x + vWPos.z) * .009 + uTime * .002, vWPos.y * .012)).r - .5) * 26. + (texture2D(uNoise, vec2((vWPos.x - vWPos.z) * .03 - uTime * .004, vWPos.y * .03)).g - .5) * 9.;
        outgoingLight = mix(outgoingLight, uFogCol, smoothstep(${(mist + 17).toFixed(1)}, ${(mist - 1).toFixed(1)}, up) * .8);
        diffuseColor.a *= smoothstep(${(mist - 7).toFixed(1)}, ${(mist + 6).toFixed(1)}, up); }
      #include <opaque_fragment>`,
    );
  };
  const mesh = new THREE.Mesh(geo, material);
  mesh.renderOrder = 0.5;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  const P = geo.attributes.position;
  return {
    mesh,
    ledges(n, seed = 5) {
      const rnd = rng(seed),
        out = [];
      for (let k = 0; k < n; k++) {
        const s = spots[(rnd() * spots.length) | 0],
          j = 6 + ((rnd() * (s.rows - 6)) | 0),
          i = s.base + j * (s.cols + 1) + ((rnd() * s.cols) | 0),
          up = N.getY(i);
        if (P.getY(i) < mist + 19 || up < 0.22) continue;
        out.push([P.getX(i), P.getY(i), P.getZ(i), up, s.p]);
      }
      return out;
    },
  };
}
