import * as THREE from 'three';
import { quality } from './quality.js';
import { noiseTexture, rng } from './noise.js';
import { CLOUD_SHADE_GLSL, noClouds } from '../world/clouds.js';

const PARS = /* glsl */ `
varying vec3 vWPos; varying vec3 vWNor;
uniform sampler2D uNoise; uniform float uTime; uniform float uWet; uniform float uSnow;
${CLOUD_SHADE_GLSL}
vec3 bumpN(vec3 p, vec3 n, float h){
  vec3 sx = dFdx(p), sy = dFdy(p); vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  // Springt das Relief von einem Bildpunkt zum nächsten (Fugen, Ferne), ist das keine Schräge, sondern eine Stufe:
  // Ab etwa 35 Grad wird es wieder flacher, sonst bekommen Kanten Zacken
  float d = abs(det) + 1e-9, l = length(g) / d; g /= 1. + .5 * l * l;
  return normalize(d * n - g);
}
// Funkelnde Körnchen: feste Punkte am Boden, die je nach Blick und Zeit kurz aufleuchten. In der Ferne werden sie gröber, damit sie nicht flimmern
float glints(vec2 p, float t, vec3 v){
  float px = max(length(fwidth(p)), .008), cell = .03 * exp2(ceil(log2(px / .008)));
  vec2 q = p / cell, c = floor(q), f = fract(q) - .5; vec3 h = fract(sin(vec3(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(419.2, 371.9)))) * 43758.5);
  float on = pow(.5 + .5 * sin(t * (1.1 + 2.4 * h.x) + h.y * 40. + dot(v.xz, h.xy) * 90.), 30.);
  return on * step(.8, h.z) * smoothstep(.2, .04, length(f + (h.xy - .5) * .6)) * smoothstep(.09, .03, px); }
float cov(float d, float h, float w){ return clamp((h - abs(d)) / w + .5, 0., 1.); }
`;

/** Werte, die sich alle Materialien eines Orts teilen (Zeit, Nässe, Schnee, Wolkenschatten). */
export const makeShared = (clouds = noClouds()) => ({
  ...clouds,
  uTime: { value: 0 },
  uWet: { value: 0 },
  uSnow: { value: 0 },
  /** Wie durchnässt Kleidung und Taschen sind, und wie voll die Pfützen (siehe world/changing.js). */
  uSoak: { value: 0 },
  uPool: { value: 0 },
  uNoise: { value: noiseTexture() },
});

/**
 * MeshStandardMaterial mit eigenem GLSL. `surface` setzt `col`, `rough` und `bump` (Meter)
 * aus der Weltposition `vWPos` und der Weltnormalen `vWNor`. `facet` 0..1 macht die Dreiecke kantig statt glatt, gut für Bruchfels.
 * Hat `shared` die Werte `uBend` und `uRoll` (siehe `world/rolling.js`), biegt sich das Ding mit der Strecke, und sein Muster fährt mit der Landschaft mit.
 * `glint`: Körnchen, die im Gegenlicht aufblitzen, für Stein, Sand und Schnee: Stärke, 0 = keine.
 */
export function surfaceMaterial(
  shared,
  { surface = '', pars = '', uniforms = {}, vertex = '', vertexPars = '', key, facet = 0, glint = 0, ...params },
) {
  const mat = new THREE.MeshStandardMaterial(params);
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, uniforms);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vWPos; varying vec3 vWNor; uniform float uTime;${shared.uBend ? ' uniform float uBend;' : ''}${shared.uRoll ? ' uniform float uRoll;' : ''}\n${vertexPars}`,
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        { vec4 wp = vec4(transformed, 1.); vec3 wn = objectNormal;
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp; wn = mat3(instanceMatrix) * wn;
          #endif
          vWPos = (modelMatrix * wp).xyz; vWNor = normalize(mat3(modelMatrix) * wn);
          ${shared.uBend ? 'float back = min(vWPos.z, 0.); mvPosition.xyz += viewMatrix[0].xyz * uBend * back * back; gl_Position = projectionMatrix * mvPosition;' : ''}
          ${shared.uRoll ? 'vWPos.z += uRoll;' : ''} }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}\n${pars}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 col = diffuseColor.rgb; float rough = roughness; float bump = 0.;
        ${surface}
        diffuseColor.rgb = col;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rough;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        ${facet ? `normal = normalize(mix(normal, normalize(cross(dFdx(-vViewPosition), dFdy(-vViewPosition))), ${facet.toFixed(2)}));` : ''}
        normal = bumpN(-vViewPosition, normal, bump);`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        { float shade = cloudShade(vWPos.xz); reflectedLight.directDiffuse *= shade; reflectedLight.directSpecular *= shade; }
        ${glint ? `reflectedLight.directSpecular *= 1. + ${glint.toFixed(1)} * glints(vWPos.xz, uTime, normalize(cameraPosition - vWPos));` : ''}`,
      );
  };
  mat.customProgramCacheKey = () =>
    (key ?? surface + vertex) +
    facet +
    (glint ? `-glint${glint}` : '') +
    (shared.uBend ? '-bend' : '') +
    (shared.uRoll ? '-roll' : '');
  return mat;
}

export const stoneMaterial = (shared, tint = '#8a857a') =>
  surfaceMaterial(shared, {
    color: tint,
    roughness: 0.95,
    key: 'stone',
    surface: /* glsl */ `
    vec3 an = abs(vWNor); vec2 q = an.y > .7 ? vWPos.xz : (an.x > an.z ? vWPos.zy : vWPos.xy);
    vec4 n = texture2D(uNoise, q * .11), f = texture2D(uNoise, q * .9);
    float row = floor(q.y / .42); vec2 b = vec2(q.x / .8 + fract(row * .37) , q.y / .42);
    vec2 bf = fract(b); float id = fract(sin(dot(floor(b), vec2(12.98, 78.2))) * 43758.5);
    float joint = an.y > .7 ? 0. : 1. - smoothstep(0., .1, min(min(bf.x, 1. - bf.x) * 1.6, min(bf.y, 1. - bf.y)) + (f.g - .5) * .12);
    col *= .62 + .5 * id * .6 + .55 * n.r * f.r; col = mix(col, col * .35, joint * .6);
    col = mix(col, vec3(.10, .12, .05), smoothstep(.55, .75, n.g + an.y * .12) * .6);
    col = mix(col, vec3(.8, .83, .88), uSnow * smoothstep(.5, .8, vWNor.y));
    col *= 1. - uWet * .35; bump = f.g * .06 - joint * .05;`,
  });

/** Bruchsteinmauer aus flachen, unregelmäßigen Lagen, `lay`: Höhe einer Lage in Metern. */
export const fieldstone = (shared, tint = '#8a857a', lay = 0.24) =>
  surfaceMaterial(shared, {
    color: tint,
    roughness: 0.95,
    key: `fieldstone${lay}`,
    surface: /* glsl */ `
    vec3 an = abs(vWNor); vec2 q = an.y > .7 ? vWPos.xz : (an.x > an.z ? vWPos.zy : vWPos.xy); float px = max(fwidth(q.x), fwidth(q.y)), near = smoothstep(.12, .03, px);
    vec4 n = texture2D(uNoise, q * .09), f = texture2D(uNoise, q * .8), g = texture2D(uNoise, q * 3.1);
    q += (vec2(f.r, f.g) - .5) * .12; float row = floor(q.y / ${lay.toFixed(2)}), wd = .45 + .5 * fract(sin(row * 12.7) * 437.5), cx = q.x / wd + fract(row * .618) * 3.; vec2 bf = vec2(fract(cx), fract(q.y / ${lay.toFixed(2)})); float id = fract(sin(dot(vec2(floor(cx), row), vec2(12.98, 78.2))) * 43758.5);
    float e = min(min(bf.x, 1. - bf.x) * wd, min(bf.y, 1. - bf.y) * ${lay.toFixed(2)}), joint = (1. - smoothstep(.006, .035 + px, e)) * mix(.35, 1., near);
    col *= .5 + .55 * id + .4 * (n.r - .3) + .35 * (f.b - .5) + .15 * (g.r - .5); col = mix(col, col * vec3(1.18, .98, .78), step(.62, fract(id * 7.3)) * .6); col *= 1. - joint * .62;
    col = mix(col, vec3(.10, .12, .05), smoothstep(.54, .72, n.g + an.y * .12 + f.r * .08) * .6); col = mix(col, vec3(.8, .83, .88), uSnow * smoothstep(.5, .8, vWNor.y)); col *= 1. - uWet * .35; bump = (g.g * .008 - joint * .012 + id * .01) * near;`,
  });

/** Trockenmauer aus unregelmäßigen, flachen Bruchsteinen ohne gerade Lagen, `size`: Länge eines Steins in Metern. */
export const rubble = (shared, tint = '#77736b', size = 0.62) =>
  surfaceMaterial(shared, {
    color: tint,
    roughness: 0.95,
    key: `rubble${size}`,
    pars: `vec3 stones(vec2 p){ vec2 c = floor(p), f = p - c; float a = 9., b = 9.; vec2 id = c;
      for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 o = vec2(float(i), float(j)), k = fract(sin(vec2(dot(c + o, vec2(127.1, 311.7)), dot(c + o, vec2(269.5, 183.3)))) * 43758.5), d2 = abs(o + .1 + k * .8 - f); float d = max(d2.x * .8 + d2.y * .35, d2.y * .95 + d2.x * .2); if (d < a) { b = a; a = d; id = c + o; } else b = min(b, d); }
      return vec3(fract(sin(dot(id, vec2(12.98, 78.2))) * 43758.5), b - a, a); }`,
    surface: /* glsl */ `
    vec3 an = abs(vWNor); vec2 q = an.y > .7 ? vWPos.xz : (an.x > an.z ? vWPos.zy : vWPos.xy); float px = max(fwidth(q.x), fwidth(q.y)), near = smoothstep(.14, .03, px);
    vec4 n = texture2D(uNoise, q * .07), f = texture2D(uNoise, q * .9), g = texture2D(uNoise, q * 4.1);
    vec2 w = q + (vec2(f.r, f.g) - .5) * .1 + (vec2(n.g, n.b) - .5) * .5; float row = w.y / ${(size * 0.36).toFixed(3)}; vec3 st = stones(vec2(w.x / ${size.toFixed(2)}, row));
    float joint = 1. - smoothstep(.01, .1 + px * 1.5, st.y); joint *= mix(.45, 1., near);
    col *= .42 + .6 * st.x + .42 * (g.r - .4) + .4 * (n.r - .4) + .25 * (f.b - .5); col = mix(col, col * vec3(1.22, 1., .78), step(.7, fract(st.x * 7.3)) * .55); col *= 1. - joint * .78;
    // dunkle Läufer vom Regen, Moos und helle Flechten
    col *= 1. - .45 * smoothstep(.5, .68, texture2D(uNoise, vec2(q.x * .2, q.y * .03)).g) * (1. - an.y); col = mix(col, vec3(.05, .065, .025), smoothstep(.54, .7, n.g * .7 + f.r * .3 + an.y * .1) * .6); col = mix(col, vec3(.42, .43, .39) * (.6 + .6 * g.g), smoothstep(.62, .68, f.a * .6 + g.b * .4) * .35 * near);
    col = mix(col, vec3(.8, .83, .88), uSnow * smoothstep(.5, .8, vWNor.y)); col *= 1. - uWet * .35; bump = (smoothstep(.0, .2, st.y) * .035 + st.x * .02 + g.g * .008) * near;`,
  });

/** Laub, Nadeln und andere ausgestanzte Flächen. `willReadFrequently` lässt den Prozessor malen. Tausende kleiner Formen auf der Grafikkarte können sonst das ganze Fenster anhalten. */
export function canvasTexture(w, h, draw, seed = 5) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d', { willReadFrequently: true }), rng(seed), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = quality.anisotropy;
  return t;
}

export function disposeTree(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    for (const m of [o.material].flat())
      if (m) {
        for (const v of Object.values(m)) if (v?.isTexture && !v.userData.shared) v.dispose();
        m.dispose();
      }
    if (o.isInstancedMesh) o.dispose();
    o.skeleton?.dispose();
    o.shadow?.map?.dispose();
  });
}
