import * as THREE from 'three';
import { createWater, createSplashes } from '../../world/water.js';
import { createTerrain } from '../../world/terrain.js';
import { createForest } from '../../world/forest.js';
import { createMist } from '../../world/mist.js';
import { fbm, ridged, smoothstep, rng, clamp } from '../../core/noise.js';
import { createRowboat } from '../../assets/rowboat.js';
import { createBuoy } from '../../assets/buoy.js';
import { createGlow } from '../../assets/glow.js';
import { createSpray } from '../../assets/spray.js';
import { createPontoon, DECK } from './pontoon.js';
import { createCastle } from './castle.js';
import { gneiss, createBoulders } from '../../assets/rock.js';
import { createDuneGrass } from '../../assets/beach/sand.js';

const WATER = -0.62,
  CASTLE = { x: 82, z: -150, ground: 7 };

/** Der See läuft nach hinten (negatives z) und biegt in der Ferne leicht ab. */
const middle = (z) => 260 * Math.sin(z * 0.00055) + 14 * Math.sin(z * 0.009);
const halfWidth = (z) => 175 + 46 * fbm(z * 0.004, 3.7, 3) + smoothstep(-600, -3000, z) * 60;

export function lochHeight(x, z) {
  const side = x > middle(z) ? 1 : -1,
    d = Math.abs(x - middle(z)) - halfWidth(z) + 16 * fbm(x * 0.012, z * 0.012, 3, 256, side + 4);
  const end = smoothstep(-3600, -4700, z) * 520;
  const inland = d + end;
  let h = -5;
  if (inland > -12) {
    const up = Math.max(0, inland);
    const ridge =
      0.62 + 0.75 * ridged(x * 0.0011 + 4, z * 0.0009, 5, side + 2) + 0.25 * fbm(x * 0.0006, z * 0.0007, 2, 256, 9);
    h =
      -5 +
      smoothstep(-12, 3, inland) * 6 +
      (330 * (1 - Math.exp(-up / 330)) + up * 0.05) * ridge * (0.75 + 0.25 * smoothstep(0, 90, up)) +
      fbm(x * 0.02, z * 0.02, 4) * smoothstep(0, 80, up) * 14;
  }
  // Landzunge, auf der die Burg steht
  const px = (x - CASTLE.x - 34) / 92,
    pz = (z - CASTLE.z) / 62,
    q = Math.sqrt(px * px + pz * pz) + 0.12 * fbm(x * 0.03, z * 0.03, 3);
  const prom =
    -5 + (CASTLE.ground + 5) * smoothstep(1.02, 0.7, q) + smoothstep(0.75, 0.2, q) * fbm(x * 0.04, z * 0.04, 3) * 1.4;
  return Math.max(h, prom);
}

/** Flache Landzunge rechts hinter dem Ponton, unten Kies, oben Gras. Sie kommt vom rechten Ufer herüber und endet bei `SPIT.tip`. */
const SPIT = { tip: 8.2, z: -27 };
export function spitHeight(x, z) {
  const u = x - SPIT.tip,
    half = 3.3 + Math.max(0, u) * 0.085 + 0.9 * fbm(x * 0.16, 7.1, 2),
    mid = SPIT.z - 0.05 * u + 2.2 * Math.sin(u * 0.07),
    d = half - Math.hypot(Math.max(0, half - u), z - mid) + 0.5 * fbm(x * 0.7, z * 0.7, 3) - 0.2;
  if (d < 0) return WATER + d * 0.45;
  return (
    WATER + 0.2 * Math.min(d, 1) + 1.45 * smoothstep(0.5, 3, d) + 0.16 * fbm(x * 0.9, z * 0.9, 3) * smoothstep(0, 1, d)
  );
}

export function buildLochNess({ scene, stage, shared, renderer, atmosphere: a, onUpdate }, look) {
  const water = createWater(a, {
    y: WATER,
    color: look.water,
    waves: look.waves,
    foam: look.foam,
    lamps: look.lamps,
  });
  scene.add(water.mesh);
  scene.add(
    createTerrain(shared, {
      height: lochHeight,
      sizeX: 2300,
      minZ: -5400,
      maxZ: 1500,
      cx: 30,
      cz: -150,
      nx: 340,
      nz: 420,
      palette: look.land,
      forestLine: 230,
      waterY: WATER,
    }),
  );

  const r = rng(31),
    trees = [];
  for (let i = 0; i < 26000 && trees.length < 7200; i++) {
    const z = 250 - r() ** 1.5 * 1500,
      side = r() < 0.5 ? -1 : 1,
      x = middle(z) + side * (halfWidth(z) + r() ** 1.4 * 360 - 6),
      y = lochHeight(x, z);
    if (y < WATER + 1.4 || y > 235) continue;
    if (Math.hypot((x - CASTLE.x - 8) / 62, (z - CASTLE.z) / 62) < 1) continue;
    if (fbm(x * 0.012, z * 0.012, 3, 256, 60) + 0.42 - y / 420 < r() * 0.42) continue;
    const q = r(),
      kind = y < 26 + r() * 30 ? (q < 0.42 ? 'birke' : q < 0.85 ? 'eiche' : 'fichte') : q < 0.84 ? 'fichte' : 'birke';
    trees.push({ kind, x, y, z, h: (kind === 'fichte' ? 15 : 10) + r() * 8 });
  }
  // Büsche und einzelne Bäume um die Burg
  for (let i = 0; i < 70; i++) {
    const a = r() * 6.28,
      q = 30 + r() * 34,
      x = CASTLE.x + 8 + Math.cos(a) * q * 1.1,
      z = CASTLE.z + Math.sin(a) * q * 0.8,
      y = lochHeight(x, z);
    if (y > WATER + 1.6)
      trees.push({ kind: r() < 0.6 ? 'eiche' : 'birke', x, y, z, h: r() < 0.75 ? 1.8 + r() * 2.2 : 6 + r() * 4 });
  }
  scene.add(createForest(shared, trees, { renderer }));

  scene.add(
    createTerrain(shared, {
      height: spitHeight,
      sizeX: 185,
      minZ: -62,
      maxZ: -8,
      cx: 13,
      cz: SPIT.z,
      nx: 260,
      nz: 90,
      palette: look.land,
      waterY: WATER,
    }),
  );
  const tufts = [],
    stones = [];
  for (let i = 0; i < 2600; i++) {
    const x = SPIT.tip + r() ** 1.6 * 70,
      z = SPIT.z + (r() - 0.5) * 22,
      y = spitHeight(x, z),
      up = y - WATER;
    if (up > 0.75 && fbm(x * 0.3, z * 0.3, 2) + r() * 0.5 > 0.62) tufts.push([x, y - 0.1, z]);
    else if (up > -0.12 && up < 0.3 && stones.length < 22) stones.push([x, y, z, 0.1 + r() ** 5 * 0.75, 1 + r() * 0.5]);
  }
  scene.add(
    createDuneGrass(shared, tufts, { color: '#7d7a42', wind: 0.5 + a.wind * 0.5 }),
    createBoulders(gneiss(shared, { color: look.land.rock, waterY: WATER }), stones),
  );

  const castle = createCastle(shared, CASTLE.ground);
  castle.position.set(CASTLE.x, 0, CASTLE.z);
  castle.rotation.y = 0.35;
  scene.add(castle);

  const mist = createMist(
    a,
    [
      [-60, 9, -420, 460, 34],
      [120, 14, -620, 620, 46],
      [-190, 26, -760, 560, 60],
      [40, 16, -1250, 1100, 80],
      [-150, 60, -1500, 1200, 130],
      [230, 70, -1100, 800, 120],
      [20, 30, -2300, 2200, 170],
    ],
    look.mist * (a.stars ? 0.35 : 1),
  );
  scene.add(mist.group);

  const { group: pontoon, poles } = createPontoon(shared, look.deck);
  stage.add(pontoon);
  const boat = createRowboat(shared, look.boat);
  scene.add(boat);
  const buoys = [
    [-15, -22],
    [-9, -44],
    [-24, 4],
    [26, -6],
  ].map(([x, z]) => {
    const b = createBuoy();
    b.position.set(x, WATER, z);
    scene.add(b);
    return b;
  });
  if (a.stars || a.time === 'abend') {
    for (const p of poles) p.lamp.add(createGlow([[0, 0, 0]], { size: 2.6, strength: a.stars ? 0.8 : 0.4 }));
    for (const p of poles) p.glass.material.emissiveIntensity = a.stars ? 5 : 2;
    if (a.stars)
      for (const p of poles) {
        const l = new THREE.PointLight('#ffb668', 46, 22, 1.7);
        // Etwas neben der Laterne, sonst gleißt der Mast gleich daneben weiß
        l.position.set(p.x - Math.sign(p.x) * 0.7, p.y - 0.1, p.z);
        stage.add(l);
      }
  }

  const splashes = createSplashes(scene, WATER),
    swell = clamp(look.waves * (0.6 + a.wind), 0, 2),
    spray = look.spray && createSpray({ x: DECK.halfX, z: DECK.halfZ, y: WATER });
  if (spray) stage.add(spray.object);
  onUpdate((dt, t) => {
    water.update(dt);
    mist.update(dt);
    splashes.update(dt);
    spray?.update(dt);
    // Bei Wind pendeln die Laternen an ihren Armen
    poles.forEach(({ lamp }, i) => {
      lamp.rotation.set(Math.sin(t * 2.1 + i * 1.3) * 0.06 * swell, 0, (Math.sin(t * 1.7 + i) + 0.4) * 0.09 * swell);
    });
    stage.position.y = Math.sin(t * 0.8) * 0.022 * swell;
    stage.rotation.set(Math.sin(t * 0.55) * 0.0016 * swell, 0, Math.sin(t * 0.7 + 1) * 0.0032 * swell);
    boat.position.set(
      -DECK.halfX - 1.25,
      WATER + 0.22 + Math.sin(t * 1.1) * 0.05 * swell,
      -6.5 + Math.sin(t * 0.3) * 0.1,
    );
    boat.rotation.set(Math.sin(t * 0.9) * 0.025, 0.05 + Math.sin(t * 0.25) * 0.04, Math.sin(t * 1.3) * 0.05 * swell);
    buoys.forEach((b, i) => {
      b.position.y = WATER + 0.12 + Math.sin(t * 1.2 + i * 2) * 0.07 * swell;
      b.rotation.z = Math.sin(t + i) * 0.2;
    });
  });

  return {
    /** Grenzen der begehbaren Fläche. Dahinter ist Wasser. */
    bounds: { x: DECK.halfX - 0.35, z: DECK.halfZ - 0.35 },
    /** Was der Ball unter sich hat. */
    ground: (x, z) =>
      Math.abs(x) <= DECK.halfX + 0.05 && Math.abs(z) <= DECK.halfZ + 0.05
        ? { y: 0, kind: 'wood' }
        : x > SPIT.tip - 1 && spitHeight(x, z) > WATER
          ? { y: spitHeight(x, z), kind: 'grass' }
          : { y: WATER, kind: 'water' },
    onWater: (x, z, size) => splashes.at(x, z, size),
    waterY: WATER,
    lamps: water.lamps,
    /** Laternen am Steg, zum Beispiel für Nachtfalter. */
    lights: poles.map((p) => [p.x, p.y - 0.15, p.z]),
  };
}
