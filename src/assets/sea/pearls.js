import * as THREE from 'three';
import { pixelsHigh } from '../../core/screen.js';
import { PEARL_GLSL } from './pearl-court.js';

/**
 * Kleine leuchtende Perlen, die in einer Spirale aufsteigen und oben vergehen. Jede ist ein Punkt, der als Kugel mit Lichthof gemalt wird.
 * `burst(position, { count, size, spread, rise })` lässt welche aufsteigen: `size` Radius, `spread` Breite der Spirale, `rise` Höhe, alles in Metern.
 */
export function createRisingPearls({ count = 420 } = {}) {
  const at = new Float32Array(count * 3),
    info = new Float32Array(count * 3),
    geo = new THREE.BufferGeometry(),
    list = Array.from({ length: count }, () => ({ age: 1, life: 0 })),
    uniforms = { uHigh: { value: 1 } },
    material = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      // Die Perle deckt, ihr Lichthof kommt nur dazu
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        attribute vec3 aInfo; varying vec2 vInfo; uniform float uHigh;
        void main(){ vec4 w = modelViewMatrix * vec4(position, 1.); vInfo = aInfo.yz; gl_Position = projectionMatrix * w; gl_PointSize = aInfo.x * 4. * projectionMatrix[1][1] * uHigh / max(-w.z, .1); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vInfo; ${PEARL_GLSL}
        void main(){
          vec2 p = (gl_PointCoord - .5) * vec2(4., -4.); float d = length(p); if (d > 2.) discard;
          float in_ = smoothstep(1.06, .9, d), z = sqrt(max(1. - d * d, 0.)); vec3 N = vec3(p, z), hue = pearl(vInfo.x);
          vec3 ball = mix(vec3(1., .95, .93), hue, .28 + .4 * (1. - z)) * (.62 + .5 * max(dot(N, normalize(vec3(-.35, .8, .5))), 0.)); ball += pow(max(dot(N, normalize(vec3(-.35, .6, .7))), 0.), 30.);
          float halo = pow(max(1. - d * .5, 0.), 2.6) * .55;
          gl_FragColor = vec4((ball * in_ + mix(vec3(1.), hue, .6) * halo * (1. - in_)) * vInfo.y, in_ * vInfo.y);
          #include <colorspace_fragment>
        }`,
    }),
    points = new THREE.Points(geo, material);
  geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 3));
  points.frustumCulled = false;
  points.renderOrder = 6;
  points.onBeforeRender = (renderer) => (uniforms.uHigh.value = pixelsHigh(renderer) / 2);
  let next = 0;
  return {
    object: points,
    burst({ x, y, z }, { count: n = 16, size = 0.04, spread = 0.7, rise = 3, life = 2.4 } = {}) {
      for (let i = 0; i < n; i++)
        Object.assign(list[(next = (next + 1) % count)], {
          x,
          y: Math.max(y, 0.03),
          z,
          a: (i / n) * 12.566 + Math.random() * 0.5,
          turn: 1.6 + Math.random() * 1.4,
          r: spread * (0.35 + 0.65 * Math.random()),
          up: rise * (0.45 + 0.55 * Math.random()),
          s: size * (0.55 + 0.75 * Math.random()),
          hue: Math.random(),
          life: life * (0.7 + 0.5 * Math.random()),
          // eine nach der anderen löst sich vom Boden
          age: (-i / n) * 0.35,
        });
    },
    update(dt) {
      list.forEach((p, i) => {
        if (p.age >= p.life) return (info[i * 3] = 0);
        p.age += dt;
        const u = THREE.MathUtils.clamp(p.age / p.life, 0, 1),
          a = p.a + p.turn * p.age,
          r = p.r * (1 - (1 - u) ** 3);
        at[i * 3] = p.x + Math.cos(a) * r;
        at[i * 3 + 1] = p.y + p.up * (1 - (1 - u) ** 1.7);
        at[i * 3 + 2] = p.z + Math.sin(a) * r;
        info[i * 3] = p.age < 0 || u >= 1 ? 0 : p.s * Math.min(1, u * 9);
        info[i * 3 + 1] = p.hue + u * 0.35;
        info[i * 3 + 2] = Math.min(1, (1 - u) * 3);
      });
      geo.attributes.position.needsUpdate = geo.attributes.aInfo.needsUpdate = true;
    },
  };
}
