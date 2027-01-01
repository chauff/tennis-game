import * as THREE from 'three';
import { createThemedNet } from '../../assets/nets.js';
import { createWater, createSplashes } from '../../world/water.js';
import { createSurf } from '../../world/surf.js';
import { createBeach, createDuneGrass, createMound, createSandStream } from '../../assets/beach/sand.js';
import { createPrints } from '../../assets/prints.js';
import { createFlag, createLighthouse, createCargoShip } from '../../assets/beach/coast.js';
import { createLightship } from '../../assets/beach/lightship.js';
import { createDriftwood, createShells } from '../../assets/beach/drift.js';
import { createRowboat } from '../../assets/rowboat.js';
import { createBuoy } from '../../assets/buoy.js';
import { createBursts } from '../../assets/burst.js';
import { fbm, smoothstep, clamp, rng } from '../../core/noise.js';

const WATER = -0.62,
  FLAT = { x: 8.4, z: 16.6 };

/** Grenen: Die Landzunge läuft nach -z spitz zu und biegt leicht nach rechts. Links liegt die Nordsee (Skagerrak), rechts die Ostsee (Kattegat). */
const middle = (z) => (z > 0 ? 0 : z > -75 ? 0.0009 * z * z : 5.06 - (z + 75) * 0.135);
const SEAM = 'p.y > 0. ? 0. : p.y > -75. ? .0009 * p.y * p.y : 5.06 - (p.y + 75.) * .135';
const half = (z) => (z > -20 ? 17 + Math.max(0, z) * 0.34 : 17 - 17 * clamp((-z - 20) / 48, 0, 3) ** 1.35);
/** Kleine Kuppen mit Strandhafer: [x, z, Radius, Höhe]. */
const HUMMOCKS = [
  [-14.6, 12, 3.4, 0.75],
  [14.8, 13.5, 3.8, 0.85],
  [15.6, -2.5, 2.6, 0.5],
  [-14.8, -4.5, 2, 0.38],
  [13.4, 20.5, 3, 0.7],
  [-12.8, 21, 3, 0.7],
];
const hummock = (x, z) =>
  HUMMOCKS.reduce((h, [X, Z, R, H]) => h + H * smoothstep(R * 1.25, 0, Math.hypot(x - X, (z - Z) * 0.8)), 0);
/** Abstand zur Wasserlinie, im Wasser positiv. Vor der Spitze zählt der Abstand zur Naht zwischen den Meeren. */
export const shore = (x, z) => Math.abs(x - middle(z)) - Math.max(half(z), -7) + fbm(x * 0.05 + 4, z * 0.05, 3) * 2.4;
export function beachHeight(x, z) {
  if (Math.abs(x) < FLAT.x && Math.abs(z) < FLAT.z) return 0;
  const d = shore(x, z);
  if (d > 0) return Math.max(-3.5, WATER - d * 0.06);
  const edge = smoothstep(0, 3, Math.max(Math.abs(x) - FLAT.x, Math.abs(z) - FLAT.z)),
    h = Math.min(0, WATER - d * 0.085),
    dune = smoothstep(48, 90, z) * smoothstep(0, 18, -d);
  return (
    h +
    edge * smoothstep(1, 9, -d) * (fbm(x * 0.13, z * 0.13, 3) * 0.28 + 0.05) +
    edge * hummock(x, z) +
    dune * (3 + 5.5 * Math.max(0, fbm(x * 0.035 + 2, z * 0.035, 3) + 0.35))
  );
}

export function buildSkagen({ scene, stage, shared, atmosphere: a, sun, onUpdate }, look) {
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24 });
  const water = createWater(a, {
    y: WATER,
    color: look.northSea,
    other: look.balticSea,
    seam: SEAM,
    waves: look.waves,
    foam: look.foam,
  });
  scene.add(water.mesh);
  scene.add(
    createSurf(shared, {
      meet: 1,
      lee: look.lee,
      shore,
      floor: beachHeight,
      side: (x, z) => smoothstep(-3, 3, x - middle(z)),
      area: [-75, 80, -170, 75],
      y: WATER,
      height: 0.55,
      tint: look.surf,
    }),
  );
  const beach = {
    waterY: WATER,
    sand: look.sand,
    wet: look.wetSand,
    line: look.lines,
    drift: clamp(a.wind * look.drift),
  };
  scene.add(createBeach(shared, { height: beachHeight, area: [-160, 160, -100, 330], ...beach }));
  // Wehender Sand, je stärker der Wind, desto mehr
  scene.add(
    createSandStream(shared, { area: [-15, 15, -22, 18], speed: 6.5 * a.wind, count: 700 * look.drift, opacity: 0.6 }),
  );
  stage.add(createThemedNet(shared, 'fischernetz'));

  const flag = createFlag(shared, { wind: a.wind });
  flag.position.set(-8.7, beachHeight(-8.7, -19), -19);
  // Ihr Schatten läge als dunkler Kasten genau auf der Seitenlinie
  flag.traverse((o) => (o.castShadow = false));
  scene.add(flag);
  const light = createLighthouse(shared, { night: a.stars ? 1 : 0 });
  light.position.set(46, 2, 290);
  light.rotation.y = Math.PI;
  scene.add(light);
  for (const [x, z, s, turn] of [
    [-620, -2300, 1, 0],
    [900, -3000, 1, Math.PI],
    [330, -3600, 1.1, 0.4],
  ]) {
    const ship = createCargoShip(s > 1 ? { hull: '#23415c' } : {});
    ship.position.set(x, WATER - 2, z);
    ship.scale.setScalar(s);
    ship.rotation.y = turn;
    scene.add(ship);
  }
  const lightship = look.lightship && createLightship({ waves: look.waves / 1.5, bright: a.time === 'tag' ? 0.3 : 1 });
  if (lightship) {
    lightship.object.position.set(-62, WATER, -205);
    lightship.object.rotation.y = -0.35;
    scene.add(lightship.object);
  }
  const r = rng(5),
    tufts = [];
  for (let i = 0; i < 9000 && tufts.length < 1500; i++) {
    const x = (r() - 0.5) * 190,
      z = 44 + r() * 120;
    if (shore(x, z) > -13 || fbm(x * 0.06, z * 0.06, 3) + 0.25 + smoothstep(50, 90, z) * 0.5 < r() * 0.7) continue;
    tufts.push([x, beachHeight(x, z), z]);
  }
  for (const [X, Z, R] of HUMMOCKS)
    for (let i = 0; i < R * 64; i++) {
      const a = r() * 6.28,
        q = Math.sqrt(r()) * R * 0.95,
        x = X + Math.cos(a) * q,
        z = Z + Math.sin(a) * q * 1.2;
      if (Math.abs(x) > 9.4 && shore(x, z) < -1.5) tufts.unshift([x, beachHeight(x, z), z]);
    }
  scene.add(createDuneGrass(shared, tufts, { wind: a.wind }));

  // Steine, Muscheln und Treibholz abseits des Platzes
  const bits = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshStandardMaterial({ roughness: 0.85 }),
      260,
    ),
    o = new THREE.Object3D(),
    tone = new THREE.Color();
  let n = 0;
  for (let i = 0; i < 6000 && n < 260; i++) {
    const z = 30 - r() * 80,
      x = middle(z) + (r() - 0.5) * 2 * Math.max(0, half(z)),
      d = shore(x, z);
    if ((Math.abs(x) < 7.5 && Math.abs(z) < 16) || d > -1 || r() > 0.12 + 0.88 * smoothstep(-9, -4, d)) continue;
    const s = 0.02 + r() ** 4 * 0.08;
    o.position.set(x, beachHeight(x, z) + s * 0.25, z);
    o.scale.set(s * (1 + r()), s * 0.6, s);
    o.rotation.set(0, r() * 6, 0);
    o.updateMatrix();
    bits.setMatrixAt(n, o.matrix);
    bits.setColorAt(n++, tone.set(['#5c5a58', '#8d8478', '#e6ded0', '#96735f', '#3d3b3a', '#d5cbb9'][(r() * 6) | 0]));
  }
  bits.count = n;
  bits.castShadow = bits.receiveShadow = true;
  scene.add(bits);
  for (const [x, z, l, w, turn, n] of [
    [-11.8, -8.4, 3.4, 0.14, 0.7, 4],
    [-10.6, -10.6, 1.3, 0.06, 1.9, 1],
    [12.4, 5.2, 2.2, 0.09, -0.5, 3],
    [-10.4, 9.6, 1.5, 0.07, 2.3, 2],
  ]) {
    const m = createDriftwood(shared, { length: l, radius: w, branches: n, seed: Math.abs(x * 7) | 0 });
    m.position.set(x, beachHeight(x, z), z);
    m.rotation.y = turn;
    scene.add(m);
  }
  const shells = [];
  for (let i = 0; i < 4000 && shells.length < 130; i++) {
    const z = 22 - r() * 60,
      x = middle(z) + (r() < 0.5 ? -1 : 1) * (7.6 + r() * 9),
      d = shore(x, z);
    if (d > -0.6) continue;
    shells.push([x, beachHeight(x, z) + 0.004, z, 0.02 + r() ** 3 * 0.035]);
  }
  scene.add(createShells(shells));
  // Kleine Kuppen mit Strandhafer neben dem Platz, ein auf den Strand gezogenes Boot und Netzbojen
  const boat = createRowboat(shared, look.boat);
  boat.position.set(-12.9, beachHeight(-12.9, 1.5) + 0.2, 1.5);
  boat.rotation.set(0.03, 0.5, 0.2);
  boat.scale.setScalar(1.15);
  scene.add(boat);
  for (const [x, z, s] of [
    [-10.6, 3.4, 0.62],
    [-11.1, 4.1, 0.5],
    [-10.3, 4.6, 0.55],
  ]) {
    const m = createBuoy();
    m.position.set(x, beachHeight(x, z) + 0.12, z);
    m.rotation.set(1.1, x * 3, 0.5);
    m.scale.setScalar(s);
    scene.add(m);
  }

  const prints = createPrints(stage, shared),
    puffs = createBursts(stage, { color: look.sand, glow: '#4a3d28', count: 160, wind: 5 * a.wind }),
    splashes = createSplashes(scene, WATER);
  const onCourt = (p) => Math.abs(p.x) < FLAT.x && Math.abs(p.z) < FLAT.z;
  onUpdate((dt, t, camera) => {
    water.update(dt);
    lightship?.update(dt, t);
    // Im schmalen Handybild rückt das Schiff zur Mitte
    if (lightship && camera) lightship.object.position.x = camera.aspect < 1 ? -27 : -62;
    puffs.update(dt);
    splashes.update(dt);
  });
  return {
    bounds: { x: 5.8, z: 14.2 },
    pace: look.pace,
    gusts: look.gusts,
    push: look.push,
    windSense: look.windSense,
    waterY: WATER,
    ground: (x, z) => {
      if (Math.abs(x) < FLAT.x && Math.abs(z) < FLAT.z) return { y: 0, kind: 'sand' };
      return shore(x, z) > 0.5 ? { y: WATER, kind: 'water' } : { y: beachHeight(x, z), kind: 'sand' };
    },
    onWater: (x, z, size) => splashes.at(x, z, size),
    onBounce: (p, v) => {
      if (v < 0.4 || !onCourt(p)) return;
      prints.ball(p, clamp(v / 4, 0.6, 1.3));
      puffs.at(p, clamp(v / 6, 0.2, 0.8));
    },
    onStep: (p, yaw, side) => {
      prints.foot(p, yaw, side);
      puffs.at(p, 0.16);
    },
    /** Schüttet Sand unter einer Schräge auf (Minispiel). */
    pile: (ramp) => stage.add(createMound(shared, ramp, beach)),
  };
}
