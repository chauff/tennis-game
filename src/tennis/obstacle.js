import * as THREE from 'three';
import { RADIUS } from './ball.js';

const UP = new THREE.Vector3(0, 1, 0),
  a = new THREE.Vector3(),
  d = new THREE.Vector3(),
  AXES = ['x', 'y', 'z'];

/**
 * Prallt ein Ball an einem festen Kasten ab? `box`: { at, turn, half: [x, y, z] }, `at` ist die Mitte unten, `turn` die Drehung um die Hochachse.
 * `from` ist, wo der Ball vor diesem Schritt war. Bei einem Treffer springt er mit dem Anteil `back` seines Tempos zurück. Liefert, wie hart (m/s) er aufschlug, sonst 0.
 */
export function deflect(ball, from, { at, turn = 0, half, back = 0.45 }) {
  const local = (v, p) => v.copy(p).sub(at).applyAxisAngle(UP, -turn);
  local(a, from).y -= half[1];
  local(d, ball.pos).y -= half[1];
  d.sub(a);
  let enter = -1,
    leave = 1,
    axis = null;
  for (let i = 0; i < 3; i++) {
    const k = AXES[i],
      h = half[i] + RADIUS;
    if (Math.abs(d[k]) < 1e-9) {
      if (Math.abs(a[k]) > h) return 0;
      continue;
    }
    const t0 = (-Math.sign(d[k]) * h - a[k]) / d[k],
      t1 = (Math.sign(d[k]) * h - a[k]) / d[k];
    if (t0 > enter) {
      enter = t0;
      axis = k;
    }
    leave = Math.min(leave, t1);
  }
  if (!axis || enter < 0 || enter > leave) return 0;
  ball.pos.copy(from).lerp(d.copy(ball.pos), Math.max(0, enter - 1e-3));
  const v = ball.vel.applyAxisAngle(UP, -turn),
    hard = Math.abs(v[axis]);
  v.multiplyScalar(0.8);
  v[axis] *= -back / 0.8;
  v.applyAxisAngle(UP, turn);
  return hard;
}
