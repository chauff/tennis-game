import * as THREE from 'three';
import { cloth } from './body.js';

/** Regensachen für die Spielfiguren: glänzender Stoff, Kapuze und Südwester. Maße in Metern, Blickrichtung -z. */

/** Glänzendes Ölzeug oder Gummi, nass vom Regen. */
export const oilskin = (color) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.5,
    clearcoat: 0.75,
    clearcoatRoughness: 0.22,
    bumpMap: cloth(color).bumpMap,
    bumpScale: 4,
    side: THREE.DoubleSide,
  });

const lathe = (list, seg = 40) =>
  new THREE.LatheGeometry(
    list.map(([x, y]) => new THREE.Vector2(x, y)),
    seg,
  );
/** Verschiebt jeden Punkt, `f(x, y, z)` liefert die neue Lage. */
const bend = (g, f) => {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i), p.getZ(i)));
  g.computeVertexNormals();
  return g;
};

/** Hochgeschlagene Kapuze um den Kopf, mit Schirm vorn, Wulst am Rand und Übergang zum Kragen. */
export function createHood(m, trim) {
  const g = new THREE.Group(),
    add = (geo, mat) => {
      const o = new THREE.Mesh(geo, mat);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
    },
    // Tunnel nach vorn: oben ragt er über die Stirn, unten schließt er unter dem Kinn
    shape = (x, y, z) => {
      const up = y / 0.13;
      // Naht oben in der Mitte und schlaffe Falten im Nacken
      const fold = 1 + (z > 0 ? 0.03 * Math.sin(y * 70 + Math.abs(x) * 20) * Math.min(1, z / 0.08) : 0);
      return [
        x * (1 - 0.1 * Math.max(0, up)) * fold,
        y * 1.12 + 0.012 - 0.03 * Math.max(0, z / 0.16) ** 2,
        z - (z < 0.03 ? 0.022 * up : 0) + 0.004,
      ];
    };
  add(
    bend(
      lathe(
        [
          [0.103, -0.094],
          [0.116, -0.07],
          [0.124, -0.02],
          [0.124, 0.04],
          [0.114, 0.09],
          [0.092, 0.132],
          [0.056, 0.164],
          [0.001, 0.182],
        ],
        48,
      ).rotateX(Math.PI / 2),
      (x, y, z) => shape(x, y, z),
    ),
    m,
  );
  add(bend(new THREE.TorusGeometry(0.104, 0.007, 8, 48).translate(0, 0, -0.094), shape), trim);
  add(
    bend(
      lathe(
        [
          [0.158, -0.215],
          [0.138, -0.175],
          [0.12, -0.13],
          [0.112, -0.08],
          [0.108, -0.03],
        ],
        40,
      ),
      // Vorn steht der Kragen offen, damit Kinn und Mund frei bleiben
      (x, y, z) => {
        const front = Math.max(0, -z / Math.hypot(x, z)) ** 1.5,
          up = (y + 0.215) / 0.185;
        return [x, y - 0.105 * front * up, z * 0.98 + 0.012 - 0.012 * front * up];
      },
    ),
    m,
  );
  return g;
}

/** Südwester: runde Kappe mit Krempe, die hinten lang in den Nacken reicht. */
export function createSouwester(m, trim) {
  const g = new THREE.Group(),
    add = (geo, mat) => {
      const o = new THREE.Mesh(geo, mat);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
      return o;
    };
  add(
    bend(
      lathe([
        [0.112, 0.03],
        [0.11, 0.07],
        [0.1, 0.11],
        [0.074, 0.142],
        [0.035, 0.157],
        [0.001, 0.16],
      ]),
      (x, y, z) => [x * 0.94, y, z * 1.06],
    ),
    m,
  );
  const edge = (r) => (x, y, z) => {
    const a = Math.atan2(x, -z),
      back = (1 - Math.cos(a)) / 2,
      far = (Math.hypot(x, z) - 0.108) / 0.06,
      R = 0.108 + far * (0.052 + 0.06 * back) + r;
    return [Math.sin(a) * R * 0.94, 0.036 - far * (0.014 + 0.062 * back ** 1.4) + y, -Math.cos(a) * R * 1.05];
  };
  add(bend(new THREE.RingGeometry(0.108, 0.168, 56, 5).rotateX(-Math.PI / 2), edge(0)), m);
  add(bend(new THREE.TorusGeometry(0.168, 0.0035, 6, 56).rotateX(Math.PI / 2), edge(0)), trim);
  add(bend(new THREE.TorusGeometry(0.108, 0.005, 6, 48).rotateX(Math.PI / 2), edge(0.002)), trim);
  return g;
}
