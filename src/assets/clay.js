import * as THREE from 'three';
import { surfaceMaterial } from '../core/materials.js';
import { LINES_GLSL } from '../world/court.js';

/** Sandplatz aus rotem Ziegelmehl, abgezogen, aber schon bespielt: An den Grundlinien ist das Mehl weggetreten, Rutschspuren kreuzen sich. `halfX`, `halfZ`: Größe mit Auslauf in Metern. */
export function createClayCourt(shared, { halfX = 7.4, halfZ = 17.4, clay = '#a9552f', line = '#f7f3ea' } = {}) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(halfX * 2, halfZ * 2).rotateX(-Math.PI / 2),
    surfaceMaterial(shared, {
      color: clay,
      roughness: 0.95,
      key: 'clay',
      uniforms: { uLine: { value: new THREE.Color(line) } },
      pars: `uniform vec3 uLine; ${LINES_GLSL}`,
      surface: /* glsl */ `
      vec2 q = vWPos.xz, w = fwidth(q) + .002; vec4 n = texture2D(uNoise, q * .07), f = texture2D(uNoise, q * .9), g = texture2D(uNoise, q * 3.7), h = texture2D(uNoise, vec2(q.x * 2.3, q.y * .05)); float nearF = smoothstep(.12, .02, max(w.x, w.y));
      float lane = fract(q.x / 2.05 + .5) - .5, turn = step(.5, fract(q.x / 4.1 + .25)); col *= .92 + .05 * turn + .2 * (n.r - .4) + .14 * (h.r - .5) + .16 * (g.g - .5) * nearF; col = mix(col, col * vec3(1.16, 1.12, 1.08), smoothstep(.5, .7, f.r) * .35); col *= 1. - .1 * smoothstep(.03, .0, abs(abs(lane) - .5)) * nearF;
      // Weggetreten: ein breiter Bogen hinter der Grundlinie und ein Fleck in der Mitte, darunter kommt der dunklere, feuchte Boden durch
      vec2 e = vec2(q.x * .42, abs(q.y) - 12.2); float worn = smoothstep(2.6, .4, length(vec2(e.x, e.y * .95)) + (n.g - .5) * 1.3) * .95 + smoothstep(1.5, .1, length(vec2(abs(q.x) - 2.4, (abs(q.y) - 7.6) * .55)) + (n.b - .5)) * .35;
      float slide = texture2D(uNoise, vec2(q.x * .16 + q.y * .05, q.y * 1.9 + q.x * .4)).r * .55 + texture2D(uNoise, vec2(q.x * .21 - q.y * .07, q.y * 2.6 - q.x * .7) + .4).g * .45;
      col = mix(col, col * vec3(.8, .74, .72), worn * smoothstep(.42, .6, slide + (f.g - .5) * .2)); col = mix(col, col * vec3(1.2, 1.2, 1.22) + .012, worn * smoothstep(.56, .68, slide) * .7);
      float L = courtLines(q, w); col = mix(col, uLine * (.93 + .1 * f.g), L * (.94 - .14 * smoothstep(.55, .75, f.b) - .35 * worn * smoothstep(.45, .6, slide))); col *= 1. - uWet * .35; col = mix(col, vec3(.8, .83, .88), uSnow * smoothstep(.36, .6, n.r) * .85);
      rough = mix(.96, .5, L) - uWet * .3; bump = (g.g * .0022 + h.r * .0018) * nearF * (1. - L);`,
    }),
  );
  m.receiveShadow = true;
  m.position.y = 0.002;
  return m;
}
