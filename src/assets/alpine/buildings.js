import { roomBox, roomMaterial, roomPane } from '../interiors.js';
import * as THREE from 'three';
import { canvasTexture, surfaceMaterial } from '../../core/materials.js';
import { rng } from '../../core/noise.js';
import { Batch } from '../street/batch.js';
import { Flowers } from '../street/props.js';

/**
 * Bausteine für Gebäude in den Alpen: kleine Wegkapelle und Almhütte. Beide Giebel zeigen nach +z, der Nullpunkt liegt vorn in der Mitte.
 * Mit `snowy: false` ist Sommer: Schindeldach statt Schneedecke, keine Wehen, Geranien an der Hütte.
 */

const SNOW = '#e6edf6',
  SNOW_EDGE = { bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.12, bevelSegments: 4, curveSegments: 10 };

const extrude = (shape, depth, opt) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, ...opt });
const polygon = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

/** Satteldach mit Holzschalung und dicker Schneedecke. w: Breite des Hauses, d: Tiefe, over: Dachüberstand, thick: Schneehöhe. */
function gableRoof(b, { w, d, eave, ridge, over, front = over, thick, wood, snowy }) {
  const H = w / 2,
    k = (ridge - eave) / H,
    X = H + over,
    y0 = eave - over * k,
    len = d + front * 2;
  b.add(
    'wood',
    extrude(
      polygon([
        [-X, y0],
        [0, ridge],
        [X, y0],
        [X, y0 + 0.2],
        [0, ridge + 0.22],
        [-X, y0 + 0.2],
      ]),
      len,
    ),
    0,
    0,
    -d - front,
    wood,
  );
  if (!snowy) {
    // Schindeln in Reihen, jede liegt ein Stück über der darunter
    const slope = Math.atan(k),
      long = X / Math.cos(slope),
      rows = Math.ceil(long / 0.32);
    for (const side of [-1, 1])
      for (let i = 0; i < rows; i++) {
        const u = (i + 0.5) / rows;
        b.box('shingle', long / rows + 0.09, 0.05, len, side * X * u, ridge + 0.25 - k * X * u, -d / 2, i % 2 ? '#7d7466' : '#8a8171', { rz: -side * (slope - 0.09) }); // prettier-ignore
      }
    b.box('wood', 0.24, 0.1, len + 0.06, 0, ridge + 0.3, -d / 2, wood);
    return;
  }
  const s = new THREE.Shape(),
    t = thick;
  s.moveTo(-X - 0.02, y0 + 0.24);
  s.lineTo(0, ridge + 0.25);
  s.lineTo(X + 0.02, y0 + 0.24);
  s.quadraticCurveTo(X + 0.1, y0 + t * 0.8, X - 0.22, y0 + 0.3 + t + 0.1 * k);
  s.quadraticCurveTo(0.4, ridge + t + 0.12, 0, ridge + t + 0.2);
  s.quadraticCurveTo(-0.4, ridge + t + 0.12, -X + 0.22, y0 + 0.3 + t + 0.1 * k);
  s.quadraticCurveTo(-X - 0.1, y0 + t * 0.8, -X - 0.02, y0 + 0.24);
  b.add('snow', extrude(s, len - 0.16, SNOW_EDGE), 0, 0, -d - front + 0.08, SNOW);
}

/** Farbig gefasstes Giebelbild: eine Figur im Strahlenkranz zwischen zwei Knienden, gemalt wie alte Lüftlmalerei. */
const fresco = () =>
  canvasTexture(512, 256, (c, r, w, h) => {
    c.fillStyle = '#4a2d1c';
    c.fillRect(0, 0, w, h);
    const sky = c.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.6, w * 0.42);
    sky.addColorStop(0, '#f3cf74');
    sky.addColorStop(0.3, '#c98a3c');
    sky.addColorStop(0.65, '#7a5634');
    sky.addColorStop(1, '#4a2d1c');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,226,150,.5)';
    c.lineWidth = 3;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.283;
      c.beginPath();
      c.moveTo(w / 2 + Math.cos(a) * 40, h * 0.5 + Math.sin(a) * 52);
      c.lineTo(w / 2 + Math.cos(a) * 74, h * 0.5 + Math.sin(a) * 92);
      c.stroke();
    }
    const figure = (x, y, s, robe, coat) => {
      const cloak = (color, top, wide, foot) => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(x - top * s, y - 20 * s);
        c.quadraticCurveTo(x - wide * s, y + 10 * s, x - foot * s, y + 78 * s);
        c.lineTo(x + foot * s, y + 78 * s);
        c.quadraticCurveTo(x + wide * s, y + 10 * s, x + top * s, y - 20 * s);
        c.closePath();
        c.fill();
      };
      c.strokeStyle = '#f3d37a';
      c.lineWidth = 3 * s;
      c.beginPath();
      c.arc(x, y - 34 * s, 17 * s, 0, 7);
      c.stroke();
      cloak(coat, 12, 30, 34);
      cloak(robe, 5, 11, 15);
      c.fillStyle = coat;
      c.beginPath();
      c.ellipse(x, y - 30 * s, 12 * s, 15 * s, 0, 0, 7);
      c.fill();
      c.fillStyle = '#c99a72';
      c.beginPath();
      c.ellipse(x, y - 30 * s, 7 * s, 10 * s, 0, 0, 7);
      c.fill();
      c.beginPath();
      c.ellipse(x, y + 8 * s, 8 * s, 5 * s, 0, 0, 7);
      c.fill();
    };
    figure(w / 2, h * 0.52, 1.15, '#a33a2c', '#2f4f7d');
    figure(w * 0.27, h * 0.76, 0.72, '#d8c9a4', '#7d3527');
    figure(w * 0.73, h * 0.76, 0.72, '#d8c9a4', '#3f5a3a');
    for (let i = 0; i < 900; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? '30,16,8' : '235,205,150'},${r() * 0.12})`;
      c.fillRect(r() * w, r() * h, 2 + r() * 8, 1 + r() * 3);
    }
  });

function materials(shared, snowy) {
  const plain = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const own = (key, surface, o = {}) =>
    surfaceMaterial(shared, {
      vertexColors: true,
      roughness: 0.92,
      key: `alpine-${key}`,
      pars: 'varying vec3 vL; varying vec3 vLN;',
      vertexPars: 'varying vec3 vL; varying vec3 vLN;',
      vertex: 'vL = position; vLN = normal;',
      surface,
      ...o,
    });
  return {
    plaster: own(
      'plaster',
      'vec2 q = vec2(vL.x + vL.z, vL.y); vec4 n = texture2D(uNoise, q * .22), f = texture2D(uNoise, q * 1.3); col *= .84 + .2 * n.r + .1 * f.g; col = mix(col, col * vec3(.72, .7, .68), smoothstep(.7, .0, vL.y + (n.g - .5) * .6) * .6); bump = f.r * .006;',
    ),
    wood: own(
      'wood',
      'float side = step(.5, abs(vLN.y)); vec2 q = mix(vec2(vL.y * 5., (vL.x + vL.z) * .35), vec2(vL.x * 5., vL.z * .35), side); vec4 n = texture2D(uNoise, q * .5), f = texture2D(uNoise, q * 1.7); col *= .6 + .55 * n.r + .3 * f.g; bump = f.r * .006;',
    ),
    // Blockbohlen: runde Balken mit dunkler Fuge
    log: own(
      'log',
      'float q = vL.y / .24, k = fract(q); vec4 n = texture2D(uNoise, vec2((vL.x + vL.z) * .16, q * .4)); float id = fract(sin(floor(q) * 57.3) * 4375.5); col *= (.62 + .3 * id + .5 * n.r) * mix(.28, 1., smoothstep(.0, .16, min(k, 1. - k))); bump = sin(k * 3.1416) * .03 + n.g * .006;',
    ),
    stone: own(
      'stone',
      'vec2 q = vec2(vL.x + vL.z, vL.y) / vec2(.55, .3); q.x += floor(q.y) * .37; vec2 k = fract(q); float id = fract(sin(dot(floor(q), vec2(12.98, 78.2))) * 43758.5); vec4 n = texture2D(uNoise, q * .3); float e = min(min(k.x, 1. - k.x), min(k.y, 1. - k.y)) + (n.r - .5) * .1; col *= (.6 + .4 * id + .4 * n.g) * mix(.5, 1., smoothstep(.02, .12, e)); bump = smoothstep(.0, .16, e) * .03;',
    ),
    shingle: own(
      'shingle',
      'float w = .13, q = vL.z / w + floor(vL.x * 3.1) * .43, k = fract(q), id = fract(sin(floor(q) * 91.7 + floor(vL.x * 3.1) * 13.1) * 4375.5); vec4 n = texture2D(uNoise, vec2(vL.z, vL.x) * .4), f = texture2D(uNoise, vec2(vL.z * 6., vL.x)); col *= (.62 + .5 * id + .3 * n.r + .2 * f.g) * mix(.5, 1., smoothstep(.0, .12, min(k, 1. - k))); col = mix(col, vec3(.13, .15, .06), smoothstep(.58, .74, n.g) * .5); bump = (id * .01 + smoothstep(.0, .12, min(k, 1. - k)) * .012);',
    ),
    snow: plain({ roughness: 0.95 }),
    metal: plain({ roughness: 0.45, metalness: 0.6 }),
    cabin: roomMaterial(shared, 'cabin', snowy ? 0.67 : 0, 1),
    chapel: roomMaterial(shared, 'chapel', snowy ? 0.65 : 0.12, 0.65),
    lamp: snowy
      ? plain({ emissive: '#ff8a2a', emissiveIntensity: 1.1, roughness: 0.4 })
      : new THREE.MeshStandardMaterial({ color: '#1d2a33', roughness: 0.08, metalness: 0.2 }),
    paint: new THREE.MeshStandardMaterial({ map: fresco(), roughness: 0.95 }),
  };
}

const drift = (b, x, z, sx, sz, h) =>
  b.add('snow', new THREE.SphereGeometry(1, 26, 10, 0, 7, 0, 1.57).scale(sx, h, sz), x, -0.12, z, SNOW);

/** Kleine Wegkapelle: sandfarbener Putz, weiße Lisenen, bemalter Giebel, dunkler Dachreiter mit verschneiter Spitze und Kreuz. Rund 9 m hoch. */
export function createChapel(shared, { wall = '#d9b592', trim = '#efe9de', wood = '#38281e', snowy = true } = {}) {
  const b = new Batch(),
    w = 4.3,
    d = 5.4,
    H = w / 2,
    eave = 3,
    ridge = 5.05,
    gold = '#d9ad4c';
  b.add(
    'plaster',
    extrude(
      polygon([
        [-H, 0],
        [H, 0],
        [H, eave],
        [0, ridge],
        [-H, eave],
      ]),
      d,
    ),
    0,
    0,
    -d,
    wall,
  );
  // weiße Lisenen, Sockel und Türrahmen
  for (const s of [-1, 1]) {
    b.box('plaster', 0.42, eave, 0.1, s * (H - 0.21), eave / 2, 0.03, trim);
    b.box('plaster', 0.1, eave, 0.42, s * (H + 0.02), eave / 2, -0.2, trim);
    b.box('plaster', 0.2, 2.15, 0.12, s * 0.62, 1.08, 0.04, trim);
  }
  b.box('plaster', w + 0.12, 0.3, 0.14, 0, 0.15, 0.04, '#cfc7ba');
  const arch = (r, y) => {
    const a = new THREE.Shape();
    a.moveTo(-r, y);
    a.lineTo(r, y);
    a.absarc(0, y, r, 0, Math.PI);
    return a;
  };
  b.add('plaster', extrude(arch(0.72, 2.12), 0.12), 0, 0, -0.02, trim);
  roomPane(b, 'chapel', extrude(arch(0.46, 2.2), 0.05), 0, 0, 0.08);
  b.box('metal', 0.035, 0.46, 0.03, 0, 2.43, 0.15, '#1d1a18');
  b.box('wood', 1.04, 2.05, 0.1, 0, 1.03, 0.05, '#2a1c14');
  for (const x of [-0.26, 0.26]) b.box('wood', 0.4, 1.8, 0.04, x, 1.02, 0.11, '#3c281b');
  b.box('metal', 0.04, 0.16, 0.06, 0.07, 1.05, 0.15, gold);
  roomBox(b, 'chapel', 0.3, 0.42, 0.04, 1.28, 1.4, 0.02);
  for (const [q, e, x, y] of [
    [0.44, 0.06, 1.28, 1.64],
    [0.44, 0.06, 1.28, 1.16],
    [0.06, 0.5, 1.09, 1.4],
    [0.06, 0.5, 1.47, 1.4],
  ])
    b.box('plaster', q, e, 0.08, x, y, 0.03, trim);
  // Giebelbild auf Holz
  const g = new THREE.ShapeGeometry(
      polygon([
        [-H - 0.1, eave - 0.08],
        [H + 0.1, eave - 0.08],
        [0, ridge + 0.02],
      ]),
    ),
    P = g.attributes.position;
  for (let i = 0; i < P.count; i++) g.attributes.uv.setXY(i, P.getX(i) / (w + 0.2) + 0.5, (P.getY(i) - eave) / 2.2);
  b.add('paint', g, 0, 0, 0.075);
  b.box('wood', w + 0.3, 0.16, 0.22, 0, eave - 0.12, 0.08, wood);
  gableRoof(b, { w, d, eave, ridge, over: 0.55, front: 0.6, thick: 0.34, wood, snowy });
  // Dachreiter
  const tz = -1.05,
    ty = ridge + 0.1;
  b.box('wood', 1.12, 1.5, 1.12, 0, ty + 0.65, tz, wood);
  for (const [x, z, turn] of [
    [0, 0.58, 0],
    [0.58, 0, Math.PI / 2],
    [-0.58, 0, -Math.PI / 2],
  ]) {
    b.add('metal', extrude(arch(0.25, 0), 0.03), x, ty + 0.8, tz + z, '#0d0a09', { ry: turn });
    b.box('metal', 0.5, 0.34, 0.03, x + 0.015 * Math.sign(x), ty + 0.64, tz + z + (z ? 0.015 : 0), '#0d0a09', {
      ry: turn,
    });
  }
  const spire = [
    [0.98, 0],
    [0.72, 0.16],
    [0.44, 0.52],
    [0.25, 1.05],
    [0.12, 1.75],
    [0.05, 2.2],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  b.add(snowy ? 'snow' : 'shingle', new THREE.LatheGeometry(spire, 4, Math.PI / 4), 0, ty + 1.42, tz, snowy ? SNOW : '#6f6a60'); // prettier-ignore
  b.add('wood', new THREE.CylinderGeometry(0.94, 0.86, 0.1, 4, 1, false, Math.PI / 4), 0, ty + 1.38, tz, wood);
  b.add('metal', new THREE.CylinderGeometry(0.035, 0.05, 0.5, 8), 0, ty + 3.8, tz, '#2a211b');
  b.add('metal', new THREE.SphereGeometry(0.09, 12, 8), 0, ty + 4, tz, gold);
  b.box('metal', 0.045, 0.72, 0.045, 0, ty + 4.4, tz, '#2a211b');
  b.box('metal', 0.4, 0.045, 0.045, 0, ty + 4.5, tz, '#2a211b');
  if (snowy) {
    drift(b, -H - 0.3, -1.6, 1, 3, 0.75);
    drift(b, H + 0.4, -2, 1.2, 3.2, 0.9);
    drift(b, 1.9, 0.5, 1.1, 0.7, 0.42);
  }
  const object = b.build(materials(shared, snowy)),
    bell = new THREE.Group(),
    metal = new THREE.MeshStandardMaterial({
      color: '#c8963e',
      roughness: 0.35,
      metalness: 0.7,
      side: THREE.DoubleSide,
    });
  bell.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.07, -0.01],
          [0.1, -0.06],
          [0.12, -0.2],
          [0.16, -0.31],
          [0.21, -0.36],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        20,
      ),
      metal,
    ),
    new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8).translate(0, -0.38, 0), metal),
  );
  // hängt im vorderen Schallfenster und schwingt um ihre Aufhängung
  bell.position.set(0, ty + 1.02, tz + 0.66);
  object.add(bell);
  return { object, bell };
}

/** Almhütte: Steinsockel, Blockwand, Balkon, erleuchtete Fenster mit roten Läden, tief verschneites Dach. `chimney`: Öffnung des Kamins für den Rauch, `eaves`: Linie für eine Lichterkette. */
export function createAlpineHut(
  shared,
  { w = 8.4, d = 8, wood = '#6a4529', dark = '#3f2918', shutter = '#8f2a20', snowy = true } = {},
) {
  const b = new Batch(),
    flowers = new Flowers(21),
    /** Geranien im Kasten, nur im Sommer. */
    geraniums = (x, y, z, long, turn = 0) => {
      const at = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
      flowers.row(at, 0, 0.1, 0, long, ['#e0262c', '#f0484a', '#e0262c', '#f4c6cc']);
    },
    r = rng(12),
    H = w / 2,
    eave = 3.7,
    ridge = 6.1,
    base = 1.05;
  b.box('stone', w + 0.2, base, d + 0.2, 0, base / 2, -d / 2, '#8f8a82');
  b.add(
    'log',
    extrude(
      polygon([
        [-H, base],
        [H, base],
        [H, eave],
        [0, ridge],
        [-H, eave],
      ]),
      d,
    ),
    0,
    0,
    -d,
    wood,
  );
  for (const s of [-1, 1])
    for (let y = base + 0.12; y < eave; y += 0.48) b.box('wood', 0.2, 0.2, 0.34, s * (H - 0.1), y, 0.12, dark);
  /** Sprossenfenster mit Läden, Herzausschnitt nur angedeutet, Schnee auf dem Sims. */
  const window_ = (x, y, z, q = 0.8, h = 0.86, turn = 0) => {
    const c = Math.cos(turn),
      s = Math.sin(turn),
      put = (key, W, He, D, dx, dy, dz, color) =>
        b.box(key, W, He, D, x + dx * c + dz * s, y + dy, z - dx * s + dz * c, color, { ry: turn });
    roomBox(b, 'cabin', q, h, 0.05, x + 0.03 * s, y, z + 0.03 * c, { ry: turn });
    put('wood', 0.05, h, 0.05, 0, 0, 0.07, '#f1ebe0');
    put('wood', q, 0.05, 0.05, 0, 0.06, 0.07, '#f1ebe0');
    for (const k of [-1, 1]) {
      put('wood', 0.09, h + 0.16, 0.08, k * (q / 2 + 0.04), 0, 0.06, '#f1ebe0');
      put('wood', q + 0.16, 0.09, 0.08, 0, k * (h / 2 + 0.04), 0.06, '#f1ebe0');
      put('wood', q * 0.48, h + 0.1, 0.06, k * (q * 0.75 + 0.12), 0, 0.06, shutter);
    }
    if (snowy) put('snow', q + 0.2, 0.1, 0.16, 0, -h / 2 + 0.03, 0.12, SNOW);
    else {
      put('wood', q + 0.1, 0.18, 0.2, 0, -h / 2 - 0.02, 0.16, dark);
      geraniums(x + 0.18 * s, y - h / 2 + 0.06, z + 0.18 * c, q + 0.05, turn);
    }
  };
  window_(-2.55, 2.15, 0);
  window_(2.55, 2.15, 0);
  window_(-1.15, 4.3, 0, 0.66, 0.74);
  window_(1.15, 4.3, 0, 0.66, 0.74);
  for (const z of [-2, -5.6]) {
    window_(-H, 2.15, z, 0.8, 0.86, -Math.PI / 2);
    window_(H, 2.15, z, 0.8, 0.86, Math.PI / 2);
  }
  // Tür mit Stufen und Laterne
  b.box('wood', 1.2, 2.15, 0.08, 0, base + 1.07, 0.04, dark);
  for (const x of [-0.27, 0.27]) b.box('wood', 0.46, 1.95, 0.05, x, base + 1, 0.1, '#7c5231');
  b.box('stone', 1.9, 0.7, 0.7, 0, 0.35, 0.45, '#8f8a82');
  b.box('stone', 1.9, 0.36, 0.5, 0, 0.18, 0.98, '#8f8a82');
  if (snowy) b.box('snow', 1.94, 0.08, 0.6, 0, 0.72, 0.45, SNOW);
  b.box('lamp', 0.16, 0.26, 0.16, 0.86, base + 1.62, 0.16, '#ffd690');
  // Balkon unter dem Giebel
  b.box('wood', w - 1.6, 0.12, 0.95, 0, 3.52, 0.5, dark);
  b.box('wood', w - 1.6, 0.1, 0.08, 0, 4.35, 0.94, dark);
  if (snowy) b.box('snow', w - 1.6, 0.12, 0.16, 0, 4.45, 0.94, SNOW);
  else geraniums(0, 4.42, 1.06, w - 1.7);
  for (let x = -H + 0.86; x < H - 0.8; x += 0.2) b.box('wood', 0.14, 0.76, 0.04, x, 3.94, 0.94, '#7c5231');
  gableRoof(b, { w, d, eave, ridge, over: 1, front: 1.35, thick: 0.5, wood: dark, snowy });
  const chimney = new THREE.Vector3(1.7, ridge + 1.05, -4.6);
  b.box('stone', 0.75, 2.6, 0.75, chimney.x, ridge - 0.35, chimney.z, '#a39c92');
  if (snowy) b.box('snow', 0.9, 0.2, 0.9, chimney.x, ridge + 1, chimney.z, SNOW);
  // Brennholz und Bank unter dem Vordach
  for (let k = 0; k < 6; k++)
    for (let i = 0; i < 10 - (k % 2); i++)
      b.add(
        'wood',
        new THREE.CylinderGeometry(0.09, 0.09, 0.45, 8),
        -H + 0.35 + (i + (k % 2) / 2) * 0.182,
        0.12 + k * 0.16,
        0.35,
        ['#a87a4c', '#b98a58', '#8d6239'][(r() * 3) | 0],
        { rx: Math.PI / 2 },
      );
  b.box('wood', 1.9, 0.07, 0.42, 2.7, 0.62, 0.5, '#8a5f3a');
  b.box('wood', 1.9, 0.4, 0.06, 2.7, 0.95, 0.2, '#8a5f3a');
  for (const x of [1.95, 3.45]) b.box('wood', 0.08, 0.6, 0.36, x, 0.3, 0.48, dark);
  if (snowy) {
    drift(b, -H - 0.8, -4, 1.6, 4.8, 1.1);
    drift(b, H + 0.8, -4, 1.7, 4.8, 1.25);
    drift(b, 3.6, 1.4, 1.6, 0.8, 0.5);
  }
  const object = b.build(materials(shared, snowy));
  if (!snowy) object.add(flowers.build());
  const k = (ridge - eave) / H;
  return {
    object,
    chimney,
    eaves: [
      [-H - 0.95, eave - 0.95 * k + 0.08, 1.4],
      [0, ridge + 0.08, 1.4],
      [H + 0.95, eave - 0.95 * k + 0.08, 1.4],
    ],
  };
}
