import { roomBox, roomMaterial } from './interiors.js';
import * as THREE from 'three';
import { Batch } from './street/batch.js';
import { between } from './helpers.js';
import { createFestoon } from './fairy-lights.js';
import { clamp } from '../core/noise.js';

const mats = (o = {}) => ({
  m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
  shiny: new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  }),
  chrome: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.95 }),
  glass: new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.08,
    metalness: 0.4,
    side: THREE.DoubleSide,
  }),
  sail: new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.8,
    side: THREE.DoubleSide,
    emissive: '#ffffff',
    emissiveIntensity: 0.12,
  }),
  ...o,
});

/** Bootsrumpf aus Spanten: Bug bei -z. `beam(t)` halbe Breite, `sheer(t)` Bordhöhe, `depth` Tiefgang; t läuft vom Heck zum Bug. */
function hull(length, beam, sheer, depth, deck) {
  const N = 26,
    M = 10,
    side = [],
    ix = [],
    top = [],
    tx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      z = (0.5 - t) * length,
      w = beam(t),
      h = sheer(t);
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * 2 - 1;
      side.push(
        w * Math.sign(a) * Math.abs(a) ** 0.72,
        h - (h + depth * (1 - t ** 4 * 0.6)) * (1 - Math.abs(a) ** 2.2),
        z,
      );
      if (i < N && j < M) {
        const q = i * (M + 1) + j;
        ix.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2);
      }
    }
    for (let j = 0; j <= 6; j++) {
      const a = (j / 6) * 2 - 1;
      top.push(w * a, h + deck * (1 - a * a), z);
      if (i < N && j < 6) {
        const q = i * 7 + j;
        tx.push(q, q + 1, q + 7, q + 1, q + 8, q + 7);
      }
    }
  }
  const make = (p, i) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(i);
    g.computeVertexNormals();
    return g;
  };
  return { side: make(side, ix), top: make(top, tx) };
}

/** Klassisches Sportboot aus lackiertem Mahagoni, rund 7,5 m, Bug bei -z. */
export function createRunabout() {
  const b = new Batch(),
    h = hull(
      7.6,
      (t) => 1.12 * (0.82 + 0.18 * Math.min(1, t * 4)) * (1 - clamp((t - 0.45) / 0.55) ** 2.3) + 0.02,
      (t) => 0.55 + 0.32 * t * t,
      0.4,
      0.09,
    );
  b.add('shiny', h.side, 0, 0, 0, '#6d2a12');
  b.add('shiny', h.top, 0, 0, 0, '#9a4a1f');
  // helle Fugen im Deck, weiße Wasserlinie, zwei Sitzbänke in Türkis, Windschutzscheibe und Beschläge
  for (let i = -5; i <= 5; i++)
    b.box(
      'm',
      0.012,
      0.012,
      3.1 - Math.abs(i) * 0.24,
      i * 0.15,
      0.745 + 0.09 * (1 - (i / 7) ** 2),
      -1.95 + Math.abs(i) * 0.1,
      '#e8d3a2',
      { rx: 0.055 },
    );
  b.box('m', 1.5, 0.1, 1.9, 0, 0.6, 0.85, '#2a1a10');
  for (const z of [0.35, 1.45]) {
    b.box('m', 1.4, 0.14, 0.5, 0, 0.7, z, '#f2ede0');
    b.box('m', 1.4, 0.34, 0.13, 0, 0.86, z + 0.27, '#5fb8b2');
  }
  b.box('shiny', 1.7, 0.09, 1.35, 0, 0.64, 2.95, '#9a4a1f');
  b.add(
    'glass',
    new THREE.CylinderGeometry(0.92, 1.02, 0.42, 20, 1, true, Math.PI * 0.72, Math.PI * 0.56),
    0,
    0.98,
    0.42,
    '#bfe0e4',
  );
  b.box('chrome', 0.05, 0.05, 1.2, 0, 0.95, -2.6, '#e8ecee', { rx: -0.05 });
  b.add('chrome', new THREE.TorusGeometry(0.17, 0.018, 8, 22), -0.4, 0.95, -0.12, '#e8ecee', { rx: -0.5 });
  for (const s of [-1, 1]) b.add('chrome', new THREE.SphereGeometry(0.05, 10, 8), s * 0.55, 0.86, -2.2, '#e8ecee');
  return b.build(mats());
}

/** Weiße Autofähre mit zwei Decks, rund 45 m, Bug bei -z. */
export function createFerry(shared, { lit = 0 } = {}) {
  const b = new Batch(),
    h = hull(
      46,
      (t) => 5 * (1 - clamp((t - 0.72) / 0.28) ** 2.2 * 0.75),
      () => 2.4,
      1,
      0.05,
    );
  b.add('m', h.side, 0, 0, 0, '#1f2d38');
  b.add('m', h.top, 0, 0, 0, '#8d9490');
  b.box('m', 9.4, 0.5, 39, 0, 2.5, 2, '#f2f1ec');
  for (const [y, w, l, z] of [
    [4.4, 9, 33, 3],
    [7.4, 8.4, 25, 3.5],
  ]) {
    b.box('m', w, 2.6, l, 0, y, z, '#f6f5f0');
    const gap = (l * 0.9) / 11;
    for (const s of [-1, 1])
      for (let i = 0; i < 11; i++)
        roomBox(b, 'salon', 0.08, 1.05, gap - 0.2, (s * w) / 2, y + 0.2, z - l * 0.45 + (i + 0.5) * gap);
    for (let i = 0; i < 12; i++)
      for (const s of [-1, 1])
        b.box('m', 0.12, 1.1, 0.35, s * (w / 2 + 0.04), y + 0.2, z - l * 0.45 + (i * l * 0.9) / 11, '#f6f5f0');
    b.box('m', w + 0.7, 0.22, l + 1.4, 0, y + 1.4, z, '#ffffff');
  }
  b.box('m', 7, 2.4, 5, 0, 10, -5.5, '#f6f5f0');
  for (const s of [-1, 1]) {
    for (let i = -2; i <= 2; i++) roomBox(b, 'bridge', 1.25, 1, 0.08, i * 1.35, 10.3, -5.5 + s * 2.5);
    for (let i = -1; i <= 1; i++) roomBox(b, 'bridge', 0.08, 1, 1.45, s * 3.5, 10.3, -5.5 + i * 1.55);
  }
  b.box('m', 7.6, 0.25, 5.8, 0, 11.3, -5.5, '#ffffff');
  b.add('m', new THREE.CylinderGeometry(0.9, 1.1, 3, 14), 0, 10.2, 8, '#2f6fa8');
  b.add('m', new THREE.CylinderGeometry(0.1, 0.12, 5, 8), 0, 13.6, -4.5, '#ffffff');
  // Reling, Rettungsboote und -ringe, Radar, Schornsteinkappe, Zierstreifen, Autodeck
  for (const [y, w, l, z] of [
    [5.9, 9.6, 34, 3],
    [8.95, 9, 26, 3.5],
    [2.8, 9.2, 40, 2],
  ])
    for (const s of [-1, 1]) {
      for (const k of [0.45, 0.9]) b.box('m', 0.05, 0.05, l, (s * w) / 2, y + k, z, '#dfe3e2');
      for (let i = 0; i <= 16; i++)
        b.box('m', 0.06, 0.95, 0.06, (s * w) / 2, y + 0.45, z - l / 2 + (i * l) / 16, '#dfe3e2');
    }
  for (const s of [-1, 1]) {
    for (const z of [1, 7.5]) {
      b.add(
        'm',
        new THREE.CapsuleGeometry(0.7, 3, 6, 12).rotateX(Math.PI / 2).scale(1, 0.85, 1),
        s * 4.1,
        10.2,
        z,
        '#e06a1f',
      );
      b.box('m', 1.5, 0.12, 4.2, s * 4.1, 10.3, z, '#f6f5f0');
    }
    b.box('m', 0.06, 0.3, 38, s * 4.98, 1.7, 2.6, '#c8d2d6');
    for (let i = 0; i < 5; i++)
      b.add('m', new THREE.TorusGeometry(0.33, 0.1, 6, 14).rotateY(Math.PI / 2), s * 4.6, 5.2, -9 + i * 6, '#d8431f');
    for (let i = 0; i < 8; i++) roomBox(b, 'salon', 0.08, 1.2, 2.3, s * 4.82, 3.3, -14 + i * 4.3);
  }
  b.add('m', new THREE.CylinderGeometry(1, 1, 0.5, 14), 0, 11.8, 8, '#1f2d38');
  b.add('m', new THREE.CylinderGeometry(0.93, 0.95, 0.5, 14), 0, 10.9, 8, '#ffffff');
  b.box('m', 2.2, 0.14, 0.3, 0, 14.6, -4.5, '#e8ecee');
  b.box('m', 1.4, 0.9, 0.05, 0.75, 15.4, -4.5, '#2f8a4e');
  for (let i = 0; i < 9; i++)
    for (const s of [-1, 1]) b.box('m', 1.4, 0.45, 0.5, s * 1.6, 9.2, -6 + i * 2.1 + 1, '#3d6f9a');
  const ship = b.build(
    mats({ salon: roomMaterial(shared, 'coach', lit), bridge: roomMaterial(shared, 'office', lit, 0.14) }),
    { shadow: false },
  );
  if (!lit) return ship;
  // Lichterketten über die Toppen
  for (const to of [
    [0, 5.2, -21],
    [0, 7, 21.5],
  ])
    ship.add(
      createFestoon({ from: [0, 16, -4.5], to, sag: 0.8, gap: 1, size: 0.12, glow: 2.4, strength: 0.55 }).object,
    );
  return ship;
}

/** Segelboot, rund 8 m, Bug bei -z. */
export function createSailboat({ hullColor = '#fbfaf6', sail = '#ffffff' } = {}) {
  const b = new Batch(),
    h = hull(
      8,
      (t) => 1.2 * (1 - clamp((t - 0.35) / 0.65) ** 2) + 0.02,
      (t) => 0.6 + 0.2 * t,
      0.4,
      0.12,
    );
  b.add('m', h.side, 0, 0, 0, hullColor);
  b.add('m', h.top, 0, 0, 0, '#d9b98a');
  b.box('m', 1.3, 0.4, 2.4, 0, 0.9, 0.2, '#fbfaf6');
  b.add('m', new THREE.CylinderGeometry(0.05, 0.07, 10, 8), 0, 5.6, -0.6, '#d8dadb');
  b.box('m', 0.07, 0.07, 3.6, 0.3, 1.6, 1.2, '#d8dadb', { ry: 0.17 });
  const cloth = (pts) => {
    const g = new THREE.PlaneGeometry(1, 1, 6, 10),
      p = g.attributes.position,
      [A, B, C] = pts.map((q) => new THREE.Vector3(...q));
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5,
        v = p.getY(i) + 0.5,
        q = A.clone().lerp(C, v),
        e = B.clone().lerp(C, v);
      q.lerp(e, u);
      q.x += Math.sin(u * Math.PI) * (1 - v) * 0.5;
      p.setXYZ(i, q.x, q.y, q.z);
    }
    g.computeVertexNormals();
    return g;
  };
  b.add(
    'sail',
    cloth([
      [0, 1.7, -0.5],
      [0.6, 1.7, 3],
      [0, 10.4, -0.55],
    ]),
    0,
    0,
    0,
    sail,
  );
  b.add(
    'sail',
    cloth([
      [0, 1.1, -3.9],
      [0.7, 1.4, -0.7],
      [0, 9.2, -0.75],
    ]),
    0,
    0,
    0,
    sail,
  );
  return b.build(mats(), { shadow: false });
}

/** Segelboote, die weit draußen langsam über den See ziehen. `lanes`: [x von, x bis, z]; `speed` in Metern pro Sekunde. */
export function createSails({ lanes, speed = [1.6, 3], size = 1.5 }, { place }) {
  const object = new THREE.Group(),
    boats = lanes.map(([x0, x1, z], i) => {
      const m = createSailboat(i % 3 === 1 ? { sail: '#f3e2c0' } : i % 3 === 2 ? { hullColor: '#27405a' } : {});
      m.scale.setScalar(size);
      object.add(m);
      return {
        m,
        x0,
        x1,
        z,
        x: x0 + (x1 - x0) * Math.random(),
        dir: Math.random() < 0.5 ? -1 : 1,
        v: between(speed),
        p: i * 1.7,
      };
    });
  return {
    object,
    update(dt, t) {
      for (const b of boats) {
        b.x += b.dir * b.v * dt;
        if (b.x > b.x1) b.dir = -1;
        if (b.x < b.x0) b.dir = 1;
        b.turn = (b.turn ?? b.dir) + (b.dir - (b.turn ?? b.dir)) * Math.min(1, dt * 0.5);
        b.m.position.set(b.x, (place.waterY ?? 0) + Math.sin(t * 0.9 + b.p) * 0.06, b.z);
        b.m.rotation.set(0, -b.turn * 1.25, b.turn * -0.12 + Math.sin(t * 0.7 + b.p) * 0.03, 'YXZ');
      }
    },
  };
}
