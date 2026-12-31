import * as THREE from 'three';
import { Batch } from '../street/batch.js';

/** Halbe Breite des Turms in der Höhe `y` (Meter), wie beim Vorbild: unten weit, dann immer steiler. */
const half = (y) =>
  y < 57 ? 62 - (y / 57) * 27 : y < 115 ? 35 - ((y - 57) / 58) * 15 : 20 * Math.exp(-(y - 115) / 88) + 1.2;
/** Dicke eines Beins. */
const thick = (y) => (y < 57 ? 25 - (y / 57) * 9 : y < 115 ? 16 - ((y - 57) / 58) * 5 : Math.min(half(y), 11));

/**
 * Der Eiffelturm aus Trägern und Kreuzstreben, 330 Meter hoch, Fuß bei y = 0. `night`: angestrahlt, zur vollen Stunde funkelt er.
 * `uniforms.uSpark` (0..1) stellt das Funkeln, `uniforms.uBow` biegt ihn: x als Welle, y als Neigung.
 */
export function createEiffelTower({ night = 0, color = '#5d4938' } = {}) {
  const b = new Batch(),
    p = new THREE.Vector3(),
    q = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    turn = new THREE.Quaternion(),
    beam = (x0, y0, z0, x1, y1, z1, w) => {
      p.set(x0, y0, z0);
      q.set(x1, y1, z1).sub(p);
      const l = q.length();
      b.add('m', new THREE.BoxGeometry(w, l, w).applyQuaternion(turn.setFromUnitVectors(up, q.normalize())), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); // prettier-ignore
    },
    levels = [0, 9, 18, 27, 36, 46, 57, 66, 76, 86, 96, 105, 115, 127, 139, 151, 163, 176, 189, 202, 216, 230, 245, 260, 276]; // prettier-ignore
  for (let i = 0; i < levels.length - 1; i++) {
    const y0 = levels[i],
      y1 = levels[i + 1],
      o0 = half(y0),
      o1 = half(y1),
      i0 = Math.max(0, o0 - thick(y0)),
      i1 = Math.max(0, o1 - thick(y1)),
      w = y0 < 115 ? 1.5 : 1.05,
      legs = i0 > 0.5 || i1 > 0.5;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const c0 = [[o0, o0], [o0, i0], [i0, i0], [i0, o0]].map(([x, z]) => [x * sx, z * sz]), // prettier-ignore
          c1 = [[o1, o1], [o1, i1], [i1, i1], [i1, o1]].map(([x, z]) => [x * sx, z * sz]); // prettier-ignore
        for (let k = 0; k < (legs ? 4 : 1); k++) {
          const n = (k + 1) % 4;
          beam(c0[k][0], y0, c0[k][1], c1[k][0], y1, c1[k][1], w * 1.25);
          if (!legs) continue;
          beam(c0[k][0], y0, c0[k][1], c1[n][0], y1, c1[n][1], w * 0.62);
          beam(c0[n][0], y0, c0[n][1], c1[k][0], y1, c1[k][1], w * 0.62);
          beam(c1[k][0], y1, c1[k][1], c1[n][0], y1, c1[n][1], w * 0.7);
        }
      }
    if (!legs)
      for (let k = 0; k < 4; k++) {
        const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]], // prettier-ignore
          [ax, az] = s[k],
          [bx, bz] = s[(k + 1) % 4];
        beam(ax * o0, y0, az * o0, bx * o1, y1, bz * o1, w * 0.6);
        beam(bx * o0, y0, bz * o0, ax * o1, y1, az * o1, w * 0.6);
        beam(ax * o1, y1, az * o1, bx * o1, y1, bz * o1, w * 0.7);
      }
  }
  // Plattformen, Bögen zwischen den Füßen, Spitze
  for (const [y, s, h] of [
    [57, 37.5, 6],
    [115, 21.5, 5],
    [276, 7.5, 4],
  ]) {
    b.box('m', s * 2, h, s * 2, 0, y + h / 2 - 1, 0);
    b.box('m', s * 2 + 3, 1, s * 2 + 3, 0, y + h - 0.5, 0);
  }
  for (let k = 0; k < 4; k++) {
    const t = (k * Math.PI) / 2,
      at = (x, y, z) => [x * Math.cos(t) + z * Math.sin(t), y, -x * Math.sin(t) + z * Math.cos(t)];
    for (const [R, w] of [
      [37, 2],
      [41, 1.2],
    ])
      for (let i = 0; i < 18; i++) {
        const u = (i / 18) * Math.PI,
          v = ((i + 1) / 18) * Math.PI,
          z = (Y) => half(Y) - 1;
        const y0 = 13 + Math.sin(u) * (R - 1),
          y1 = 13 + Math.sin(v) * (R - 1);
        beam(...at(Math.cos(u) * R, y0, z(y0)), ...at(Math.cos(v) * R, y1, z(y1)), w);
      }
  }
  b.box('m', 5, 12, 5, 0, 286, 0);
  b.box('m', 2, 18, 2, 0, 300, 0);
  b.box('m', 0.9, 24, 0.9, 0, 318, 0);
  const uniforms = {
      uGold: { value: night },
      uSpark: { value: 0 },
      uTime: { value: 0 },
      uBow: { value: new THREE.Vector2() },
    },
    mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform vec2 uBow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; { float k = position.y / 330.; transformed.x += (uBow.x * sin(k * 3.6) + uBow.y * k * k) * 60.; transformed.y -= (uBow.x * uBow.x + uBow.y * uBow.y) * k * 18.; }'); // prettier-ignore
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uGold, uSpark, uTime;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float up = vAt.y / 330.; totalEmissiveRadiance += vec3(1., .5, .13) * uGold * (.55 + .5 * smoothstep(.0, .3, up) + .35 * exp(-abs(vAt.y - 57.) * .06) + .35 * exp(-abs(vAt.y - 115.) * .06));
          vec3 c = floor(vAt / 5.5); float h = fract(sin(dot(c, vec3(12.98, 78.2, 37.7))) * 43758.5); float f = pow(.5 + .5 * sin(uTime * (7. + 9. * h) + h * 60.), 24.); totalEmissiveRadiance += vec3(1., .96, .9) * 7. * f * uSpark; }`); // prettier-ignore
  };
  const object = b.build({ m: mat }, { shadow: false });
  object.traverse((o) => {
    o.frustumCulled = false;
    o.receiveShadow = false;
  });
  return {
    object,
    uniforms,
    update: (dt) => (uniforms.uTime.value += dt),
  };
}
