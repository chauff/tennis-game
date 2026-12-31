import * as THREE from 'three';

const RINGS = 5;

/**
 * GLSL `ripple(q)`: Licht der Zauberwellen am Punkt q = [x, z]. Von jedem Aufprall läuft ein Ring in Perlmuttfarben nach außen.
 * Erst die Mosaiksteine, dann die Korallen leuchten auf, wenn er sie erreicht.
 */
export const RIPPLE_GLSL = /* glsl */ `
  uniform vec4 uRings[${RINGS}];
  vec3 ripple(vec2 q){
    vec3 sum = vec3(0.);
    for (int i = 0; i < ${RINGS}; i++) {
      float age = uTime - uRings[i].z; if (age < 0. || age > 3.2) continue;
      float d = length(q - uRings[i].xy), wide = .16 + age * .5, x = (d - age * 7.5) / wide, trail = exp(-max(age * 7.5 - d, 0.) * 1.6) * step(d, age * 7.5) * .35;
      vec3 tone = .5 + .5 * cos(6.2831 * (vec3(.0, .33, .62) + d * .11 + uRings[i].x * .07));
      sum += tone * 1.9 * (exp(-x * x) + trail) * exp(-age * 1.15) * uRings[i].w + vec3(1., .95, .85) * exp(-d * d * 7.) * exp(-age * 4.) * uRings[i].w;
    }
    return sum;
  }`;

/** Gemeinsame Zauberwellen: `uniforms` in jedes Material geben, das mitleuchten soll, `hit(x, z, stärke)` löst eine aus. */
export function createRipples(shared) {
  const list = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0));
  let i = 0;
  return {
    uniforms: { uRings: { value: list } },
    hit: (x, z, power = 1) => list[(i = (i + 1) % RINGS)].set(x, z, shared.uTime.value, power),
  };
}
