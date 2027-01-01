import { roomBox, roomMaterial } from '../../assets/interiors.js';
import * as THREE from 'three';
import { createThemedNet } from '../../assets/nets.js';
import { createDuneGrass } from '../../assets/beach/sand.js';
import { createMirror } from '../../world/mirror.js';
import { createForest } from '../../world/forest.js';
import { Batch } from '../../assets/street/batch.js';
import { Greenery } from '../../assets/garden/plants.js';
import { createBursts } from '../../assets/burst.js';
import { createSunStar } from '../../assets/sun-star.js';
import { createTorches } from '../../assets/torches.js';
import { createColosseum } from '../../assets/ruins/colosseum.js';
import { createForumGround, createRopeFence, kerbLine } from '../../assets/ruins/forum.js';
import { StoneField, createStreet } from '../../assets/ruins/stones.js';
import { column, ruinMaterials, ruinWall, worn } from '../../assets/ruins/walls.js';
import { clamp, rng } from '../../core/noise.js';

/** Die Terrasse aus großen Platten liegt unter dem Platz, dahinter führt ein schmalerer Weg aus denselben Platten auf das Kolosseum zu. */
const HALF = 9,
  END = -15.4,
  PATH = 5.6,
  FAR = -84,
  /** Mitte des Kolosseums, von der Kamera aus etwas rechts wie im Foto. */
  PLACE = [38, -247];

/** Palazzo am linken Bildrand: gelber Putz, Fensterreihen, Kranzgesims. */
function palazzo(b, x, z, turn, { w = 62, h = 25, floors = 5, lit = false } = {}) {
  b.at = new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z);
  b.box('plaster', w, h, 18, 0, h / 2, -9, '#d99a52');
  b.box('plaster', w + 0.6, 1.4, 18.6, 0, 3.6, -9, '#c9bca4');
  b.box('plaster', w + 2, 1.1, 20, 0, h, -9, '#cdb996');
  const n = Math.round(w / 4.4);
  for (let f = 0; f < floors; f++)
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * (w - 3),
        y = 2.2 + ((f + 0.5) * (h - 3)) / floors;
      b.box('plaster', 2.1, 3.2, 0.3, u, y, 0.1, '#d8c6a2');
      roomBox(b, lit && (i * 7 + f * 5) % 11 < 4 ? 'casaLit' : 'casa', 1.3, 2.3, 0.1, u, y - 0.1, 0.3);
      b.box('plaster', 2.5, 0.3, 0.6, u, y + 1.7, 0.3, '#cfbd9a');
    }
  b.at = new THREE.Matrix4();
}

export function buildRom({ scene, stage, shared, renderer, atmosphere: a, sun, onUpdate }, look) {
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 26, bottom: -26, far: 260 });
  sun.shadow.normalBias = 0.05;
  const mirror = shared.uWet.value > 0.5 ? createMirror() : null,
    dark = a.stars ? 1 : a.time === 'abend' ? 0.6 : 0,
    r = rng(23),
    field = new StoneField({
      cell: look.slabs,
      x: HALF + 0.6,
      z: [FAR - 0.6, 40],
      jitter: 0.3,
      sway: 0,
      corner: 0.02,
      rough: look.rough,
    });
  const [court, path] = [
    [HALF, 40, END],
    [PATH, END, FAR],
  ].map(([half, near, far]) =>
    createStreet(shared, field, {
      size: [half * 2, near - far],
      z: (near + far) / 2,
      stone: look.stone,
      line: look.lines,
      wear: look.wear,
      dust: look.dust,
      relief: 0.5,
      age: 0,
      kerb: half + 0.2,
      puddles: look.puddles,
      mirror,
      glint: a.stars ? 0 : 4,
    }),
  );
  mirror?.attach(court, [path]);
  stage.add(
    createForumGround(shared, { edge: HALF, road: [FAR - 22, FAR], ...look.ground }),
    court,
    path,
    createThemedNet(shared, 'roemisch'),
  );

  // Randsteine: neben dem Platz, am Ende der Straße und den Weg entlang
  const b = new Batch(),
    tones = look.kerb;
  for (const s of [-1, 1]) {
    kerbLine(b, [s * (HALF + 0.2), 30], [s * (HALF + 0.2), END], { tones, seed: 3 + s });
    kerbLine(b, [s * (HALF + 0.2), END], [s * (PATH + 0.2), END], { tones, seed: 7 + s });
    kerbLine(b, [s * (PATH + 0.2), END], [s * (PATH + 0.2), FAR], { tones, seed: 12 + s, long: 2.2 });
  }
  // Reste alter Bauten auf der Erde links, wie im Foto
  for (const [x, z, w, h, d] of [
    [-13.5, -9, 1.5, 0.75, 1],
    [-15.4, -7.6, 0.9, 0.5, 0.8],
    [-12.2, -30, 2.2, 0.8, 1.2],
    [-19, -24, 1.7, 1.1, 1.3],
    [-24, -44, 2.8, 1, 1.4],
    [-14, -58, 2.4, 0.9, 1.4],
    [17, -36, 3.2, 0.5, 1.6],
    [22, -52, 4.6, 0.7, 2],
  ])
    b.add('kerb', worn(w, h, d, r, 0.16), x, h / 2 - 0.08, z, tones[(r() * tones.length) | 0], { ry: r() * 3 });
  // Trommeln und ein Stück Schaft von umgestürzten Säulen
  for (const [x, z, R, len, ry, up] of [
    [-16.5, -33, 0.62, 3.6, 0.5, 0],
    [-13.2, -35.6, 0.62, 0.9, 0, 1],
    [-22.5, -36, 0.6, 1.3, 1.2, 0],
    [-28, -30, 0.66, 0.8, 0, 1],
    [-18, -50, 0.7, 4.4, -0.35, 0],
    [-31, -56, 0.7, 1, 0, 1],
    [27, -30, 0.55, 2.8, 0.9, 0],
  ])
    b.add('kerb', column(R, len, r), x, up ? len / 2 - 0.05 : R - 0.1, z, tones[(r() * tones.length) | 0], up ? {} : { rz: Math.PI / 2, ry }); // prettier-ignore
  for (const [x, z, w, h, ry, ruin] of [
    [-42, -88, 13, 2.6, 0.12, 2],
    [-25, -94, 7, 1.7, -0.2, 1.2],
    [-66, -92, 10, 3.6, 0.3, 2.4],
    [16, -92, 8, 1.6, 0.1, 1.2],
    [36, -87, 15, 2.8, -0.15, 2.2],
    [66, -94, 9, 3.4, -0.3, 2.4],
  ]) {
    b.at = new THREE.Matrix4().makeRotationY(ry).setPosition(x, -0.1, z);
    ruinWall(b, { w, h, depth: 0.9, ruin, seed: x, grain: 0.5 });
  }
  b.at = new THREE.Matrix4();
  palazzo(b, -118, -150, 0.5, { lit: a.stars > 0 });
  if (!dark) stage.add(new THREE.HemisphereLight(...look.haze));
  // Nachts strahlen Scheinwerfer die Mauern von unten an
  const fill = a.stars ? look.flood : `vec3(${dark ? '.12, .08, .05' : look.fill})`;
  stage.add(b.build({ ...ruinMaterials(shared, { fill }), casa:roomMaterial(shared,'home',dark,0), casaLit:roomMaterial(shared,'home',dark,1), plaster: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }) })); // prettier-ignore

  const colosseum = createColosseum(shared, { fill, tones: look.colosseum, night: dark });
  colosseum.position.set(PLACE[0], 0, PLACE[1]);
  stage.add(colosseum);

  // Rasen rechts: Seil an Eisenpfosten, davor und dahinter Büsche
  const posts = [];
  for (let z = 13; z > -62; z -= 2.7) posts.push([z > END ? HALF + 0.9 : PATH + 0.9, z]);
  stage.add(createRopeFence(posts));

  // Trockene Gräser am Zaun und auf der Wiese, einzelne auch zwischen den Steinen links
  const tufts = [];
  for (let i = 0; i < 620; i++) {
    const z = 12 - r() ** 0.8 * 62,
      edge = z > END ? HALF : PATH;
    tufts.push([edge + 0.75 + r() ** 2.2 * 24, 0, z]);
  }
  for (let i = 0; i < 130; i++) tufts.push([-HALF - 0.8 - r() ** 1.6 * 22, 0, 4 - r() * 52]);
  stage.add(createDuneGrass(shared, tufts, { color: look.tufts, wind: 0.25, size: 0.36, dry: 0.75, blades: 9 }));

  const green = new Greenery(9);
  for (let i = 0; i < 26; i++)
    green.shrub(-17.5 - r() * 11, 0, -17 - r() * 6, 0.5 + r() * 0.6, { hue: 0.24, light: 0.12 });
  for (let i = 0; i < 16; i++)
    green.shrub(14 + r() * 26, 0, -20 - r() * 34, 0.35 + r() * 0.5, { hue: 0.22, light: 0.15 });
  // Entlang der Straße hinten wächst es wild, dazwischen Mauerreste. So endet die Wiese nicht an einer geraden Linie
  for (let i = 0; i < 110; i++) {
    const s = i % 2 ? 1 : -1,
      along = r();
    green.shrub(s * (PATH + 3 + along * 74), -0.1, FAR + 6 - r() ** 1.5 * 26 - along * 8, 0.7 + r() ** 2 * 2.1, {
      hue: 0.2 + r() * 0.06,
      light: 0.12 + r() * 0.05,
    });
  }
  stage.add(green.build());

  // Bäume hinter der Straße
  const trees = [
    // Zypressen links neben der Sonne
    [-19.2, -17.5, 9.6],
    [-21.2, -18.6, 10.6],
    [-23, -17, 9.9],
    [-25.4, -19.5, 7.4],
  ].map(([x, z, h]) => ({ kind: 'zypresse', x, y: 0, z, h }));
  for (let i = 0; i < 34; i++) trees.push({ kind: i % 3 ? 'ulme' : 'pinie', x: 104 + r() * 90, y: 0, z: -118 - r() * 90, h: 15 + r() * 9 }); // prettier-ignore
  for (let i = 0; i < 30; i++) trees.push({ kind: i % 4 ? 'ulme' : 'pinie', x: -52 - r() * 130, y: 0, z: -190 - r() * 60, h: 12 + r() * 8 }); // prettier-ignore
  for (let i = 0; i < 10; i++) trees.push({ kind: i % 3 ? 'ulme' : 'zypresse', x: -70 - r() * 36, y: 0, z: -96 - r() * 30, h: 9 + r() * 6 }); // prettier-ignore
  // Dichter grüner Saum vor dem Horizont, links und rechts vom Kolosseum
  for (let i = 0; i < 170; i++) {
    const x = i % 2 ? -36 - r() * 110 : 70 + r() * 130;
    trees.push({ kind: 'ulme', x, y: -1.5, z: -150 - r() * 50, h: 8 + r() * 9 });
  }
  for (let i = 0; i < 44; i++) {
    const x = i % 2 ? -40 - r() * 95 : 74 + r() * 95;
    trees.push({ kind: ['ulme', 'pinie', 'zypresse', 'ulme'][i % 4], x, y: -0.3, z: -108 - r() * 34, h: 5 + r() ** 1.6 * 13 }); // prettier-ignore
  }
  // Hinter dem Kolosseum steigt der Colle Oppio an, damit auch neben dem kleineren Bau auf dem Handy kein blanker Horizont steht
  for (let i = 0; i < 90; i++) {
    const x = -75 + r() * 270;
    trees.push({ kind: i % 5 ? 'ulme' : 'pinie', x, y: -1, z: -345 - r() * 40, h: 17 + r() * 13 });
  }
  // Dort, wo die Sonne steht, bleibt eine Lücke mit niedrigen Büschen, wie im Foto
  for (const t of trees) {
    const off = Math.abs(Math.atan2(t.x, -t.z) - Math.atan2(a.sunDir.x, -a.sunDir.z));
    if (off < 0.05 && t.z < -80) t.h = Math.min(t.h, 3.4);
  }
  stage.add(createForest(shared, trees, { renderer, keep: true }));

  // Sonne mit Strahlen. Hinter dem Kolosseum verschwinden sie
  const star = dark
      ? null
      : createSunStar(a.sunDir, {
          power: 0.95 * a.dim ** 2,
          clouds: a.clouds,
          hidden: (o, d) => {
            if (a.sunk) return true;
            // Strahl gegen den Zylinder des Baus, in Augenhöhe reicht das
            const x = o.x - colosseum.position.x,
              z = o.z - colosseum.position.z,
              R = 82 * colosseum.scale.x,
              B = x * d.x + z * d.z,
              A = d.x * d.x + d.z * d.z,
              D = B * B - A * (x * x + z * z - R * R);
            return D > 0 && B < 0 && o.y + (d.y * (-B - Math.sqrt(D))) / A < 34 * colosseum.scale.y;
          },
        }),
    torches = dark
      ? createTorches(
          [-14, -5, 4, 13].flatMap((z) => [-HALF - 1.6, HALF + 1.6].map((x) => [x, z])),
          { power: dark },
        )
      : null;
  for (const o of [star, torches]) if (o) scene.add(o.object);

  const dustPuffs = createBursts(stage, { color: '#c7a878', glow: '#4a3a24', count: 120 });
  let upright = null;
  onUpdate((dt, t, camera) => {
    dustPuffs.update(dt);
    torches?.update(t);
    star?.update(dt, t, camera);
    // Auf dem Handy ist das Bild schmal: Der Bau ist dort kleiner, damit er ganz zu sehen ist
    if (camera && upright !== camera.aspect < 1) {
      upright = camera.aspect < 1;
      colosseum.scale.setScalar(upright ? look.small : 1);
      colosseum.position.x = upright ? PLACE[0] * 0.53 : PLACE[0];
    }
  });
  return {
    bounds: { x: 7.4, z: 15.6 },
    stones: field,
    ground: (x, z) => ({
      y: 0,
      kind: z < FAR - 40 ? 'wall' : Math.abs(x) < HALF ? 'stone' : 'earth',
      slope: look.rough && Math.abs(x) < HALF && z > END ? (px, pz) => field.slope(px, pz) : null,
    }),
    onBounce: (p, v) => {
      if (v > 1) dustPuffs.at(p, clamp(v / 14, 0.1, 0.3));
    },
    keepInside: (p) => {
      const k = Math.hypot(p.x / 60, (p.z + 10) / 62);
      if (k > 1) {
        p.x /= k;
        p.z = -10 + (p.z + 10) / k;
      }
      p.y = clamp(p.y, 1.2, 30);
    },
  };
}
