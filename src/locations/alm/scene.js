import * as THREE from 'three';
import { createThemedNet } from '../../assets/nets.js';
import { createTerrain } from '../../world/terrain.js';
import { createForest } from '../../world/forest.js';
import { createMassif } from '../../world/massif.js';
import { fbm, lerp, rng, smoothstep } from '../../core/noise.js';
import { createLawnCourt } from '../../assets/lawn.js';
import { createDuneGrass } from '../../assets/beach/sand.js';
import { createFlowers, meadowMaterial } from '../../assets/alpine/flowers.js';
import { createRailFence } from '../../assets/alpine/fence.js';
import { createLightChains, createTreeLights, createBulbs } from '../../assets/fairy-lights.js';
import { createSkiTrail } from '../../assets/skiers.js';
import { createPrints } from '../../assets/prints.js';
import { createBursts } from '../../assets/burst.js';
import { createSnowBank, snowHeight, snowMaterial } from '../../assets/winter/ice.js';
import { createSpruces } from '../../assets/alpine/spruce.js';
import { createAlpineHut, createChapel } from '../../assets/alpine/buildings.js';
import { createSmoke } from '../../assets/winter/smoke.js';

/** Vom Schnee befreite Fläche: halbe Breite und Länge in Metern. */
const HALF = { x: 6.6, z: 16.2 },
  /** So weit reicht der fein unterteilte Schnee um den Platz. */
  NEAR = 30,
  CHAPEL = { x: -8.5, z: -35, turn: 0.2 },
  HUT = { x: 25, z: -47, turn: -0.42 },
  FIR = { x: -1.2, z: -38, h: 6.4 },
  /** Piste: Die Raupe kommt rechts aus dem Wald, fährt hinten um die Hütte und vorn an ihr vorbei wieder hinaus. */
  PISTE = [
    [122, -96],
    [84, -84],
    [52, -73],
    [27, -63],
    [14.5, -56],
    [11.8, -46.5],
    [16, -37.5],
    [26, -34.5],
    [42, -37],
    [70, -46],
    [118, -58],
  ],
  /** Loipe: kommt links vom Wald herunter, zieht hinter der Kapelle vorbei und läuft rechts am Platz entlang. */
  TRAIL = [
    [-124, -158], // tief im Wald, dort sieht man niemanden auftauchen
    [-90, -148],
    [-62, -132],
    [-40, -92],
    [-14, -62],
    [6, -44],
    [13, -28],
    [14, -10],
    [14, 8],
    [17, 26],
    [27, 46],
  ];

const bump = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);
/** Sanfte Almwiese, links ein Waldhang, hinter der Kuppe fällt sie ins Tal ab. */
const meadow = (x, z) => {
  const away = Math.hypot(Math.max(Math.abs(x) - 10, 0), Math.max(Math.abs(z) - 18, 0));
  return (
    smoothstep(6, 120, away) * (5.5 + 5 * fbm(x * 0.012, z * 0.012, 3)) +
    30 * bump(x, z, -125, -175, 78, 95) +
    11 * bump(x, z, 150, -170, 90, 60) -
    90 * smoothstep(-210, -620, z)
  );
};
const winterHeight = (x, z) => meadow(x, z) + snowHeight(x, z, HALF.x, HALF.z),
  /** Ohne Schnee liegt der Platz eben in der Wiese, ringsum ist der Boden ein wenig buckelig. */
  summerHeight = (x, z) => {
    const away = Math.max(Math.abs(x) - HALF.x, Math.abs(z) - HALF.z);
    return meadow(x, z) - 0.02 + smoothstep(0, 2.5, away) * fbm(x * 0.35, z * 0.35, 3) * 0.22;
  };

/** Der Weg nahe am Platz als kurze gerade Stücke, damit der Boden ihn malen kann. */
const wayPoints = () => {
  const curve = new THREE.CatmullRomCurve3(TRAIL.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  return Array.from({ length: 12 }, (_, i) => curve.getPoint(0.2 + (i / 11) * 0.8)).map((p) => [p.x, p.z]);
};

export function buildAlm({ scene, stage, shared, renderer, atmosphere: a, sun, onUpdate }, look) {
  const { summer } = look,
    almHeight = summer ? summerHeight : winterHeight;
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34 });
  const laid = { value: look.settle.from };
  const snow = summer
    ? meadowMaterial(shared, { ...summer.meadow, trail: wayPoints() })
    : snowMaterial(shared, look.snow);
  const bank = createSnowBank(shared, { halfX: HALF.x, halfZ: HALF.z, reach: NEAR, height: almHeight });
  bank.material = snow;
  stage.add(
    createLawnCourt(shared, { halfX: HALF.x, halfZ: HALF.z, ...look.lawn, frost: summer ? 0 : 1, laid }),
    createThemedNet(shared, 'edelweiss'),
    bank,
  );
  // Unter dem feinen Schneefeld taucht das grobe Gelände ab
  scene.add(
    createTerrain(shared, {
      height: (x, z) => {
        const away = Math.max(Math.abs(x) - HALF.x, Math.abs(z) - HALF.z);
        return almHeight(x, z) - 1.4 * (1 - smoothstep(NEAR - 9, NEAR - 2, away));
      },
      sizeX: 1500,
      minZ: -1500,
      maxZ: 700,
      cz: -40,
      nx: 260,
      nz: 300,
      material: snow,
    }),
    createMassif(shared, look.massif),
  );

  // Wald: nah als Körper, fern als gemalte Bäume
  const r = rng(23),
    near = [],
    far = [],
    trail = new THREE.CatmullRomCurve3(TRAIL.map(([x, z]) => new THREE.Vector3(x, almHeight(x, z) + 0.05, z))),
    piste = new THREE.CatmullRomCurve3(PISTE.map(([x, z]) => new THREE.Vector3(x, almHeight(x, z) + 0.05, z))),
    path = [...trail.getSpacedPoints(60), ...piste.getSpacedPoints(60)],
    clear = (x, z, gap) =>
      path.every((p) => Math.hypot(p.x - x, p.z - z) > gap) &&
      Math.hypot(x - CHAPEL.x, z - CHAPEL.z) > 11 &&
      Math.hypot(x - HUT.x, z - HUT.z) > 12;
  /** Wo Wald steht: Hang links, Riegel in der Mitte und rechts. */
  const woods = (x, z) =>
    bump(x, z, -118, -165, 62, 72) * 1.5 +
    bump(x, z, 62, -205, 62, 26) * 1.2 +
    bump(x, z, 165, -160, 60, 60) * 1.2 +
    bump(x, z, -62, -92, 17, 18) * 1.1;
  for (let i = 0; i < 9000 && near.length < 330; i++) {
    const x = -150 + r() * 300,
      z = -190 + r() * 160;
    if (woods(x, z) * (0.6 + 0.8 * fbm(x * 0.04, z * 0.04, 2)) < 0.42 + r() * 0.3 || !clear(x, z, 6)) continue;
    near.push({ x, y: almHeight(x, z), z, h: 9 + r() * 9 });
  }
  for (let i = 0; i < 40000 && far.length < 3400; i++) {
    const x = -420 + r() * 840,
      z = -480 + r() * 390;
    if (woods(x, z) + 0.9 * smoothstep(-300, -420, z) < 0.3 + r() * 0.4 || !clear(x, z, 8)) continue;
    far.push({ kind: summer ? 'fichte' : 'schneefichte', x, y: almHeight(x, z), z, h: 10 + r() * 9 });
  }
  // einzelne Fichten links vom Platz werfen lange Schatten über den Schnee
  const single = [
    [-24, -16, 11],
    [-28, -22, 13],
    [-21, -24, 8],
    [-31, -11, 12],
    [35, -25, 10],
    [42, -28, 13],
    [21, -24, 5],
  ].map(([x, z, h]) => ({ x, y: almHeight(x, z), z, h }));
  const firY = almHeight(FIR.x, FIR.z);
  const dress = summer ? 'sommer' : 'winter';
  scene.add(
    createSpruces(near, 3, { dress }),
    createForest(shared, far, { renderer }),
    createSpruces([...single, { x: FIR.x, y: firY, z: FIR.z, h: FIR.h }], 9, { shadow: true, fine: true, dress }),
  );
  if (!summer)
    scene.add(
      createSkiTrail(trail, almHeight),
      createSkiTrail(piste, almHeight, { width: 5, lanes: [], color: '#d2dae6' }),
    );

  const put = (made, { x, z, turn }) => {
    made.object.position.set(x, almHeight(x, z) - 0.1, z);
    made.object.rotation.y = turn;
    scene.add(made.object);
    made.object.updateMatrixWorld(true);
    return made;
  };
  const { bell } = put(createChapel(shared, { snowy: !summer }), CHAPEL),
    hut = put(createAlpineHut(shared, { snowy: !summer }), HUT),
    smoke = createSmoke(hut.chimney.applyMatrix4(hut.object.matrixWorld), { wind: a.wind, color: '#c9b8bd' });
  scene.add(smoke.object);

  /** Weihnachtliche Lichterketten: links, rechts und hinter dem Platz, dazu an der Fichte und am Giebel der Hütte */
  function festiveLights() {
    const X = HALF.x + 0.7,
      side = (s) => [13.6, 6.6, -0.4, -7.4, -15.6].map((z) => [s * X, z]),
      chains = createLightChains(
        [
          side(-1),
          side(1),
          [
            [-X, -16.9],
            [0, -17.1],
            [X, -16.9],
          ],
        ],
        { ground: almHeight },
      ),
      fir = createTreeLights([FIR.x, firY, FIR.z], FIR.h, { count: 110 }),
      eaves = [];
    hut.eaves.slice(1).forEach((b, i) => {
      for (let k = 0; k < 14; k++)
        eaves.push(
          new THREE.Vector3(...hut.eaves[i])
            .lerp(new THREE.Vector3(...b), k / 14)
            .applyMatrix4(hut.object.matrixWorld)
            .toArray(),
        );
    });
    const gable = createBulbs(eaves);
    stage.add(chains.object);
    scene.add(fir.object, gable.object);
    // Warmer Schein der Ketten auf dem Rasen
    for (const s of [-1, 1])
      for (const z of [-11, 0, 11]) {
        const p = new THREE.PointLight('#ffb566', look.lamps, 15, 1.7);
        p.position.set(s * (X - 0.6), 2.5, z);
        stage.add(p);
      }
    return [chains, fir, gable];
  }

  /** Hohes Gras und Blumen um den Platz, ausgespart sind Weg, Gebäude und der gemähte Rand. */
  function createMeadow() {
    const g = new THREE.Group(),
      q = rng(41),
      way = trail.getSpacedPoints(140),
      tufts = [],
      blooms = [];
    for (let i = 0; i < 60000 && tufts.length < summer.tufts; i++) {
      // nach außen werden die Büschel weiter
      const x = (q() - 0.5) * 2 * 34 * (0.3 + 0.7 * q()),
        z = 13 - q() ** 0.8 * 62,
        away = Math.max(Math.abs(x) - HALF.x, Math.abs(z) - HALF.z);
      if (away < 0.35 || way.some((p) => Math.hypot(p.x - x, p.z - z) < 1.1)) continue;
      if (Math.hypot(x - CHAPEL.x, z - CHAPEL.z + 2) < 4.2 || Math.hypot(x - HUT.x, z - HUT.z + 4) < 7) continue;
      const y = almHeight(x, z),
        rich = fbm(x * 0.13 + 9, z * 0.13, 3);
      if (q() < 0.45 + rich * 0.6) tufts.push([x, y, z]);
      const n = rich > 0.5 ? 2 : q() < 0.45 ? 1 : 0;
      for (let k = 0; k < n && blooms.length < summer.blooms; k++) {
        const patch = fbm(x * 0.09 + 40, z * 0.09, 2) + (q() - 0.5) * 0.34,
          of = summer.flowers;
        blooms.push([x + q() - 0.5, y, z + q() - 0.5, of[Math.floor(Math.min(0.999, Math.max(0, (patch - 0.2) * 1.7)) * of.length)]]); // prettier-ignore
      }
    }
    // Vorn sieht man die einzelne Blume, dort stehen mehr
    for (let i = 0; i < 1500; i++) {
      const x = (q() < 0.5 ? -1 : 1) * (HALF.x + 0.3 + q() * 8.5),
        z = -2 + q() * 15;
      if (way.some((p) => Math.hypot(p.x - x, p.z - z) < 1)) continue;
      // Nachbarn sind oft von derselben Art
      const kind = (fbm(x * 0.3 + 40, z * 0.3, 2) * 1.6 + q() * 0.7) % 1;
      blooms.push([x, almHeight(x, z), z, summer.lawn[Math.floor(Math.abs(kind) * summer.lawn.length)]]);
    }
    // Am Rand des gemähten Rasens steht das Gras dicht, mal ragt es ein Stück hinein
    const seam = [];
    for (let i = 0; i < 1500; i++) {
      const s = q() < 0.5 ? -1 : 1,
        off = (q() - 0.45) * 0.7,
        [x, z] =
          i % 5 ? [s * (HALF.x + off), 13 - q() ** 0.8 * (13 + HALF.z)] : [(q() - 0.5) * 2 * HALF.x, -HALF.z - off];
      seam.push([x, almHeight(x, z), z]);
    }
    g.add(
      createDuneGrass(shared, seam, { color: summer.meadow.light, wind: 0.4 + a.wind, size: 0.24, dry: 0.2, blades: 8 }), // prettier-ignore
      createDuneGrass(shared, tufts, { color: summer.meadow.light, wind: 0.5 + a.wind, size: 0.42, dry: 0.25, blades: 9 }), // prettier-ignore
      createFlowers(
        shared,
        blooms.filter(([x, , z]) => Math.max(Math.abs(x) - HALF.x, Math.abs(z) - HALF.z) > 0.3),
        { wind: 0.3 + a.wind, near: (_, z) => z > -2 },
      ),
      createRailFence(shared, summer.fence, almHeight),
    );
    return g;
  }

  const glows = summer ? [] : festiveLights();
  if (summer) stage.add(createMeadow());

  const bursts = createBursts(stage),
    // Schritte und Aufsprünge drücken den liegenden Schnee weg, darunter kommt der Rasen hervor
    prints = createPrints(stage, shared, {
      feet: 220,
      balls: 60,
      color: '#2c5a26',
      opacity: 0.7,
      life: [40, 50],
      shoes: true,
    });
  let time = 0,
    swept = false;
  onUpdate((dt, t) => {
    time += dt;
    laid.value = swept ? 0 : lerp(look.settle.from, look.settle.to, smoothstep(0, look.settle.seconds, time));
    prints.strength(smoothstep(0.2, 0.6, laid.value));
    smoke.update(dt);
    bursts.update(dt);
    glows.forEach((g, i) => g.update(t + i));
  });
  return {
    // Was auf der Wiese wächst, damit das Minispiel dieselben Blumen pflanzt
    flora: summer && { flowers: summer.lawn, meadow: summer.meadow, wind: 0.3 + a.wind },
    trail,
    piste,
    bell,
    bounds: { x: 5.7, z: 14.8 },
    ground: (x, z) =>
      Math.abs(x) < HALF.x && Math.abs(z) < HALF.z
        ? { y: 0, kind: 'grass' }
        : summer
          ? { y: almHeight(x, z), kind: 'grass' }
          : { y: Math.max(0.05, almHeight(x, z)), kind: 'snow' },
    onStep: (p, yaw, side) => !summer && prints.foot(p, yaw, side),
    onBounce: (p, v) => {
      if (summer || v < 0.4 || Math.abs(p.x) > HALF.x || Math.abs(p.z) > HALF.z) return;
      prints.ball(p, 1);
      if (laid.value > 0.3) bursts.at(p, 0.25 * laid.value);
    },
    /** Für das Minispiel: Dort zählt nur der Schnee von den Bällen, der Rasen bleibt sonst frei. */
    keepClear: () => (swept = true),
    onSnow: (p, size = 0.6) => bursts.at(p, size),
  };
}
