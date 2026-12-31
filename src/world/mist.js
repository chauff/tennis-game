import * as THREE from 'three';
import { noiseTexture, rng } from '../core/noise.js';

/** Tief hängende Nebelschwaden als weiche, zur Kamera gedrehte Flächen. */
export function createMist(a, spots, strength = 0.5, { color = null, speed = 1 } = {}) {
  const group = new THREE.Group(),
    r = rng(21),
    mats = [];
  for (const [x, y, z, w, h] of spots) {
    const u = {
      uNoise: { value: noiseTexture() },
      uTime: { value: r() * 100 },
      uCol: { value: color ? new THREE.Color(color) : a.horizon.clone().lerp(a.cloudLight, 0.35) },
      uA: { value: strength },
      uO: { value: r() },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 vU; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(0.,0.,0.,1.); vec4 w = modelMatrix * vec4(0.,0.,0.,1.); vec3 rt = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); w.xyz += rt * position.x + vec3(0., position.y, 0.); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec2 vU; uniform sampler2D uNoise; uniform float uTime, uA, uO; uniform vec3 uCol;
        void main(){ vec2 e = smoothstep(0., .35, vU) * smoothstep(1., .55, vU); float n = texture2D(uNoise, vU * vec2(.6, .16) + vec2(uTime * .003 + uO, uO)).r * .6 + texture2D(uNoise, vU * vec2(1.4, .4) - uTime * .002).r * .4;
          gl_FragColor = vec4(uCol, e.x * e.y * smoothstep(.36, .75, n) * uA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.frustumCulled = false;
    group.add(m);
    mats.push(u);
  }
  return {
    group,
    update(dt) {
      for (const u of mats) u.uTime.value += dt * speed;
    },
  };
}
