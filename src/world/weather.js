import * as THREE from 'three';
import { quality } from '../core/quality.js';
import { rng } from '../core/noise.js';

/** Regen oder Schnee in einem Kasten um die Kamera. `set(amount, wind)`: So viele Tropfen fallen (0..1), und so stark treibt sie der Wind. */
export function createPrecipitation(
  a,
  { rain: wet = 0, snow = 0 } = { rain: a.rain, snow: Math.max(a.snow, a.flurry) },
) {
  if (!wet && !snow) return null;
  const rain = wet > 0,
    n = Math.round((rain ? 6500 : 4000 * snow) * quality.scatter),
    r = rng(3),
    pos = [],
    tip = [],
    box = new THREE.Vector3(40, 22, 48);
  for (let i = 0; i < n; i++) {
    const p = [r() * box.x, r() * box.y, r() * box.z];
    pos.push(...p);
    tip.push(0);
    if (rain) {
      pos.push(...p);
      tip.push(1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1));
  const uniforms = {
    uTime: { value: 0 },
    uCam: { value: new THREE.Vector3() },
    uBox: { value: box },
    uWind: { value: a.wind },
    uDrift: { value: 0 },
    uAmount: { value: 1 },
    uCol: { value: a.horizon.clone().lerp(new THREE.Color('#ffffff'), a.stars ? (rain ? 0.1 : 0.55) : 0.5) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute float tip; varying float vA; uniform float uTime, uWind, uDrift, uAmount; uniform vec3 uCam, uBox;
      void main(){ vec3 v = ${rain ? 'vec3(uWind * 1.5, -17., .4)' : `vec3(uWind * 2., ${(-0.7 - 0.6 * snow).toFixed(2)}, .3)`}; vec3 p = position + vec3(uDrift, v.y * uTime, v.z * uTime);
        ${rain ? '' : 'float seed = fract(position.x * .91 + position.z * .57);         p.y += .25 * sin(uTime * 1.1 + position.x) - seed * .51 * uTime;         p.x += sin(uTime * .82 + position.z * 9.) * (.28 + uWind * .46);         p.z += cos(uTime * .59 + position.x) * .44;'}
        vec3 o = uCam - uBox * vec3(.5, .5, .83); p = mod(p - o, uBox) + o; p -= v * tip * ${rain ? '.034' : '.022'};
        ${rain ? '// Tropfen dicht vor der Linse wären dicke Stäbe, ganz ferne nur noch Flimmern\n        float far = distance(p, uCam); vA = (1. - tip) * smoothstep(3., 8., far) * mix(1., .55, smoothstep(9., 26., far)) * (.55 + .45 * fract(position.x * 7.3));' : 'vA = (.5 + .48 * seed) * smoothstep(2.8, 8., distance(p, uCam));'}
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = ${rain ? '1.' : 'clamp((27. + 55. * seed) / max(1., -mv.z), 1., 12.)'};
        vA *= 1. - smoothstep(32., 40., distance(p, uCam));
        if (fract(position.x * 13.7) >= uAmount) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `uniform vec3 uCol; varying float vA; void main(){ ${rain ? 'float a = .5 * vA;' : 'float a = (1. - smoothstep(.08, .5, length(gl_PointCoord - .5))) * .85 * vA;'} gl_FragColor = vec4(uCol, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
  const mesh = rain ? new THREE.LineSegments(geo, mat) : new THREE.Points(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh,
    set(amount, wind) {
      uniforms.uAmount.value = amount;
      uniforms.uWind.value = wind;
      mesh.visible = amount > 0.004;
    },
    update(dt, camera) {
      uniforms.uTime.value += dt;
      uniforms.uDrift.value += dt * uniforms.uWind.value * (rain ? 1.5 : 2);
      uniforms.uCam.value.copy(camera.position);
    },
  };
}
