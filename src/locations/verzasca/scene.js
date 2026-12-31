import * as THREE from 'three';
import { createThemedNet } from '../../assets/nets.js';
import { createBed, createWater, createSplashes } from '../../world/water.js';
import { createTerrain } from '../../world/terrain.js';
import { createForest } from '../../world/forest.js';
import { createMist } from '../../world/mist.js';
import { stoneMaterial, rubble } from '../../core/materials.js';
import { Batch } from '../../assets/street/batch.js';
import { Greenery } from '../../assets/garden/plants.js';
import { gneiss, createSlab, createRockWall, createBoulders } from '../../assets/rock.js';
import { createGlow } from '../../assets/glow.js';
import { createStoneBridge } from '../../assets/stone-bridge.js';
import { createMoon } from '../../assets/moon.js';
import { fbm, ridged, smoothstep, rng, clamp } from '../../core/noise.js';

const WATER = -0.55,
  BRIDGE = -40,
  SLAB = { x: 6.5, z: 15.7, waist: 0.8 };
/** Ufer: links die Felswand, rechts die Felsen. Hinter der Brücke wird das Tal enger. */
const left = (z) => -17.5 - 5 * smoothstep(-28, 14, z) + 2.2 * fbm(z * 0.06, 2.2, 2) - 0.08 * Math.max(0, -70 - z),
  right = (z) => 17 + 7 * smoothstep(-26, 12, z) + 2.5 * fbm(z * 0.05, 7.1, 2) + 0.13 * Math.max(0, -70 - z);

/** Bergrücken schieben sich hinter der Brücke abwechselnd von links und rechts ins Tal. */
const spur = (z, at, wide) => Math.exp(-(((z + at) / wide) ** 2));

function height(x, z) {
  const side = Math.max(
      left(z) - x + (z < -150 ? 112 * spur(z, 620, 150) + 260 * spur(z, 1350, 300) : 0),
      x - right(z) + (z < -150 ? 160 * spur(z, 940, 190) + 330 * spur(z, 2000, 420) : 0),
    ),
    bend = Math.min(16, (-z - 175 + 30 * fbm(x * 0.02, 5, 2)) * 0.4),
    d = Math.max(side, bend);
  if (d < -4) return -4;
  const far = Math.max(0, side - 18),
    slope =
      far * (0.4 + 0.3 * ridged(x * 0.0021 + 3, z * 0.0021, 4, 6)) +
      22 * fbm(x * 0.011, z * 0.011, 4) * smoothstep(10, 90, side);
  const hills =
    smoothstep(-420, -1500, z) * (8 + 75 * ridged(x * 0.0016 + 0.7, z * 0.0011, 5, 12) + Math.abs(x - 60) * 0.1) +
    smoothstep(-2300, -3900, z) * (10 + 190 * ridged(x * 0.001 + 4.2, z * 0.0006, 5, 3));
  return (
    -4 +
    smoothstep(-4, 5, d) * 7 +
    Math.max(0, d - 3) * 0.42 * smoothstep(3, 30, d) +
    Math.min(slope, 520 + slope * 0.2) +
    hills
  );
}

export function buildVerzasca({ scene, stage, shared, renderer, atmosphere: a, sun, veil, onUpdate }, look) {
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26 });
  // Der sichtbare Mond steht tief über der Brücke, sein Licht kommt etwas steiler aus derselben Richtung
  const night = a.stars > 0,
    moonDir = a.moonDir ?? a.sunDir,
    moon = night ? createMoon({ dir: moonDir, size: look.moonSize, color: look.moon, halo: look.halo }) : null;
  if (moon) scene.add(moon.object, veil(moonDir));
  scene.add(
    createTerrain(shared, {
      height,
      sizeX: 2300,
      minZ: -5200,
      maxZ: 1500,
      cx: 0,
      cz: -60,
      nx: 280,
      nz: 340,
      palette: look.land,
      forestLine: 1500,
      waterY: WATER,
      relief: 0.15,
      cliffs: true,
    }),
  );

  const rock = gneiss(shared, { color: look.rock, warm: look.rockWarm, waterY: WATER }),
    slab = createSlab(
      gneiss(shared, {
        color: look.slab,
        warm: look.rockWarm,
        line: look.lines,
        lines: true,
        waterY: WATER,
        facet: 0.2,
      }),
      SLAB,
    );
  stage.add(slab.mesh, createThemedNet(shared, 'kletterseil'));
  const wallLeft = createRockWall(rock, {
      z: [-46, 34],
      foot: (z) => left(z) + 2.2,
      worn: 3,
      roof: 1,
      top: (z) => 8.6 + 3.5 * fbm(z * 0.05, 9, 2) - 3 * smoothstep(-26, -44, z),
      side: -1,
    }),
    wallRight = createRockWall(rock, {
      z: [-50, 34],
      foot: (z) => right(z) - 1,
      top: (z) => 3.4 + 2.4 * fbm(z * 0.07, 4, 2),
      side: 1,
      depth: 22,
      seed: 8,
    });
  scene.add(wallLeft.mesh, wallRight.mesh);
  const r = rng(31),
    stones = [
      [1.2, -0.6, BRIDGE + 0.4, 4.4, 1.15],
      [-1.2, -1, BRIDGE + 3.4, 2.7],
      [3.8, -0.9, BRIDGE + 3.2, 3],
      [2.2, 0.8, BRIDGE - 0.5, 3.2],
      [-0.8, 0.2, BRIDGE - 3, 3.3],
      [4.6, -1.2, BRIDGE + 6, 2],
    ];
  for (let i = 0; i < 46; i++) {
    const z = 26 - r() * 72,
      s = 0.7 + r() ** 2 * 2.9;
    stones.push([right(z) - 2.5 + r() * 6.5, -0.7 + r() * 1.6 + s * 0.1, z, s, 1 + r() * 0.5]);
  }
  for (let i = 0; i < 16; i++) {
    const z = 20 - r() * 62,
      s = 0.6 + r() * 1.6;
    stones.push([left(z) + 2.6 + r() * 2.2, -0.9 + r() * 0.5, z, s, 1.2]);
  }
  for (const [x, z, s] of [
    [9.8, -11, 1.3],
    [12, 4.5, 1.6],
    [-12, 9, 1.2],
    [-11.4, -7, 1.5],
    [9.4, 13, 1],
    [-3, -20.5, 1.2],
    [5, -22, 1.7],
  ])
    stones.push([x, -0.75, z, s, 1.3]);
  scene.add(createBoulders(rock, stones));
  // Höhe der Felsplatte, für alle, die an ihrem unebenen Rand sitzen
  slab.mesh.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(),
    footing = (x, z) => {
      ray.set(new THREE.Vector3(x, 3, z), new THREE.Vector3(0, -1, 0));
      return ray.intersectObject(slab.mesh)[0]?.point.y ?? 0;
    };

  // Klares Wasser: Die Tiefe ergibt sich aus Ufer, Platte und allen Brocken
  const depth = (x, z) => {
    let d = Math.min(0.15 + Math.max(0, x - left(z) - 2) * 0.55, 0.1 + Math.max(0, right(z) - 1 - x) * 0.32);
    d = Math.min(d, 0.2 + Math.max(0, 0.6 - slab.inside(x, z)) * 0.62);
    for (const [X, , Z, s, l = 1] of stones)
      d = Math.min(d, 0.12 + Math.max(0, Math.hypot(x - X, z - Z) - s * l * 0.85) * 0.75);
    return d + 0.9 * fbm(x * 0.16, z * 0.16 + 5, 2) * smoothstep(0.4, 2, d);
  };
  const water = createWater(
    { ...a, sunDir: moonDir },
    {
      y: WATER,
      color: look.water,
      other: look.shallow,
      seam: 'p.y * -.06 + 5.',
      waves: 0.42,
      bed: createBed(depth, [-30, -62, 62, 100], { stone: look.pebbles }),
    },
  );
  water.mesh.receiveShadow = false;
  scene.add(water.mesh);

  // Brücke mit zwei Bögen, der Pfeiler steht auf dem Felsen in der Mitte
  const bridge = createStoneBridge(shared, {
    arches: [
      { x: -9.8, w: 17.6, y: 1.4, rise: 6 },
      { x: 11.6, w: 17.6, y: 1.8, rise: 6.7 },
    ],
    back: [
      [-29, 4.8],
      [-22, 5.9],
      [-15, 7.9],
      [-9.8, 8.6],
      [-4, 7.6],
      [1, 6.7],
      [6, 8.1],
      [11.6, 9.6],
      [17.5, 8.8],
      [24, 6.9],
      [32, 5.6],
    ],
    width: 2.7,
    base: -3,
    color: look.bridge,
    lights: night ? 0.85 : 0,
  });
  bridge.object.position.z = BRIDGE;
  bridge.object.rotation.y = 0.03;
  scene.add(bridge.object);

  // Steinhaus hinter dem linken Bogen, mit Licht im Fenster
  {
    const b = new Batch(),
      g = new THREE.Shape();
    g.moveTo(-2.7, 0);
    g.lineTo(2.7, 0);
    g.lineTo(2.7, 3.6);
    g.lineTo(0, 5.8);
    g.lineTo(-2.7, 3.6);
    g.closePath();
    b.add('stone', new THREE.ExtrudeGeometry(g, { depth: 6.5, bevelEnabled: false }), 0, 0, -6.5, '#8d8474');
    for (const s of [-1, 1]) b.box('roof', 3.9, 0.22, 7.3, s * 1.62, 4.62, -3.25, '#5a5650', { rz: -s * 0.684 });
    for (const [x, y, w, h] of [
      [-1.1, 1.2, 0.8, 1],
      [1.1, 1.2, 0.8, 1],
      [0, 3.4, 0.6, 0.7],
    ])
      b.box('lit', w, h, 0.06, x, y + h / 2, 0.02, '#ffc070');
    const house = b.build({
      stone: rubble(shared, '#77736b'),
      roof: stoneMaterial(shared, '#66625c'),
      lit: night
        ? new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb45a').multiplyScalar(1.6) })
        : new THREE.MeshStandardMaterial({ color: '#2a2f33', roughness: 0.2 }),
    });
    house.position.set(-13.4, 2.6, BRIDGE - 25);
    house.rotation.y = 0.35;
    scene.add(house);
    const mound = createBoulders(rock, [[-13, -2.6, BRIDGE - 27, 8.5, 1.3]], 6);
    scene.add(mound);
  }

  // Bäume am Ufer und am Hang, hängendes Grün über der Felswand
  const trees = [],
    put = (kind, x, z, h, y = height(x, z)) => trees.push({ kind, x, y, z, h });
  for (let i = 0; i < 260; i++) {
    const s = r() < 0.5 ? -1 : 1,
      z = 30 - r() * 120,
      x = s < 0 ? left(z) - 7 - r() * 26 : right(z) + 6 + r() * 26;
    put(r() < 0.75 ? 'laub' : look.birches, x, z, 6 + r() * 7, Math.max(height(x, z), s < 0 ? 7 : 3));
  }
  // Dichter Wald auf den nahen Steilhängen
  for (let i = 0; i < 2600; i++) {
    const x = (r() < 0.5 ? -1 : 1) * (42 + r() ** 1.4 * 260),
      z = 10 - r() * 360,
      y = height(x, z);
    if (y > 9) put(r() < 0.45 ? 'fichte' : 'laub', x, z, 10 + r() * 9, y);
  }
  for (let i = 0; i < 22000 && trees.length < 8600; i++) {
    const x = (r() - 0.5) * 1500,
      z = 60 - r() ** 1.3 * 2300,
      y = height(x, z);
    if (y < 8 || y > 900 || fbm(x * 0.01, z * 0.01, 3) + 0.55 - y / 1700 < r() * 0.4) continue;
    put(r() < 0.35 + y / 900 ? 'fichte' : 'laub', x, z, 9 + r() * 9, y);
  }
  // Die Bergrücken im Talschluss stehen dem Blick genau gegenüber, dort fällt jede Lücke auf
  for (let i = 0; i < 9000 && trees.length < 12500; i++) {
    const x = (r() - 0.5) * 620,
      z = -380 - r() * 900,
      y = height(x, z);
    if (y < 9 || fbm(x * 0.016, z * 0.016, 3) + 0.42 - y / 900 < r() * 0.3) continue;
    put(r() < 0.45 + y / 700 ? 'fichte' : 'laub', x, z, 9 + r() * 10, y);
  }
  scene.add(createForest(shared, trees, { renderer, tint: look.trees }));
  // Ranken hängen über den Überhang links, Büsche säumen beide Felskanten
  const green = new Greenery(12),
    lip = wallLeft.edge;
  for (let i = 0; i < 130; i++) {
    const [x, y, z] = lip(r());
    if (fbm(z * 0.13, 4, 2) < -0.12) continue;
    green.hang(x + 0.25, y, z, 2.2 + 2.6 * fbm(z * 0.2, 8, 2) + r() * 1.4, 1, 0, { width: 1.8, strands: 7 });
    if (r() < 0.75) green.shrub(x - 0.5 - r() * 1.6, y + 0.1, z, 0.7 + r() * 0.9);
  }
  for (let i = 0; i < 80; i++) {
    const [x, y, z] = wallRight.edge(r()),
      back = r() ** 0.7 * 9;
    green.shrub(x + 0.4 + back, y + 0.05 + back * 0.09, z, 0.4 + r() * 1.1);
  }
  scene.add(green.build());
  const mist = createMist(
    a,
    [
      [0, 3, -78, 90, 9],
      [0, 6, -140, 220, 26],
      [-300, 60, -900, 900, 120],
      [200, 90, -1700, 1600, 200],
    ],
    night ? 0.42 : 0.16,
  );
  scene.add(mist.group);

  if (night) lamplight();
  // Licht: blauer Mondschein, dazu das warme Licht der Brückenlampen bis auf den Platz
  function lamplight() {
    scene.add(new THREE.HemisphereLight(look.skyLight, '#1a1c20', 1));
    for (const [x, p] of [
      [-10, 34],
      [11, 40],
    ]) {
      const l = new THREE.PointLight('#ffb765', p, 60, 1.45);
      l.position.set(x, 10.6, BRIDGE + 4);
      scene.add(l);
    }
    for (const [x, t] of [
      [-9, 2.5],
      [11, -2.5],
    ]) {
      const s = new THREE.SpotLight('#ffcf98', look.bridgeLight, 90, 0.42, 1, 1.3);
      s.position.set(x, 12, BRIDGE + 2);
      s.target.position.set(t, 0, -1);
      scene.add(s, s.target);
    }
    const face = new THREE.PointLight('#dfe6ff', 46, 26, 1.5);
    face.position.set(0, 7, 1);
    stage.add(face);
    for (const [x, z] of [
      [-7.4, 14.6],
      [7.4, 14.6],
    ]) {
      const l = new THREE.PointLight('#ffb765', 16, 14, 1.5);
      l.position.set(x, 1.4, z);
      stage.add(l);
      const lamp = new THREE.Mesh(
          new THREE.SphereGeometry(0.15, 14, 10),
          new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc46a').multiplyScalar(2.6) }),
        ),
        foot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.24, 0.12, 14),
          new THREE.MeshStandardMaterial({ color: '#2c2a28' }),
        );
      stage.add(createGlow([[x, 0.2, z]], { size: 2.6, strength: 0.8 }));
      lamp.position.set(x, 0.2, z);
      foot.position.set(x, 0.05, z);
      stage.add(lamp, foot);
    }
  }

  const splashes = createSplashes(scene, WATER);
  onUpdate((dt, t, camera) => {
    water.update(dt);
    mist.update(dt);
    splashes.update(dt);
    moon?.update(dt, t, camera);
  });
  return {
    bounds: { x: 5.5, z: 14.4 },
    waterY: WATER,
    depth,
    footing,
    ground: (x, z) => (slab.inside(x, z) > 0.55 ? { y: 0, kind: 'stone' } : { y: WATER, kind: 'water' }),
    onWater: (x, z, size) => splashes.at(x, z, size),
    keepInside: (p) => {
      p.x = clamp(p.x, left(p.z) + 5, right(p.z) - 4);
      p.z = clamp(p.z, -34, 32);
      p.y = Math.min(p.y, 40);
    },
  };
}
