import * as THREE from 'three';
import { RADIUS } from '../tennis/ball.js';

/**
 * Schräge im gegnerischen Feld, die nach hinten ansteigt. Was darauf liegt, sieht man auch aus der flachen Match-Kamera gut.
 * `board` ist eine Gruppe, in der man wie auf ebenem Boden baut: x quer, y senkrecht zur Schräge, z wie auf dem Platz (nach hinten negativ).
 * from: vordere Kante (z), to: hintere Kante in Metern entlang der Schräge, angle: Steigung in Grad, half: halbe Breite.
 */
export function createIncline({ from, to, angle, half, kind }) {
  const a = (angle * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a),
    board = new THREE.Group(),
    end = from + (to - from) * c,
    height = (z) => (z > from ? 0 : (from - Math.max(z, end)) * Math.tan(a));
  board.rotation.x = a;
  board.position.set(0, s * from, from - c * from);
  return {
    board,
    from,
    end,
    half,
    angle: a,
    height,
    /** Punkt auf dem Brett → Punkt im Ort. */
    world: (x, y, z) => new THREE.Vector3(x, y * c - (z - from) * s, y * s + (z - from) * c + from),
    /** Punkt im Ort → Punkt auf dem Brett. */
    local: (v) => new THREE.Vector3(v.x, v.y * c + (v.z - from) * s, -v.y * s + (v.z - from) * c + from),
    /** Macht aus einem Ziel auf dem Brett ein Ziel für `Rally.strike`. */
    aim({ x, z }) {
      const p = this.world(x, 0, z);
      return { x, z: p.z, height: (z) => height(z) + RADIUS };
    },
    /** Lässt den Ball auf der Schräge aufkommen statt darunter. */
    solid(place, rally) {
      const flat = place.ground,
        slope = () => ({ x: 0, z: s * 0.5 });
      place.ground = rally.ball.ground = (x, z) =>
        z < from && z > end && Math.abs(x) < half ? { y: height(z), kind: kind ?? flat(x, z).kind, slope } : flat(x, z);
    },
  };
}
