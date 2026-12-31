import * as THREE from 'three';
import { noiseTexture } from '../core/noise.js';
import { createGlow } from './glow.js';
import { Batch } from './street/batch.js';

/**
 * Flammen, die sich immer zur Kamera drehen. `points`: [x, y, z] am Fuß der Flamme, `size`: [Breite, Höhe] in Metern, `calm`: 1 = lodert, 0.3 = ruhige Kerze.
 */
export function createFlames(points, { size = [0.42, 0.85], strength = 1, calm = 1 } = {}) {
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)),
    u = { uTime: { value: 0 }, uNoise: { value: noiseTexture() }, uSize: { value: new THREE.Vector2(...size) }, uA: { value: strength }, uCalm: { value: calm } }; // prettier-ignore
  geo.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(points.flat()), 3));
  geo.instanceCount = points.length;
  const object = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `attribute vec3 spot; uniform vec2 uSize; varying vec2 vUv; varying float vId;
        void main(){ vUv = uv; vId = fract(spot.x * .37 + spot.z * .61); vec3 w = (modelMatrix * vec4(spot, 1.)).xyz; vec3 side = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
          w += side * position.x * uSize.x + vec3(0., position.y * uSize.y, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: /* glsl */ `uniform sampler2D uNoise; uniform float uTime, uA, uCalm; varying vec2 vUv; varying float vId;
        void main(){ float y = vUv.y, t = uTime * 1.25 + vId * 9.; vec2 n = texture2D(uNoise, vec2(vUv.x * .22 + vId, y * .26 - t * .42)).rg - .5, m = texture2D(uNoise, vec2(vUv.x * .6 + vId * 3., y * .5 - t * .8)).gb - .5;
          float x = (vUv.x - .5) * 2. + ((n.x * 1.7 + m.x * .7) * y * 1.3 + .16 * sin(t * 2.1) * y * y) * uCalm; float wide = .5 * pow(max(y, .001), .32) * pow(max(1. - y, 0.), .8) * 1.75;
          float body = smoothstep(wide, wide * .25, abs(x)) * smoothstep(0., .05, y); body *= smoothstep(.02, .3, 1. - y + n.y * .9 * uCalm);
          vec3 c = mix(vec3(1.5, .2, .02), vec3(3., 1.05, .14), smoothstep(.15, .6, body)); c = mix(c, vec3(4., 2.5, .9), smoothstep(.6, 1., body) * smoothstep(.75, .1, y)); gl_FragColor = vec4(c * body * uA, body);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  object.frustumCulled = false;
  object.renderOrder = 4;
  return {
    object,
    update(t) {
      u.uTime.value = t;
    },
  };
}

/** Unruhiges Licht eines Feuers, um 1 herum. `i` unterscheidet mehrere Feuer. */
export const flicker = (t, i = 0) =>
  0.88 + 0.1 * Math.sin(t * 9 + i * 2) + 0.06 * Math.sin(t * 23 + i) + 0.05 * Math.sin(t * 4.1 + i * 5);

/** Fackeln an Pfählen mit eisernem Korb. `spots`: [x, z], `power`: 0..1. Liefert `{ object, update(time) }`. */
export function createTorches(spots, { y = 0, h = 2.3, power = 1, reach = 22 } = {}) {
  const object = new THREE.Group(),
    b = new Batch(),
    lights = spots.map(([x, z]) => {
      b.add('m', new THREE.CylinderGeometry(0.035, 0.05, h, 8), x, y + h / 2, z, '#3c2a1b');
      b.add('m', new THREE.CylinderGeometry(0.13, 0.05, 0.24, 10, 1, true), x, y + h + 0.06, z, '#1f1b18');
      b.add('m', new THREE.TorusGeometry(0.13, 0.014, 6, 18).rotateX(Math.PI / 2), x, y + h + 0.18, z, '#2b2622');
      const l = new THREE.PointLight('#ff9d4d', 0, reach, 1.5);
      l.position.set(x * 0.94, y + h + 0.5, z);
      object.add(l);
      return l;
    }),
    flames = createFlames(
      spots.map(([x, z]) => [x, y + h + 0.05, z]),
      { strength: 0.75 + 0.25 * power },
    );
  object.add(
    b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }) }),
    flames.object,
    createGlow(
      spots.map(([x, z]) => [x, y + h + 0.35, z]),
      { color: '#ff9d4d', size: 3, strength: 0.6 * power },
    ),
  );
  return {
    object,
    update(t) {
      flames.update(t);
      lights.forEach((l, i) => {
        l.intensity = 42 * power * flicker(t, i);
      });
    },
  };
}
