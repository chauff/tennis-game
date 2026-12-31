import * as THREE from 'three';
import { quality } from '../core/quality.js';
import { rng } from '../core/noise.js';
import { createGlow } from './glow.js';
import { Batch } from './street/batch.js';

const CLOTH = ['#1c1d24', '#23283a', '#5e1220', '#17161a', '#2c4a46', '#7a6a52', '#c9b892', '#3a2338', '#8a2f3a', '#d9d2c2', '#33425c', '#1f1a18'], // prettier-ignore
  SKIN = ['#dba883', '#c9966f', '#e6bb98', '#a8714e', '#d2a07a'],
  HAIR = ['#1c1410', '#3a2618', '#6b4626', '#b9b2a6', '#c79a5a', '#2a1a12', '#8d8a84'];

/** Merkt sich für jeden Punkt, wie weit er beim Klatschen mitgeht: 0 an der Schulter, ±1 an der Hand. */
function swing(geometry, y0, y1, side) {
  const p = geometry.attributes.position,
    a = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) a[i] = side(p.getX(i)) * THREE.MathUtils.clamp((y0 - p.getY(i)) / (y0 - y1), 0, 1);
  geometry.setAttribute('arm', new THREE.BufferAttribute(a, 1));
}

/**
 * Publikum in festen Sesseln, einfach gebaut und deshalb auch zu Hunderten leicht. Es wiegt sich leise und klatscht nach Punkten.
 *   seats: Liste [x, y, z, Drehung] wie in `Seats`, fill 0..1: wie viele Plätze besetzt sind, lights: Anteil, der ein Handylicht hochhält
 */
export function createAudience(seats, { fill = 0.85, lights = 0, seed = 5 } = {}) {
  const object = new THREE.Group(),
    r = rng(seed),
    people = seats.filter(() => r() < fill),
    fine = quality.scatter < 0.6 ? 6 : 8,
    uniforms = { uTime: { value: 0 }, uClap: { value: 0 } },
    material = (rough) => {
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough });
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, uniforms);
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float arm; uniform float uTime, uClap;')
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            { float seed = fract(instanceMatrix[3][0] * 3.71 + instanceMatrix[3][2] * 5.13) * 6.28, up = abs(arm) * uClap, beat = .5 + .5 * sin(uTime * (13. + seed * .4) + seed);
              transformed.x += sin(uTime * .7 + seed) * .018 * smoothstep(.5, 1.2, position.y); transformed.z += sin(uTime * .43 + seed * 2.) * .012 * smoothstep(.5, 1.2, position.y);
              transformed += vec3(-sign(arm) * (.02 - .07 * beat), .3, -.12) * up; }`,
          );
      };
      m.customProgramCacheKey = () => 'publikum';
      return m;
    },
    // Rumpf, Oberschenkel, Waden und Ärmel
    body = new Batch();
  body.add('m', new THREE.CapsuleGeometry(0.16, 0.3, 2, fine).scale(1.12, 1, 0.74), 0, 0.82, 0.09, '#ffffff', { rx: 0.1 }); // prettier-ignore
  for (const s of [-1, 1]) {
    body.add(
      'm',
      new THREE.CapsuleGeometry(0.075, 0.32, 2, fine).rotateX(Math.PI / 2),
      s * 0.1,
      0.54,
      -0.14,
      '#8f8f8f',
    );
    body.add('m', new THREE.CapsuleGeometry(0.055, 0.34, 2, fine), s * 0.1, 0.28, -0.36, '#8f8f8f');
  }
  const sleeves = new Batch();
  for (const s of [-1, 1]) {
    sleeves.add('m', new THREE.CapsuleGeometry(0.052, 0.24, 2, fine), s * 0.215, 0.87, 0.04, '#ffffff', { rx: 0.35, rz: s * 0.08 }); // prettier-ignore
    sleeves.add('m', new THREE.CapsuleGeometry(0.045, 0.2, 2, fine), s * 0.16, 0.68, -0.09, '#ffffff', { rx: 1.25, rz: -s * 0.35 }); // prettier-ignore
  }
  const skin = new Batch();
  skin.add('m', new THREE.SphereGeometry(0.1, fine + 3, fine - 1).scale(0.86, 1.14, 0.98), 0, 1.27, 0.035, '#ffffff');
  skin.add('m', new THREE.CylinderGeometry(0.045, 0.055, 0.12, fine), 0, 1.13, 0.06, '#e8e8e8');
  const hands = new Batch();
  for (const s of [-1, 1]) hands.add('m', new THREE.SphereGeometry(0.045, 6, 4).scale(0.7, 0.9, 1.3), s * 0.09, 0.62, -0.22, '#ffffff'); // prettier-ignore
  const hair = new Batch();
  hair.add('m', new THREE.SphereGeometry(0.108, fine + 3, fine - 2, 0, 6.283, 0, 1.75).scale(0.92, 1.1, 1.04), 0, 1.29, 0.055, '#ffffff', { rx: 0.5 }); // prettier-ignore
  const long = new Batch();
  long.add('m', new THREE.CapsuleGeometry(0.075, 0.2, 2, fine).scale(1.15, 1, 0.6), 0, 1.13, 0.13, '#ffffff');

  const o = new THREE.Object3D(),
    c = new THREE.Color(),
    looks = people.map(() => ({ cloth: CLOTH[(r() * CLOTH.length) | 0], skin: SKIN[(r() * SKIN.length) | 0], hair: HAIR[(r() * HAIR.length) | 0], long: r() < 0.5, size: 0.94 + r() * 0.12 })), // prettier-ignore
    put = (batch, key, list, side = () => 0, y0 = 1, y1 = 0.6) => {
      const geo = batch.build({ m: new THREE.MeshBasicMaterial() }).children[0].geometry;
      swing(geo, y0, y1, side);
      const mesh = new THREE.InstancedMesh(geo, material(key === 'hair' ? 0.7 : 0.9), list.length);
      list.forEach((i, k) => {
        const [x, y, z, t] = people[i];
        o.position.set(x, y, z);
        o.rotation.y = t;
        o.scale.setScalar(looks[i].size);
        o.updateMatrix();
        mesh.setMatrixAt(k, o.matrix);
        mesh.setColorAt(k, c.set(looks[i][key]));
      });
      mesh.frustumCulled = false;
      object.add(mesh);
    },
    all = people.map((_, i) => i);
  put(body, 'cloth', all);
  put(sleeves, 'cloth', all, Math.sign, 0.98, 0.62);
  put(skin, 'skin', all);
  put(hands, 'skin', all, Math.sign, 5, 4);
  put(hair, 'hair', all);
  put(
    long,
    'hair',
    all.filter((i) => looks[i].long),
  );

  // Handylichter, die sich über den Köpfen wiegen
  const lamps = lights ? people.filter(() => r() < lights).map(([x, y, z, t]) => [x - Math.sin(t) * 0.2, y + 1.5 + r() * 0.2, z - Math.cos(t) * 0.2]) : [], // prettier-ignore
    sway = new THREE.Group();
  if (lamps.length) {
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8f0ff').multiplyScalar(4) }), lamps.length); // prettier-ignore
    lamps.forEach((p, i) => dots.setMatrixAt(i, o.matrix.makeTranslation(...p)));
    dots.frustumCulled = false;
    sway.add(dots, createGlow(lamps, { color: '#cfe0ff', size: 0.85, strength: 0.5 }));
    object.add(sway);
  }
  let applause = 0;
  return {
    object,
    count: people.length,
    applaud: (seconds = 2.2) => (applause = seconds),
    update(dt, time) {
      applause -= dt;
      uniforms.uTime.value = time;
      uniforms.uClap.value += ((applause > 0 ? 1 : 0) - uniforms.uClap.value) * Math.min(1, dt * 6);
      sway.position.set(Math.sin(time * 1.1) * 0.09, Math.abs(Math.cos(time * 1.1)) * 0.03, 0);
    },
  };
}
