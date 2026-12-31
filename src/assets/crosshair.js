import * as THREE from 'three';
import { COLORS } from '../map/paint.js';
import { perPixel } from './ball-marker.js';

/** So breit und hoch ist das Fadenkreuz auf dem Bildschirm mindestens (Punkte), damit man es auch auf dem Handy sieht. */
const LEAST = [38, 24],
  WIDTH = 1.56,
  view = new THREE.Vector3(),
  axis = new THREE.Vector3();

/** Gemaltes Fadenkreuz: heller Strich mit dunklem Rand, liegt immer über allem. */
export function createCrosshair(color = COLORS.ball) {
  const g = new THREE.Group(),
    /** Wächst auf kleinen Bildschirmen mit, bis es breit und hoch genug ist. Flach auf dem Boden sieht man es von schräg oben, darum zählt je Achse nur, was die Kamera davon sieht. */
    fit = function (renderer, _, camera) {
      view.setFromMatrixPosition(g.matrixWorld).sub(camera.position);
      const point = perPixel(renderer, camera) * view.length();
      view.normalize();
      const [x, y] = LEAST.map((least, i) => {
        axis.setFromMatrixColumn(g.matrixWorld, i);
        const seen = Math.sqrt(Math.max(0.01, axis.lengthSq() - axis.dot(view) ** 2));
        return Math.max(1, (least * point) / (WIDTH * seen));
      });
      this.matrixWorld.copy(g.matrixWorld).scale(axis.set(x, Math.max(x, y), 1));
    },
    bar = (geo, c, order) => {
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color: c,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          fog: false,
          toneMapped: false,
        }),
      );
      m.renderOrder = order;
      m.onBeforeRender = fit;
      g.add(m);
    };
  for (const [e, c, order] of [
    [0.05, '#1d0b18', 20],
    [0, color, 21],
  ]) {
    bar(new THREE.RingGeometry(0.4 - e, 0.5 + e, 40), c, order);
    for (const a of [0, 1, 2, 3])
      bar(new THREE.PlaneGeometry(0.36 + e * 2, 0.1 + e * 2).translate(0.6, 0, 0).rotateZ((a * Math.PI) / 2), c, order);
  }
  return g;
}
