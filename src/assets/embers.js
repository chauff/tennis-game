import * as THREE from 'three';
import { quality } from '../core/quality.js';
import { pixelsHigh } from '../core/screen.js';

/**
 * Funken, die aus Feuern aufsteigen, im Wind treiben und verglühen.
 *   spots: [x, y, z] am Fuß des Feuers, per: Funken je Feuer, height: wie hoch sie kommen, spread: Breite des Feuers, wind: seitliche Drift (Meter je Meter Höhe)
 */
export function createEmbers(spots, { per = 16, height = 2.6, spread = 0.25, wind = 0.2, size = 0.03 } = {}) {
  const n = Math.max(3, Math.round(per * quality.scatter)),
    pos = [],
    rnd = [];
  for (const s of spots)
    for (let i = 0; i < n; i++) {
      pos.push(...s);
      rnd.push(Math.random(), Math.random(), Math.random(), Math.random());
    }
  const geo = new THREE.BufferGeometry(),
    uniforms = {
      uTime: { value: 0 },
      uShape: { value: new THREE.Vector4(height, spread, wind, size) },
      uPixels: { value: 800 },
    };
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('rnd', new THREE.Float32BufferAttribute(rnd, 4));
  const object = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `attribute vec4 rnd; uniform float uTime, uPixels; uniform vec4 uShape; varying float vHeat;
        void main(){ float speed = .22 + .3 * rnd.x, run = uTime * speed + rnd.y, t = fract(run), seed = fract(sin(floor(run) * 12.9 + rnd.z * 78.2) * 43758.5);
          float up = uShape.x * (.35 + .65 * seed) * (1. - (1. - t) * (1. - t)); vec3 p = position;
          float a = rnd.w * 6.283 + seed * 9.; p.x += cos(a) * uShape.y * rnd.z + up * uShape.z + sin(t * 9. + a) * .09 * t * uShape.x * .4; p.z += sin(a) * uShape.y * rnd.z + cos(t * 7. + a) * .08 * t * uShape.x * .4; p.y += up;
          vHeat = (1. - t) * smoothstep(0., .06, t) * (.55 + .45 * sin(uTime * 23. + a * 3.)); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
          gl_PointSize = max(1.6, uShape.w * (.6 + rnd.x) * uPixels * projectionMatrix[1][1] * .5 / -mv.z); }`,
      fragmentShader: /* glsl */ `varying float vHeat; void main(){ float a = smoothstep(.5, .1, length(gl_PointCoord - .5)) * vHeat; gl_FragColor = vec4(mix(vec3(1.4, .22, .03), vec3(3.6, 1.7, .5), vHeat) * a, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  object.frustumCulled = false;
  object.renderOrder = 5;
  object.onBeforeRender = (renderer) => {
    uniforms.uPixels.value = pixelsHigh(renderer);
  };
  return {
    object,
    update(t) {
      uniforms.uTime.value = t;
    },
  };
}
