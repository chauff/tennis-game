import * as THREE from 'three';
import { damp, rng, smoothstep } from '../../core/noise.js';
import { sunshade } from '../../assets/garden/furniture.js';
import { createStairhead } from '../../assets/rooftops/stairhead.js';
import { createThemedNet } from '../../assets/nets.js';
import { createGlow } from '../../assets/glow.js';
import { createBursts } from '../../assets/burst.js';
import { createFestoon } from '../../assets/fairy-lights.js';
import { Greenery } from '../../assets/garden/plants.js';
import { Flowers } from '../../assets/street/props.js';
import { Batch } from '../../assets/street/batch.js';
import { createSnowCaps } from '../../assets/winter/snow-caps.js';
import { createSmoke } from '../../assets/winter/smoke.js';
import { createEiffelTower } from '../../assets/rooftops/eiffel.js';
import { Faces, PART, chimney, createRoofscape, houseMaterial } from '../../assets/rooftops/houses.js';
import { createPuddles } from '../../assets/street/puddles.js';
import { createGoldenDome, createIronwork, createTerrace, createWhiteBasilica } from '../../assets/rooftops/terrace.js'; // prettier-ignore

/** Halbe Maße der Dachterrasse und der Fliesen darauf, Höhe der Straße darunter. */
export const ROOF = { x: 10.6, z: 16.8, tiles: [5.5, 14.4], street: -24 };
/** Cafétische rechts am Geländer: [x, z], dazwischen stehen die Schirme. */
export const TABLES = [[9.15, -10.6], [9.15, -7.2], [9.15, -3.8]], // prettier-ignore
  SHADES = [[9.95, -8.9], [9.95, -5.5], [-10, -13]]; // prettier-ignore
/** Senken in den Fliesen und im Zink. */
const PUDDLES = [[-2.1, 5.4, 0.62, 0.4], [2.7, 8.9, 0.5, 0.34], [0.9, 2.3, 0.4, 0.3], [1.6, -4.9, 0.55, 0.42], [-2.5, -9.3, 0.5, 0.4], [-6.3, 8.2, 0.8, 0.45], [6.4, 5.2, 0.6, 0.5], [-6.9, -9.6, 0.6, 0.4], [6, -12.8, 0.7, 0.4]]; // prettier-ignore
/** Der Turm und die Hügel in der Ferne: [x, z] in Metern. */
const TOWER = [330, -1720],
  HILL = [-470, -1180],
  DOME = [70, -1260];

export function buildParis({ scene, stage, shared, atmosphere: a, onUpdate }, look) {
  const night = a.stars > 0.5,
    updates = [],
    r = rng(5);

  // Die Terrasse
  stage.add(
    createTerrace(shared, { half: [ROOF.x, ROOF.z], tiles: ROOF.tiles, ...look.floor }),
    createThemedNet(shared, 'bistro'),
  );
  const X = ROOF.x - 0.16,
    Z = ROOF.z - 0.16,
    walls = new Faces(),
    ring = [
      [-X, Z],
      [-X, -Z],
      [X, -Z],
      [X, Z],
    ];
  // Brüstung mit Zinkhaube, darunter die eigene Hauswand
  for (const [w, d, x, z] of [
    [0.32, Z * 2 + 0.32, -X, 0],
    [0.32, Z * 2 + 0.32, X, 0],
    [X * 2, 0.32, 0, -Z],
    [X * 2, 0.32, 0, Z],
  ]) {
    walls.box(PART.plaster, w, 0.3, d, x, 0.15, z);
    walls.box(PART.zinc, w + 0.12, 0.05, d + 0.1, x, 0.325, z);
  }
  walls.box(PART.wall, ROOF.x * 2 - 0.1, 24, ROOF.z * 2 - 0.1, 0, -12.5, 0, { skip: 'bt' });
  // Schornsteine der Brandmauern neben der Terrasse
  for (const [x, z, long, y] of [
    [-11.4, -13.6, 3, -2.2],
    [-11.5, -2.6, 2.4, -2.6],
    [-11.4, 8.6, 3.2, -2.4],
    [11.5, -10.4, 2.6, -2.4],
    [11.4, 1.4, 3.2, -2.5],
    [11.5, 12.2, 2.4, -2.2],
  ])
    chimney(walls, x, y, z, long, r, { fine: 2, high: 3.1 });
  const own = new THREE.Mesh(walls.build(), houseMaterial(shared, { ...look.windows, instanced: false }));
  own.castShadow = own.receiveShadow = true;
  scene.add(own, createIronwork(ring));

  // Dächer bis zum Horizont, links steigt der Montmartre an
  const lift = (x, z) =>
      62 * Math.exp(-(((x - HILL[0]) / 230) ** 2) - ((z - HILL[1]) / 260) ** 2) - 8 * smoothstep(300, 1100, -z),
    beside = [-1, 1].flatMap((s) =>
      [-25.5, -12, 1.6, 15.2, 28.8].map((z, i) => ({
        x: s * 17.4,
        z,
        turn: Math.PI / 2,
        y: -4.9 - ((i * 7 + (s > 0 ? 2 : 0)) % 3) * 0.5,
        kind: (i + (s > 0 ? 1 : 0)) % 4,
      })),
    ),
    front = [-20.5, -6.9, 6.7, 20.3].map((x, i) => ({ x, z: -37.5, turn: 0, y: -5.4 - (i % 2) * 0.7, kind: [3, 0, 2, 1][i] })), // prettier-ignore
    city = createRoofscape(shared, {
      extra: [...beside, ...front],
      lift,
      free: (x, z) =>
        !(Math.abs(x) < 32 && z > -50 && z < 44) &&
        [TOWER, DOME].every(([X, Y]) => Math.hypot(x - X, z - Y) > 70) &&
        Math.hypot(x - HILL[0], z - HILL[1]) > 45,
      ...look.windows,
    });
  scene.add(city.object);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(7000, 7000).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: night ? '#1c1a20' : '#6f665c', roughness: 1 }),
  );
  ground.position.y = ROOF.street - 0.5;
  ground.frustumCulled = false;
  scene.add(ground);

  const tower = createEiffelTower({ night: look.tower ?? 0 });
  tower.object.position.set(TOWER[0], ROOF.street - 9, TOWER[1]);
  tower.object.rotation.y = 0.5;
  const basilica = createWhiteBasilica({ glow: look.glow ?? 0 });
  basilica.position.set(HILL[0], ROOF.street + 54, HILL[1]);
  basilica.rotation.y = -0.4;
  const dome = createGoldenDome({ glow: look.glow ?? 0 });
  dome.position.set(DOME[0], ROOF.street - 6, DOME[1]);
  scene.add(tower.object, basilica, dome);
  updates.push(tower.update);

  // Kübel mit Buchs und Kästen mit Geranien an der Brüstung, hinten bleibt die Mitte frei für die Aussicht
  const pots = new Batch(),
    green = new Greenery(6),
    blooms = new Flowers(5),
    zinc = '#8d979c',
    red = ['#d8322c', '#e8574a', '#f0e6ea', '#c8286a'],
    caps = [],
    /** Blumenkasten, im Winter liegt Schnee darauf. */
    flowers = (x, z, turn, long) => {
      if (!look.winter) return blooms.row(new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z), 0, 0.36, 0, long, red); // prettier-ignore
      const [a, b] = turn ? [0, long / 2] : [long / 2, 0];
      caps.push({ from: [x - a, z - b], to: [x + a, z + b], y: 0.24, w: 0.3, h: 0.13 });
    };
  for (const s of [-1, 1]) {
    for (const [x, z, h] of [
      [10.05, -11.9, 1.2],
      [10.1, -1.6, 1.15],
      [10.1, 4.4, 1.3],
      [10.1, 9, 1.15],
    ]) {
      pots.box('zinc', 0.52, 0.5, 0.52, s * x, 0.25, z, zinc);
      pots.box('zinc', 0.58, 0.05, 0.58, s * x, 0.5, z, '#a9b2b6');
      pots.add('zinc', new THREE.CylinderGeometry(0.03, 0.04, h - 0.5, 7), s * x, h / 2 + 0.2, z, '#4a3626');
      green.ball(s * x, h + 0.12, z, 0.36, { hue: 0.27, light: 0.15, density: 1.4 });
    }
    for (const z of [1.4, 6.7]) {
      pots.box('zinc', 0.26, 0.26, 1.9, s * 10.16, 0.13, z, '#7f5a3c');
      flowers(s * 10.16, z, Math.PI / 2, 1.8);
    }
    pots.box('zinc', 2.9, 0.26, 0.26, s * 5.7, 0.13, -16.36, '#7f5a3c');
    flowers(s * 5.7, -16.36, 0, 2.8);
  }
  scene.add(
    pots.build({ zinc: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }) }),
    green.build(),
    ...(look.winter ? [] : [blooms.build()]),
  );
  // Schnee auf der Brüstung und dem Treppenhaus
  if (look.winter) {
    for (const s of [-1, 1]) caps.push({ from: [s * X, -Z], to: [s * X, Z], y: 0.34, w: 0.42, h: 0.1 });
    caps.push({ from: [-X, -Z], to: [X, -Z], y: 0.34, w: 0.42, h: 0.1 }, { from: [9.15, -16.4], to: [9.15, -13.9], y: 2.68, w: 2.5, h: 0.2 }); // prettier-ignore
    scene.add(createSnowCaps(caps));
  }
  // Treppenhaus mit der Tür zum Dach und Sonnenschirme über den Cafétischen
  scene.add(createStairhead({ at: [9.15, -15.15], glow: night ? 1.6 : 0.3 }));
  const shades = new Batch();
  for (const [x, z] of SHADES)
    sunshade(shades, x, z, { cloth: look.parasol ?? '#e8dcc0', trim: '#2f4f5c', r: 1.45, h: 2.6 });
  scene.add(shades.build({ plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }) })); // prettier-ignore
  // Rauch über den Dächern
  for (const [x, y, z] of [
    [-17, 0.6, -29],
    [22, 0.4, -58],
    [-52, 0.2, -86],
  ]) {
    const s = createSmoke(new THREE.Vector3(x, y, z), { color: night ? '#5a5f78' : '#d8d0cc', count: 12, wind: 0.24 });
    scene.add(s.object);
    updates.push(s.update);
  }

  // Lichterketten hinter dem Gegner und an den Seiten
  const lamps = [];
  for (const [from, to, sag] of [
    [[-10.3, 4, -16.4], [10.3, 4, -16.4], 0.9],
    [[-10.3, 4, -16.4], [-10.3, 3.6, 1], 0.8],
    [[10.3, 4, -16.4], [10.3, 3.6, 1], 0.8],
  ]) {
    const f = createFestoon({ from, to, sag, gap: 0.7, size: 0.055, glow: night ? 1.1 : 0.5, strength: night ? 0.7 : 0.25 }); // prettier-ignore
    scene.add(f.object);
    updates.push((dt, t) => f.update(t));
  }
  const pole = new THREE.CylinderGeometry(0.035, 0.045, 1, 8).translate(0, 0.5, 0),
    iron = new THREE.MeshStandardMaterial({ color: '#141a18', roughness: 0.5, metalness: 0.4 });
  for (const [x, z, h] of [
    [-10.3, -16.4, 4.1],
    [10.3, -16.4, 4.1],
    [-10.3, 1, 3.7],
    [10.3, 1, 3.7],
  ]) {
    const p = new THREE.Mesh(pole, iron);
    p.position.set(x, 0, z);
    p.scale.y = h;
    p.castShadow = true;
    scene.add(p);
    lamps.push([x, h, z]);
  }
  if (night) {
    for (const [x, y, z, power] of [
      [-6.5, 5, -12, 60],
      [6.5, 5, -12, 60],
      [0, 7.5, 9, 105],
    ]) {
      const l = new THREE.PointLight('#ffc88e', power, 40, 1.6);
      l.position.set(x, y, z);
      scene.add(l);
    }
    scene.add(createGlow([[TOWER[0], 160, TOWER[1]]], { size: 420, strength: 0.16, color: '#ffb060' }));
  }

  const dust = createBursts(scene, { color: '#cfc7b8', glow: '#6a6256', count: 40 }),
    hit = new THREE.Vector3();
  // Nach dem Schauer bleiben Pfützen stehen: [x, z, halbe Breite, halbe Länge]
  const puddles = a.changing?.some((p) => p.rain) && createPuddles(shared, PUDDLES, { glow: '#39424c', tint: '#cfd6dc', clear: 1, drying: true }); // prettier-ignore
  if (puddles) stage.add(puddles.object);
  let spark = 0;
  const self = {
    bounds: { x: 6.7, z: ROOF.z - 0.9 },
    ground: (x, z) => {
      const ax = Math.abs(x),
        az = Math.abs(z);
      if (ax > ROOF.x || az > ROOF.z) return { y: ROOF.street, kind: 'water' };
      return ax > X - 0.16 || az > Z - 0.16
        ? { y: 1.15, kind: 'wall' }
        : { y: 0, kind: puddles && puddles.covers(x, z) ? 'puddle' : 'stone' };
    },
    onBounce: (p, v) => puddles && puddles.covers(p.x, p.z) && puddles.hit(p, 0.6 + v * 0.22),
    /** Wer durch eine Pfütze läuft, tritt Wasser nach vorn weg. */
    onStep:
      puddles &&
      ((p, turn) => puddles.covers(p.x, p.z) && puddles.hit(p, 0.45, [-Math.sin(turn) * 0.7, -Math.cos(turn) * 0.7])),
    onWater: (x, z) => dust.at(hit.set(x, ROOF.street, z), 1),
    waterY: ROOF.street,
    gone: 'tumble',
    tower,
    /** Bei der Siegesshow wird es dunkel (0..1), und der Turm geht an. */
    dusk: (k) => {
      tower.uniforms.uGold.value = Math.max(look.tower ?? 0, k);
      self.sparkle = Math.max(self.sparkle, k);
    },
    /** So lange (Sekunden) soll der Turm noch funkeln. */
    sparkle: 0,
    lights: lamps,
    keepInside: (p) => {
      p.x = Math.max(-9.9, Math.min(9.9, p.x));
      p.z = Math.max(-16, Math.min(26, p.z));
      p.y = Math.max(0.6, Math.min(20, p.y));
    },
  };
  onUpdate((dt, time) => {
    for (const u of updates) u(dt, time);
    dust.update(dt);
    if (puddles) puddles.update(dt, a.air.rain);
    self.sparkle -= dt;
    // Abends funkelt der Turm von selbst immer wieder ein paar Sekunden
    const own = look.tower && time % 38 > 26 ? 1 : 0;
    spark = damp(spark, self.sparkle > 0 ? 1.6 : own, 2.5, dt);
    tower.uniforms.uSpark.value = spark;
  });
  return self;
}
