import * as THREE from 'three';
import { noiseTexture } from '../core/noise.js';
import { quality } from '../core/quality.js';

/** Schwaden von vorn nach hinten: [z, Deckkraft unten, Höhe, wie zerrissen]. Hinter der letzten sieht man nichts mehr. */
const VEILS = [
  [5.5, 0.1, 1.6, 1],
  [1.6, 0.2, 3, 1],
  [-0.7, 0.42, 5.5, 0.9],
  [-2, 0.66, 7.5, 0.7],
  [-3.6, 0.85, 9.5, 0.45],
  [-5.6, 0.96, 11.5, 0.25],
  [-9, 1, 13.5, 0.12],
];

/**
 * Nebelbank quer über den Platz: Vor dem Netz wabern dünne Schwaden, dahinter wird es schnell undurchsichtig, oben läuft sie weich aus.
 * Dazu gehört `grade: { corners: 0 }` in der Atmosphäre, sonst zeichnet die Schattierung der Ecken nach, was der Nebel verbirgt.
 *   color: Farbe des Nebels, y: Unterkante (Wasser), width: Breite in Metern, lights: Liste von Vector3, um die der Nebel warm leuchtet
 */
export function createFogBank({ color, y = 0, width = 120, lights = [], warm = '#ffb566', strength = 0 }) {
  const object = new THREE.Group(),
    time = { value: 0 },
    veils = quality.scatter < 0.4 ? VEILS.filter((_, i) => i !== 1 && i !== 4) : VEILS,
    lamps = Array.from({ length: 6 }, (_, i) => lights[i] ?? new THREE.Vector3(0, -99, 0));
  veils.forEach(([z, a, top, torn], i) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: time,
        uNoise: { value: noiseTexture() },
        uColor: { value: new THREE.Color(color) },
        uWarm: { value: new THREE.Color(warm).multiplyScalar(strength) },
        uLamps: { value: lamps },
        uA: { value: a },
        uTop: { value: top },
        uTorn: { value: torn },
        uLow: { value: y },
        uId: { value: i * 0.37 },
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }', // prettier-ignore
      fragmentShader: /* glsl */ `varying vec3 vP; uniform sampler2D uNoise; uniform float uTime, uA, uTop, uTorn, uLow, uId; uniform vec3 uColor, uWarm, uLamps[6];
        void main(){
          vec2 p = vec2(vP.x * .5, vP.y) * .045 + uId; float t = uTime * .012;
          float big = texture2D(uNoise, p * vec2(.55, .8) + vec2(t * (1. + uId), t * .2)).r, fine = texture2D(uNoise, p * vec2(1.7, 2.6) - vec2(t * 1.7, -t * .5)).g;
          float n = smoothstep(.25, .75, big * .65 + fine * .35);
          float top = uTop * (.62 + .6 * big), a = uA * mix(1., .25 + 1.1 * n, uTorn) * (1. - smoothstep(top * .55, top, vP.y)) * mix(1., smoothstep(uLow, uLow + 5., vP.y), uTorn);
          vec3 c = uColor * (.93 + .14 * n); for (int i = 0; i < 6; i++) { vec3 d = vP - uLamps[i]; c += uWarm / (1. + dot(d, d) * .35); }
          gl_FragColor = vec4(c, clamp(a, 0., 1.));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, above(top) - y), mat);
    m.position.set(0, (above(top) + y) / 2, z);
    m.renderOrder = 5;
    m.frustumCulled = false;
    object.add(m);
  });
  return {
    object,
    update(dt) {
      time.value += dt;
    },
  };
}
/** Die Fläche reicht etwas höher als der Nebel, damit man nie ihre Kante sieht. */
const above = (top) => top * 1.25;
