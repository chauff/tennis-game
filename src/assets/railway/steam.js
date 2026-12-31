import * as THREE from 'three';
import { noiseTexture } from '../../core/noise.js';

/**
 * Dampf, der aus Schornsteinen quillt und im Fahrtwind nach hinten zieht. `at`: Liste der Öffnungen [x, y, z], `wind`: Fahrtwind in m/s,
 * `uBend`: Biegung der Strecke, `glow`: Widerschein des Feuers (nachts), `follow`: hängt an etwas, das selbst fährt, `roof`: { value } Höhe, unter der er im Tunnel bleiben muss.
 */
export function createSteam(
  a,
  at,
  {
    wind = 13,
    count = 40,
    life = 5.2,
    uBend = { value: 0 },
    glow = 0,
    roof = { value: 999 },
    size = 1,
    strength = 0.8,
    follow = false,
  } = {},
) {
  const geo = new THREE.InstancedBufferGeometry(),
    quad = new THREE.PlaneGeometry(2, 2),
    n = at.length * count;
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  const from = new Float32Array(n * 3),
    k = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    from.set(at[i % at.length], i * 3);
    k.set([(((i / at.length) | 0) + (i % at.length) * 0.5) / count, Math.abs(Math.sin(i * 12.9) * 43.7) % 1], i * 2);
  }
  geo.setAttribute('from', new THREE.InstancedBufferAttribute(from, 3));
  geo.setAttribute('kind', new THREE.InstancedBufferAttribute(k, 2));
  geo.instanceCount = n;
  const u = {
      uNoise: { value: noiseTexture() },
      uTime: { value: 0 },
      uPuff: { value: 1 },
      uSun: { value: a.lightDir },
      uLit: { value: a.sun.clone().multiplyScalar(a.sunPower * 0.3) },
      uAmb: { value: a.cloudLight.clone().multiplyScalar(0.4 + a.ambient * 0.6) },
      uDim: { value: 1 },
      uFire: { value: new THREE.Color('#ff7a2a').multiplyScalar(glow) },
      uBend,
      uRoof: roof,
      uHaze: { value: a.horizon },
      uFog: { value: a.fogDensity },
    },
    mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `attribute vec3 from; attribute vec2 kind; uniform float uTime, uBend, uRoof; varying vec2 vU; varying float vAge, vK, vFar; varying vec3 vR, vUp;
          void main(){ float T = uTime / ${life.toFixed(2)} + kind.x, age = fract(T), round = floor(T); vK = fract(kind.y + round * .618); vAge = age; float t = age * ${life.toFixed(2)};
            float push = 1. - exp(-t * 1.5), s = (${(0.34 * size).toFixed(2)} + 3.6 * ${size.toFixed(2)} * pow(age, .62)) * (.75 + .5 * vK);
            vec3 p = from + vec3((vK - .5) * 3.4 * age + sin(t * 1.3 + vK * 20.) * .5 * age, 3.3 * push + 1.1 * t * (.6 + .8 * vK), ${(-wind).toFixed(1)} * (t - .35 * push) * .8);
            ${follow ? 'p += modelMatrix[3].xyz;' : ''} p.y = min(p.y, max(from.y + .3, uRoof - s * .8)); p.x += uBend * min(p.z, 0.) * min(p.z, 0.);
            vR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
            float c = cos(vK * 6.3 + t * .3), d = sin(vK * 6.3 + t * .3); vU = position.xy; vec2 q = mat2(c, d, -d, c) * position.xy; vU = q;
            vec4 mv = viewMatrix * vec4(p + (vR * q.x + vUp * q.y) * s * 1.35, 1.); vFar = -mv.z; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: /* glsl */ `uniform sampler2D uNoise; uniform vec3 uSun, uLit, uAmb, uFire, uHaze; uniform float uTime, uPuff, uDim, uFog; varying vec2 vU; varying float vAge, vK, vFar; varying vec3 vR, vUp;
          void main(){ vec2 q = vU * .11 + vec2(vK * 5.3, vK * 9.1); float n = texture2D(uNoise, q + uTime * .004).g * .55 + texture2D(uNoise, q * 2.7 - uTime * .006).r * .45;
            float d = length(vU) + (n - .5) * 1.5, alpha = smoothstep(1.02, .25, d) * smoothstep(0., .03, vAge) * pow(1. - vAge, 1.35) * uPuff * ${strength.toFixed(2)}; if (alpha < .008) discard;
            vec3 N = normalize(vR * vU.x + vUp * vU.y + vec3(0., 0., .6) + (n - .5) * .8); float w = clamp((dot(N, uSun) + .55) / 1.55, 0., 1.);
            vec3 col = (uAmb * (.62 + .38 * N.y) + uLit * w * w) * uDim + uFire * exp(-vAge * 16.) * (.6 - .4 * N.y); float f = 1. - exp(-uFog * uFog * vFar * vFar); col = mix(col, uHaze, f * uDim);
            gl_FragColor = vec4(col, alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return {
    object: mesh,
    uniforms: u,
    update(dt) {
      u.uTime.value += dt;
    },
  };
}
