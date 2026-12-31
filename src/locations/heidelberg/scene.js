import * as THREE from 'three';
import { createGridNet } from '../../world/court.js';
import { createTerrain } from '../../world/terrain.js';
import { createForest } from '../../world/forest.js';
import { createWater, createSplashes } from '../../world/water.js';
import { createCobbles } from '../../assets/street/paving.js';
import { streetMaterials } from '../../assets/street/materials.js';
import { facade } from '../../assets/street/facade.js';
import { Batch } from '../../assets/street/batch.js';
import { Flowers, windowBox } from '../../assets/street/props.js';
import { limestone } from '../../assets/garden/stone.js';
import { bridgeGate } from '../../assets/bridge/gate.js';
import { ironFence, lampPost, parapet } from '../../assets/bridge/railing.js';
import { electorStatue } from '../../assets/bridge/statue.js';
import { createCastle } from '../../assets/bridge/castle.js';
import { createEmbers } from '../../assets/embers.js';
import { createLeafLitter } from '../../assets/leaf-gust.js';
import { createFlames, flicker } from '../../assets/torches.js';
import { createGlow } from '../../assets/glow.js';
import { clamp, fbm, rng, smoothstep } from '../../core/noise.js';

/** Maße der Brücke in Metern: Fahrbahn bis `KERB`, Gehweg bis `WALL`, dahinter die Brüstung. Am Ende steht das Tor bei `GATE`. */
const KERB = 4.05,
  WALL = 5.75,
  STEP = 0.12,
  RAIL = 0.95,
  GATE = -39,
  NEAR = 42,
  WATER = -7.4,
  ROAD = -2.6;
/** Ausbuchtungen über den Pfeilern: rechts mit dem Standbild, links leer. */
const NICHE = { z: [-23, -13.5], out: 11.6 },
  BAY = { z: [-22, -15.5], out: 8.6 },
  /** Das Schloss steht am Hang über der Altstadt auf einer Terrasse. */
  CASTLE = { x: -66, y: 47, z: -300, turn: 0.2, size: 0.82 };

/** Uferkante der Stadtseite: Rechts biegt der Neckar nach hinten weg. */
const bank = (x) => -33 - 0.72 * Math.max(0, x - 13) - 0.1 * Math.max(0, -x - 14);

function height(x, z) {
  const inland = bank(x) - 9 - z,
    across = z - 150;
  if (across > 0) return -9 + 60 * smoothstep(0, 240, across) * (0.6 + 0.8 * fbm(x * 0.004, z * 0.004, 4));
  if (inland < 0) return -16;
  // Stadt flach, dahinter der Königstuhl und seine Nachbarn, bewaldet
  const ridge = 0.45 + 0.75 * smoothstep(-420, -40, x) - 0.62 * smoothstep(60, 520, x);
  const hill =
      ROAD - 0.1 + smoothstep(70, 330, inland) * 92 * ridge * (0.55 + 0.9 * fbm(x * 0.0042 + 3, z * 0.0042, 4)),
    near = 1 - smoothstep(0.6, 2.1, Math.hypot((x - CASTLE.x) / 58, (z - CASTLE.z + 6) / 24)),
    below = CASTLE.y - 11 * smoothstep(-4, 3, z - CASTLE.z) - 0.42 * Math.max(0, z - CASTLE.z);
  return hill + (below - hill) * near;
}

const PAINT = {
  salmon: '#d8a68e',
  orange: '#cd8468',
  cream: '#efe0c0',
  white: '#ece6da',
  red: '#a65c4c',
  ochre: '#d9a452',
  trim: '#efe3cc',
  tiles: ['#96543e', '#8a4e3c', '#7e4a3c', '#a0604a'],
  slate: '#565860',
};

export function buildHeidelberg({ scene, stage, shared, renderer, atmosphere: a, sun, onUpdate }, look) {
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 28, bottom: -30, far: 200 });
  sun.shadow.normalBias = 0.05;
  const dark = a.stars ? 1 : a.time === 'abend' ? 0.5 : 0,
    r = rng(31),
    mats = {
      ...streetMaterials(shared, { lit: look.lit ?? dark }),
      statue: limestone(shared, '#ffffff'),
      gold: new THREE.MeshStandardMaterial({ color: '#d9a42c', roughness: 0.3, metalness: 0.8 }),
      road: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    };
  mats.cap = mats.flags;

  // ---- Brücke ----
  const grid = createGridNet({ color: look.grid, post: look.gridPost });
  stage.add(
    createCobbles(shared, {
      area: [KERB * 2 + 0.3, NEAR - GATE + 30, (NEAR + GATE) / 2 - 15],
      stone: look.cobbles,
      line: look.lines,
      wear: look.wear,
      bend: { z: -999, radius: 1 },
      kerb: KERB,
      yellow: false,
      cube: [0.21, 0.165],
    }),
    grid,
  );
  const b = new Batch(),
    slab = (x0, x1, z0, z1, y, color) =>
      b.box('flags', x1 - x0, 0.3, z1 - z0, (x0 + x1) / 2, y - 0.15, (z0 + z1) / 2, color);
  for (const s of [-1, 1]) {
    slab(
      Math.min(s * (KERB + 0.26), s * WALL),
      Math.max(s * (KERB + 0.26), s * WALL),
      GATE - 2,
      NEAR,
      STEP,
      look.slabs,
    );
    for (let z = GATE; z < NEAR; z += 1.25) {
      const k = new THREE.Color(look.kerb).multiplyScalar(0.85 + r() * 0.3).getStyle();
      b.box('flags', 0.26, 0.3, 1.235, s * (KERB + 0.13), STEP - 0.142, z + 0.62, k);
    }
    const p = s > 0 ? NICHE : BAY,
      X = s * (WALL + 0.21),
      O = s * p.out;
    const rail = (o) => parapet(b, { color: look.stone, cap: look.cap, h: RAIL + STEP, ...o }, r);
    rail({ x: X, from: GATE + 2.5, to: p.z[0] });
    rail({ x: X, from: p.z[1], to: NEAR });
    rail({ x: O, from: p.z[0] - 0.2, to: p.z[1] + 0.2 });
    for (const z of p.z) rail({ x: z, from: X, to: O, along: 'x' });
    slab(Math.min(s * WALL, O), Math.max(s * WALL, O), p.z[0], p.z[1], STEP, look.slabs);
    // Eckpfeiler neben den Öffnungen
    for (const z of p.z) b.box('stone', 0.62, 1.35, 0.62, X, 0.67, z, look.stone);
  }
  ironFence(b, [WALL + 0.2, NICHE.z[0] + 0.3], [WALL + 0.2, NICHE.z[1] - 0.3], { y: STEP, h: 1.05 });

  // Brückenkörper mit Bögen und Pfeilern bis ins Wasser
  const arches = [-28.5, -6.5, 20],
    side = new THREE.Shape();
  side.moveTo(-NEAR, -0.1);
  side.lineTo(-GATE, -0.1);
  side.lineTo(-GATE, WATER - 1);
  for (const [z, w] of [
    [arches[0], 5.4],
    [arches[1], 8.2],
    [arches[2], 9.6],
  ]) {
    side.lineTo(-z + w, WATER - 1);
    for (let i = 0; i <= 20; i++) {
      const t = (i / 20) * Math.PI;
      side.lineTo(-z + Math.cos(t) * w, WATER + 0.6 + Math.sin(t) * 5);
    }
    side.lineTo(-z - w, WATER - 1);
  }
  side.lineTo(-NEAR, WATER - 1);
  b.add(
    'stone',
    new THREE.ExtrudeGeometry(side, { depth: WALL * 2 + 0.8, bevelEnabled: false }),
    -WALL - 0.4,
    0,
    0,
    look.stone,
    {
      ry: Math.PI / 2,
    },
  );
  for (const [s, p] of [
    [1, NICHE],
    [-1, BAY],
  ])
    b.box(
      'stone',
      p.out - WALL + 0.2,
      8.4,
      p.z[1] - p.z[0] + 0.3,
      (s * (p.out + WALL + 0.2)) / 2,
      -4.35,
      (p.z[0] + p.z[1]) / 2,
      look.stone,
    );

  const lamps = [
    [-WALL - 0.2, -9],
    [-WALL - 0.2, -27],
    [WALL + 0.2, -11.6],
    [WALL + 0.2, -28],
    [-WALL - 0.2, 9],
    [WALL + 0.2, 9],
  ].map(([x, z]) => lampPost(b, x, RAIL + STEP, z, { h: 2.9 }));

  // ---- Tor und Standbild ----
  const K = 0.74;
  b.at = new THREE.Matrix4().compose(
    new THREE.Vector3(0, -0.05, GATE),
    new THREE.Quaternion(),
    new THREE.Vector3(K, K, K),
  );
  const hearths = [];
  bridgeGate(b, { ...look.gate, openings: look.fires && hearths });
  const angle = -0.42;
  b.at = new THREE.Matrix4()
    .makeRotationY(angle)
    .scale(new THREE.Vector3(0.92, 0.92, 0.92))
    .setPosition(8.75, STEP, -18.2);
  // Den rechten Arm führt `living-statue`
  const statue = { ...electorStatue(b, { ...look.statue, arm: false }), matrix: b.at.clone(), material: mats.statue };
  b.at = new THREE.Matrix4();
  stage.add(b.build(mats));

  // ---- Stadt ----
  const town = new Batch(),
    flowers = new Flowers(12),
    pick = rng(31),
    /** Geranien auf einem Teil der Fenstersimse des zuletzt gebauten Hauses. */
    geraniums = ({ windows }, share, colors) => {
      for (const o of windows) if (!o.arch && pick() < share) windowBox(town, flowers, o.x, o.y + 0.04, 0.2, o.w + 0.1, colors); // prettier-ignore
    },
    /** Haus mit der linken unteren Ecke bei (x, z), um `ry` gedreht. */
    house = (x, z, ry, w, spec, y = ROAD) => {
      town.at = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
      return facade(
        town,
        w,
        {
          wall: 'render',
          roof: 'slate',
          trimMat: 'render',
          trim: PAINT.trim,
          trimWidth: 0.12,
          depth: 12,
          casement: true,
          flue: true,
          pipe: '#7d6a55',
          ...spec,
        },
        r,
      );
    },
    floors = (n, count, h = 3.1, o = {}) => Array.from({ length: n }, () => ({ h, n: count, w: 1.05, wh: 1.75, ...o }));
  // rechts vom Tor das große Hotel, links das orange Haus mit den hellen Läden
  const hotel = house(8.6, -47, -0.12, 27, {
    color: PAINT.salmon,
    floors: [{ h: 4.2, n: 9, w: 1.6, wh: 2.9, arch: true }, ...floors(4, 10, 3, { flowers: 0 })],
    bands: true,
    bandColor: PAINT.trim,
    roofColor: PAINT.slate,
    dormers: 7,
    quoins: PAINT.trim,
    gables: [
      [5.4, 4.6],
      [13.5, 5.4],
      [21.6, 4.6],
    ],
    balconies: [
      [5.4, 2, 5],
      [21.6, 2, 5],
      [13.5, 1, 7.6],
      [13.5, 3, 4.6],
    ],
  });
  geraniums(hotel, 0.3, ['#d8203a', '#d8203a', '#f0b8c6']);
  const inn = house(
    -27.5,
    -36.5,
    0.06,
    18.2,
    {
      color: PAINT.orange,
      floors: floors(5, 7, 2.85),
      shutters: '#e9e2d2',
      roofColor: PAINT.tiles[3],
      dormers: 4,
    },
    -4.4,
  );
  geraniums(inn, 0.45, ['#e0303a', '#f2ece6']);
  town.at = new THREE.Matrix4();
  town.box('stone', 21, 5, 1, -18.5, -6.8, -36.4, '#c9b9a0');
  const row = [
    [39, -66, 11, PAINT.white, 3, 4, 0],
    [50, -74, 10, PAINT.red, 3, 4, 1],
    [60, -82, 12, PAINT.white, 4, 5, 2],
    [72, -92, 9, PAINT.cream, 3, 3, 0],
    [81, -99, 13, PAINT.ochre, 4, 5, 3],
    [94, -109, 10, PAINT.white, 3, 4, 1],
    [105, -117, 12, PAINT.cream, 4, 4, 2],
    [118, -127, 11, PAINT.salmon, 3, 4, 0],
    [130, -136, 12, PAINT.white, 3, 4, 3],
    [143, -146, 14, PAINT.cream, 4, 5, 1],
    [160, -158, 14, PAINT.white, 3, 5, 2],
  ];
  for (const [x, z, w, color, n, k, t] of row)
    house(x, z, -0.62, w, {
      color,
      floors: floors(n, k),
      trim: color === PAINT.white ? PAINT.red : PAINT.trim,
      roofColor: PAINT.tiles[t],
      dormers: k - 2,
    });
  for (const [x, z, w, color, n, t] of [
    [-46, -40, 16, PAINT.cream, 4, 0],
    [-66, -42, 18, PAINT.white, 3, 2],
    [-86, -44, 17, PAINT.salmon, 4, 1],
  ])
    house(x, z, 0.1, w, { color, floors: floors(n, 6), roofColor: PAINT.tiles[t], dormers: 3 }, -4);
  // Gasse hinter dem Tor und Dächer der Altstadt
  let z = GATE - 7;
  for (let i = 0; i < 5; i++) {
    const w = 7 + r() * 2;
    house(
      -3.1 - i * 0.12,
      z,
      Math.PI / 2,
      w,
      {
        color: [PAINT.cream, PAINT.white, PAINT.salmon][i % 3],
        floors: floors(3, 3),
        roofColor: PAINT.tiles[i % 4],
        depth: 6,
      },
      -0.1,
    );
    house(
      3.1 + i * 0.12,
      z - w,
      -Math.PI / 2,
      w,
      {
        color: [PAINT.cream, PAINT.ochre, PAINT.white][i % 3],
        floors: floors(3, 3),
        roofColor: PAINT.tiles[(i + 2) % 4],
        depth: 6,
      },
      -0.1,
    );
    z -= w;
  }
  house(-7, z - 3, 0, 14, { color: PAINT.white, floors: floors(4, 5), roofColor: PAINT.tiles[0] }, -0.1);
  for (let i = 0; i < 26; i++) {
    const x = -95 + r() * 200,
      zz = bank(x) - 26 - r() * 42;
    if (Math.abs(x) < 13 && zz > -92) continue;
    house(x, zz, (r() - 0.5) * 0.5 - (x > 30 ? 0.5 : 0), 9 + r() * 6, {
      color: [PAINT.cream, PAINT.white, PAINT.salmon, PAINT.ochre][(r() * 4) | 0],
      floors: floors((3 + r() * 2) | 0, 4),
      roofColor: PAINT.tiles[(r() * 4) | 0],
      depth: 10,
    });
  }
  // spitzer Kirchturm der Altstadt zwischen den beiden Türmen
  town.at = new THREE.Matrix4().makeTranslation(2.2, ROAD, -150);
  town.box('stone', 7, 27, 7, 0, 13.5, 0, '#9c5a45');
  town.add('slate', new THREE.SphereGeometry(4.6, 8, 6, 0, 7, 0, 1.6), 0, 27, 0, PAINT.slate);
  town.add('slate', new THREE.CylinderGeometry(1.5, 1.8, 5, 8), 0, 33, 0, PAINT.slate);
  town.add('slate', new THREE.ConeGeometry(1.8, 11, 8), 0, 41, 0, PAINT.slate);
  town.at = new THREE.Matrix4();

  // Ufermauer und Uferstraße als Band entlang des Neckars
  const strip = (from, to, y0, y1, key, color, step = 7) => {
    const p = [],
      u = [],
      ix = [];
    let l = 0;
    for (let i = 0, x = -240; x <= 420; i++, x += step) {
      const q = bank(x),
        s = Math.hypot(0.72, 1);
      p.push(x, y0, q - from, x, y1, q - to);
      l += step * (x > 13 ? s : 1);
      u.push(l, y0 - from, l, y1 - to);
      if (x + step <= 420) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    town.add(key, g, 0, 0, 0, color);
  };
  strip(0, 0, WATER - 1, ROAD + 0.7, 'stone', '#a88468');
  strip(0, 0.5, ROAD + 0.7, ROAD + 0.7, 'stone', '#b8977c');
  strip(0.5, 3.4, ROAD + 0.02, ROAD + 0.02, 'flags', '#b9a08c');
  strip(3.4, 10.5, ROAD, ROAD, 'road', '#77757a');
  strip(10.5, 13, ROAD + 0.04, ROAD + 0.04, 'flags', '#b9a08c');
  const built = town.build(mats, { shadow: false });
  scene.add(built, flowers.build());

  // ---- Bäume, Hügel, Neckar ----
  const trees = [];
  for (let x = 23; x < 230; x += 6.5 + r() * 4) {
    const h = 6.5 + r() * 3;
    trees.push({
      kind: ['laub', 'eiche', look.leaves ? 'birke' : 'ulme'][(r() * 3) | 0],
      x,
      y: ROAD,
      z: bank(x) - 2 - r(),
      h,
    });
    if (r() < 0.6) trees.push({ kind: 'eiche', x: x + 3, y: ROAD, z: bank(x + 3) - 12, h: h + 1 });
  }
  for (let i = 0; i < 6400; i++) {
    const x = (r() - 0.5) * 760,
      d = 60 + r() ** 0.8 * 420,
      zz = bank(x) - 9 - d,
      y = height(x, zz);
    if (
      Math.hypot((x - CASTLE.x) / 66, (zz - CASTLE.z) / 24) < 1 ||
      (Math.abs(x - CASTLE.x) < 52 && zz > CASTLE.z && zz < CASTLE.z + 12)
    )
      continue;
    if (y > 4 + r() * 8) {
      const q = r();
      trees.push({
        kind: q < 0.42 ? 'laub' : q < 0.66 ? 'ulme' : q < 0.9 ? 'eiche' : 'fichte',
        x,
        y: y - 2.5,
        z: zz,
        h: 9 + r() ** 2 * 9,
      });
    }
  }
  scene.add(
    createForest(shared, trees, { renderer, tint: look.trees }),
    createTerrain(shared, {
      height,
      sizeX: 1500,
      minZ: -1700,
      maxZ: 900,
      nx: 180,
      nz: 220,
      cz: -60,
      palette: look.land,
      waterY: WATER,
      forestLine: 420,
    }),
  );
  const castle = createCastle(shared, { lit: look.lit ?? (a.stars ? 1 : dark * 1.3) });
  castle.position.set(CASTLE.x, CASTLE.y, CASTLE.z);
  castle.rotation.y = CASTLE.turn;
  castle.scale.setScalar(CASTLE.size);
  scene.add(castle);
  const water = createWater(a, { y: WATER, color: look.water, waves: 0.75 }),
    splashes = createSplashes(scene, WATER);
  scene.add(water.mesh);

  const power = look.lamps ?? 1;
  if (dark) {
    stage.add(createGlow(lamps, { size: 2.4, strength: (a.stars ? 0.7 : 0.35) * power }));
    for (const p of lamps.slice(0, a.stars ? 6 : 4)) {
      const l = new THREE.PointLight('#ffc27a', (a.stars ? 60 : 14) * power, 26, 1.6);
      l.position.copy(p);
      l.position.x -= Math.sign(p.x) * 0.8;
      stage.add(l);
    }
  }
  const fires = hearths.length ? towerFires() : null;
  if (look.leaves) {
    const edge = [];
    for (const k of [-1, 1])
      edge.push(
        { from: [k * (WALL - 0.05), GATE + 3], to: [k * (WALL - 0.05), NEAR - 14], w: 1.1, n: 760 },
        { from: [k * (KERB - 0.02), -30], to: [k * (KERB - 0.02), NEAR - 14], w: 0.8, n: 520 },
        { from: [k * KERB, -30], to: [k * KERB, NEAR - 14], w: KERB * 2, n: 170 },
      );
    stage.add(createLeafLitter(edge, { ground: (x) => (Math.abs(x) > KERB ? STEP : 0), size: 0.15 }));
  }
  onUpdate((dt, time) => {
    fires?.update(time);
    water.update(dt);
    splashes.update(dt);
  });

  /** In beiden Türmen brennt es: Flammen in den Fenstern und oben in den offenen Laternen, davor flackert der Schein über den Putz. */
  function towerFires() {
    const at = (o, lift = 0) => [o.at[0] * K, (o.at[1] + lift) * K - 0.05, o.at[2] * K + GATE],
      open = hearths.filter((o) => !o.top),
      tops = hearths.filter((o) => o.top),
      inside = createFlames(open.flatMap((o) => [-0.24, 0.02, 0.26].map((d, i) => at({ at: [o.at[0] + d * o.out[1], o.at[1], o.at[2] - d * o.out[0]] }, o.low + (i % 2) * 0.03))), { size: [0.62, 1.05], strength: 0.3 }), // prettier-ignore
      beacon = createFlames(tops.map((o) => at(o)), { size: [1.5, 2.1] }), // prettier-ignore
      sparks = createEmbers([...tops.map((o) => at(o, 0.8)), ...open.map((o) => at(o, 0.4))], { per: 16, height: 6, spread: 0.45, wind: 0.35, size: 0.07 }), // prettier-ignore
      lights = [-1, 1].map((k) => {
        const l = new THREE.PointLight('#ff8a3a', 0, 26, 1.7);
        l.position.set(k * 3.6, 9.4, GATE + 4.2);
        return l;
      });
    stage.add(
      inside.object,
      beacon.object,
      sparks.object,
      createGlow(open.map((o) => at(o)), { color: '#ff8a3a', size: 3.6, strength: 0.16 }), // prettier-ignore
      createGlow(tops.map((o) => at(o, 0.9)), { color: '#ff9a4a', size: 9, strength: 0.35 }), // prettier-ignore
      ...lights,
    );
    return {
      update(time) {
        inside.update(time);
        beacon.update(time);
        sparks.update(time);
        lights.forEach((l, i) => (l.intensity = 78 * flicker(time, i)));
      },
    };
  }

  /** Liegt der Punkt in einer der beiden Ausbuchtungen? */
  const bay = (x, z) => {
    const p = x > 0 ? NICHE : BAY;
    return z > p.z[0] && z < p.z[1] && Math.abs(x) < p.out;
  };
  return {
    bounds: { x: KERB - 0.2, z: 14.6 },
    waterY: WATER,
    net: grid.userData,
    statue,
    lamps: dark ? lamps : [],
    onWater: (x, z) => splashes.at(x, z, 1.6),
    ground: (x, z) => {
      const d = Math.abs(x);
      if (z < GATE + 0.4) return { y: d < 1.4 ? 0 : 9, kind: d < 1.4 ? 'stone' : 'wall' };
      if (d < KERB) return { y: 0, kind: 'stone' };
      if (d < WALL) return { y: STEP, kind: 'stone' };
      if (bay(x, z)) return { y: STEP, kind: 'stone' };
      if (d < WALL + 0.42) return { y: RAIL + STEP, kind: 'wall' };
      return { y: WATER, kind: 'water' };
    },
    keepInside: (p) => {
      p.x = clamp(p.x, -34, 34);
      p.z = clamp(p.z, GATE + 8, NEAR);
      p.y = clamp(p.y, Math.abs(p.x) < WALL + 1 ? 1 : WATER + 1.5, 26);
    },
  };
}
