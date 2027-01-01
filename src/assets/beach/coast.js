import { roomMaterial, roomBox } from '../interiors.js';
import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { Batch } from '../street/batch.js';

/** Fahnenmast mit wehender Fahne. `paint(ctx, w, h)` malt das Tuch, Standard ist der Dannebrog. Der Wind weht nach +x. */
export function createFlag(
  shared,
  {
    height = 6.5,
    width = 2.3,
    wind = 1,
    paint = (g, w, h) => {
      g.fillStyle = '#c1122f';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#f5f3ee';
      g.fillRect(w * 0.324, 0, w * 0.108, h);
      g.fillRect(0, h * 0.429, w, h * 0.143);
    },
  } = {},
) {
  const g = new THREE.Group(),
    white = new THREE.MeshStandardMaterial({ color: '#eceae4', roughness: 0.5 }),
    pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.055, height, 12), white);
  pole.position.y = height / 2;
  pole.castShadow = true;
  g.add(pole);
  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 14, 10),
    new THREE.MeshStandardMaterial({ color: '#c9a03c', roughness: 0.3, metalness: 0.7 }),
  );
  knob.position.y = height + 0.05;
  g.add(knob);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 194;
  paint(c.getContext('2d'), 256, 194);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const h = width * 0.757,
    cloth = new THREE.PlaneGeometry(width, h, 28, 8).translate(width / 2, 0, 0);
  const m = new THREE.Mesh(
    cloth,
    surfaceMaterial(shared, {
      map,
      side: THREE.DoubleSide,
      roughness: 0.85,
      key: 'flag',
      vertexPars: 'varying float vW;',
      pars: 'varying float vW;',
      vertex: `{ float k = position.x / ${width.toFixed(2)}, q = position.x * 3.4 - uTime * ${(5 + 4 * wind).toFixed(1)} + position.y * .8; vW = cos(q) * k; transformed.z += sin(q) * .17 * k; transformed.y -= k * k * ${(0.5 / (0.6 + wind)).toFixed(2)}; transformed.x -= k * .06 * (1. + cos(q * 2.)); }`,
      surface: 'col *= .86 + .22 * vW;',
    }),
  );
  m.position.set(0.04, height - h / 2 - 0.12, 0);
  m.castShadow = true;
  g.add(m);
  return g;
}

/** Hoher runder Leuchtturm aus grauem Backstein mit Laterne. */
export function createLighthouse(shared, { night = 0, height = 46, color = '#9a9287' } = {}) {
  const b = new Batch(),
    h = height;
  b.add('wall', new THREE.CylinderGeometry(2.6, 4.4, h * 0.86, 28), 0, h * 0.43, 0, color);
  b.add('wall', new THREE.CylinderGeometry(3.6, 2.7, 1.2, 28), 0, h * 0.875, 0, '#7d766c');
  b.add('dark', new THREE.CylinderGeometry(3.7, 3.7, 0.25, 28), 0, h * 0.895, 0, '#2c2d2f');
  b.add('light', new THREE.CylinderGeometry(1.7, 1.7, 3, 18), 0, h * 0.93, 0, '#fff0c4');
  for (let i = 0; i < 10; i++) {
    const a = i * 0.6283;
    b.box('dark', 0.12, 3, 0.12, Math.cos(a) * 1.75, h * 0.93, Math.sin(a) * 1.75, '#2c2d2f');
  }
  b.add('dark', new THREE.ConeGeometry(2.2, 2, 18), 0, h * 0.985, 0, '#3b4a48');
  for (let i = 0; i < 6; i++) roomBox(b, 'stairs', 0.7, 1.3, 0.22, 0, 5 + i * 5.6, 4.2 - i * 0.255);
  b.box('wall', 15, 5, 9, 11, 2.5, 3, '#e8d9a8');
  for (const x of [6, 9, 13, 16])
    for (const s of [-1, 1]) {
      b.box('dark', 1.45, 2, 0.1, x, 2.65, 3 + s * 4.5, '#ece4d4');
      roomBox(b, 'house', 1.23, 1.78, 0.08, x, 2.65, 3 + s * 4.56);
    }
  b.add(
    'dark',
    new THREE.CylinderGeometry(0.1, 5.6, 3.6, 4, 1).rotateY(Math.PI / 4).scale(1.9, 1, 1.15),
    11,
    6.8,
    3,
    '#a5482f',
  );
  const m = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...o });
  return b.build(
    {
      stairs: roomMaterial(shared, 'stair', night, 0.23),
      house: roomMaterial(shared, 'cabin', night),
      wall: m(),
      dark: m(),
      light: m({ emissive: '#ffe2a0', emissiveIntensity: 0.5, roughness: 0.2 }),
    },
    { shadow: false },
  );
}

/** Frachtschiff für den Horizont, etwa 160 m lang, fährt nach +x. */
export function createCargoShip({ hull = '#7c2f2a', deck = '#d9d5ca' } = {}) {
  const b = new Batch(),
    s = new THREE.Shape(
      [
        [-80, 0],
        [70, 0],
        [84, 13],
        [-80, 11],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    );
  b.add('m', new THREE.ExtrudeGeometry(s, { depth: 22, bevelEnabled: false }), 0, 0, -11, hull);
  b.box('m', 14, 22, 20, -66, 21, 0, deck);
  b.box('m', 5, 8, 6, -72, 35, 0, '#2c3e55');
  ['#a8482f', '#3d6a86', '#c28a35', '#5d7a55', '#8a8f94', '#a8482f', '#3d6a86'].forEach((c, i) =>
    b.box('m', 15.4, 8 + (i % 3) * 3, 19, -46 + i * 16.6, 15 + (i % 3) * 1.5, 0, c),
  );
  return b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }) }, { shadow: false });
}
