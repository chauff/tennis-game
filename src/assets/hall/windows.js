import * as THREE from 'three';
import { noiseTexture } from '../../core/noise.js';
import { Batch } from '../street/batch.js';
import { createFlashes } from '../lightning.js';

/**
 * Hohe, schmale Fenster, an denen der Regen herunterläuft. Draußen blitzt es ab und zu, dann fällt kaltes Licht in den Raum, und es donnert.
 *   list: [x, y, z] der Mitten in der Rückwand (Blick nach +z), size: [Breite, Höhe], flash: Stärke des Blitzlichts im Raum
 */
export function createStormWindows(
  list,
  { size = [1.5, 7], frame = '#4a2712', flash = 1.4, every = [10, 22], first = [4, 8], level = 0.55 },
  { sound },
) {
  const object = new THREE.Group(),
    [w, h] = size,
    b = new Batch(),
    uniforms = { uTime: { value: 0 }, uFlash: { value: 0 }, uNoise: { value: noiseTexture() }, uSize: { value: new THREE.Vector2(w, h) } }, // prettier-ignore
    glass = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader:
          'varying vec2 vQ, vP; uniform vec2 uSize; void main(){ vQ = uv; vP = uv * uSize + instanceMatrix[3].xy * 1.7; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
        fragmentShader: /* glsl */ `varying vec2 vQ, vP; uniform sampler2D uNoise; uniform float uTime, uFlash;
        void main(){
          // Wolken und dahinter das Wetterleuchten, davor Wasserfäden auf dem Glas
          float run = texture2D(uNoise, vec2(vP.x * .9, vP.y * .05 + uTime * .11)).r * .6 + texture2D(uNoise, vec2(vP.x * 2.3, vP.y * .09 + uTime * .23)).g * .4, drop = smoothstep(.56, .7, run);
          vec2 q = vP * .035 + vec2(uTime * .006, drop * .03); float cloud = texture2D(uNoise, q).r * .6 + texture2D(uNoise, q * 2.7 + .3).g * .4;
          vec3 c = mix(vec3(.018, .026, .05), vec3(.05, .068, .115), smoothstep(.3, .7, cloud)) * (.7 + .6 * vQ.y); c += vec3(.62, .72, 1.) * uFlash * (.35 + 1.5 * smoothstep(.35, .7, cloud)); c *= .75 + .7 * drop; c += vec3(.5, .33, .16) * .035 * (1. - vQ.y) * (1. + drop);
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }),
      list.length,
    ),
    m = new THREE.Matrix4(),
    light = new THREE.DirectionalLight('#b9ccff', 0),
    storm = createFlashes(every, first);
  list.forEach(([x, y, z], i) => {
    glass.setMatrixAt(i, m.makeTranslation(x, y, z));
    for (const s of [-1, 1]) {
      b.box('m', 0.16, h + 0.32, 0.3, x + s * (w / 2 + 0.08), y, z + 0.06, frame);
      b.box('m', w + 0.32, 0.16, 0.3, x, y + s * (h / 2 + 0.08), z + 0.06, frame);
    }
    b.box('m', 0.06, h, 0.1, x, y, z + 0.04, frame);
    for (let k = 1; k < 5; k++) b.box('m', w, 0.05, 0.1, x, y - h / 2 + (k * h) / 5, z + 0.04, frame);
  });
  light.position.set(list[0][0] * 0.4, 16, -34);
  object.add(glass, b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) }), light, light.target); // prettier-ignore
  return {
    object,
    update(dt) {
      uniforms.uTime.value += dt;
      if (storm.update(dt)) sound?.call('thunder', { level, far: 0.35, side: Math.random() * 1.2 - 0.6, delay: 0.7 + Math.random() }); // prettier-ignore
      uniforms.uFlash.value = storm.value;
      light.intensity = storm.value * flash;
    },
  };
}
