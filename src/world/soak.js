/** Stoff saugt sich voll und wird dunkel, Haut, Haar und Leder glänzen nur. Entschieden wird nach der Rauheit des Materials. */
const CLOTH = 0.78,
  done = new WeakSet();

/**
 * Lässt Kleidung und Sachen im Regen nass werden: Erst dunkle Flecken, dann ganz durchnässt, und beim Trocknen wieder Flecken.
 * Der Stand kommt aus `shared.uSoak` (0..1), siehe changing.js. Gilt für alle Standardmaterialien unter `object`.
 */
export function soak(object, shared) {
  object.traverse((o) => {
    for (const m of [o.material].flat()) {
      if (!m?.isMeshStandardMaterial || m.transparent || done.has(m)) continue;
      done.add(m);
      const cloth = m.roughness > CLOTH,
        before = m.onBeforeCompile,
        key = m.customProgramCacheKey();
      m.onBeforeCompile = function (s, renderer) {
        before.call(this, s, renderer);
        s.uniforms.uSoak = shared.uSoak;
        s.uniforms.uSoakNoise = shared.uNoise;
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vSoakAt;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoakAt = position;');
        s.fragmentShader = s.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nvarying vec3 vSoakAt; uniform float uSoak; uniform sampler2D uSoakNoise;',
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
            { float n = texture2D(uSoakNoise, vSoakAt.xy * .9 + vSoakAt.z * .6).r * .6 + texture2D(uSoakNoise, vSoakAt.zy * 3.1 + vSoakAt.x).g * .25;
              float soaked = smoothstep(n - .1, n + .14, uSoak * 1.05);
              ${
                cloth
                  ? 'diffuseColor.rgb = mix(diffuseColor.rgb, pow(diffuseColor.rgb, vec3(1.45)) * .36, soaked); roughnessFactor = mix(roughnessFactor, .5, soaked);'
                  : 'diffuseColor.rgb *= 1. - .14 * soaked; roughnessFactor = mix(roughnessFactor, .24, soaked);'
              } }`,
          );
      };
      m.customProgramCacheKey = () => `${key}|soak${cloth}`;
      m.needsUpdate = true;
    }
  });
}
