import * as THREE from 'three';
import { createBeam } from '../../assets/beam.js';
import { createThemedNet } from '../../assets/nets.js';
import { Batch } from '../../assets/street/batch.js';
import { hallMaterials, createStageFloor } from '../../assets/hall/wood.js';
import {
  BENCH,
  KEYS,
  ceiling,
  downlights,
  Seats,
  organ,
  grandPiano,
  musicStand,
  quad,
} from '../../assets/hall/interior.js';
import { createMusicians } from '../../assets/hall/musicians.js';
import { createOrganist } from '../../assets/hall/organist.js';
import { Concert } from '../../music/concert.js';
import { createAudience } from '../../assets/audience.js';
import { createCandelabra, createCandles } from '../../assets/candles.js';
import { createStormWindows } from '../../assets/hall/windows.js';
import { createGlow } from '../../assets/glow.js';
import { clamp } from '../../core/noise.js';

/** Maße in Metern: Bühne, Parkett davor, Saalwände. Der Saal läuft von der Orgel (-z) bis zum Rang hinter der Kamera (+z). */
const STAGE = { x: 9.4, back: -17.4, front: 15.7, h: 1.15 },
  HALL = { x: 27, back: -23, end: 46 };
/** Unterste Stufe der Chorempore und die Treppe, die beidseits vom Saalboden heraufführt: [oben, unten] als Abstand zur Mitte. */
export const CHOIR = {
  y: 1.5,
  stairs: [9.8, 13.2],
  floor: (x) => {
    const [a, b] = CHOIR.stairs;
    return CHOIR.y - (CHOIR.y + STAGE.h) * clamp((x - a) / (b - a));
  },
};
/** Bank vor der Orgel und die Tür rechts daneben, durch die der Organist kommt. */
const ORGAN = { y: 3.4, z: HALL.back + 1.3, bench: HALL.back + 3.05, door: { x: 6.62, w: 0.72, h: 2.15 } };
const V = (x, y, z) => new THREE.Vector3(x, y, z),
  top = (z) => 13 + (z - HALL.back) * 0.105;

/** Wer wo spielt: der Flügel rechts, die Geigen links, alle außerhalb der Laufwege. Geigen als [x, z, Drehung], Blick zum Flügel und in den Saal. */
const ENSEMBLE = {
  piano: { x: 7.1, z: -13.7, turn: -0.5 },
  violins: [
    [-6.4, -15, Math.PI + 0.3],
    [-7.5, -13.9, Math.PI + 0.45],
    [-8.6, -12.6, Math.PI + 0.6],
  ],
};

export function buildAthen({ scene, stage, shared, sun, sound, onUpdate }, look, program) {
  // Bei Stromausfall bleiben nur Kerzen, Handylichter und die Blitze vor den Fenstern
  const candle = look.candles;
  let applaud = () => {};
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 24, bottom: -24 });
  scene.add(new THREE.HemisphereLight(...(candle ? ['#ffb878', '#4a2414', 0.3] : ['#eef0ff', '#824534', 1.12])));
  const mats = hallMaterials(shared, { stage: -14, band: [HALL.back, 4], glow: candle ? 0.09 : 1 }),
    b = new Batch(),
    seats = new Seats({ cloth: look.seat, side: look.seatSide }),
    W = look.wood,
    light = look.edge;
  stage.add(
    createStageFloor(shared, {
      x: STAGE.x,
      z: [STAGE.back, STAGE.front],
      wood: look.floor,
      line: look.lines,
      gloss: 0.45,
    }),
    createThemedNet(shared, 'saiten'),
  );

  // Bühnenkante zum Parkett und Seiten
  b.box('panel', STAGE.x * 2, STAGE.h, 0.3, 0, -STAGE.h / 2 - 0.01, STAGE.front - 0.15, W);
  b.box('edge', STAGE.x * 2 + 0.2, 0.09, 0.4, 0, -0.03, STAGE.front - 0.12, light);
  for (const s of [-1, 1]) {
    b.box('panel', 0.35, 0.42, STAGE.front - STAGE.back, s * (STAGE.x + 0.17), 0.2, (STAGE.front + STAGE.back) / 2, W);
    b.box(
      'edge',
      0.5,
      0.09,
      STAGE.front - STAGE.back + 0.1,
      s * (STAGE.x + 0.17),
      0.44,
      (STAGE.front + STAGE.back) / 2,
      light,
    );
  }
  // Chorempore in drei Stufen, darüber die Orgel in ihrer Nische
  for (const [i, [z, h, w]] of [
    [STAGE.back, 1.5, 9.8],
    [STAGE.back - 1.5, 2.5, 8.8],
    [STAGE.back - 3, 3.4, 7.6],
  ].entries()) {
    b.box('panel', w * 2, h, 1.6, 0, h / 2, z - 0.8, W);
    b.box('edge', w * 2 + 0.15, 0.1, 0.28, 0, h + 0.05, z - 0.1, light);
    // Vor dem Spieltisch bleibt Platz für das Podest des Organisten
    if (i < 2) seats.row(0, h - 0.1, z - 0.95, Math.floor((w * 2 - 1) / 0.62), Math.PI, 0.62, i ? 1.9 : 0);
  }
  organ(b, ORGAN.y, ORGAN.z, { w: 12, h: 7, wood: '#a86a30' });
  b.box('panel', 3.2, ORGAN.y, 1.1, 0, ORGAN.y / 2, STAGE.back - 2.5, W);
  b.box('edge', 3.35, 0.1, 0.2, 0, ORGAN.y + 0.05, STAGE.back - 1.98, light);
  // Links dieselbe Tür noch einmal, sie bleibt zu
  b.box('panel', ORGAN.door.w, ORGAN.door.h, 0.06, -ORGAN.door.x, ORGAN.y + ORGAN.door.h / 2, ORGAN.z + 0.3, '#5c3216');
  // Treppen zur Chorempore
  for (const s of [-1, 1]) {
    const [near, far] = CHOIR.stairs,
      n = 14,
      d = (far - near) / n;
    for (let i = 0; i < n; i++) {
      const high = CHOIR.y - ((i + 0.5) / n) * (CHOIR.y + STAGE.h);
      b.box('panel', d, high + STAGE.h, 1.6, s * (near + (i + 0.5) * d), (high - STAGE.h) / 2, STAGE.back - 0.8, W);
      b.box('edge', d + 0.02, 0.03, 0.12, s * (near + (i + 0.5) * d), high + 0.01, STAGE.back - 0.06, light);
    }
  }
  const back = (x0, x1, y0, y1) =>
    quad(b, 'panel', [V(x0, y0, HALL.back), V(x1, y0, HALL.back), V(x1, y1, HALL.back), V(x0, y1, HALL.back)], W);
  b.box('dark', 14.6, 14, 0.1, 0, 7, HALL.back - 0.2, '#000000');
  back(-HALL.x, -7, 0, 15);
  back(7, HALL.x, 0, 15);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      b.box(
        'panel',
        0.7,
        13,
        1.4 - i * 0.35,
        s * (7.3 + i * 0.75),
        6.5,
        HALL.back + 0.7 - i * 0.17,
        i % 2 ? '#a5682f' : W,
      );

  // Seitenränge: treppenförmige Blöcke mit schrägen Brüstungen, die sich zur Bühne drehen
  const blocks = [
    [-12.5, 2.0, 5, 6.4],
    [-5.2, 2.7, 5, 6.6],
    [2.4, 2.2, 6, 7],
    [10.4, 2.9, 6, 7.4],
    [18.8, 2.3, 7, 8],
    [28, 3.1, 7, 9],
  ];
  for (const s of [-1, 1])
    for (const [z, h, rows, len] of blocks) {
      const turn = 0.3,
        X = STAGE.x + 1.5,
        depth = rows * 0.98 + 0.7,
        keep = new THREE.Matrix4().makeRotationY(s * (Math.PI / 2 - turn)).setPosition(s * X, 0, z);
      b.at = keep;
      const p = new THREE.Vector3(); // lokal: x entlang der Reihe, +z weg von der Bühne
      b.box('panel', len, h + 1.6, 0.25, 0, (h + 1.6) / 2 - 0.8, 0, W);
      b.box('edge', len + 0.16, 0.1, 0.42, 0, h + 0.82, 0, light);
      for (let i = 0; i < rows; i++) {
        const y = h + i * 0.52,
          zz = 0.75 + i * 0.98;
        b.box('panel', len - 0.2, 0.52, 1.0, 0, y - 0.26, zz, '#5c3216');
        const n = Math.floor((len - 0.9) / 0.6);
        for (let k = 0; k < n; k++) {
          p.set((k - (n - 1) / 2) * 0.6, y, zz).applyMatrix4(keep);
          seats.add(p.x, p.y, p.z, s * (Math.PI / 2 - turn));
        }
      }
      for (const e of [-1, 1]) {
        const g = new THREE.Shape(),
          H = h + (rows - 1) * 0.52;
        g.moveTo(0, -1);
        g.lineTo(depth, -1);
        g.lineTo(depth, H + 0.95);
        g.lineTo(depth - 0.7, H + 0.95);
        g.lineTo(0, h + 0.86);
        g.closePath();
        b.add(
          'panel',
          new THREE.ExtrudeGeometry(g, { depth: 0.2, bevelEnabled: false }).rotateY(-Math.PI / 2),
          (e * len) / 2 + 0.1,
          0,
          0,
          W,
        );
        const L = Math.hypot(depth - 0.7, H - h + 0.09);
        b.box('edge', 0.34, 0.09, L, (e * len) / 2, (h + H) / 2 + 0.94, (depth - 0.7) / 2, light, {
          rx: -Math.atan2(H - h + 0.09, depth - 0.7),
        });
      }
    }
  b.at = new THREE.Matrix4();
  // Seitenwände aus versetzten Tafeln
  for (const s of [-1, 1])
    for (let i = 0; i < 17; i++) {
      const z = HALL.back + 2 + i * 4,
        d = i % 2 ? 0 : 1.1;
      b.box(
        'panel',
        1.6,
        17,
        4.05,
        s * (HALL.x - 1.5 - d - Math.max(0, 10 - (z - HALL.back)) * 0.5),
        8.5,
        z,
        i % 2 ? '#8a4d20' : '#a5632c',
        { ry: s * 0.12 },
      );
      b.box(
        'panel',
        1.9,
        3.2,
        3.6,
        s * (HALL.x - 2.6 - d - Math.max(0, 10 - (z - HALL.back)) * 0.5),
        9.4 + (i % 3) * 0.6,
        z,
        '#93551f',
        { ry: s * -0.16 },
      );
    }
  // Parkett vor der Bühne und Rang dahinter
  const floor = (x0, x1, z0, z1, y0, y1) =>
    quad(b, 'cloth', [V(x0, y0, z0), V(x0, y1, z1), V(x1, y1, z1), V(x1, y0, z0)], '#2a1610');
  floor(-HALL.x, HALL.x, HALL.back, HALL.end, -STAGE.h - 0.02, -STAGE.h - 0.02);
  for (let i = 0; i < 20; i++) {
    const z = STAGE.front + 1.7 + i * 1.02,
      y = -STAGE.h + Math.max(0, i - 6) * 0.05;
    seats.row(0, y, z, 21);
    for (const s of [-1, 1]) seats.row(s * 10.8, y, z + 0.3 - 0.02 * i, 11, s * 0.16);
  }
  b.box('panel', HALL.x * 2, 4, 0.4, 0, 0.9, 37.5, W);
  b.box('edge', HALL.x * 2, 0.12, 0.6, 0, 2.95, 37.5, light);
  for (let i = 0; i < 6; i++) {
    b.box('panel', HALL.x * 2, 0.6, 1.1, 0, 1.8 + i * 0.6, 38.6 + i * 1.1, '#5c3216');
    seats.row(0, 2.1 + i * 0.6, 38.6 + i * 1.1, 60);
  }
  quad(
    b,
    'panel',
    [V(HALL.x, -2, HALL.end), V(-HALL.x, -2, HALL.end), V(-HALL.x, 24, HALL.end), V(HALL.x, 24, HALL.end)],
    '#8a4d20',
  );
  // Flügel und Pulte am Bühnenrand, außerhalb der Laufwege
  const { piano, violins } = ENSEMBLE;
  grandPiano(b, piano.x, piano.z, piano.turn);
  for (const [x, z, t] of violins) musicStand(b, x - Math.sin(t) * 0.8, z - Math.cos(t) * 0.8, t);
  const concert = new Concert(sound, program),
    c0 = Math.cos(piano.turn),
    s0 = Math.sin(piano.turn),
    musicians = createMusicians(concert, {
      violins,
      piano: {
        x: piano.x + c0 * BENCH,
        z: piano.z - s0 * BENCH,
        turn: piano.turn + Math.PI / 2,
        keys: { ...KEYS, z: KEYS.x - BENCH },
      },
    });
  stage.add(musicians.object);
  // Der Ball fliegt nicht durch Musiker und Flügel hindurch: [x, z] mit Radius r und Höhe y
  const solid = [
    ...violins.map(([x, z]) => ({ x, z, r: 0.32, y: 1.7 })),
    ...[-1.3, -0.4, 0.45].map((d) => ({ x: piano.x + c0 * d, z: piano.z - s0 * d, r: 0.62, y: 1.05 })),
    { x: piano.x + c0 * BENCH, z: piano.z - s0 * BENCH, r: 0.36, y: 1.35 },
  ];
  const organist = createOrganist(
    {
      y: ORGAN.y,
      way: [
        [ORGAN.door.x, ORGAN.z - 0.8],
        [ORGAN.door.x, ORGAN.z + 0.85],
        [2, ORGAN.z + 0.85],
        [1.1, ORGAN.bench],
      ],
      door: { ...ORGAN.door, z: ORGAN.z + 0.3, side: 1 },
      bench: { z: ORGAN.bench, seat: 0.535 },
      keys: { width: 1.24, y: 0.88, z: -0.66, seat: 0.535 },
      ensemble: concert,
      material: new THREE.MeshStandardMaterial({ color: '#5c3216', roughness: 0.5 }),
      thanks: () => applaud(),
    },
    { sound },
  );
  stage.add(organist.object);
  onUpdate((dt, t) => {
    concert.update(dt);
    musicians.update(dt);
    organist.update(dt, t);
  });
  const body = b.build(mats);
  stage.add(body, seats.build());

  const c = new Batch(),
    lamps = ceiling(c, {
      z: [HALL.back, HALL.end + 1],
      step: 4,
      y: top,
      color: look.ceiling,
      fold: [
        [0, 0],
        [5, 0.12],
        [10, 0.6],
        [16, 2.2],
        [22, 4.2],
        [28, 5.2],
      ],
    });
  const roof = c.build(mats, { shadow: false });
  // In sehr schmalen Fenstern steht die Kamera über der Decke, dann schaut sie einfach hindurch
  onUpdate((dt, t, camera) => {
    if (camera) roof.visible = camera.position.y < top(camera.position.z) - 0.8;
  });
  stage.add(
    roof,
    downlights(lamps, candle ? { color: '#3a2c20', power: 0.25 } : {}),
    candle ? createCandlelight() : createGlow(lamps, { color: '#ffdca0', size: 1.5, strength: 0.42 }),
  );
  // Lichtflecken auf der Bühne: warme Strahler ohne eigenen Schatten
  const spots = candle
    ? []
    : [
        [-6, -8, 42],
        [6, -8, 42],
        [-6, 8, 34],
        [6, 8, 34],
        [0, -18.5, 46],
      ];
  for (const [x, z, p] of spots) {
    if (x === 0) {
      const organ = new THREE.PointLight('#ffc470', p * 1.25, 26, 2);
      organ.position.set(0, 7, z);
      stage.add(organ);
      continue;
    }
    // Ein Paar auf jeder Hälfte. Die Kegel enden abseits der Flugbahn.
    const color = x < 0 ? '#ffe4ae' : '#c7dfff',
      origin = V(x * 1.58, top(z) - 2.8, z - 1.25),
      target = V(x * 0.57, 0, z),
      spot = new THREE.SpotLight(color, p * 6.6, 32, 0.41, 0.83, 2),
      beam = createBeam({ length: origin.distanceTo(target), spread: 0.26, start: 0.19, color, strength: 0.49 });
    spot.position.copy(origin);
    spot.target.position.copy(target);
    beam.object.position.copy(origin);
    beam.object.quaternion.setFromUnitVectors(V(0, 0, -1), target.sub(origin).normalize());
    stage.add(spot, spot.target, beam.object);
    onUpdate(beam.update);
  }

  /** Kerzen auf allen Brüstungen, Leuchter am Bühnenrand, volle Ränge und ein Gewitter hinter hohen Fenstern. */
  function createCandlelight() {
    const group = new THREE.Group(),
      stands = [-13.2, -6.6, 0.4, 7.2, 13.6].flatMap((z) => [-1, 1].map((s) => [s * (STAGE.x - 0.45), 0, z])),
      // Die Kerzen am Flügel stehen da, wo der Pianist sie braucht
      { object, cups } = createCandelabra(stands.filter(([x, , z]) => x < 0 || z > -12)),
      ledge = [];
    for (const s of [-1, 1])
      for (const [z, h, , len] of blocks) {
        const turn = 0.3,
          m = new THREE.Matrix4().makeRotationY(s * (Math.PI / 2 - turn)).setPosition(s * (STAGE.x + 1.5), 0, z);
        for (let i = 0; i < 6; i++)
          ledge.push(new THREE.Vector3(((i - 2.5) / 6) * len + 0.12 * Math.sin(i * 5 + z), h + 0.87, 0).applyMatrix4(m).toArray()); // prettier-ignore
      }
    for (const [z, h, w] of [
      [STAGE.back - 0.1, 1.55, 9.6],
      [STAGE.back - 1.6, 2.55, 8.6],
      [STAGE.back - 3.1, 3.45, 7.4],
    ])
      for (let x = -w; x <= w; x += 0.86) ledge.push([x + 0.18 * Math.sin(x * 9), h, z]);
    const high = createCandles(cups, { r: 0.022, h: [0.2, 0.28], glow: 1.1 }),
      low = createCandles(ledge, { h: [0.08, 0.22] }),
      visible = seats.list.filter(([x, , z]) => z < 14 || (z < 24 && Math.abs(x) > 10)),
      audience = createAudience(visible, { fill: 0.86, lights: 0.1 }),
      windows = createStormWindows(
        [-1, 1].flatMap((s) => [10.4, 13.2, 16].map((x) => [s * x, 7.6, HALL.back + 0.16])),
        { size: [1.5, 6.4], flash: 0.4 },
        { sound },
      ),
      lights = [
        [-8, 2.3, -9.5, 26],
        [8, 2.3, -7, 26],
        [-8.4, 2.3, 4, 30],
        [8.4, 2.3, 4, 30],
        [0, 3.2, -16.6, 34],
        [0, 4.5, 13, 22],
      ].map(([x, y, z, power]) => {
        const l = new THREE.PointLight('#ff9f4e', power, 30, 1.6);
        l.position.set(x, y, z);
        group.add(l);
        return { l, power };
      });
    group.add(object, high.object, low.object, audience.object, windows.object);
    applaud = audience.applaud;
    onUpdate((dt, t) => {
      high.update(t);
      low.update(t);
      audience.update(dt, t);
      windows.update(dt);
      lights.forEach(({ l, power }, i) => {
        l.intensity = power * (0.93 + 0.05 * Math.sin(t * 7.3 + i * 2.1) + 0.04 * Math.sin(t * 17 + i * 5));
      });
    });
    return group;
  }

  return {
    cheer: () => {
      if (!candle) return;
      applaud();
      sound?.call('applause', { level: 0.55, far: 0.35 });
    },
    bounds: { x: 5.6, z: 14.4 },
    indoor: true,
    ground: (x, z) => {
      const a = Math.abs(x);
      if (z < STAGE.back) return { y: 9, kind: 'wall' };
      if (z > STAGE.front) return { y: -STAGE.h, kind: 'stone' };
      const body = solid.find((q) => Math.hypot(x - q.x, z - q.z) < q.r);
      if (body) return { y: body.y, kind: 'wall' };
      if (a > STAGE.x) return { y: a > STAGE.x + 1.3 ? 2.6 : 0.45, kind: 'wall' };
      return { y: 0, kind: 'wood' };
    },
    /** Dasselbe als Kästen für Dinge, die fallen und liegen bleiben, siehe `createBodies` in src/core/physics.js. */
    solids: [
      [-STAGE.x, -1, STAGE.back, STAGE.x, 0, STAGE.front],
      [-HALL.x, -2, STAGE.front, HALL.x, -STAGE.h, HALL.end],
      [-HALL.x, -1, STAGE.back - 2, HALL.x, 9, STAGE.back],
      ...[-1, 1].map((s) => {
        const [a, b] = [s * STAGE.x, s * (STAGE.x + 2)].sort((p, q) => p - q);
        return [a, -1, STAGE.back, b, 0.45, STAGE.front];
      }),
      ...solid.map(({ x, z, r, y }) => [x - r, 0, z - r, x + r, y, z + r]),
    ],
    concert,
    dispose: () => {
      concert.dispose();
      organist.dispose();
    },
    keepInside: (p) => {
      p.x = clamp(p.x, -13, 13);
      p.z = clamp(p.z, -16, 40);
      p.y = clamp(p.y, 1, top(p.z) - 3 - Math.abs(p.x) * 0.12);
    },
  };
}
