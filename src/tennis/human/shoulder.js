import * as THREE from 'three';
import { clamp } from '../../core/noise.js';

const euler = new THREE.Euler(),
  turn = new THREE.Quaternion(),
  way = new THREE.Vector3();

/** Drehung des Schlüsselbeins gegenüber der Brust: Hebt oder streckt sich der Arm, geht die Schulter mit. `s`: 1 rechts, -1 links, `dir`: Richtung zur Hand in Brustkoordinaten. */
export function collarTurn(s, dir, out) {
  way.copy(dir).normalize();
  const up = clamp((way.y + 0.35) / 1.35) * 0.42,
    front = clamp(-way.z) * 0.22;
  return out.setFromEuler(euler.set(0, s * front, s * up));
}
/** Schultergelenk in Brustkoordinaten. `i`: 0 rechts, 1 links. */
export function shoulderAt(build, i, dir, out) {
  const { s, collar, shoulder } = build.rest.sides[i];
  return out
    .set(shoulder[0] - collar[0], shoulder[1] - collar[1], shoulder[2] - collar[2])
    .applyQuaternion(collarTurn(s, dir, turn))
    .add({ x: collar[0], y: collar[1], z: collar[2] });
}
