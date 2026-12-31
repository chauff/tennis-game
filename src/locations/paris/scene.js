import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { rng } from '../../core/noise.js';
import { createThemedNet } from '../../assets/nets.js';
import { createFlames } from '../../assets/torches.js';
import { createGlow } from '../../assets/glow.js';
import { createBursts } from '../../assets/burst.js';
import { createBoulevard } from '../../assets/breakfast/boulevard.js';
import { createBistroTable, createContact, createDrops, createNewspaper, createPlacemat, createTableCandle, createWisp } from '../../assets/breakfast/table.js'; // prettier-ignore
import { createCoffeeCup, createJamJar, createJuice, createKnife, createPlate, createWineGlass } from '../../assets/breakfast/crockery.js'; // prettier-ignore
import { createBlueberries, createCheese, createCrumbs, createCroissant, createMacaron, createStrawberry, createSugar } from '../../assets/breakfast/pastry.js'; // prettier-ignore

/** Tischplatte und Platzdeckchen. */
export const TABLE = { radius: 31, z: -5, y: -0.12 };
const MAT = [7.1, 15.6],
  FLOOR = -26,
  EDGE = 1.2;

/** Macarons übereinander, jedes ein wenig verrutscht. */
function addStack(g, shared, [X, Z], colors, r) {
  let y = 0;
  colors.forEach((color, i) => {
    const m = createMacaron(shared, { color, r });
    m.object.position.set(X + Math.sin(i * 2.4) * 0.16, y, Z + Math.cos(i * 1.7) * 0.16);
    m.object.rotation.set(0.012 * Math.sin(i * 3), i, 0);
    y += m.height;
    g.add(m.object);
  });
}

export function buildParis({ scene, stage, shared, renderer, atmosphere: a, sun, onUpdate }, look) {
  const evening = !!look.evening,
    sunAt = sun.position.clone().normalize(),
    street = createBoulevard(renderer, { night: evening, power: look.street ?? 1 }),
    table = new THREE.Group(),
    updates = [street.update],
    put = (o, x, z, turn = 0) => {
      o.position.x += x;
      o.position.z += z;
      o.rotation.y = turn;
      table.add(o);
      return o;
    };
  street.object.traverse((o) => (o.userData.keep = true));
  scene.add(street.object);
  table.position.y = TABLE.y;
  scene.add(table);
  table.add(createBistroTable(shared, { radius: TABLE.radius, center: [0, TABLE.z], view: street.view, wet: look.wet ?? 0, color: look.marble })); // prettier-ignore
  const mat = createPlacemat(shared, { half: MAT, ...look.mat });
  stage.add(mat.object, createThemedNet(shared, 'bistro'));

  // Der Schatten muss bis zu Teller und Tasse reichen
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.1;
  sun.shadow.bias = -0.0012;
  const contacts = [];
  // Hinten links der Teller, hinten rechts die Tasse
  put(createPlate(shared, 7.6), -12.5, -22.5);
  contacts.push([-12.5, -22.5, 9.4, 0.75]);
  if (evening) {
    const cheese = put(createCheese(shared), -13, -22.8, -1.42);
    cheese.position.y = 0.3;
    const r = rng(6);
    const grapes = createBlueberries(shared, Array.from({ length: 11 }, (_, i) => [-11.4 + (i % 4) * 1.25 + r() * 0.4, -18.4 + ((i / 4) | 0) * 1.2 + r() * 0.3, 0.8]), { color: '#8f9a3a', bloom: '.75, .78, .5', crown: 0 }); // prettier-ignore
    grapes.position.y = 0.4;
    table.add(grapes);
  } else {
    const croissant = put(createCroissant(shared, 12.4), -12.5, -22.5, 0.35);
    croissant.position.y = 0.32;
  }
  const cup = createCoffeeCup(shared, 3.3);
  put(cup.object, 13.6, -21.5, -0.35);
  contacts.push([13.6, -21.5, 7.4, 0.75]);
  const wisp = createWisp({ width: 5.5, height: 10, strength: evening ? 0.3 : 0.42, color: evening ? '#ffd9a8' : '#fff8ec' }); // prettier-ignore
  wisp.object.position.set(13.6, cup.steam, -21.5);
  table.add(wisp.object);
  updates.push(wisp.update);

  if (evening) {
    put(createWineGlass(shared, { sun: sunAt }), 5.6, -28.5);
    contacts.push([5.6, -28.5, 3.4, 0.5]);
  } else {
    put(createJuice(shared, { sun: sunAt }), -6.2, -28.4, 0.5);
    put(createJamJar(shared, { sun: sunAt }), 7.6, -29, -0.16);
    contacts.push([-6.2, -28.4, 3.8, 0.7], [7.6, -29, 4.4, 0.75]);
  }

  // Links und rechts vom Deckchen
  addStack(table, shared, [-13.4, -8.6], evening ? ['#6b3f2a', '#d9b36a', '#7c2f45'] : ['#e58aa0', '#a9c27a', '#f0d48a'], 2.25); // prettier-ignore
  contacts.push([-13.4, -8.6, 3.4, 0.8]);
  const berries = [
    [12.6, -9.4, -0.6, 3.6],
    [15.6, -7.2, 2.2, 3.1],
  ];
  if (!evening) {
    for (const [x, z, t, s] of berries) {
      put(createStrawberry(shared, s), x, z, t);
      contacts.push([x, z, 1.9, 0.8]);
    }
    table.add(createBlueberries(shared, [[11.2, -6.2, 0.92], [13.1, -5.4, 0.85], [12.9, -7, 0.9], [15.3, -10.6, 0.92],])); // prettier-ignore
  }
  const cubes = [
    [-10.4, 0, -13.2, 0.4],
    [-11.6, 0, -11.9, 1.1],
    [-10.9, 1.27, -12.6, 0.1],
    [9.2, 0, -14.6, 0.7],
    [10.9, 0, -14.1, 0.2],
  ];
  table.add(createSugar(shared, cubes));
  for (const [x, y, z] of cubes) if (!y) contacts.push([x, z, 1.4, 0.7]);
  put(createKnife(17), 10.6, 1.5, 0.05);
  put(createNewspaper(), -17.6, 5.5, 0.16);
  contacts.push([10.6, 3, 1.1, 0.45, 8]);
  table.add(createCrumbs([[-8, -17.6, 3.4, 34], [-13, -12.6, 2, 9], [9, -11, 3, 12], [-9.4, 4, 2, 10], [9, 9, 2, 8]].map((c) => [...c.slice(0, 3), Math.round(c[3] * (0.5 + 0.5 * quality.scatter))]))); // prettier-ignore
  table.add(createContact(contacts));
  if (look.wet) table.add(createDrops({ ...TABLE, free: (x, z) => (Math.abs(x) > MAT[0] + 0.5 || Math.abs(z) > MAT[1] + 0.8) && contacts.every(([X, Z, r]) => Math.hypot(x - X, z - Z) > r * 0.8) })); // prettier-ignore

  // Kerze am Abend: Sie flackert und wirft das warme Licht auf den Tisch
  if (evening) {
    const at = [-4.8, -28.6],
      candle = createTableCandle(),
      flame = createFlames([[at[0], candle.flame, at[1]]], { size: [1.9, 3.4], calm: 0.3 });
    put(candle.object, ...at);
    table.add(flame.object, createGlow([[at[0], candle.flame + 1, at[1]]], { size: 13, strength: 0.55, color: '#ff9c48' })); // prettier-ignore
    updates.push(flame.update);
    const lights = [
      [at[0], 9, at[1] + 2, 900, '#ffb267'],
      [2, 17, 23, 1250, '#ffd2a4'],
    ].map(([x, y, z, power, color]) => {
      const l = new THREE.PointLight(color, power, 90, 1.7);
      l.position.set(x, y, z);
      scene.add(l);
      return { l, power };
    });
    updates.push((dt, t) => {
      const k = 1 + 0.05 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + 0.035 * Math.sin(t * 17.7);
      for (const { l, power } of lights) l.intensity = power * k;
    });
  }

  const splash = createBursts(scene, { color: '#d9d2c4', glow: '#6a6256', count: 40 }),
    hit = new THREE.Vector3();
  onUpdate((dt, time) => {
    for (const u of updates) u(dt, time);
    splash.update(dt);
  });

  const onTable = (x, z) => Math.hypot(x, z - TABLE.z) < TABLE.radius + 0.4;
  return {
    bounds: { x: 8.6, z: 15.2 },
    ground: (x, z) => {
      if (Math.abs(x) <= MAT[0] && Math.abs(z) <= MAT[1]) return { y: 0, kind: 'linen' };
      if (!onTable(x, z)) return { y: FLOOR, kind: 'water' };
      return { y: TABLE.y, kind: 'marble' };
    },
    onWater: (x, z) => splash.at(hit.set(x, FLOOR, z), 1),
    waterY: FLOOR,
    gone: 'tumble',
    dusk: evening ? null : street.dusk,
    table: TABLE,
    street,
    lights: evening ? [[-4.8, 7, -28.6]] : [],
    keepInside: (p) => {
      p.x = Math.max(-11, Math.min(11, p.x));
      p.z = Math.max(-17, Math.min(24, p.z));
      p.y = Math.max(EDGE, Math.min(22, p.y));
    },
    dispose: () => street.dispose(),
  };
}
