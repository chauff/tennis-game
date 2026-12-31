import * as THREE from 'three';
import { noiseTexture, rng } from '../../core/noise.js';

/**
 * Kleine Wolke aus weichen, zur Kamera gedrehten Ballen, jeder wie eine Kugel beleuchtet und am Rand ausgefranst.
 *   size: [Breite, Höhe, Tiefe] in Metern, count: Zahl der Ballen, flat: unten abgeflacht
 */
export function createCloudTuft(a, { size = [5, 1.6, 3], count = 46, seed = 3, glow = 0 } = {}) {
  const r = rng(seed),
    balls = Array.from({ length: count }, (_, i) => {
      const t = i * 2.4,
        d = Math.sqrt((i + 0.5) / count),
        s = (0.62 - 0.34 * d + 0.12 * r()) * size[1];
      return { x: (Math.cos(t) * d * size[0]) / 2, y: (r() - 0.25) * size[1] * 0.42 * (1 - d * 0.7) - 0.1 * size[1], z: (Math.sin(t) * d * size[2]) / 2, s, k: r() }; // prettier-ignore
    }).sort((p, q) => p.z - q.z),
    geo = new THREE.InstancedBufferGeometry(),
    quad = new THREE.PlaneGeometry(2.7, 2.7);
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('ball', new THREE.InstancedBufferAttribute(new Float32Array(balls.flatMap((b) => [b.x, b.y, b.z, b.s])), 4)); // prettier-ignore
  geo.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(balls.map((b) => b.k)), 1));
  geo.instanceCount = count;
  const mesh = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms: {
        uNoise: { value: noiseTexture() },
        uSun: { value: a.lightDir },
        uSunCol: { value: a.sun.clone().multiplyScalar(a.sunPower) },
        uLit: { value: a.cloudLight },
        uShade: { value: a.cloudDark },
        uAmb: { value: a.ambient },
        uGlow: { value: glow },
        uTall: { value: size[1] },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `attribute vec4 ball; attribute float kind; varying vec2 vU; varying float vK, vH; varying vec3 vR, vUp, vF;
        void main(){ vU = position.xy; vK = kind; float s = ball.w * length(modelMatrix[0].xyz); vH = ball.y; vec4 w = modelMatrix * vec4(ball.xyz, 1.);
          vR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vF = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
          w.xyz += (vR * position.x + vUp * position.y) * s; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform sampler2D uNoise; uniform vec3 uSun, uSunCol, uLit, uShade; uniform float uAmb, uGlow, uTall, uTime; varying vec2 vU; varying float vK, vH; varying vec3 vR, vUp, vF;
        void main(){ vec2 q = vU * .09 + vec2(vK * 7.3, vK * 3.1); float n = texture2D(uNoise, q + uTime * .0015).g * .55 + texture2D(uNoise, q * 2.6 - uTime * .002).r * .45;
          float d = length(vU) + (n - .5) * 1.5, alpha = smoothstep(1.08, .35, d); if (alpha < .01) discard;
          vec3 N = normalize(vR * vU.x + vUp * vU.y + vF * sqrt(max(.05, 1. - min(1., dot(vU, vU)))) + (n - .5) * .7);
          float wrap = clamp((dot(N, uSun) + .5) / 1.5, 0., 1.), top = smoothstep(-.6, .7, (vH + vU.y * .35 * uTall) / uTall + .3);
          vec3 col = mix(uShade, uLit, .25 + .75 * top) * (.4 + uAmb * .5) + uLit * uSunCol * wrap * wrap * .24 * (.35 + .65 * top) + uLit * uGlow;
          gl_FragColor = vec4(col, alpha * .92);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return {
    object: mesh,
    update(dt) {
      mesh.material.uniforms.uTime.value += dt;
    },
  };
}
