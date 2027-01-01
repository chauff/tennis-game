import { roomBox, roomMaterial, roomPane } from '../../assets/interiors.js';
import * as THREE from 'three';
import { Batch } from '../../assets/street/batch.js';
import { surfaceMaterial } from '../../core/materials.js';

/** Ockerfarbene Villa mit Loggia, grünen Läden und Ziegeldach, Front nach -z. Steht hinter der Kamera und ist beim freien Umsehen zu sehen. */
export function createVilla(shared, { w = 24, d = 12, floors = 2, wall = '#e3b566', lit = 0 } = {}) {
  const b = new Batch(),
    H = 4.1,
    h = H * floors,
    white = '#f5efe0',
    n = 7,
    step = w / n,
    f = -d / 2;
  b.box('wall', w, h, d, 0, h / 2, 0, wall);
  b.box('white', w + 0.3, 0.7, d + 0.3, 0, 0.35, 0, '#d8ccb4');
  for (const [y, k] of [
    [H, 0.3],
    [h - 0.15, 0.7],
  ])
    b.box('white', w + k, 0.28, d + k, 0, y, 0, white);
  for (const s of [-1, 1])
    for (const z of [-1, 1]) b.box('white', 0.5, h, 0.5, s * (w / 2 - 0.15), h / 2, z * (d / 2 - 0.15), white);
  const roof = new THREE.BufferGeometry(),
    X = w / 2 + 0.8,
    Z = d / 2 + 0.8,
    R = w / 2 - d / 2,
    y1 = h + 3.1;
  roof.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        [-X, h, -Z],
        [X, h, -Z],
        [R, y1, 0],
        [-X, h, -Z],
        [R, y1, 0],
        [-R, y1, 0],
        [X, h, Z],
        [-X, h, Z],
        [-R, y1, 0],
        [X, h, Z],
        [-R, y1, 0],
        [R, y1, 0],
        [X, h, -Z],
        [X, h, Z],
        [R, y1, 0],
        [-X, h, Z],
        [-X, h, -Z],
        [-R, y1, 0],
      ].flat(),
      3,
    ),
  );
  {
    const p = roof.attributes.position.array;
    for (let i = 0; i < p.length; i += 9)
      for (let k = 0; k < 3; k++) {
        const t = p[i + 3 + k];
        p[i + 3 + k] = p[i + 6 + k];
        p[i + 6 + k] = t;
      }
  }
  roof.computeVertexNormals();
  b.add('tiles', roof, 0, 0, 0, '#b0603c');
  for (let j = 0; j < floors; j++)
    for (let i = 0; i < n; i++)
      for (const side of [1, -1]) {
        const x = (i - (n - 1) / 2) * step,
          y = j * H,
          z = side * f,
          o = -side,
          arch = side > 0 && !j && i > 0 && i < n - 1,
          W = arch ? 2 : 1.2,
          T = arch ? 2.5 : 2.1,
          y0 = arch ? 0.35 : 1.1;
        b.box('white', W + 0.4, T + 0.3, 0.12, x, y + y0 + T / 2, z + o * -0.0 - side * 0.04, white);
        if (arch) {
          const archShape = new THREE.Shape();
          archShape.moveTo(-W / 2, 0);
          archShape.lineTo(W / 2, 0);
          archShape.absarc(0, T, W / 2, 0, Math.PI, false);
          archShape.closePath();
          b.add(
            'white',
            new THREE.CylinderGeometry(W / 2 + 0.2, W / 2 + 0.2, 0.12, 24).rotateX(Math.PI / 2),
            x,
            y + y0 + T,
            z - side * 0.04,
            white,
          );
          roomPane(b, 'salon', new THREE.ShapeGeometry(archShape), x, y + y0, z - side * 0.14, { ry: Math.PI });
          b.box('wood', W, 0.055, 0.05, x, y + y0 + T, z - side * 0.16, white);
        } else {
          roomBox(b, 'glass', W, T, 0.1, x, y + y0 + T / 2, z - side * 0.08);
          for (const s of [-1, 1])
            b.box('wood', 0.62, T, 0.07, x + s * (W / 2 + 0.36), y + y0 + T / 2, z - side * 0.1, '#2f5a41');
          b.box('white', W + 0.7, 0.12, 0.3, x, y + y0 - 0.1, z - side * 0.1, white);
        }
      }
  const m = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o });
  return b.build({
    wall: surfaceMaterial(shared, {
      vertexColors: true,
      roughness: 0.92,
      key: 'villa',
      surface:
        'vec4 n = texture2D(uNoise, vWPos.xy * .08 + vWPos.z * .05), s = texture2D(uNoise, vec2((vWPos.x + vWPos.z) * .5, vWPos.y * .04)); col *= .86 + .26 * n.r; col = mix(col, col * vec3(.8, .72, .62), smoothstep(.5, .8, s.g) * .4);',
    }),
    white: m(),
    wood: m({ roughness: 0.5 }),
    salon: roomMaterial(shared, 'gallery', lit, 1),
    glass: roomMaterial(shared, 'home', lit),
    tiles: surfaceMaterial(shared, {
      vertexColors: true,
      roughness: 0.9,
      key: 'tiles',
      surface:
        'vec2 q = vec2(abs(vWNor.x) > abs(vWNor.z) ? vWPos.z : vWPos.x, vWPos.y); vec2 c = vec2(q.x / .24, q.y / .16), b = fract(c); float id = fract(sin(dot(floor(c), vec2(12.98, 78.2))) * 43758.5); col *= .68 + .5 * id * .6 + .25 * sin(b.x * 3.14); col *= .75 + .25 * smoothstep(0., .25, b.y);',
    }),
  });
}
