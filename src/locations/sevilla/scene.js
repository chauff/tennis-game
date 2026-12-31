import * as THREE from 'three';
import { createThemedNet } from '../../assets/nets.js';
import { createWater, createSplashes } from '../../world/water.js';
import { createForest } from '../../world/forest.js';
import { createGlow } from '../../assets/glow.js';
import { createGlassCourt } from '../../assets/glass-court.js';
import { createRunabout } from '../../assets/boats.js';
import { Batch } from '../../assets/street/batch.js';
import { Flowers } from '../../assets/street/props.js';
import { Greenery } from '../../assets/garden/plants.js';
import { limestone, paving, urn } from '../../assets/garden/stone.js';
import { lounger, sunshade, umpireChair } from '../../assets/garden/furniture.js';
import { ironFence } from '../../assets/bridge/railing.js';
import { along, bankGeometry, canalBridge, parkLawn, plazaPaving, quayBalustrade, quayWall, ringPaving } from '../../assets/plaza/canal.js'; // prettier-ignore
import { createPlazaPalace } from '../../assets/plaza/palace.js';
import { createLampions } from '../../assets/lampions.js';
import { createWaterLanterns } from '../../assets/water-lanterns.js';
import { clamp, rng } from '../../core/noise.js';

const WATER = -0.75;
/** Glasplatz: halbe Maße. */
const GLASS = { x: 7.4, z: 16.6 };
/** Höhe der beiden Ufer, und bis wohin sie reichen. */
const LEFT = 0.55,
  RIGHT = 0.05,
  NEAR = 46,
  FAR = -128;
const BRIDGE = -74;
/** Mitte des Platzes, um den sich der Palast biegt. */
const PLAZA = [22, -40];

/** Der Kanal läuft nach hinten und biegt nach rechts ab. */
const bend = (z) => 0.011 * Math.max(0, -z - 12) ** 1.72,
  left = (z) => bend(z) - 13.2 + 0.03 * Math.max(0, -z - 12),
  right = (z) => bend(z) + 12.6 - 0.05 * Math.max(0, -z - 12);

export function buildSevilla({ scene, stage, shared, renderer, atmosphere: a, sun, onUpdate }, look) {
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26 });
  const night = look.night ?? (a.stars ? 1 : a.time === 'abend' ? 0.55 : 0),
    r = rng(5),
    water = createWater(a, { y: WATER, color: look.water, waves: look.waves });
  scene.add(water.mesh);

  // Ufer: links der gemusterte Platz, rechts Weg, Beet und die graue Fläche
  const strip = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    scene.add(m);
  };
  const path = 6.5,
    bed = 5;
  strip(
    bankGeometry(() => -260, left, LEFT, NEAR, FAR),
    plazaPaving(shared, look.plaza),
  );
  strip(
    bankGeometry(right, (z) => right(z) + path, RIGHT, NEAR, FAR),
    paving(shared, look.path, 0.5),
  );
  strip(
    bankGeometry((z) => right(z) + path + bed, () => 320, RIGHT, NEAR, FAR), // prettier-ignore
    ringPaving(shared, { ...look.square, center: [72, -34] }),
  );
  strip(
    bankGeometry((z) => right(z) + path, (z) => right(z) + path + bed, RIGHT - 0.03, NEAR, FAR), // prettier-ignore
    new THREE.MeshStandardMaterial({ color: '#6d5a3a', roughness: 1 }),
  );
  // Hinter dem Kanal schließt der Platz sich wieder
  const back = new THREE.Mesh(new THREE.PlaneGeometry(700, 420).rotateX(-Math.PI / 2), plazaPaving(shared, look.plaza));
  back.position.set(0, RIGHT - 0.02, FAR - 210);
  const behind = back.clone();
  behind.position.set(0, LEFT, NEAR + 210);
  // Unter den Bäumen im Park liegt Gras. Es zieht sich im Bogen um den Platz, vom Turm bis hinter den Spieler
  const lawn = new THREE.Mesh(
    new THREE.RingGeometry(82, 330, 96, 1, (-165 * Math.PI) / 180, (238 * Math.PI) / 180).rotateX(-Math.PI / 2),
    parkLawn(shared, look.lawn),
  );
  lawn.scale.x = 1.15;
  lawn.position.set(PLAZA[0], RIGHT + 0.1, PLAZA[1]);
  lawn.receiveShadow = true;
  scene.add(back, behind, lawn);

  const b = new Batch(),
    flowers = new Flowers(8),
    green = new Greenery(5),
    L = along(left, 34, BRIDGE + 1, 4.4),
    R = along(right, 34, BRIDGE + 1, 4.4);
  quayWall(b, L, LEFT, 3, 1);
  quayWall(b, R, RIGHT + 0.12, 3, -1, { cap: '#bfae92' });
  // Hinter der Brücke laufen die Kaimauern weiter bis zur Schleuse, an der der Kanal endet
  quayWall(b, along(left, BRIDGE - 1, FAR, 6), LEFT, 3, 1);
  quayWall(b, along(right, BRIDGE - 1, FAR, 6), RIGHT + 0.12, 3, -1, { cap: '#bfae92' });
  b.box('stone', right(FAR) - left(FAR) + 2, 2.6, 0.9, (left(FAR) + right(FAR)) / 2, LEFT - 0.6, FAR + 0.2, '#c2a37c');
  const lights = quayBalustrade(b, flowers, L.map(([x, z]) => [x - 0.35, z]), LEFT); // prettier-ignore
  canalBridge(b, { x0: left(BRIDGE), x1: right(BRIDGE), z: BRIDGE, y: LEFT, water: WATER });

  // Links zwei Reihen Orangenbäume in Kübeln, dazwischen Platz für die Kutsche
  for (let i = 0; i < 9; i++)
    for (const x of [-25.5, -37]) green.lemon(b, x, 2 - i * 6.6, 1.75, { y: LEFT, key: 'brick', fruit: '#f08a1a' });

  // Rechtes Ufer: niedriger Zaun auf Ziegelsockel, Büsche und Oleander
  const trees = [];
  for (let z = 26; z > BRIDGE - 6; z -= 6.4) {
    const x = right(z) + path + bed / 2;
    trees.push({ kind: 'oleander', x: x + (r() - 0.5) * 2, y: RIGHT, z: z + (r() - 0.5) * 2, h: 5 + r() * 1.6 });
    for (let i = 0; i < 5; i++) {
      const s = 0.45 + r() * 0.4,
        X = right(z) + path + 0.8 + r() * (bed - 1.4),
        Z = z - r() * 6;
      if (z > -50) green.shrub(X, RIGHT, Z, s, { hue: 0.25, light: 0.17 });
    }
  }
  // Park: dichter grüner Saum rechts neben dem Turm und hinter dem Rücken des Spielers
  for (let i = 0; i < 230; i++) {
    const deg = i % 3 ? 21 + r() * 68 : 88 + r() * 160,
      d = (deg < 30 ? 118 : 92) + r() * 46,
      t = (deg * Math.PI) / 180;
    trees.push({ kind: i % 5 ? 'ulme' : 'pinie', x: PLAZA[0] + Math.sin(t) * d * 1.15, y: -1.6, z: PLAZA[1] - Math.cos(t) * d, h: 9 + r() * 11 }); // prettier-ignore
  }
  // Am Ende des Kanals stehen Sträucher und ein paar Bäume dicht am Wasser
  for (let i = 0; i < 16; i++)
    trees.push({ kind: i % 3 ? 'ulme' : 'oleander', x: left(FAR) + 1 + r() * 30, y: -0.3, z: FAR - 3 - r() * 22, h: i % 3 ? 9 + r() * 6 : 5 }); // prettier-ignore
  // Dahinter ein zweiter Saum, damit neben dem Turm nirgends der blanke Horizont steht
  for (let i = 0; i < 90; i++)
    trees.push({ kind: 'ulme', x: 34 + r() * 250, y: -1.6, z: -285 - r() * 50, h: 13 + r() * 13 });
  for (const z of [-6, -24]) b.box('brick', 0.5, 0.7, 7, right(z) + path + 0.1, RIGHT + 0.35, z - 3.5, '#c08a5a');
  for (const z of [-6, -24])
    ironFence(b, [right(z) + path + 0.1, z], [right(z) + path + 0.1, z - 7], { y: RIGHT + 0.7, h: 0.6 });

  // Auf dem Glas: goldener Schiedsrichterstuhl und Vasen mit weißen Blüten an den Ecken
  umpireChair(b, -6.3, 0, { wood: '#d3a85a', cloth: '#ffffff' });
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const X = x * (GLASS.x - 0.75),
      Z = z * (GLASS.z - 0.75);
    b.box('white', 0.72, 0.62, 0.72, X, 0.31, Z, '#fbf8f1');
    b.box('gold', 0.78, 0.05, 0.78, X, 0.64, Z, '#d3a85a');
    b.box('gold', 0.78, 0.05, 0.78, X, 0.03, Z, '#d3a85a');
    urn(b, flowers, X, 0.66, Z, { size: 1.25, colors: ['#ffffff', '#fff6ec', '#f6c9d6'] });
  }
  // Rechts zwei Liegen mit Schirm und Sektkühler, alles in Weiß und Gold
  const gold = '#d3a85a';
  for (const z of [-5.6, -2.8]) lounger(b, 6.6, z, 0.12, { wood: gold, cloth: '#ffffff', towel: '#8c1f35' });
  sunshade(b, 6.85, -4.2, { cloth: '#ffffff', trim: gold, r: 1.6, h: 2.7 });
  b.add('gold', new THREE.CylinderGeometry(0.16, 0.12, 0.26, 20, 1, true), 6.35, 0.72, -4.2, gold);
  b.add('gold', new THREE.CylinderGeometry(0.02, 0.03, 0.58, 8), 6.35, 0.3, -4.2, gold);
  b.add('gold', new THREE.CylinderGeometry(0.2, 0.22, 0.03, 20), 6.35, 0.02, -4.2, gold);
  for (const s of [-1, 1]) b.add('white', new THREE.CylinderGeometry(0.018, 0.045, 0.34, 10), 6.35 + s * 0.05, 0.9, -4.2, '#1f3d24', { rz: -s * 0.3 }); // prettier-ignore
  const brick = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  stage.add(
    b.build({
      stone: limestone(shared, look.stone),
      tile: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25 }),
      brick,
      white: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25 }),
      plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.7 }),
      gold: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.9 }),
      cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
      iron: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.4 }),
      lamp: new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.2,
        emissive: '#ffc070',
        emissiveIntensity: night * 5,
      }),
    }),
    flowers.build(),
    green.build(),
    createGlassCourt(shared, { halfX: GLASS.x, halfZ: GLASS.z, depth: 3.4, night, ...look.glass }),
    createThemedNet(shared, 'spitze'),
  );
  scene.add(createForest(shared, trees, { renderer, keep: true }));
  if (night) scene.add(createGlow(lights, { size: 4.5, strength: 0.7 }));

  const palace = createPlazaPalace(shared, { ...look.palace, night });
  palace.position.set(PLAZA[0], RIGHT, PLAZA[1]);
  scene.add(palace);

  // Abends leuchten die Laternen am Kai und ein paar Strahler am Netz auf den Platz
  if (night)
    for (const [x, y, z, power] of [
      [-10.5, 5, 9, 60],
      [-10.5, 5, -8, 60],
      [8.5, 5.5, 1, 80],
    ]) {
      const p = new THREE.PointLight('#ffd3a0', power * night, 30, 1.6);
      p.position.set(x, y, z);
      stage.add(p);
    }

  const boat = createRunabout();
  scene.add(boat);
  const splashes = createSplashes(scene, WATER);
  // Feria: Papierlaternen quer über den Kanal, schwimmende Lichter auf dem Wasser
  const fair = look.fair && [
    createLampions(
      [
        [[left(-20) - 0.4, 6.2, -20], [right(-20) + 0.6, 6.4, -20]],
        [[left(-29) - 0.4, 6.2, -29], [right(-29) + 0.6, 6.4, -29]],
        [[left(-40) - 0.4, 6.4, -40], [right(-40) + 0.6, 6.6, -40]],
        [[right(-20) + 0.6, 6.4, -20], [right(-4) + 0.6, 6.2, -4]],
        [[right(-4) + 0.6, 6.2, -4], [right(10) + 0.6, 6.2, 10]],
      ], // prettier-ignore
      { gap: 1.15, sag: 1.1, size: [0.3, 0.42], colors: ['#ff5a3c', '#ffd27a', '#ffffff', '#ff8a4a'], glow: 2.4, ground: (x) => (x < 0 ? LEFT : RIGHT) }, // prettier-ignore
    ),
    createWaterLanterns(
      Array.from({ length: 46 }, (_, i) => {
        const z = i < 26 ? 20 - i * 1.7 : -20 - (i - 26) * 1.6,
          side = i % 2 ? 1 : -1,
          edge = side < 0 ? left(z) + 0.9 : right(z) - 0.9;
        // Neben dem Glas nur am Ufer, dahinter auf dem ganzen Kanal
        return [i < 26 ? edge - side * r() * 2.6 : left(z) + 2 + r() * (right(z) - left(z) - 4), z + r()];
      }),
      WATER,
    ),
  ];
  if (fair) stage.add(...fair.map((f) => f.object));
  let upright = null;
  onUpdate((dt, t, camera) => {
    // Auf dem Handy ist das Bild schmal: Der Palast rückt nach hinten, damit der Turm zwischen Punktetafel und Knöpfen zu sehen ist
    if (camera && upright !== camera.aspect < 1) {
      upright = camera.aspect < 1;
      const [dx, dz] = upright ? look.back : [0, 0];
      palace.position.set(PLAZA[0] + dx, RIGHT, PLAZA[1] + dz);
    }
    water.update(dt);
    if (fair) for (const f of fair) f.update(t);
    splashes.update(dt);
    boat.position.set(GLASS.x + 1.9, WATER + 0.28 + Math.sin(t * 1.1) * 0.025, -9);
    boat.rotation.set(Math.sin(t * 0.8) * 0.006, Math.PI - 0.03, Math.sin(t * 1.2) * 0.012);
  });
  return {
    bounds: { x: 5.7, z: 15.2 },
    waterY: WATER,
    ground: (x, z) => {
      if (Math.abs(x) <= GLASS.x + 0.08 && Math.abs(z) <= GLASS.z + 0.08) return { y: 0, kind: 'glass' };
      if (x < left(z)) return x > left(z) - 0.7 ? { y: LEFT + 1, kind: 'wall' } : { y: LEFT, kind: 'stone' };
      if (x > right(z)) return { y: RIGHT, kind: 'stone' };
      return { y: WATER, kind: 'water' };
    },
    bend,
    onWater: (x, z, size) => splashes.at(x, z, size),
    keepInside: (p) => {
      p.x = clamp(p.x, -40, 46);
      p.z = clamp(p.z, -62, 44);
      p.y = clamp(p.y, 0.9, 40);
    },
  };
}
