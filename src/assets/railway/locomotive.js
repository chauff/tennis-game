import * as THREE from 'three';
import { Batch } from '../street/batch.js';
import { LIVERY } from './materials.js';

const L = LIVERY,
  tube = (r0, r1, h, n = 40) => new THREE.CylinderGeometry(r1, r0, h, n).rotateX(Math.PI / 2),
  ring = (r, t) => new THREE.TorusGeometry(r, t, 10, 48),
  plate = (pts, d) => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  };

/**
 * Schnellzuglok mit Tender, Stirnseite bei z = 0 nach +z, Gleismitte x = 0, Schienenoberkante y = 0. `b`: Sammler aus `street/batch.js`,
 * in den alles gelegt wird. Liefert die Stellen von Schornstein und Lampen. 18 m lang.
 */
export function addLocomotive(b, at = [0, 0, 0], { number = 1 } = {}) {
  b.at.makeTranslation(...at);
  const y = 2.95,
    r = 1.02;
  // Rauchkammer, Kessel, Stehkessel
  b.add('eisen', tube(r, r, 2.4), 0, y, -1.7, L.black);
  b.add('lack', tube(r + 0.03, r + 0.06, 7.4), 0, y, -6.6, L.blue);
  for (const z of [-2.95, -4.7, -6.5, -8.3, -10.2]) b.add('messing', ring(r + 0.045, 0.035), 0, y, z, L.gold);
  b.add('lack', tube(r + 0.12, r + 0.2, 2.2), 0, y + 0.05, -11.2, L.blue);
  // Rauchkammertür: gewölbt, Ringe, Zentralverschluss
  const dome = new THREE.SphereGeometry(1.9, 40, 12, 0, 6.2832, 0, 0.5).rotateX(Math.PI / 2);
  b.add('eisen', dome, 0, y, -2.03, '#1f2024');
  b.add('eisen', ring(r - 0.02, 0.06), 0, y, -0.5, '#2a2b30');
  b.add('messing', ring(0.9, 0.022), 0, y, -0.39, L.gold);
  b.add('messing', tube(0.11, 0.09, 0.16, 20), 0, y, -0.07, L.gold);
  b.box('messing', 0.62, 0.05, 0.05, 0, y, 0.02, L.gold, { rz: 0.5 });
  for (let i = 0; i < 12; i++) b.box('eisen', 0.09, 0.15, 0.09, Math.cos(i * 0.5236) * 0.95, y + Math.sin(i * 0.5236) * 0.95, -0.42, '#3a3b40', { rz: i * 0.5236 + 1.57 }); // prettier-ignore
  // Schild
  b.add('messing', new THREE.CylinderGeometry(0.34, 0.34, 0.05, 36).rotateX(Math.PI / 2), 0, y + 0.42, -0.14, L.gold);
  b.add('lack', new THREE.CylinderGeometry(0.29, 0.29, 0.06, 36).rotateX(Math.PI / 2), 0, y + 0.42, -0.13, L.red);
  b.add('messing', new THREE.CircleGeometry(0.2, number ? 5 : 6, 0.314), 0, y + 0.42, -0.095, L.gold);
  // Schornstein, Dome, Pfeife
  b.add('eisen', new THREE.LatheGeometry([[0.52, 0], [0.36, 0.14], [0.31, 0.5], [0.36, 0.86], [0.42, 0.92], [0.42, 1], [0.3, 1], [0.27, 0.4]].map((p) => new THREE.Vector2(...p)), 32), 0, y + r - 0.08, -1.65, L.black); // prettier-ignore
  b.add('messing', ring(0.4, 0.045).rotateX(Math.PI / 2), 0, y + r + 0.86, -1.65, L.gold);
  for (const [z, k] of [[-4, 1], [-7.4, 0.86]]) b.add('messing', new THREE.SphereGeometry(0.44 * k, 32, 16, 0, 6.2832, 0, 1.62).scale(1, 1.25, 1), 0, y + r - 0.02, z, L.gold); // prettier-ignore
  b.add('messing', new THREE.CylinderGeometry(0.05, 0.05, 0.36, 12), 0.4, y + r + 0.2, -10.5, L.gold);
  // Windleitbleche mit Messingkante
  for (const s of [-1, 1]) {
    const x = s * 1.36;
    b.add('lack', plate([[-0.55, 0], [1.75, 0], [1.75, 1.5], [1.35, 1.72], [-0.35, 1.72], [-0.55, 1.5]], 0.05).rotateY(Math.PI / 2), x, 2.42, -0.6, L.blue); // prettier-ignore
    b.box('messing', 0.07, 0.05, 2.3, x + 0.02, 2.44, -1.2, L.gold);
    b.box('messing', 0.07, 1.5, 0.05, x + 0.02, 3.16, -0.06, L.gold);
    b.box('messing', 0.07, 0.05, 1.75, x + 0.02, 4.14, -1.12, L.gold);
    // Umlauf, Zylinder, Räder und Stangen
    b.box('eisen', 0.62, 0.07, 12.2, s * 1.27, 2.05, -6.2, '#232429');
    b.box('lack', 0.05, 0.3, 12.2, s * 1.58, 1.92, -6.2, L.red);
    b.add('lack', tube(0.42, 0.42, 1.5, 28), s * 1.3, 1.05, -2.3, L.blue);
    b.add('messing', tube(0.3, 0.3, 0.05, 28), s * 1.3, 1.05, -1.53, L.gold);
    b.add('messing', ring(0.42, 0.025), s * 1.3, 1.05, -1.54, L.gold);
    const wheel = (z, R, n) => {
      b.add('eisen', new THREE.TorusGeometry(R - 0.05, 0.075, 8, 36).rotateY(Math.PI / 2), s * 0.8, R, z, '#8d9096');
      b.add('lack', new THREE.TorusGeometry(R - 0.15, 0.05, 8, 36).rotateY(Math.PI / 2), s * 0.8, R, z, L.red);
      for (let i = 0; i < n; i++) b.box('lack', 0.06, R * 1.7, 0.05, s * 0.8, R, z, L.red, { rx: (i / n) * Math.PI });
    };
    for (const z of [-1.2, -3.4]) wheel(z, 0.48, 5);
    for (const z of [-5.2, -7.2, -9.2]) wheel(z, 0.95, 8);
    // Pufferteller
    b.add('eisen', tube(0.13, 0.1, 0.62, 20), s * 0.88, 1.05, 0.28, '#2c2d31');
    b.add('eisen', tube(0.24, 0.23, 0.05, 28), s * 0.88, 1.05, 0.6, '#9a9ca2');
    b.add('messing', ring(0.235, 0.014), s * 0.88, 1.05, 0.625, L.gold);
    // Laternen
    b.add('eisen', tube(0.2, 0.2, 0.3, 24), s * 0.92, 1.75, -0.02, L.black);
    b.add('messing', ring(0.2, 0.03), s * 0.92, 1.75, 0.14, L.gold);
    b.add('licht', new THREE.CircleGeometry(0.18, 24), s * 0.92, 1.75, 0.145, '#ffffff');
  }
  b.add('eisen', tube(0.24, 0.24, 0.34, 24), 0, y + r + 0.3, -0.55, L.black);
  b.add('messing', ring(0.24, 0.035), 0, y + r + 0.3, -0.37, L.gold);
  b.add('licht', new THREE.CircleGeometry(0.22, 28), 0, y + r + 0.3, -0.365, '#ffffff');
  // Pufferbohle mit goldener Linie und Kupplung
  b.box('lack', 2.75, 0.5, 0.16, 0, 1.08, -0.02, L.red);
  b.box('messing', 2.6, 0.025, 0.02, 0, 1.28, 0.07, L.gold);
  b.box('messing', 2.6, 0.025, 0.02, 0, 0.88, 0.07, L.gold);
  b.box('eisen', 2.75, 0.06, 0.9, 0, 1.38, -0.45, '#232429');
  b.box('eisen', 2.3, 0.7, 0.06, 0, 1.72, -0.9, '#232429', { rx: -0.6 });
  b.box('eisen', 0.14, 0.14, 0.7, 0, 1.0, 0.3, '#54565c');
  // Führerhaus
  b.box('lack', 2.95, 2.1, 2.3, 0, 3.05, -13.3, L.blue);
  b.box('messing', 3.0, 0.05, 2.35, 0, 2.35, -13.3, L.gold);
  b.add('dach', new THREE.CylinderGeometry(1.9, 1.9, 2.9, 32, 1, false, -0.92, 1.84).rotateX(-Math.PI / 2).rotateY(Math.PI), 0, 2.98, -13.2, '#26272c'); // prettier-ignore
  for (const s of [-1, 1]) b.add('licht', new THREE.CircleGeometry(0.24, 20), s * 1.17, 3.62, -12.13, '#ffd9a0');
  // Tender mit Kohle
  b.box('lack', 2.9, 1.9, 5.4, 0, 2.3, -18, L.blue);
  b.box('messing', 2.94, 0.05, 5.44, 0, 3.12, -18, L.gold);
  b.box('eisen', 2.6, 0.3, 4.9, 0, 3.3, -18, '#0f0f11');
  for (let i = 0; i < 26; i++) b.add('eisen', new THREE.IcosahedronGeometry(0.34, 0), Math.sin(i * 7.1) * 1, 3.42, -15.9 - (i / 26) * 4.2, '#131316', { rx: i, ry: i * 2 }); // prettier-ignore
  b.at.identity();
  const [X, Y, Z] = at;
  return {
    funnel: [X, Y + y + r + 0.95, Z - 1.65],
    lamps: [[X, Y + y + r + 0.3, Z - 0.3], [X - 0.92, Y + 1.75, Z + 0.2], [X + 0.92, Y + 1.75, Z + 0.2]], // prettier-ignore
    length: 21,
  };
}
