import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';

/** Schottenkaro auf der Grundfarbe `base`. */
export const tartan = (base) =>
  canvasTexture(256, 256, (c, r, w) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, w);
    for (const [p, l, col] of [
      [0, 60, 'rgba(12,22,48,.6)'],
      [90, 12, 'rgba(170,30,30,.55)'],
      [120, 50, 'rgba(10,20,16,.5)'],
      [200, 6, 'rgba(235,205,80,.8)'],
      [225, 12, 'rgba(170,30,30,.55)'],
    ]) {
      c.fillStyle = col;
      c.fillRect(p, 0, l, w);
      c.fillRect(0, p, w, l);
    }
  });

/** Stoff im Schottenkaro, das Muster liegt `x` mal nebeneinander und `y` mal übereinander. */
export function tartanCloth(base, x = 5, y = 2) {
  const map = tartan(base);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(x, y);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide });
}

/** Kilt mit Falten, knapp einen halben Meter lang, Mitte im Ursprung. */
export function kiltGeometry() {
  const geo = new THREE.CylinderGeometry(0.15, 0.285, 0.47, 80, 6, true).scale(1.1, 1, 1),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i)),
      k = 1 + (0.035 * Math.sin(a * 20) * (0.235 - p.getY(i))) / 0.47;
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return geo;
}
/** Breiter Gürtel zum Kilt. */
export const beltGeometry = () => new THREE.CylinderGeometry(0.153, 0.153, 0.05, 30).scale(1.08, 1, 0.84);
