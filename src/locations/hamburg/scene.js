import * as THREE from 'three';
import { createThemedNet } from '../../assets/nets.js';
import { COURT } from '../../world/court.js';
import { createPlaza } from '../../assets/street/plaza.js';
import { streetMaterials } from '../../assets/street/materials.js';
import { Batch } from '../../assets/street/batch.js';
import { palaceMaterials, balusters } from '../../assets/palace/masonry.js';
import { arcadeWing, clockTower, cornerBlock, palazzoWing } from '../../assets/palace/wings.js';
import { createFountain } from '../../assets/fountain.js';
import { cafeTable, closedParasol, createBushes, planter } from '../../assets/street/cafe.js';
import { lampPost } from '../../assets/bridge/railing.js';
import { createGlow } from '../../assets/glow.js';
import { createSpruces } from '../../assets/alpine/spruce.js';
import { createFestoon, createTreeLights } from '../../assets/fairy-lights.js';
import { createCarousel } from '../../assets/market/carousel.js';
import { createStalls } from '../../assets/market/stalls.js';
import { createStars } from '../../assets/market/star.js';
import { createLightNet } from '../../assets/light-net.js';
import { createSnowCaps } from '../../assets/winter/snow-caps.js';
import { clamp, rng } from '../../core/noise.js';
import { quality } from '../../core/quality.js';

/** Grundriss des Hofs in Metern: Ecken der Flügel als [x, z], alles von links nach rechts gelesen. */
const LEFT = { from: [-20.1, 36], to: [-13.2, -35.5], bays: 18 },
  CORNER = { from: [-13.2, -35.5], to: [-3.6, -38] },
  RIGHT = { from: [-3.4, -37.4], to: [33, -20], bays: 8, gate: 2 },
  EAST = { from: [33, -20], to: [38, 34], bays: 12 },
  SOUTH = { from: [38, 34], to: [-20, 34], bays: 13, gate: 6 },
  FOUNTAIN = [-7.4, -24.5];

/** Weihnachtsmarkt in Runde 2: Baum { x, z, h }, Karussell und Buden. */
const FAIR = {
  tree: { x: 4.2, z: -27.2, h: 12.5 },
  carousel: { at: [15.6, -18.2], radius: 3.1 },
  stalls: [
    { at: [-13.6, -13.6], turn: 1.35, kind: 'lebkuchen', wood: '#7a5232' },
    { at: [-14.1, -8.6], turn: 1.45, kind: 'gluehwein', wood: '#6a4428' },
    { at: [-14.5, -3.6], turn: 1.5, kind: 'schmuck', wood: '#80583a' },
    { at: [10.2, -26.2], turn: -0.35, kind: 'maronen', wood: '#6e4a2c' },
    { light: true, at: [17.5, -9.6], turn: -1.05, kind: 'spielzeug', wood: '#7a5232' },
    { at: [-12.8, -19.1], turn: 1.2, kind: 'kerzen', wood: '#6e4a2c' },
    { light: true, at: [-14.9, 1.5], turn: 1.5, kind: 'wurst', wood: '#7a5232' },
    { at: [-15.3, 6.9], turn: 1.52, kind: 'maronen', wood: '#6a4428' },
    { light: true, at: [16.7, -4.2], turn: -1.35, kind: 'wurst', wood: '#80583a' },
    { at: [16, 1.2], turn: -1.48, kind: 'schmuck', wood: '#6e4a2c' },
    { light: true, at: [15.8, 6.6], turn: -1.52, kind: 'gluehwein', wood: '#7a5232' },
    { at: [15.8, 12], turn: -1.55, kind: 'kerzen', wood: '#75502f' },
    { at: [-0.6, -30.2], turn: 0.05, kind: 'gluehwein', wood: '#75502f' },
  ],
};

/** Lage einer Wand von `from` nach `to`: x läuft an der Wand entlang, +z zeigt in den Hof. */
const along = ({ from: [x0, z0], to: [x1, z1] }) => {
  const L = Math.hypot(x1 - x0, z1 - z0);
  return { L, at: new THREE.Matrix4().makeRotationY(-Math.atan2(z1 - z0, x1 - x0)).setPosition(x0, 0, z0) };
};

export function buildHamburg({ scene, stage, shared, atmosphere: a, sun, onUpdate }, look) {
  Object.assign(sun.shadow.camera, { left: -26, right: 30, top: 34, bottom: -26, far: 200 });
  sun.shadow.normalBias = 0.05;
  const dark = a.stars ? 1 : a.time === 'abend' ? 0.6 : 0.25,
    r = rng(41),
    mats = { ...streetMaterials(shared, { lit: dark, style: 'office' }), ...palaceMaterials(shared) };
  mats.statue = mats.bronze;

  stage.add(
    createPlaza(shared, {
      ...look.plaza,
      area: [110, 100, -12],
      rain: () => a.air.rain,
      swept: look.winter && [6.6, 15.2],
    }),
  );
  const net = look.winter ? createLightNet(shared, { post: '#8c2f2a' }) : { object: createThemedNet(shared, 'hafen') }; // prettier-ignore
  stage.add(net.object);

  // ---- Gebäude ----
  const b = new Batch(),
    build = (o, f) => {
      const { L, at } = along(o);
      b.at = at;
      return f(L);
    };
  build(LEFT, (L) => arcadeWing(b, L, { ...look.rathaus, bays: LEFT.bays, gables: 8 }, r));
  build(CORNER, (L) => cornerBlock(b, L, look.corner, r));
  build(RIGHT, (L) => palazzoWing(b, L, { ...look.boerse, bays: RIGHT.bays, gate: RIGHT.gate }, r));
  // Die beiden Flügel hinter der Kamera sieht man nur beim Umschauen und in den Spiegelungen
  for (const o of [EAST, SOUTH]) build(o, (L) => palazzoWing(b, L, { ...look.boerse, ...o }, r));
  b.at = new THREE.Matrix4().makeTranslation(-36, 0, -52);
  clockTower(b, look.rathaus);
  b.at = new THREE.Matrix4();
  scene.add(b.build(mats));

  // ---- Brunnen und was im Hof steht ----
  const fountain = createFountain(mats, r, { ...look.fountain, frozen: look.winter });
  fountain.object.position.set(FOUNTAIN[0], 0, FOUNTAIN[1]);
  stage.add(fountain.object);
  const lamps = [[-9.4, -14.5], [9.2, -26.5], [16.5, -21], [-10.8, 6], ...(look.winter ? [[10, 1.5]] : [])].map(
    ([x, z]) => lampPost(b, x, 0, z, { h: 3.9, color: look.lamp }),
  );
  // niedrige Balustrade vor dem hellen Flügel
  build(RIGHT, (L) => {
    const s = L / RIGHT.bays;
    balusters(b, 'ashlar', 0.6, s * RIGHT.gate - 0.6, 0, 1.6, look.boerse.trim, 0.32);
    balusters(b, 'ashlar', s * (RIGHT.gate + 1) + 0.6, L - 1, 0, 1.6, look.boerse.trim, 0.32);
  });
  b.at = new THREE.Matrix4();
  const green = [];
  for (const [x, z, k] of look.winter
    ? []
    : [
        [-11.6, -8.5, 1],
        [-11.3, -11.4, 0.85],
        [-11, -17.6, 0.8],
        [11.5, -22.5, 0.9],
      ]) {
    planter(b, x, z, k, look.planter);
    green.push([x, 0.95 * k, z, k]);
  }
  if (!look.winter) {
    for (const z of [-3.6, -7, 1]) closedParasol(b, -13, z, { cloth: look.parasol });
    for (const [x, z, turn] of [
      [-12.2, -5.4, 0.3],
      [-12.3, -1.2, 1.2],
      [-12.6, 2.6, -0.4],
    ])
      cafeTable(b, x, z, turn);
  }
  stage.add(b.build(mats));
  if (green.length) stage.add(createBushes(green, { color: look.plants }));
  if (dark > 0.3) {
    stage.add(createGlow(lamps, { size: 2.6, strength: a.stars ? 0.7 : 0.35 }));
    for (const p of lamps) {
      const l = new THREE.PointLight('#ffc27a', a.stars ? 60 : 16, 26, 1.6);
      l.position.copy(p);
      stage.add(l);
    }
  }
  const fair = look.winter ? christmasFair() : null;
  onUpdate((dt, time) => {
    fountain.update(dt);
    fair?.update(dt, time);
    net.update?.(time);
  });

  /** Weihnachtsmarkt: großer Baum, von dem Lichterketten zu den Fassaden laufen, Karussell, Buden, Sterne in den Arkaden. */
  function christmasFair() {
    const { tree, carousel, stalls } = FAIR,
      ride = createCarousel(carousel),
      huts = createStalls(shared, stalls, { lights: quality.scatter > 0.7 ? 4 : 2 }),
      lights = createTreeLights([tree.x, 0.2, tree.z], tree.h * 0.98, { turns: 11, count: 240, wide: 0.27, colors: ['#ffd08a', '#ffd08a', '#ff5a3a', '#ffd08a'] }), // prettier-ignore
      top = [tree.x, tree.h + 0.35, tree.z],
      // Zeltdach aus Lichterketten: von der Spitze des Baums zu beiden Flügeln
      chains = [
        ...[-20, -11, -2, 8].map((z) => [LEFT.to[0] - ((z - LEFT.to[1]) * 6.9) / 71.5 + 0.3, 9.4, z]),
        ...[0.35, 0.55, 0.78].map((t) => [RIGHT.from[0] + 36.4 * t, 9.2, RIGHT.from[1] + 17.4 * t + 0.4]),
        [31, 9, -8],
        [32, 9, 6],
      ].map((to, i) =>
        createFestoon({ from: top, to, sag: 1.5 + (i % 3) * 0.3, gap: 0.62, size: 0.045, glow: 0.5, strength: 0.45 }),
      ),
      stars = createStars([
        [tree.x, tree.h + 0.35, tree.z, 0.75],
        ...lamps.map((p) => [p.x, p.y - 1, p.z + 0.02, 0.18]),
      ]),
      heaps = createSnowCaps([
        // Vom Platz geschobener Schnee und eine Wehe am Fuß der Arkaden
        { from: [-7.4, -16], to: [-7.4, 15.4], y: 0, w: 0.9, h: 0.34 },
        { from: [7.4, -16], to: [7.4, 15.4], y: 0, w: 0.9, h: 0.34 },
        { from: [-7.2, -16.3], to: [7.2, -16.3], y: 0, w: 0.8, h: 0.3 },
      ]),
      ice = [];
    // Schnee auf Beckenrand, Stufe und Schale des Brunnens
    for (const [R, y, w, h] of [
      [2.22, 1.2, 0.3, 0.1],
      [3.2, 0.31, 0.9, 0.16],
      [1.63, 3.08, 0.2, 0.09],
    ])
      for (let i = 0; i < 24; i++) {
        const p = (k) => [FOUNTAIN[0] + Math.sin((k / 24) * 6.2832) * R, FOUNTAIN[1] + Math.cos((k / 24) * 6.2832) * R];
        ice.push({ from: p(i), to: p(i + 1.15), y, w, h });
      }
    stage.add(
      createSpruces([{ x: tree.x, y: 0.1, z: tree.z, h: tree.h }], 9, { fine: true, shadow: true }),
      lights.object,
      ride.object,
      huts.object,
      stars.object,
      heaps,
      createSnowCaps(ice),
      ...chains.map((c) => c.object),
    );
    return {
      stops: huts.stops,
      counters: huts.counters,
      update(dt, time) {
        ride.update(dt, time);
        huts.update(dt, time);
        lights.update(time);
        stars.update(time);
        chains.forEach((c, i) => c.update(time + i * 0.7));
      },
    };
  }
  /** Buden, Karussell und Baum stehen Bällen im Weg. */
  const blocked = (x, z) =>
    look.winter &&
    (FAIR.stalls.some(({ at }) => Math.hypot(x - at[0], z - at[1]) < 1.4) ||
      Math.hypot(x - FAIR.carousel.at[0], z - FAIR.carousel.at[1]) < 3.5 ||
      Math.hypot(x - FAIR.tree.x, z - FAIR.tree.z) < 2.4);

  /** Abstand vor (+) oder hinter (-) einer Wand. */
  const front = ({ from: [x0, z0], to: [x1, z1] }, x, z) =>
    ((x1 - x0) * (z - z0) - (z1 - z0) * (x - x0)) / Math.hypot(x1 - x0, z1 - z0);
  return {
    bounds: { x: 8.2, z: 15 },
    stops: fair?.stops,
    counters: fair?.counters,
    ground: (x, z) => {
      if (front(LEFT, x, z) < 0 || front(RIGHT, x, z) < 1.7 || (x < -2 && front(CORNER, x, z) < 0))
        return { y: 9, kind: 'wall' };
      if (blocked(x, z)) return { y: 3, kind: 'wall' };
      if (Math.hypot(x - FOUNTAIN[0], z - FOUNTAIN[1]) < 2.4) return { y: 1.2, kind: 'wall' };
      if (Math.hypot(x - FOUNTAIN[0], z - FOUNTAIN[1]) < fountain.radius) return { y: 0.3, kind: 'stone' };
      return { y: 0, kind: 'stone' };
    },
    keepInside: (p) => {
      p.z = clamp(p.z, -32, 30);
      const left = -16.8 - (p.z - 0) * 0.0965;
      p.x = clamp(p.x, left + 2, 30);
      while (front(RIGHT, p.x, p.z) < 2.5 && p.z < 30) p.z += 0.5;
      p.y = clamp(p.y, 0.8, 20);
    },
  };
}
