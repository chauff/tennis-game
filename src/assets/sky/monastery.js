import { roomBox, roomMaterial } from '../interiors.js';
import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { rng } from '../../core/noise.js';
import { Batch } from '../street/batch.js';

const TILE = '#a4532f',
  WALLS = ['#d9c9a8', '#c9b28c', '#e2d6bd', '#b89c78', '#d2b48c'];

/** Walmdach: `w` × `d` Meter Grundfläche mit Überstand, First `h` Meter hoch entlang der längeren Seite. */
export function hipRoof(w, d, h) {
  const long = w > d,
    k = Math.abs(w - d) / 2,
    [a, c] = [w / 2, d / 2],
    r0 = long ? [-k, h, 0] : [0, h, -k],
    r1 = long ? [k, h, 0] : [0, h, k],
    A = [-a, 0, c],
    B = [a, 0, c],
    C = [a, 0, -c],
    D = [-a, 0, -c],
    tris = long
      ? [A, B, r1, A, r1, r0, C, D, r0, C, r0, r1, B, C, r1, D, A, r0]
      : [B, C, r0, B, r0, r1, D, A, r1, D, r1, r0, A, B, r1, C, D, r0],
    g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return g;
}

const at = (x, y, z, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);

/** Ein Haus aus Bruchstein und Putz, das bis in den Fels hinunterreicht. `balcony`: Holzerker auf der Seite +z. */
function house(
  b,
  frame,
  r,
  { x, z, w, d, h, turn = 0, y = 0, deep = 9, wall, balcony, floors = Math.max(1, Math.round(h / 3.1)) },
) {
  b.at.copy(frame).multiply(at(x, y, z, turn));
  const color = wall ?? WALLS[(r() * WALLS.length) | 0];
  b.box('stone', w, h + deep, d, 0, (h - deep) / 2, 0, color);
  b.box('white', w + 0.35, 0.22, d + 0.35, 0, h + 0.05, 0, '#c9b896');
  b.add('tiles', hipRoof(w + 1.1, d + 1.1, Math.min(w, d) * 0.27), 0, h + 0.14, 0, TILE);
  for (const [len, off, dir] of [
    [w, d / 2, 0],
    [w, d / 2, Math.PI],
    [d, w / 2, Math.PI / 2],
    [d, w / 2, -Math.PI / 2],
  ]) {
    // prettier-ignore
    const n = Math.max(1, Math.round(len / 2.7));
    b.at.copy(frame).multiply(at(x, y, z, turn + dir));
    for (let f = 0; f < floors; f++)
      for (let i = 0; i < n; i++) {
        if (r() < 0.16) continue;
        const u = (i - (n - 1) / 2) * (len / n),
          v = 1.5 + f * (h / floors);
        b.box('white', 1.02, 1.62, 0.1, u, v, off + 0.02, '#eadfc6');
        roomBox(b, r() < 0.55 ? 'lit' : 'dark', 0.72, 1.3, 0.1, u, v, off + 0.05);
        b.box('wood', 0.08, 1.3, 0.12, u, v, off + 0.06, '#5b3a22');
      }
    if (balcony && !dir) {
      const wide = Math.min(len * 0.62, 7),
        v = h - 3;
      b.box('wood', wide, 0.2, 1.7, 0, v, off + 0.85, '#6b4427');
      b.box('wood', wide, 0.9, 0.08, 0, v + 0.55, off + 1.66, '#7a4e2c');
      for (let i = 0; i <= 4; i++) {
        b.box('wood', 0.14, 2.7, 0.14, (i / 4 - 0.5) * (wide - 0.2), v + 1.3, off + 1.62, '#5b3a22');
        b.box('wood', 0.14, 0.14, 1.9, (i / 4 - 0.5) * (wide - 0.2), v - 0.7, off + 0.75, '#5b3a22', { rx: -0.75 });
      }
      b.box('tiles', wide + 0.5, 0.14, 2.2, 0, v + 2.75, off + 0.9, TILE, { rx: 0.2 });
    }
  }
}

/** Byzantinische Kirche: Ziegelbänder, achteckiger Tambour, Ziegelkuppel mit Kreuz, runde Apsiden. */
function church(b, frame, { x, z, turn, s = 1 }) {
  const M = at(x, 0, z, turn).scale(new THREE.Vector3(s, s, s));
  b.at.copy(frame).multiply(M);
  const wall = '#c98f62';
  b.box('stone', 7.4, 14, 10, 0, -1.4, 0, wall);
  for (const y of [1.4, 3, 4.6]) b.box('white', 7.52, 0.16, 10.12, 0, y, 0, '#8f4a30');
  b.add('tiles', hipRoof(8.6, 11.2, 1.9), 0, 5.6, 0, TILE);
  for (const [px, pz, r, y, h] of [
    [0, 0.6, 2.35, 5.4, 3.4],
    [-2.4, -3, 1.05, 5.6, 1.9],
    [2.4, -3, 1.05, 5.6, 1.9],
    [-2.4, 4, 1.05, 5.6, 1.9],
    [2.4, 4, 1.05, 5.6, 1.9],
  ]) {
    // prettier-ignore
    b.add('stone', new THREE.CylinderGeometry(r, r, h, 8), px, y + h / 2, pz, wall);
    b.add('white', new THREE.CylinderGeometry(r * 1.07, r * 1.07, 0.16, 8), px, y + h, pz, '#8f4a30');
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * Math.PI * 2 + Math.PI / 8;
      roomBox(b,'chapel', r * 0.3, h * 0.5, 0.1, px + Math.sin(t) * r * 0.93, y + h * 0.55, pz + Math.cos(t) * r * 0.93, { ry: t }); // prettier-ignore
    }
    b.add('tiles', new THREE.SphereGeometry(r * 1.13, 16, 8, 0, 6.3, 0, 1.57).scale(1, 0.78, 1), px, y + h + 0.05, pz, TILE); // prettier-ignore
    b.box('gold', 0.09, 1.2 * (r > 2 ? 1.3 : 0.7), 0.09, px, y + h + r * 0.88 + 0.5, pz, '#d9b04a');
    b.box('gold', 0.6 * (r > 2 ? 1.2 : 0.7), 0.09, 0.09, px, y + h + r * 0.88 + 0.75, pz, '#d9b04a');
  }
  for (const ax of [-2.3, 0, 2.3]) {
    b.add('stone', new THREE.CylinderGeometry(1.15, 1.15, 9, 14), ax, 0, -5, wall);
    b.add('tiles', new THREE.ConeGeometry(1.35, 0.9, 14), ax, 4.9, -5, TILE);
  }
}

/** Glockenturm mit offenem Geschoss. */
function belfry(b, frame, { x, z, h = 11 }) {
  b.at.copy(frame).multiply(at(x, 0, z, 0.2));
  b.box('stone', 2.7, h + 8, 2.7, 0, (h - 8) / 2, 0, '#cdb48e');
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('stone', 0.6, 2.5, 0.6, i * 1.05, h + 1.25, j * 1.05, '#cdb48e'); // prettier-ignore
  b.box('white', 3, 0.3, 3, 0, h, 0, '#b89c78');
  b.box('white', 3, 0.3, 3, 0, h + 2.6, 0, '#b89c78');
  b.add('gold', new THREE.CylinderGeometry(0.28, 0.5, 0.75, 14), 0, h + 1.7, 0, '#a87f3a');
  b.add('tiles', new THREE.ConeGeometry(2.35, 1.7, 4).rotateY(Math.PI / 4), 0, h + 3.6, 0, TILE);
}

/** Seilwinde: ein Holzhaus, das über den Abgrund ragt, darunter das Netz, in dem man früher heraufkam. */
function hoist(b, frame, { x, z, turn }) {
  b.at.copy(frame).multiply(at(x, 0, z, turn));
  b.box('stone', 3.2, 12, 3.4, 0, -2.6, 0, '#b89c78');
  b.box('wood', 3, 2.6, 3, 0, 2.2, 2.4, '#7a4e2c');
  b.add('tiles', hipRoof(4, 6.6, 1.2), 0, 3.6, 0.9, TILE);
  b.box('wood', 0.07, 26, 0.07, 0, -11, 3.4, '#8a734c');
  b.add('wood', new THREE.SphereGeometry(0.95, 10, 8).scale(1, 1.2, 1), 0, -24.6, 3.4, '#6d5a3a');
}

/**
 * Klöster auf den Felsen. `list`: { at: [x, y, z], turn, size, seed, church, tower, hoist }, `y` ist die Höhe des Bodens dort.
 * `lit`: so hell leuchten die Fenster.
 */
export function createMonasteries(shared, list, { lit = 0 } = {}) {
  const b = new Batch();
  for (const {
    at: [x, y, z],
    turn = 0,
    size = 10,
    seed = 1,
    small,
  } of list) {
    // prettier-ignore
    const r = rng(seed),
      frame = at(x, y, z, turn),
      R = size;
    // Rand: Häuser im Halbkreis, ihre Mauern setzen den Fels nach oben fort
    const n = small ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2 + 0.25,
        w = (small ? 0.72 : 0.6) * R * (0.85 + r() * 0.35),
        d = R * (small ? 0.48 : 0.4);
      house(b, frame, r, { x: Math.sin(t) * R * 0.62, z: Math.cos(t) * R * 0.62, w, d, h: 4.6 + r() * (small ? 2 : 5), turn: t, balcony: i % 2 === 0, y: r() * 0.8 - 0.4 }); // prettier-ignore
    }
    church(b, frame, { x: R * 0.02, z: R * 0.02, turn: 0.3, s: small ? 0.8 : 1.2 });
    belfry(b, frame, { x: R * 0.42, z: R * 0.18, h: small ? 8 : 12 });
    if (!small) hoist(b, frame, { x: -R * 0.55, z: R * 0.62, turn: -0.5 });
  }
  const m = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o });
  return b.build(
    {
      stone: surfaceMaterial(shared, {
        vertexColors: true,
        roughness: 0.94,
        key: 'monastery',
        surface: /* glsl */ `
          vec3 an = abs(vWNor); vec2 q = vec2(an.x > an.z ? vWPos.z : vWPos.x, vWPos.y); vec4 n = texture2D(uNoise, q * .06), f = texture2D(uNoise, q * .5), run = texture2D(uNoise, vec2(q.x * .3, q.y * .03));
          vec2 c = vec2(q.x / .7 + floor(q.y / .38) * .37, q.y / .38), k = fract(c); float id = fract(sin(dot(floor(c), vec2(12.98, 78.2))) * 43758.5), near = smoothstep(.2, .05, fwidth(q.y));
          float raw = smoothstep(.42, .56, n.g); col *= .82 + .3 * n.r; col = mix(col, col * (.66 + .42 * id) * vec3(.94, .92, .88), raw * near); col *= 1. - .35 * smoothstep(.52, .7, run.g); col *= .9 + .2 * f.r;
          bump = raw * near * (smoothstep(0., .14, min(min(k.x, 1. - k.x) * 1.8, min(k.y, 1. - k.y))) * .03) + f.r * .01;`,
      }),
      tiles: surfaceMaterial(shared, {
        vertexColors: true,
        roughness: 0.88,
        key: 'monastery-tiles',
        surface: /* glsl */ `
          vec2 q = vec2(abs(vWNor.x) > abs(vWNor.z) ? vWPos.z : vWPos.x, vWPos.y); vec2 c = vec2(q.x / .3, q.y / .17), b = fract(c); float id = fract(sin(dot(floor(c), vec2(12.98, 78.2))) * 43758.5), near = smoothstep(.16, .04, fwidth(q.x));
          vec4 n = texture2D(uNoise, vWPos.xz * .07); col *= .72 + .5 * n.r; col = mix(col, col * (.7 + .55 * id) * (.75 + .3 * sin(b.x * 3.14)), near); col = mix(col, vec3(.2, .19, .12), smoothstep(.56, .7, n.g) * .5);`,
      }),
      white: m(),
      wood: m({ roughness: 0.8 }),
      gold: m({ roughness: 0.3, metalness: 0.8 }),
      dark: roomMaterial(shared, 'monastery', lit, 0),
      lit: roomMaterial(shared, 'monastery', lit, 1),
      chapel: roomMaterial(shared, 'chapel', lit, 0.65),
    },
    { shadow: false },
  );
}
