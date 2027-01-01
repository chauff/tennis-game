import * as THREE from 'three';
import { fbm, rng, smoothstep } from '../../core/noise.js';
import { gneiss, createBoulders } from '../../assets/rock.js';
import { createDuneGrass } from '../../assets/beach/sand.js';
import { createFlowers, meadowMaterial } from '../../assets/alpine/flowers.js';
import { createLeafLitter } from '../../assets/leaf-gust.js';
import { createBunting } from '../../assets/bunting.js';
import { createFestoon } from '../../assets/fairy-lights.js';
import { createThemedNet } from '../../assets/nets.js';
import { createSmoke } from '../../assets/winter/smoke.js';
import { createCottage, createJetty } from '../../assets/lakeland/cottage.js';
import { createDanceFloor, createRailing } from '../../assets/lakeland/dance-floor.js';
import { createForest } from '../../world/forest.js';
import { createMist } from '../../world/mist.js';
import { createTerrain } from '../../world/terrain.js';
import { createSplashes, createWater } from '../../world/water.js';

/** Halbe Maße des Tanzbodens, Höhe der Wiese darunter und des Sees. */
export const FLOOR = { x: 10.4, z: 16.6 };
const LAND = -0.4,
  WATER = -1.15,
  /** Sauna am Ufer mit dem Badesteg, Wohnhaus im Birkenwald, Felseninsel mit dem Mittsommerfeuer. */
  SAUNA = { x: -17.2, z: -15.5, turn: 0.95 },
  HOUSE = { x: 25, z: -25, turn: -0.75 },
  JETTY = [
    [-10.6, -22],
    [-9.4, -35],
  ];
export const PYRE = { x: 13, z: -78 };

/** Inseln und fernes Ufer: [x, z, halbe Breite, halbe Tiefe, Höhe]. */
const ISLES = [[-95, -210, 62, 26, 7], [70, -300, 95, 34, 9], [-30, -470, 70, 30, 8], [210, -190, 80, 60, 10], [-260, -330, 110, 60, 12], [330, -520, 160, 70, 14]]; // prettier-ignore

function height(x, z) {
  // Die Landzunge: hinten und links liegt der See, rechts geht sie in den Wald über
  const n = fbm(x * 0.09, z * 0.09, 3),
    back = z + 21.5 + 2.6 * n + 1.8 * Math.sin(x * 0.16 + 1) - 12 * smoothstep(16, 46, x),
    left = x + 23 + 3 * n + 0.12 * (z - 10),
    d = Math.min(back, left, 150 - x),
    land = WATER - 0.2 + (LAND - WATER + 0.2) * smoothstep(-0.5, 3.4, d) + Math.max(0, x - 17) * 0.07 + 0.25 * fbm(x * 0.2, z * 0.2, 2) * smoothstep(1, 5, d - 2) * (Math.abs(x) > FLOOR.x + 1 || Math.abs(z) > FLOOR.z + 1 ? 1 : 0); // prettier-ignore
  let h = d < 0 ? WATER - 0.2 + d * 0.32 : land;
  for (const [X, Z, a, b, top] of ISLES) {
    const q = Math.hypot((x - X) / a, (z - Z) / b) + 0.22 * fbm(x * 0.018, z * 0.018 + X, 3);
    h = Math.max(h, WATER - 3 + (top + 3) * smoothstep(1.05, 0.55, q));
  }
  // ringsum am Horizont niedrige Waldhügel
  const far = Math.hypot(x, z * 0.9);
  h = Math.max(h, -4 + smoothstep(760, 1150, far + 160 * fbm(x * 0.0016, z * 0.0016, 3)) * (16 + 46 * Math.max(0, 0.45 + fbm(x * 0.0012 + 3, z * 0.0012, 4)))); // prettier-ignore
  const pyre = Math.hypot((x - PYRE.x) / 9, (z - PYRE.z) / 6) + 0.2 * n;
  return Math.max(h, WATER - 2 + 2.7 * smoothstep(1.15, 0.6, pyre), -7);
}

export function buildSaimaa({ scene, stage, shared, renderer, atmosphere: a, sun, onUpdate }, look) {
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
  const updates = [],
    r = rng(17),
    { birch, meadow } = look;
  stage.add(createDanceFloor(shared, { half: [FLOOR.x, FLOOR.z], drop: -LAND, ...look.floor }), createThemedNet(shared, look.net)); // prettier-ignore
  const { x: X, z: Z } = FLOOR,
    e = 0.12;
  // Vorn hinter dem Spieler ist der Aufgang, dort hat das Geländer eine Lücke
  scene.add(createRailing([[[X - e, Z - e], [X - e, -Z + e], [-X + e, -Z + e], [-X + e, Z - e]]])); // prettier-ignore

  const water = createWater(a, { y: WATER, color: look.water, waves: look.waves, lamps: look.lamps });
  const ground = meadowMaterial(shared, meadow);
  scene.add(
    water.mesh,
    createTerrain(shared, { height, sizeX: 2600, minZ: -2400, maxZ: 700, cx: 0, cz: -12, nx: 260, nz: 260, material: ground, waterY: WATER, relief: 0.5 }), // prettier-ignore
  );

  // Birken rings um den Tanzboden, Fichten dahinter, Wald auf den Inseln
  const trees = [],
    put = (kind, x, z, h) => trees.push({ kind, x, z, y: height(x, z) - 0.05, h });
  for (const [x, z, h] of [
    [-13.4, -8.4, 11],
    [-14.6, -3.2, 12.5],
    [-13.2, 3.4, 10.5],
    [-15.8, 8.4, 12],
    [-13.6, 13.6, 11],
    [15.6, -13, 12.5],
    [14.2, 4.6, 11.5],
    [13.4, 10.4, 12.5],
    [16.8, 0.6, 13],
    [18.4, -18.4, 12],
    [-19.6, -9.6, 10],
  ])
    put(birch, x, z, h);
  for (let i = 0; i < 900 && trees.length < 190; i++) {
    const x = 17 + r() * 70,
      z = -20 - 6 * smoothstep(20, 40, x) + r() * 62;
    if (height(x, z) < LAND - 0.2 || Math.hypot(x - HOUSE.x, z - HOUSE.z) < 8.5 || (x < 34 && z < -9 && z > -40 && x + z * 0.6 > 0 && x < 27)) continue; // prettier-ignore
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.6)) continue;
    put(r() < 0.62 ? birch : 'fichte', x, z, 10 + r() * 6);
  }
  for (let i = 0; i < 26000 && trees.length < 5600; i++) {
    const near = r() < 0.4,
      x = (r() - 0.5) * (near ? 760 : 2300),
      z = near ? -170 - r() * 420 : -560 - r() * 900,
      y = height(x, z);
    if (y < WATER + 0.7) continue;
    put(r() < 0.24 ? birch : 'fichte', x, z, 11 + r() * 9);
  }
  scene.add(createForest(shared, trees, { renderer, tint: look.trees }));

  // Wiese mit Gras und Blumen, am Ufer Schilf und runde Granitblöcke
  const grass = [],
    reeds = [],
    blooms = [],
    stones = [[-6.4, WATER - 0.1, -25.4, 0.9, 1.4], [3.6, WATER - 0.05, -24.6, 0.7, 1.5], [7.4, WATER, -26.4, 1.1, 1.3], [8.8, WATER - 0.1, -24.8, 0.5, 1.2]]; // prettier-ignore
  for (let i = 0; i < 15000; i++) {
    const x = -26 + r() * 62,
      z = -28 + r() * 52,
      y = height(x, z);
    if (Math.abs(x) < X + 0.35 && Math.abs(z) < Z + 0.35) continue;
    if (y > LAND - 0.25) {
      if (grass.length < 5200) grass.push([x, y - 0.03, z]);
      if (i % 9 === 0 && fbm(x * 0.22, z * 0.22, 2) > -0.1) blooms.push([x, y, z, look.flowers[(r() * look.flowers.length) | 0]]); // prettier-ignore
    } else if (y > WATER - 0.55 && y < WATER + 0.12 && fbm(x * 0.14 + 7, z * 0.14, 2) > 0.02 && Math.abs(x + 10) > 3.4) reeds.push([x, y - 0.05, z]); // prettier-ignore
    else if (Math.abs(y - WATER) < 0.12 && stones.length < 46 && r() < 0.14) stones.push([x, WATER - 0.05, z, 0.25 + r() ** 2 * 1.1, 1.1 + r() * 0.5]); // prettier-ignore
  }
  scene.add(
    createDuneGrass(shared, grass, {
      color: meadow.tuft,
      size: 0.42,
      dry: meadow.sere,
      wind: 0.4 + a.wind * 0.5,
      blades: 7,
    }),
    createDuneGrass(shared, reeds, {
      color: look.reed,
      size: 1.55,
      dry: meadow.sere,
      wind: 0.5 + a.wind * 0.5,
      blades: 9,
    }),
    createFlowers(shared, blooms, { size: 1.7, near: (x, z) => Math.abs(x) < 15 && z > -8 }),
    createBoulders(gneiss(shared, { color: '#8f8780', warm: '#a8806a', waterY: WATER }), stones),
  );
  const isle = createBoulders(gneiss(shared, { color: '#8a817a', warm: '#9c7460', waterY: WATER }), [[PYRE.x, WATER + 0.3, PYRE.z, 3.4, 1.8], [PYRE.x + 5, WATER, PYRE.z + 1, 2, 1.5], [PYRE.x - 5, WATER - 0.2, PYRE.z + 1.4, 1.8, 1.6]], 9); // prettier-ignore
  scene.add(isle);

  // Sauna, Haus und Steg
  const place = ({ x, z, turn }, o) => {
    o.object.position.set(x, height(x, z) - 0.12, z);
    o.object.rotation.y = turn;
    scene.add(o.object);
    o.object.updateMatrixWorld(true);
    const s = createSmoke(o.smoke.applyMatrix4(o.object.matrixWorld), { color: look.smoke, count: 14, wind: 0.16 });
    scene.add(s.object);
    updates.push(s.update);
    return o;
  };
  const sauna = place(SAUNA, createCottage(shared, { size: [4.6, 5], sauna:true, lit: look.lit, chimney: [0.8, -1] })),
    home = place(HOUSE, createCottage(shared, { size: [8, 7], wall: 2.7, lit: look.lit, chimney: [-1.4, -0.6], logs: false })); // prettier-ignore
  scene.add(createJetty(...JETTY, { y: -0.3, water: WATER }));

  // Junge Birken an den Ecken, Wimpel und Lichterketten darüber
  const poles = [
    [-X + 0.2, -Z + 0.2],
    [X - 0.2, -Z + 0.2],
    [-X + 0.2, -3],
    [X - 0.2, -3],
  ];
  const mast = new THREE.CylinderGeometry(0.05, 0.07, 4.4, 9).translate(0, 2.2, 0),
    pine = new THREE.MeshStandardMaterial({ color: '#e9e4d6', roughness: 0.7 });
  for (const [x, z] of poles) {
    const m = new THREE.Mesh(mast, pine);
    m.position.set(x, 0, z);
    m.castShadow = true;
    scene.add(m);
  }
  const at = ([x, z], y = 4.35) => [x, y, z];
  for (const [i, j] of [
    [0, 1],
    [0, 2],
    [1, 3],
  ]) {
    // prettier-ignore
    const f = createFestoon({ from: at(poles[i], 4.1), to: at(poles[j], 4.1), sag: 0.9, gap: 0.8, size: 0.06, glow: look.bulbs, strength: look.bulbs * 0.6 }), // prettier-ignore
      flags = createBunting({ from: new THREE.Vector3(...at(poles[i])), to: new THREE.Vector3(...at(poles[j])), sag: 0.55, count: i || j > 1 ? 18 : 26, colors: look.bunting, size: 0.85, cord: '#e8e4d8', wind: 0.5 + a.wind }); // prettier-ignore
    scene.add(f.object, flags.object ?? flags);
    updates.push((dt, t) => f.update(t));
    if (flags.update) updates.push((dt, t) => flags.update(dt, t));
  }
  if (look.mist) {
    const mist = createMist(a, [[-30, 1.5, -70, 160, 7], [40, 1.8, -110, 220, 9], [-70, 3, -190, 300, 16], [90, 3, -250, 380, 18], [0, 6, -430, 700, 34]], look.mist); // prettier-ignore
    scene.add(mist.group);
    updates.push((dt) => mist.update(dt));
  }

  // Herbst: Laub auf der Wiese und am Rand des Tanzbodens
  if (look.leaves)
    scene.add(
      createLeafLitter([{ from: [-X + 0.5, Z], to: [-X + 0.5, -Z], w: 1.6, n: 260 }, { from: [X - 0.5, Z], to: [X - 0.5, -Z], w: 1.6, n: 260 }, { from: [-X, -Z + 0.5], to: [X, -Z + 0.5], w: 1.2, n: 170 }], { size: 0.085, colors: ['#e0b03a', '#c98a2c', '#d8bf55', '#b56a28'] }), // prettier-ignore
      createLeafLitter([{ from: [-14.5, 14], to: [-14.5, -12], w: 7, n: 900 }, { from: [14.8, 14], to: [14.8, -14], w: 8, n: 900 }], { ground: (x, z) => height(x, z) + 0.02, size: 0.1, colors: ['#e0b03a', '#c98a2c', '#d8bf55', '#b56a28'] }), // prettier-ignore
    );

  const splashes = createSplashes(scene, WATER);
  updates.push((dt) => {
    water.update(dt);
    splashes.update(dt);
  });
  onUpdate((dt, t) => {
    for (const u of updates) u(dt, t);
  });
  const doorway = new THREE.Vector3(sauna.door[0], 0, sauna.door[1] - 0.4).applyMatrix4(sauna.object.matrixWorld);
  return {
    bounds: { x: 6.7, z: Z - 0.8 },
    ground: (x, z) => {
      if (Math.abs(x) <= X && Math.abs(z) <= Z)
        return Math.abs(x) > X - 0.2 || z < -Z + 0.2 ? { y: 0.95, kind: 'wall' } : { y: 0, kind: 'wood' };
      const y = height(x, z);
      return y > WATER ? { y, kind: 'grass' } : { y: WATER, kind: 'water' };
    },
    onWater: (x, z, size) => splashes.at(x, z, size),
    waterY: WATER,
    lamps: water.lamps,
    height,
    door: [doorway.x, doorway.z],
    home,
    lights: poles.map((p) => at(p, 4)),
  };
}
