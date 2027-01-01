import { roomBox, roomMaterial } from '../interiors.js';
import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { Batch } from '../street/batch.js';

/** Falunrote Bretterwand, senkrecht verlegt. */
const siding = (shared, color) =>
  surfaceMaterial(shared, {
    color,
    roughness: 0.88,
    key: 'bretterwand',
    vertexPars: 'varying vec3 vO;',
    vertex: 'vO = position;',
    pars: 'varying vec3 vO;',
    surface: /* glsl */ `float u = (vO.x + vO.z) / .16, id = fract(sin(floor(u) * 91.7) * 4375.5); vec4 n = texture2D(uNoise, vec2(u * .5 + id, vO.y * .12)), f = texture2D(uNoise, vec2(u * 2.3, vO.y * .8));
      float px = fwidth(u); col *= .74 + .22 * id + .4 * (n.r - .3) + .15 * f.g; float groove = smoothstep(.12, .03, abs(fract(u) - .5)) * (1. - smoothstep(.15, .5, px)); col *= 1. - .4 * groove; col *= mix(.72, 1., smoothstep(-.2, .8, vO.y)); bump = -groove * .012 * (1. - smoothstep(.1, .3, px));`,
  });

/**
 * Rotes Holzhaus mit weißen Ecken und Fenstern, Tür in der Giebelwand (+z), davor eine kleine Veranda. Ursprung in der Mitte am Boden.
 *   size: [Breite, Tiefe], wall: Höhe der Wände, lit 0..1: Licht in den Fenstern, chimney: [x, z] des Schornsteins, logs: Brennholz an der Seite
 * `smoke` ist der Punkt über dem Schornstein, gerechnet am Haus.
 */
export function createCottage(
  shared,
  { size: [w, d] = [5, 6], wall = 2.4, red = '#8c2a1e', roof = '#3a3634', lit = 0.4, chimney = [0.7, -0.8], logs = true, porch = 1.5, sauna=false } = {}, // prettier-ignore
) {
  const b = new Batch(),
    white = '#f3efe4',
    rise = w * 0.42,
    slope = Math.atan2(rise, w / 2),
    base = 0.35,
    top = base + wall;
  const gable = new THREE.Shape([
    [-w / 2, 0],
    [w / 2, 0],
    [w / 2, wall],
    [0, wall + rise],
    [-w / 2, wall],
  ].map((q) => new THREE.Vector2(...q))); // prettier-ignore
  b.box('stone', w + 0.05, base, d + 0.05, 0, base / 2, 0, '#7d7a74');
  b.add('wall', new THREE.ExtrudeGeometry(gable, { depth: d, bevelEnabled: false }), 0, base, -d / 2);
  // Dach mit Überstand, vorn über die Veranda gezogen
  const long = Math.hypot(w / 2, rise) + 0.5,
    deep = d + 0.7 + porch;
  for (const s of [-1, 1]) {
    const mid = long / 2 - 0.03;
    b.box('roof', long, 0.1, deep, s * Math.cos(slope) * mid, top + rise - Math.sin(slope) * mid + 0.09, porch / 2, roof, { rz: -s * slope }); // prettier-ignore
    for (const z of [porch / 2 - deep / 2, porch / 2 + deep / 2]) b.box('trim', long, 0.18, 0.05, s * Math.cos(slope) * mid, top + rise - Math.sin(slope) * mid + 0.03, z, white, { rz: -s * slope }); // prettier-ignore
    for (const z of [-d / 2, d / 2]) b.box('trim', 0.16, wall, 0.16, (s * w) / 2, base + wall / 2, z, white);
  }
  const window = (x, y, z, W, H, turn) => {
    const at = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
    b.at = at;
    b.box('trim', W + 0.24, H + 0.24, 0.05, 0, 0, 0.02, white);
    roomBox(b, y > base + wall ? 'attic' : 'glass', W, H, 0.03, 0, 0, 0.04);
    b.box('trim', 0.05, H, 0.03, 0, 0, 0.055, white);
    b.box('trim', W, 0.05, 0.03, 0, H * 0.12, 0.055, white);
    b.at = new THREE.Matrix4();
  };
  for (const s of [-1, 1]) for (const z of d > 5 ? [-d / 4, d / 4] : [0]) window((s * w) / 2, base + wall * 0.58, z, 0.9, 1, (s * Math.PI) / 2); // prettier-ignore
  window(w * 0.26, base + wall * 0.58, d / 2, 0.7, 0.9, 0);
  if (w > 5.5) window(-w * 0.34, base + wall * 0.58, d / 2, 0.7, 0.9, 0);
  window(0, base + wall + rise * 0.4, d / 2, 0.45, 0.45, 0);
  // Tür steht offen, dahinter ist es dunkel
  const D = -w * 0.12;
  b.box('trim', 1.16, 2.12, 0.05, D, base + 1.06, d / 2 + 0.01, white);
  b.box('dark', 0.92, 2, 0.03, D, base + 1, d / 2 + 0.03, '#1a1009');
  b.box('trim', 0.06, 1.96, 0.88, D - 0.48, base + 1, d / 2 + 0.48, '#e8e2d2', { ry: 0.12 });
  // Veranda
  b.box('wood', w, 0.09, porch, 0, base - 0.05, d / 2 + porch / 2, '#a37c50');
  b.box('wood', 1.3, 0.14, 0.4, D, 0.12, d / 2 + porch + 0.2, '#8f6b44');
  for (const s of [-1, 1]) {
    b.box('trim', 0.12, wall, 0.12, s * (w / 2 - 0.1), base + wall / 2, d / 2 + porch - 0.12, white);
    b.box('wood', 1.1, 0.06, 0.34, s * w * 0.32, base + 0.42, d / 2 + 0.3, '#b08a5c');
  }
  b.box('stone', 0.6, 1.5, 0.6, chimney[0], top + rise + 0.2, chimney[1], '#8a5a48');
  b.box('stone', 0.72, 0.12, 0.72, chimney[0], top + rise + 0.95, chimney[1], '#5e4a42');
  if (logs)
    for (let i = 0; i < 70; i++) {
      const row = Math.floor(i / 14);
      b.add('wood', new THREE.CylinderGeometry(0.08, 0.08, 0.42, 7).rotateZ(Math.PI / 2), w / 2 + 0.32, base - 0.2 + row * 0.15, -d * 0.4 + (i % 14) * 0.17 + (row % 2) * 0.08, i % 3 ? '#d8b88a' : '#c09a6a'); // prettier-ignore
    }
  const plain = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o }),
    object = b.build({
      wall: siding(shared, red),
      stone: plain({ roughness: 0.95 }),
      roof: plain({ roughness: 0.85 }),
      trim: plain({ roughness: 0.7 }),
      wood: plain({ roughness: 0.8 }),
      dark: plain({ roughness: 1 }),
      glass: roomMaterial(shared, sauna ? 'sauna' : 'cabin', lit, 1),
      attic: roomMaterial(shared, 'attic', lit, 0),
    });
  return { object, smoke: new THREE.Vector3(chimney[0], top + rise + 1.1, chimney[1]), door: [D, d / 2] };
}

/** Badesteg auf Pfählen von [x0, z0] nach [x1, z1], am Ende eine Leiter. `y`: Oberkante, `water`: Höhe des Wassers. */
export function createJetty([x0, z0], [x1, z1], { y, water, wide = 1.6, wood = '#9c8160' }) {
  const b = new Batch(),
    long = Math.hypot(x1 - x0, z1 - z0);
  b.at = new THREE.Matrix4().makeRotationY(Math.atan2(x1 - x0, z1 - z0)).setPosition(x0, 0, z0);
  for (let z = 0.08, i = 0; z < long; z += 0.17, i++) b.box('w', wide + 0.04 * Math.sin(i * 7), 0.045, 0.15, 0, y - 0.022, z, i % 3 ? wood : '#87704f'); // prettier-ignore
  for (const s of [-1, 1]) {
    b.box('w', 0.09, 0.16, long, s * (wide / 2 - 0.12), y - 0.12, long / 2, '#7a6446');
    for (let z = 1.4; z < long + 0.1; z += 2.4) b.add('w', new THREE.CylinderGeometry(0.09, 0.1, y - water + 2, 9), s * (wide / 2 + 0.02), (y + water) / 2 - 0.8, z, '#6b5a42'); // prettier-ignore
    b.add('iron', new THREE.CylinderGeometry(0.02, 0.02, y - water + 1.4, 8), s * 0.24, (y + water) / 2 + 0.3, long + 0.06, '#c8ccd0'); // prettier-ignore
  }
  for (let i = 0; i < 4; i++) b.box('iron', 0.48, 0.03, 0.05, 0, y - 0.1 - i * 0.27, long + 0.06, '#c8ccd0');
  return b.build({
    w: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
    iron: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.6 }),
  });
}
