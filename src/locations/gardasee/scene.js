import * as THREE from 'three';
import { createThemedNet } from '../../assets/nets.js';
import { createPrints } from '../../assets/prints.js';
import { createWater, createSplashes } from '../../world/water.js';
import { createCliff } from '../../world/cliff.js';
import { createTerrain } from '../../world/terrain.js';
import { createForest } from '../../world/forest.js';
import { createMist } from '../../world/mist.js';
import { createClayCourt } from '../../assets/clay.js';
import { createBursts } from '../../assets/burst.js';
import { createBuoy } from '../../assets/buoy.js';
import { createRunabout, createFerry } from '../../assets/boats.js';
import { Batch } from '../../assets/street/batch.js';
import { Flowers } from '../../assets/street/props.js';
import { balustrade, limestone, paving, urn } from '../../assets/garden/stone.js';
import { Greenery } from '../../assets/garden/plants.js';
import { umpireChair, lounger, sunshade } from '../../assets/garden/furniture.js';
import { surfaceMaterial } from '../../core/materials.js';
import { fbm, ridged, smoothstep, clamp, rng, lerp } from '../../core/noise.js';
import { createFloatingLights, createLampions } from '../../assets/lampions.js';
import { createGlow } from '../../assets/glow.js';
import { createVilla } from './villa.js';

const WATER = -1.5;
/** Terrasse: Sandplatz mit Auslauf, Steinplatten bis `EDGE`. Vorn und rechts liegt der See, links der Garten. */
const CLAY = { x: 7.3, z: 17.2 },
  EDGE = { left: -9.6, right: 12.2, front: -20.6, back: 30 };
const PARK = { x: -92, z: -128 };

/** Rechte Seeseite: Fuß und Oberkante der Felswand. */
const cliffFoot = (z) =>
    136 + 70 * fbm(z * 0.0065, 2.3, 3) - 92 * smoothstep(-650, -1050, z) + 230 * smoothstep(-1150, -1700, z),
  cliffTop = (z) => (300 + 210 * fbm(z * 0.0042 + 7, 1.5, 3)) * (1 - 0.62 * smoothstep(-420, -1250, z));

/** Der See läuft nach -z. Rechts fällt die Felswand ins Wasser, links hinten stehen blaue Berge, davor die Landzunge mit dem Park. */
export function gardaHeight(x, z) {
  // Hinter der Felswand (world/cliff.js) steigt das Land weiter an, davor ist überall See
  const d = x - cliffFoot(z) - 190,
    right = d > -40 ? -9 + smoothstep(-40, 0, d) * (cliffTop(z) * 0.82) + Math.max(0, d) * 0.4 : -9;
  // Berge links und ganz hinten
  const l = -x - 330 - 60 * fbm(z * 0.003, 8, 3) - smoothstep(-900, -2600, z) * -170,
    back = smoothstep(-4200, -6200, z) * 700;
  let left = -9;
  if (l + back > -10)
    left =
      -9 +
      smoothstep(-10, 5, l + back) * 10 +
      820 * (1 - Math.exp(-Math.max(0, l + back) / 620)) * (0.5 + 0.75 * ridged(x * 0.0009, z * 0.0007 + 3, 5, 6));
  const q = Math.hypot((x - PARK.x) / 66, (z - PARK.z) / 34) + 0.1 * fbm(x * 0.03, z * 0.03, 3),
    park = -9 + 8.7 * smoothstep(1.02, 0.86, q);
  // Ufer hinter und neben der Terrasse, dahinter steigt das Land an
  const shoreZ = -13 - 6 * smoothstep(-30, -70, x) + 3 * fbm(x * 0.05, 4.4, 2),
    inland = Math.min(z - shoreZ, EDGE.left + 2 - x + smoothstep(18, 34, z) * 400),
    bank =
      inland > -6
        ? -9 +
          smoothstep(-6, 0, inland) * 8.72 +
          smoothstep(70, 420, z) * 260 * (0.6 + ridged(x * 0.002, z * 0.002, 4, 5))
        : -9;
  return Math.max(right, left, park, bank);
}

/** Sommerfest am See: Papierlaternen um den Platz, treibende Lichter auf dem Wasser, erleuchtete Dörfer am Ufer. */
function createParty({ lampions, lights, wind = 0.3 }) {
  const { left: L, right: R, front: F } = EDGE,
    H = 3.7,
    row = (x, zs) => zs.slice(1).map((z, i) => [[x, H, zs[i]], [x, H, z]]), // prettier-ignore
    lines = [
      ...row(L + 0.95, [F + 1, -12.4, -4.2, 4.2, 12.6, 21]),
      ...row(R - 0.95, [F + 1, -12.4, -4.2, 4.2, 12.6, 21]),
      [[L + 0.95, H, F + 1], [1.3, H, F + 0.75]], // prettier-ignore
      [[1.3, H, F + 0.75], [R - 0.95, H, F + 1]], // prettier-ignore
    ],
    r = rng(23),
    shore = [];
  // Dörfer: Fensterlichter dicht am Wasser, nach oben immer weniger
  for (let i = 0; i < 9000 && shore.length < 230; i++) {
    const x = -760 + r() * 700,
      z = -300 - r() * 2100,
      y = gardaHeight(x, z);
    if (y < WATER + 2 || y > 26 + 130 * r() ** 4 || fbm(z * 0.006, 3.1, 2) < 0.02) continue;
    shore.push([x, y + 3, z]);
  }
  return [
    createLampions(lines, { colors: lampions, wind, sag: 0.75, gap: 1.35 }),
    createFloatingLights({ area: [-46, 74, -105, -24], y: WATER, count: lights, clear: (x, z) => gardaHeight(x, z) < WATER - 1.5 }), // prettier-ignore
    { object: createGlow(shore, { color: '#ffc27c', size: 17, strength: 1.2 }) },
  ];
}

export function buildGardasee({ scene, stage, shared, renderer, atmosphere: a, sun, onUpdate }, look) {
  Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25 });
  const lit = a.stars ? 1 : a.time === 'abend' ? 0.5 : 0;
  const water = createWater(a, {
    y: WATER,
    color: look.water,
    other: look.shallow,
    seam: 'p.x - (p.y + 40.) * .28',
    waves: look.waves,
  });
  scene.add(water.mesh);
  scene.add(
    createTerrain(shared, {
      height: gardaHeight,
      sizeX: 2600,
      minZ: -7200,
      maxZ: 2500,
      cx: 60,
      cz: -190,
      nx: 310,
      nz: 410,
      palette: look.land,
      forestLine: 420,
      waterY: WATER,
      cliffs: true,
    }),
  );

  const r = rng(17),
    trees = [];
  const put = (kind, x, z, h, lift = 0) => trees.push({ kind, x, y: gardaHeight(x, z) + lift, z, h });
  for (let i = 0; i < 900 && trees.length < 230; i++) {
    const x = PARK.x + (r() - 0.5) * 120,
      z = PARK.z + (r() - 0.5) * 60;
    if (gardaHeight(x, z) < -0.6) continue;
    const front = z > PARK.z + 8;
    const q = r();
    // Am Ufer schließen Büsche den Wald nach unten ab
    if (front && q < 0.4) put('busch', x, z, 2.5 + r() * 3.5);
    else put(q < 0.58 ? 'zypresse' : q < 0.8 ? 'ulme' : 'laub', x, z, 13 + r() * 9);
  }
  // In der Wand halten sich Büsche und kleine Bäume auf den Absätzen
  const cliff = createCliff(shared, { foot: cliffFoot, top: cliffTop, from: 120, to: -1750, palette: look.cliff });
  scene.add(cliff.mesh);
  for (const [x, y, z, flat] of cliff.ledges(6500)) {
    const q = r();
    if (flat < 0.62 || q < 0.45) trees.push({ kind: 'busch', x, y: y - 0.6, z, h: 2.5 + r() * 4 });
    else trees.push({ kind: q < 0.52 ? 'zypresse' : q < 0.8 ? 'laub' : 'eiche', x, y: y - 0.8, z, h: 5 + r() * 7 });
  }
  for (let i = 0; i < 1500; i++) {
    const x = -20 - r() * 260,
      z = 66 + r() * 260,
      y = gardaHeight(x + 100, z);
    if (Math.abs(x) < 20 && z < 80) continue;
    trees.push({ kind: r() < 0.3 ? 'zypresse' : 'laub', x: x + 100, y, z, h: 9 + r() * 8 });
  }
  // Zypressen im Garten neben dem Platz
  for (let i = 0; i < 6; i++)
    trees.push({ kind: 'zypresse', x: EDGE.left - 4.2 - (i % 2) * 0.5, y: 0, z: -12.5 + i * 7.2, h: 9.5 + r() * 2 });
  scene.add(createForest(shared, trees, { renderer }));
  const mist = createMist(
    a,
    [
      [-200, 60, -2300, 2400, 220],
      [200, 40, -1500, 1500, 120],
      [-500, 130, -3200, 2600, 320],
    ],
    a.stars ? 0.15 : 0.32,
  );
  scene.add(mist.group);

  // Terrasse, Platz und Netz
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(EDGE.right - EDGE.left, EDGE.back - EDGE.front).rotateX(-Math.PI / 2),
    paving(shared, look.floor, 0.9),
  );
  floor.position.set((EDGE.left + EDGE.right) / 2, -0.006, (EDGE.front + EDGE.back) / 2);
  floor.receiveShadow = true;
  stage.add(floor);
  stage.add(
    createClayCourt(shared, { halfX: CLAY.x, halfZ: CLAY.z, clay: look.clay, line: look.lines }),
    createThemedNet(shared, 'riviera'),
  );
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 62).rotateX(-Math.PI / 2),
    surfaceMaterial(shared, {
      color: '#4a6a2a',
      roughness: 0.95,
      key: 'lawn',
      surface: /* glsl */ `vec2 q = vWPos.xz; vec4 n = texture2D(uNoise, q * .09), f = texture2D(uNoise, q * 2.1), g = texture2D(uNoise, q * .6); float near = smoothstep(60., 12., length(vViewPosition)); col *= .84 + .1 * smoothstep(.46, .54, abs(fract((q.x + q.y) / 6.4) - .5) * 2.) + .42 * (n.r - .4) + .5 * (f.g - .5) * near + .3 * (g.b - .5); col = mix(col, col * vec3(1.35, 1.12, .7), smoothstep(.45, .75, n.g * .6 + g.r * .4) * .45); col = mix(col, vec3(.8, .83, .88), uSnow * smoothstep(.36, .6, n.r) * .9); bump = f.g * .012 * near;`,
    }),
  );
  lawn.position.set(EDGE.left - 29, -0.04, 17.5);
  lawn.receiveShadow = true;
  scene.add(lawn);

  const b = new Batch(),
    flowers = new Flowers(6),
    green = new Greenery(4),
    { left: L, right: R, front: F, back: B } = EDGE;
  // Kaimauer zum See, Balustraden, Treppe zum Bootssteg
  b.box('stone', R - L + 0.6, 3.4, 0.7, (L + R) / 2, -1.72, F + 0.2);
  b.box('stone', 0.7, 3.4, B - F, R - 0.05, -1.72, (F + B) / 2);
  balustrade(b, flowers, [L, F + 0.35], [R - 0.4, F + 0.35]);
  balustrade(b, flowers, [R - 0.4, F + 0.35], [R - 0.4, B - 4]);
  b.box('stone', 2.4, 0.3, 9, R + 1.6, -0.95, -6);
  for (const z of [-9.5, -6, -2.5])
    b.add('plain', new THREE.CylinderGeometry(0.13, 0.13, 3.4, 10), R + 2.7, -0.4, z, '#f3efe4');
  for (const z of [-9.5, -6, -2.5]) {
    b.add('plain', new THREE.CylinderGeometry(0.135, 0.135, 0.35, 10), R + 2.7, 0.85, z, '#1f3a5f');
    b.add('plain', new THREE.SphereGeometry(0.15, 12, 8), R + 2.7, 1.32, z, '#c9a03c');
  }
  // Garten links: geschnittene Hecke, Zitronenbäume
  green.hedge(L + 0.45, 0, -1, 0.7, 0.75, 37);
  for (let i = 0; i < 6; i++) green.lemon(b, L + 1.55, -15.5 + i * 6.2, 0.95);
  for (const [x, z, s] of [
    [-17.5, -6, 1.1],
    [-20, 4, 1.4],
    [-16.5, 13, 0.9],
  ]) {
    green.ball(x, s * 0.7, z, s, { light: 0.2 });
    flowers.ball(b.at, x, s * 0.7, z, s * 1.02, ['#e88ab0', '#f6d3df', '#d8487e']);
  }
  // Rechts am Wasser: Liegen und Schirme, dazwischen Schiedsrichterstuhl und Bänke
  for (const z of [-11, 7.5]) {
    sunshade(b, 9.75, z);
    lounger(b, 9.1, z + 0.4, 1.35);
    lounger(b, 9.1, z - 1.3, 1.35, { towel: '#c79a3b' });
  }
  umpireChair(b, -6.35, 0);
  sunshade(b, -7.0, 5.2, { r: 1.25, h: 2.6 });
  sunshade(b, -7.0, -5.2, { r: 1.25, h: 2.6 });
  for (const [x, z] of [
    [L + 1, F + 1.6],
    [R - 1.7, F + 1.6],
    [L + 1, 22],
    [R - 1.7, 22],
  ]) {
    b.box('stone', 0.8, 0.55, 0.8, x, 0.27, z);
    urn(b, flowers, x, 0.55, z, { size: 1.35 });
  }
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
    cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide });
  stage.add(b.build({ stone: limestone(shared, look.stone), plain, cloth }), flowers.build(), green.build());

  const villa = createVilla(shared, { lit });
  villa.position.set(1, 0, 46);
  scene.add(villa);
  const boat = createRunabout(),
    ferry = createFerry(shared, { lit });
  ferry.position.set(PARK.x + 76, WATER, PARK.z + 6);
  ferry.rotation.y = -1.35;
  ferry.scale.setScalar(0.85);
  scene.add(boat, ferry);
  const buoys = Array.from({ length: 13 }, (_, i) => {
    const big = i % 6 === 3,
      m = createBuoy(big ? '#e2561f' : '#f3efe6', big ? 0.42 : 0.17);
    m.position.set(-44 + i * 7.5, WATER, -41 - Math.sin(i * 0.5) * 7);
    scene.add(m);
    return m;
  });
  if (lit)
    for (const [x, z] of [
      [L + 1, -12],
      [L + 1, 11],
      [R - 1, -12],
      [R - 1, 11],
    ]) {
      const p = new THREE.PointLight('#ffc27a', 60 * lit, 26, 1.7);
      p.position.set(x, 3.4, z);
      stage.add(p);
    }

  const party = look.party ? createParty(look.party) : null;
  if (party) scene.add(...party.map((p) => p.object));
  const splashes = createSplashes(scene, WATER),
    // Schuhe und Bälle hinterlassen Spuren im Ziegelmehl
    prints = createPrints(stage, shared, { shoes: true, feet: 260, balls: 60, color: '#5f2712', opacity: 0.42, life: [75, 110] }), // prettier-ignore
    puffs = createBursts(stage, { color: look.clay, glow: '#4a1c0c', count: 140 }),
    onClay = (p) => Math.abs(p.x) < CLAY.x && Math.abs(p.z) < CLAY.z,
    swell = clamp(0.5 + a.wind * 0.6, 0, 1.6);
  onUpdate((dt, t) => {
    water.update(dt);
    mist.update(dt);
    splashes.update(dt);
    puffs.update(dt);
    party?.forEach((p) => p.update?.(t));
    boat.position.set(R + 4.1, WATER + 0.28 + Math.sin(t * 1.1) * 0.05 * swell, -5.6);
    boat.rotation.set(Math.sin(t * 0.8) * 0.012, 0.03, Math.sin(t * 1.2) * 0.03 * swell);
    buoys.forEach((m, i) => {
      m.position.y = WATER + 0.05 + Math.sin(t * 1.3 + i) * 0.05 * swell;
    });
  });
  return {
    bounds: { x: 5.6, z: 14.4 },
    waterY: WATER,
    ground: (x, z) => {
      if (x > R || z < F) return { y: WATER, kind: 'water' };
      if (x < L + 0.8 && x > L + 0.1 && Math.abs(z + 1) < 18.5) return { y: 0.75, kind: 'wall' };
      if (x > R - 0.65 || z < F + 0.6) return { y: 1, kind: 'wall' };
      return { y: 0, kind: Math.abs(x) < CLAY.x && Math.abs(z) < CLAY.z ? 'clay' : 'stone' };
    },
    onWater: (x, z, size) => splashes.at(x, z, size),
    onBounce: (p, v) => {
      if (v < 0.6 || !onClay(p)) return;
      puffs.at(p, clamp(v / 9, 0.12, 0.5));
      prints.ball(p, clamp(v / 5, 0.6, 1.1));
    },
    onStep: (p, yaw, side) => {
      if (!onClay(p)) return;
      prints.foot(p, yaw, side);
      puffs.at(p, 0.1);
    },
    keepInside: (p) => {
      p.x = clamp(p.x, -34, 30);
      p.z = clamp(p.z, -40, 36);
    },
  };
}
