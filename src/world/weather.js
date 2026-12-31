import * as THREE from 'three';
import { quality } from '../core/quality.js';
import { rng } from '../core/noise.js';

/** Regen oder Schnee in einem Kasten um die Kamera. */
export function createPrecipitation(a) {
  const snow = Math.max(a.snow, a.flurry);
  if (!a.rain && !snow) return null;
  const rain = a.rain > 0,
    n = Math.round((rain ? 6500 : 4000 * snow) * quality.scatter),
    r = rng(3),
    pos = [],
    tip = [],
    box = new THREE.Vector3(40, 22, 40);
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
    uCol: { value: a.horizon.clone().lerp(new THREE.Color('#ffffff'), a.stars ? 0.1 : 0.5) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute float tip; varying float vA; uniform float uTime, uWind; uniform vec3 uCam, uBox;
      void main(){ vec3 v = ${rain ? 'vec3(uWind * 1.5, -17., .4)' : `vec3(uWind * 2., ${(-0.7 - 0.6 * snow).toFixed(2)}, .3)`}; vec3 p = position + v * uTime;
        ${rain ? '' : 'p.x += sin(uTime + position.z * 9.) * .4;'}
        vec3 o = uCam - uBox * .5; p = mod(p - o, uBox) + o; p -= v * tip * ${rain ? '.034' : '.022'};
        ${rain ? '// Tropfen dicht vor der Linse wären dicke Stäbe, ganz ferne nur noch Flimmern\n        float far = distance(p, uCam); vA = (1. - tip) * smoothstep(3., 8., far) * mix(1., .55, smoothstep(9., 26., far)) * (.55 + .45 * fract(position.x * 7.3));' : 'vA = 1.;'}
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = 60. / max(1., -mv.z); }`,
    fragmentShader: `uniform vec3 uCol; varying float vA; void main(){ ${rain ? 'float a = .5 * vA;' : 'float a = smoothstep(.5, .1, length(gl_PointCoord - .5)) * .85;'} gl_FragColor = vec4(uCol, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
  const mesh = rain ? new THREE.LineSegments(geo, mat) : new THREE.Points(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(dt, camera) {
      uniforms.uTime.value += dt;
      uniforms.uCam.value.copy(camera.position);
    },
  };
}
