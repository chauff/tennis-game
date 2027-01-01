import * as THREE from 'three';
import { Batch } from '../street/batch.js';
import { ruinMaterials, ruinWall } from '../ruins/walls.js';
import { lerp, rng } from '../../core/noise.js';
import { createLimbs, createPerson, standing } from '../people.js';
import { V } from '../animal.js';
import { sunkenStone } from './pearl-court.js';
import { surfaceMaterial } from '../../core/materials.js';
import { CAUSTIC_GLSL } from './light.js';

/** Kannelierte Säulentrommel, unten `r0`, oben `r1`, `rough`: so weit ist die Oberkante ausgebrochen. */
function fluted(r0, r1, h, rough = 0, seed = 1) {
  const g = new THREE.CylinderGeometry(r1, r0, h, 72, 5),
    p = g.attributes.position,
    r = rng(seed);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      l = Math.hypot(x, z);
    if (l < 1e-4) continue;
    const k = 1 - 0.07 * Math.abs(Math.sin(Math.atan2(x, z) * 9)) ** 0.7;
    p.setXYZ(i, x * k, p.getY(i) + (p.getY(i) > h * 0.49 ? (r() - 0.6) * rough : 0), z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** Muschelförmige Halbkuppel über einer Apsis, innen gerippt. Mittelpunkt im Ursprung, offen nach +z. */
function conch(R, ribs = 13) {
  const g = new THREE.PlaneGeometry(1, 1, 156, 22),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = (p.getX(i) + 0.5) * Math.PI,
      v = p.getY(i) + 0.5,
      e = (v * Math.PI) / 2,
      wave = Math.abs(Math.sin((a * ribs) / 2)),
      r = R * (1 - 0.07 * (1 - wave) * Math.sin(Math.PI * Math.min(1, v * 0.7 + 0.3)));
    // Die Rippen laufen vorn oben zusammen
    p.setXYZ(i, -Math.cos(a) * r * Math.cos(e), Math.sin(e) * r, -Math.sin(a) * r * Math.cos(e));
  }
  g.computeVertexNormals();
  return g;
}

/** Halbrunde Wand einer Apsis, Texturkoordinaten in Metern. */
function apse(R, h) {
  const g = new THREE.CylinderGeometry(R, R, h, 40, 1, true, Math.PI / 2, Math.PI),
    t = g.attributes.uv;
  for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * Math.PI * R, t.getY(i) * h);
  return g;
}

/**
 * Das versunkene Nymphäum von Baiae: eine Festhalle mit Apsis unter einer Muschelkuppel, Nischen für Statuen, davor Säulen,
 * über der Mitte ein Bogen. Rechts ist sie eingestürzt. Vorderseite bei z = 0, schaut nach +z.
 */
export function createNymphaeum(shared, { stone = '#ddd3bf', conchColor = '#f0c9c4' } = {}) {
  const g = new THREE.Group(),
    b = new Batch(),
    walls = new Batch(),
    r = rng(12),
    H = 6,
    base = 0.7,
    A = 4.1,
    back = -6.4;
  b.box('stone', 25, 0.4, 12, 0, 0.2, -3.6, stone);
  b.box('stone', 24, 0.3, 11, 0, 0.55, -3.6, stone);

  const column = (x, h = 1) => {
    const top = H * h;
    b.box('stone', 1.5, 0.3, 1.5, x, base + 0.15, 0, stone);
    b.add('stone', new THREE.TorusGeometry(0.6, 0.13, 10, 28).rotateX(Math.PI / 2), x, base + 0.4, 0, stone);
    b.add('stone', fluted(0.55, 0.55 - 0.1 * h, top, h < 1 ? 0.7 : 0, 3 + x), x, base + 0.4 + top / 2, 0, stone);
    if (h < 1) return;
    // Kapitell mit zwei Kränzen aus Blättern
    const y = base + 0.4 + top;
    b.add('stone', new THREE.CylinderGeometry(0.62, 0.42, 0.75, 24), x, y + 0.37, 0, stone);
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 8; i++) {
        const a = ((i + k * 0.5) * Math.PI) / 4,
          R = 0.5 + k * 0.1;
        b.add('stone', new THREE.SphereGeometry(0.17, 8, 6).scale(0.8, 1.5, 0.5), x + Math.sin(a) * R, y + 0.25 + k * 0.3, Math.cos(a) * R, stone, { ry: a, rx: 0.4 }); // prettier-ignore
      }
    b.box('stone', 1.35, 0.14, 1.35, x, y + 0.8, 0, stone);
  };
  const at = [4.75, 7.3, 9.85];
  for (const x of at) column(-x);
  column(at[0]);
  column(at[1]);
  column(at[2], 0.45);
  const top = base + 0.4 + H + 0.87;
  for (const [x0, x1] of [
    [-10.6, -4.1],
    [4.1, 8],
  ]) {
    const w = x1 - x0,
      x = (x0 + x1) / 2;
    b.box('stone', w, 0.5, 1.1, x, top + 0.25, 0, stone);
    b.box('stone', w, 0.45, 1.0, x, top + 0.72, 0, stone);
    b.box('stone', w + 0.3, 0.2, 1.5, x, top + 1.05, 0, stone);
    for (let k = x0 + 0.2; k < x1; k += 0.32) b.box('stone', 0.16, 0.13, 0.16, k, top + 0.9, 0.58, stone);
  }
  // Bogen über der Mitte, Stein für Stein
  const R0 = 4.15,
    n = 21;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI,
      key = i === (n - 1) / 2 ? 0.24 : 0;
    b.box('stone', 1.15 + key, (Math.PI * R0) / n + 0.16, 1.05 + key, Math.cos(a) * (R0 + 0.58), top + 1.1 + Math.sin(a) * (R0 + 0.58), 0, stone, { rz: a }); // prettier-ignore
  }

  // Rückwand mit Apsis und vier Nischen
  const wing = (x, w, seed, ruin) => {
    walls.at.makeTranslation(x, base, back + 0.5);
    const openings = [0.27, 0.73].map((k) => ({ x: w * k, y: 0.9, w: 1.7, h: 3.2, arch: true, dark: true, deep: 0.6 }));
    ruinWall(walls, { w, h: 7.6, depth: 0.9, ruin, openings, seed, grain: 0.35 });
  };
  wing(-11, 11 - A, 5, 1.6);
  wing(A, 11 - A, 9, 4.4);
  walls.at.makeTranslation(-11, base, back + 0.5);
  walls.at.multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2));
  walls.at.makeRotationY(Math.PI / 2).setPosition(-11.4, base, 0.4);
  ruinWall(walls, { w: 6.6, h: 6.2, depth: 0.7, ruin: 3.2, openings: [{ x: 3.2, w: 2, h: 3.4, arch: true }], seed: 3 });
  walls.at.identity();
  walls.add('brick', apse(A, 5.4), 0, base + 2.7, back + 0.5);
  b.add('conch', conch(A), 0, base + 5.4, back + 0.5, conchColor);
  b.add('stone', new THREE.TorusGeometry(A + 0.12, 0.24, 8, 48, Math.PI), 0, base + 5.4, back + 0.55, stone);
  b.add('stone', new THREE.TorusGeometry(A - 0.05, 0.16, 8, 40, Math.PI).rotateX(-Math.PI / 2), 0, base + 5.35, back + 0.5, stone); // prettier-ignore

  // Trümmer: gestürzte Trommeln und Quader
  for (const [x, z, h, ry, y] of [
    [10.4, 2.6, 2.4, 0.5, 0.7],
    [13.4, 1.2, 1.7, -0.7, 0.55],
    [-13, 2.4, 2, 0.9, 0.5],
    [7.4, 3.8, 1.3, 1.9, 0.6],
  ])
    b.add('stone', fluted(0.55, 0.5, h, 0.3, x), x, y, z, stone, { rz: Math.PI / 2, ry });
  for (let i = 0; i < 16; i++) {
    const d = 0.3 + r() * 0.7,
      side = r() < 0.65 ? 1 : -1;
    b.box('stone', d * 1.5, d * 0.8, d, side * (6 + r() * 8), 0.25 + d * 0.3, 2.6 + r() * 2.6, stone, { ry: r() * 3, rx: r() * 0.5, rz: r() * 0.5 }); // prettier-ignore
  }
  const marble = sunkenStone(shared),
    dome = sunkenStone(shared, { growth: 0.12 });
  dome.side = THREE.DoubleSide;
  dome.emissive.set(conchColor);
  dome.emissiveIntensity = 0.12;
  const ruins = ruinMaterials(shared, { fill: 'vec3(.06, .13, .13)' });
  g.add(b.build({ stone: marble, conch: dome }), walls.build(ruins));
  return g;
}

/** Haltungen der Statuen: Hände [links, rechts] neben der Schulter und Kopfneigung. */
const STATUES = {
  /** Gefährte des Odysseus, reicht den Wein. */
  baios: { look: { top: '#ffffff', skirt: '#ffffff', beard: true }, hands: [[-0.1, -0.42, -0.24], [0.02, -0.16, -0.46]], turn: 0.1 }, // prettier-ignore
  /** Bacchus, eine Hand am Kranz, in der anderen eine Schale. */
  bacchus: { look: { top: '#ffffff', skirt: '#ffffff', long: true }, hands: [[-0.05, 0.42, -0.06], [0.2, -0.28, -0.3]], turn: -0.2 }, // prettier-ignore
  octavia: { look: { top: '#ffffff', gown: '#ffffff', long: true }, hands: [[0.06, -0.12, -0.24], [0.08, -0.34, -0.3]], turn: 0.25 }, // prettier-ignore
  antonia: { look: { top: '#ffffff', gown: '#ffffff', long: true }, hands: [[-0.16, -0.5, -0.12], [-0.12, -0.06, -0.24]], turn: -0.15 }, // prettier-ignore
};

/** Marmorstatuen auf Sockeln, von Korallen bewachsen. `list`: { who, at: [x, y, z], yaw, size, plinth }. Blick bei `yaw` 0 nach +z. */
export function createStatues(shared, list, { stone = '#e6dfce' } = {}) {
  const group = new THREE.Group(),
    looks = list.map((s) => ({ hair: '#ffffff', skin: '#ffffff', shoes: '#ffffff', pants: '#ffffff', sleeve: 'short', ...STATUES[s.who].look })), // prettier-ignore
    limbs = createLimbs(looks),
    marble = sunkenStone(shared, { growth: 0.3, rough: 0.12 }),
    plain = sunkenStone(shared, { growth: 0.3, painted: false, rough: 0.12 }),
    b = new Batch();
  marble.color.set(stone);
  plain.color.set(stone);
  marble.side = THREE.DoubleSide;
  list.forEach(({ who, at: [x, y, z], yaw = 0, size = 1.25, plinth = 0.9 }, i) => {
    const s = STATUES[who],
      p = createPerson(looks[i], i, limbs, marble, size),
      { body } = p;
    p.object.children.filter((o) => o !== p.trunk).forEach((o) => p.object.remove(o));
    p.head.traverse((o) => {
      if (o.isMesh) o.material = plain;
    });
    p.object.position.set(x, y + plinth, z);
    p.object.rotation.y = yaw + Math.PI;
    p.trunk.position.y = standing(body) - 0.012;
    p.trunk.rotation.set(0.02, s.turn * 0.4, 0.04 * Math.sign(s.turn));
    p.head.rotation.set(0.08, s.turn, 0);
    p.ready();
    const forward = V(0, 0, -1);
    p.leg(0, V(-0.09, 0.088, -0.05), forward);
    p.leg(1, V(0.12, 0.09, 0.1), forward, { toe: 0.25, turn: 0.4 });
    s.hands.forEach(([hx, hy, hz], k) => {
      const q = k ? 1 : -1,
        hand = V(q * (body.shoulder.x + hx), body.shoulder.y + hy, hz);
      p.arm(k, p.fromTrunk(hand), V(q * 0.7, -0.6, 0.5));
    });
    group.add(p.object);
    if (plinth) {
      b.box('stone', 1.25, 0.16, 1.25, x, y + 0.08, z, stone, { ry: yaw });
      b.box('stone', 1, plinth, 1, x, y + plinth / 2, z, stone, { ry: yaw });
      b.box('stone', 1.2, 0.14, 1.2, x, y + plinth - 0.07, z, stone, { ry: yaw });
    }
  });
  limbs.object.traverse((o) => {
    if (o.isMesh) o.material = plain;
  });
  limbs.flush();
  group.add(limbs.object, b.build({ stone: marble }));
  return group;
}

/**
 * Die Stadt in der Ferne: Rundtempel mit Kuppeln, Bogenreihen und Türme als blaue Umrisse, mit Lichtbrechung in den gefluteten Fensteröffnungen.
 * `domes`: [x, z, Radius, Höhe], `arcades`: [x, z, Bögen, Höhe, Drehung], `towers`: [x, z, Höhe, Dicke].
 */
export function createSunkenCity(
  shared,
  { domes = [], arcades = [], towers = [], wall = '#2f8fae', light = '#ffe2a0', floor = -2 },
) {
  const b = new Batch(),
    r = rng(31),
    lathe = (pts, w, h, seg = 28) =>
      new THREE.LatheGeometry(
        pts.map(([x, y]) => new THREE.Vector2(Math.max(0.001, x * w), y * h)),
        seg,
      ),
    window = (x, y, z, w, h, ry) => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, 0);
      s.lineTo(w / 2, 0);
      s.lineTo(w / 2, h - w / 2);
      s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
      b.add('flooded', new THREE.ShapeGeometry(s, 6), x, y, z, '#ffffff', { ry });
    };
  for (const [x, z, R, h] of domes) {
    const y = floor;
    b.add(
      'wall',
      lathe(
        [
          [1.15, 0],
          [1.15, 0.08],
          [1, 0.09],
          [1, 0.55],
          [1.12, 0.57],
          [1.12, 0.63],
          [1, 0.64],
        ],
        R,
        h,
      ),
      x,
      y,
      z,
    );
    const cap = Array.from({ length: 12 }, (_, i) => [Math.cos((i / 11) * 1.45), Math.sin((i / 11) * 1.45)]);
    b.add('wall', lathe(cap, R * 0.98, R * 0.72, 36), x, y + h * 0.63, z);
    b.add('light', new THREE.RingGeometry(R * 0.02, R * 0.12, 20).rotateX(-Math.PI / 2), x, y + h * 0.63 + R * 0.72, z);
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.36;
      window(x + Math.sin(a) * (R + 0.05), y + h * 0.16, z + Math.cos(a) * (R + 0.05), R * 0.17, h * 0.3, a);
      b.add('wall', new THREE.CylinderGeometry(R * 0.055, R * 0.065, h * 0.5, 8), x + Math.sin(a + 0.18) * R * 1.09, y + h * 0.33, z + Math.cos(a + 0.18) * R * 1.09); // prettier-ignore
    }
  }
  for (const [x, z, n, h, ry] of arcades) {
    const s = new THREE.Shape(),
      w = h * 0.52,
      W = n * w;
    s.moveTo(-W / 2, 0);
    for (let i = 0; i < n; i++) {
      const c = -W / 2 + (i + 0.5) * w,
        q = w * 0.34;
      s.lineTo(c - q, 0);
      s.lineTo(c - q, h * 0.62);
      s.absarc(c, h * 0.62, q, Math.PI, 0, true);
      s.lineTo(c + q, 0);
    }
    s.lineTo(W / 2, 0);
    // Oberkante bricht nach einer Seite ab
    s.lineTo(W / 2, h * 0.7);
    for (let i = 8; i >= 0; i--) s.lineTo(-W / 2 + (W * i) / 9, h * lerp(1, 0.86, i / 8) - r() * h * 0.05);
    s.closePath();
    b.add(
      'wall',
      new THREE.ExtrudeGeometry(s, { depth: h * 0.2, bevelEnabled: false, curveSegments: 8 }),
      x,
      floor,
      z,
      '#ffffff',
      { ry },
    );
  }
  for (const [x, z, h, w] of towers) {
    b.add('wall', lathe([[1, 0], [0.86, 0.1], [0.8, 0.45], [0.95, 0.47], [0.95, 0.5], [0.7, 0.52], [0.62, 0.74], [0.8, 0.76], [0.8, 0.785], [0.6, 0.8], [0.62, 0.84], [0.44, 0.9], [0.16, 0.95], [0.04, 1]], w, h, 16), x, floor, z); // prettier-ignore
    // Fenster zwischen den Gesimsen, jedes sitzt auf dem Radius, den der Turm in seiner Höhe hat
    for (const [y, wide] of [
      [0.14, 0.86],
      [0.26, 0.84],
      [0.37, 0.822],
      [0.56, 0.685],
      [0.66, 0.65],
    ]) {
      const a = (r() - 0.5) * 1.1,
        R = w * wide + 0.03;
      window(x + Math.sin(a) * R, floor + y * h, z + Math.cos(a) * R, w * 0.22, h * 0.05, a);
    }
  }
  return b.build(
    {
      // Das Blau schluckt aus dieser Entfernung drei Viertel aller Unterschiede, Licht und Schatten sind deshalb überzeichnet
      wall: surfaceMaterial(shared, {
        color: wall,
        roughness: 1,
        side: THREE.DoubleSide,
        key: 'sunken-city',
        pars: CAUSTIC_GLSL,
        surface: /* glsl */ `
        vec2 q = vec2(vWPos.x + vWPos.z * .6, vWPos.y); vec4 n = texture2D(uNoise, q * .035), f = texture2D(uNoise, q * vec2(.16, .05));
        float lit = max(dot(vWNor, normalize(vec3(-.62, .5, .6))), 0.), course = smoothstep(.1, .0, abs(fract(q.y / 1.15) - .5)) * (1. - abs(vWNor.y));
        float broken = smoothstep(.56, .64, n.g * .7 + f.r * .3), weed = smoothstep(.5, .66, n.r * .6 + f.g * .4 - vWPos.y * .012);
        vec3 stone = col * (.7 + .8 * n.b) * (1. - .45 * course) * (1. - .5 * broken); stone = mix(stone, col * vec3(.35, .75, .5), weed * .8);
        totalEmissiveRadiance += stone * (.02 + 2.6 * lit * lit + 1.8 * lit * caustic(q * .35, uTime * .6)) * smoothstep(-4., 9., vWPos.y); col = vec3(0.);`,
      }),
      // Unter Wasser gleiten Lichtmuster und die Schatten von Fischen durch die Öffnungen.
      flooded: surfaceMaterial(shared, {
        key: 'versunkene-fenster',
        fog: false,
        pars: CAUSTIC_GLSL,
        surface: `vec2 p=vec2(vWPos.x+.47*vWPos.z,vWPos.y);
        float beam=caustic(p*.29,uTime*.48);
        vec2 fish=fract(p*vec2(.085,.18)+vec2(uTime*.066,.048*sin(uTime*1.4+p.x*.52)))-.5;
        float body=1.-smoothstep(.06,.095,length(fish*vec2(.74,1.65)));
        totalEmissiveRadiance+=vec3(.055,.38,.42)*(.45+beam*1.6)*(1.-.84*body); col=vec3(.004,.016,.028);`,
      }),
      // Ohne Nebel, sonst käme das Licht nicht durchs Blau
      light: new THREE.MeshBasicMaterial({ color: new THREE.Color(light).multiplyScalar(0.8), fog: false }),
    },
    { shadow: false },
  );
}
