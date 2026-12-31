import * as THREE from 'three';
import { rng } from '../core/noise.js';

/** Staub, der im Licht schwebt. `box`: [xMin, xMax, yMin, yMax, zMin, zMax], `light`: Farbe des Lichts. */
export function createMotes(
  { box = [-8, 8, 0.5, 6, -14, 8], count = 160, light = '#ffd9a0', size = 0.022 },
  { shared },
) {
  const r = rng(12),
    [x0, x1, y0, y1, z0, z1] = box,
    p = new Float32Array(count * 3),
    k = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    p.set([x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), z0 + r() * (z1 - z0)], i * 3);
    k[i] = r() * 60;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geo.setAttribute('k', new THREE.BufferAttribute(k, 1));
  const object = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: shared.uTime, uLight: { value: new THREE.Color(light) }, uSize: { value: size } },
      vertexShader: /* glsl */ `attribute float k; uniform float uTime, uSize; varying float vA;
        void main(){ vec3 q = position + vec3(sin(uTime * .11 + k) * .9, sin(uTime * .07 + k * 1.7) * .7, cos(uTime * .09 + k * .6) * .9);
          vec4 v = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * v; float px = uSize * projectionMatrix[1][1] / -v.z * 620.;
          gl_PointSize = max(px, 1.6); vA = min(1., px / 1.6) * (.35 + .65 * pow(.5 + .5 * sin(uTime * .8 + k * 5.), 2.)) * smoothstep(1.5, 4., -v.z); }`,
      fragmentShader: /* glsl */ `uniform vec3 uLight; varying float vA;
        void main(){ float a = smoothstep(.5, .1, length(gl_PointCoord - .5)) * vA; gl_FragColor = vec4(uLight * a * .55, a); }`,
    }),
  );
  object.frustumCulled = false;
  return { object, update() {} };
}
