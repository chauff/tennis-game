import * as THREE from 'three';
import { damp, rng } from '../core/noise.js';
import { canvas, dab, brushed, INK, COLORS } from '../map/paint.js';
import { inkLine, toon } from '../map/ink.js';
import { BALL_SIZE } from './ball-marker.js';

/** Maße der Körbe in Metern: Höhe und Radius des Rings, Brett (Breite, Höhe) und wie weit es hinter der Ringmitte steht. */
export const HOOP = { height: 2.9, radius: 0.72, board: [2.5, 1.7], back: 0.92, rim: 0.05 };
/** So viel Spiel hat ein Ball, der den Ring noch streift und trotzdem hineinfällt. */
const BALL = BALL_SIZE;

/**
 * Was macht ein Ball, der von `a` nach `b` fliegt, am Korb mit Ringmitte (x, z)? Punkte sind { x, y, z }.
 * Liefert { kind, x, y, z }: 'in' von oben durch den Ring, 'rim' auf den Ring, 'board' vorn ans Brett, oder null.
 */
export function hoopHit(a, b, { x, z }) {
  const H = HOOP.height,
    at = (t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }),
    wall = z - HOOP.back + BALL,
    hits = [];
  if (a.z > wall && b.z <= wall) {
    const t = (a.z - wall) / (a.z - b.z),
      p = at(t);
    if (Math.abs(p.x - x) < HOOP.board[0] / 2 && p.y > H - 0.1 && p.y < H - 0.1 + HOOP.board[1])
      hits.push({ t, kind: 'board', ...p });
  }
  if (a.y > H && b.y <= H) {
    const t = (a.y - H) / (a.y - b.y),
      p = at(t),
      d = Math.hypot(p.x - x, p.z - z);
    if (d < HOOP.radius - BALL / 2) hits.push({ t, kind: 'in', ...p });
    else if (d < HOOP.radius + HOOP.rim + BALL) hits.push({ t, kind: 'rim', ...p });
  }
  return hits.sort((p, q) => p.t - q.t)[0] ?? null;
}

/** Ring und Brett als feste Teile für `createBodies`, Ringmitte bei (x, HOOP.height, z). Das Brett schluckt den Schwung, damit der Ball oft noch in den Ring fällt. Der Ring ist ein Kranz aus kurzen Stücken. */
export function hoopParts({ x, z }) {
  const n = 24,
    R = HOOP.radius + HOOP.rim,
    y = HOOP.height,
    [w, h] = HOOP.board,
    arm = (HOOP.back - HOOP.radius) / 2;
  return [
    { shape: { box: [w / 2, h / 2, 0.035] }, at: { x, y: y + h / 2 - 0.1, z: z - HOOP.back - 0.035 }, bounce: 0 },
    { shape: { box: [0.15, 0.035, arm] }, at: { x, y, z: z - HOOP.back + arm } },
    ...Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return {
        bounce: 0.3,
        shape: { box: [HOOP.rim, HOOP.rim, (Math.PI * R) / n + 0.01] },
        at: { x: x + Math.cos(a) * R, y, z: z + Math.sin(a) * R },
        turn: new THREE.Quaternion().setFromAxisAngle({ x: 0, y: 1, z: 0 }, -a),
      };
    }),
  ];
}

const texture = (c) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
/** Bemaltes Brett: helle Fläche mit Pinselspuren und die Punktzahl des Korbs. */
function boardFace(points, color, font) {
  const [w, h] = HOOP.board,
    S = 300,
    [c, g] = canvas(w * S, h * S),
    r = rng(points * 7),
    W = c.width,
    T = c.height;
  g.fillStyle = COLORS.cream;
  g.fillRect(0, 0, W, T);
  brushed(g, 0, 0, W, T, ['#ffffff', '#f0dcb8', '#fff6e4'], { count: 90, seed: points });
  g.lineWidth = 46;
  g.strokeStyle = color;
  g.strokeRect(38, 38, W - 76, T - 76);
  g.lineWidth = 12;
  g.strokeStyle = INK;
  g.strokeRect(6, 6, W - 12, T - 12);
  g.strokeRect(66, 66, W - 132, T - 132);
  for (let k = 0; k < 24; k++) dab(g, r() * W, r() * T, 120, 18, r() * 0.4, '#ffffff', 0.12, r);
  g.font = `330px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 44;
  g.strokeStyle = INK;
  g.strokeText(points, W / 2, T * 0.53);
  g.fillStyle = color;
  g.fillText(points, W / 2, T * 0.53);
  return texture(c);
}
/** Netz aus gemalten Schnüren, oben am Ring weit, unten eng. */
function netGeometry() {
  const p = [],
    n = 10,
    rows = 4,
    R = (j) => HOOP.radius * (1 - 0.42 * (j / rows) ** 0.7),
    at = (i, j) => {
      const a = ((i + (j % 2) / 2) / n) * Math.PI * 2;
      return [Math.cos(a) * R(j), (-j / rows) * 0.95, Math.sin(a) * R(j)];
    },
    tube = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++) for (const k of [0, 1]) tube.push([at(i, j), at(i + (j % 2 ? k : -k), j + 1)]);
  // Jede Schnur ist ein schmales Band, das nach außen zeigt
  for (const [a, b] of tube) {
    const w = 0.017,
      m = Math.atan2(a[2] + b[2], a[0] + b[0]),
      dx = -Math.sin(m) * w,
      dz = Math.cos(m) * w,
      q = [
        [a[0] - dx, a[1], a[2] - dz],
        [a[0] + dx, a[1], a[2] + dz],
        [b[0] + dx, b[1], b[2] + dz],
        [b[0] - dx, b[1], b[2] - dz],
      ];
    for (const i of [0, 1, 2, 0, 2, 3]) p.push(...q[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return g;
}

/** Gemalter Basketballkorb auf einem Rollwagen, Blick nach +z, Ringmitte über dem Ursprung. `points` steht auf dem Brett. */
export function createHoop({ points = 1, color = COLORS.orange, font = 'sans-serif' } = {}) {
  const object = new THREE.Group(),
    head = new THREE.Group(),
    line = inkLine(0.035),
    thin = inkLine(0.016),
    [w, h] = HOOP.board,
    H = HOOP.height,
    zb = -HOOP.back,
    dark = toon({ color: COLORS.plum }),
    steel = toon({ color: COLORS.teal }),
    add = (parent, geo, mat, [x, y, z], ink = line, rx = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.x = rx;
      m.castShadow = m.receiveShadow = true;
      if (ink) m.add(new THREE.Mesh(geo, ink));
      parent.add(m);
      return m;
    };
  // Wagen, Mast und Ausleger
  add(object, new THREE.BoxGeometry(1.15, 0.3, 0.9), dark, [0, 0.33, zb - 0.95]);
  for (const s of [-1, 1])
    for (const k of [-1, 1])
      add(
        object,
        new THREE.CylinderGeometry(0.15, 0.15, 0.1, 18).rotateZ(Math.PI / 2),
        toon({ color: COLORS.yellow }),
        [s * 0.62, 0.15, zb - 0.95 + k * 0.32],
      );
  add(object, new THREE.CylinderGeometry(0.075, 0.095, H + 0.1, 14), steel, [0, H / 2 + 0.4, zb - 0.95]);
  for (const y of [H + 0.15, H + 0.62])
    add(object, new THREE.CylinderGeometry(0.045, 0.045, 0.95, 10), steel, [0, y, zb - 0.5], line, Math.PI / 2 - 0.12);
  // Brett, Ring und Netz federn zusammen
  head.position.set(0, H, zb);
  object.add(head);
  add(head, new THREE.BoxGeometry(w, h, 0.07), dark, [0, h / 2 - 0.1, -0.04]);
  add(
    head,
    new THREE.PlaneGeometry(w, h),
    toon({ map: boardFace(points, color, font) }),
    [0, h / 2 - 0.1, 0.002],
    null,
  );
  const ring = toon({ color, emissive: color, emissiveIntensity: 0.15 }),
    r = HOOP.rim;
  add(head, new THREE.TorusGeometry(HOOP.radius + r, r, 10, 44).rotateX(Math.PI / 2), ring, [0, 0, HOOP.back], thin);
  add(head, new THREE.BoxGeometry(0.3, 0.07, HOOP.back - HOOP.radius), ring, [0, 0, 0.09], thin);
  const net = add(
    head,
    netGeometry(),
    new THREE.MeshBasicMaterial({ color: '#fffaf0', side: THREE.DoubleSide }),
    [0, 0, HOOP.back],
    null,
  );

  let shake = 0,
    swish = 0,
    time = 0,
    lit = 0,
    aimed = false,
    rest = 0,
    fold = 0;
  return {
    object,
    points,
    color,
    get x() {
      return object.position.x;
    },
    get z() {
      return object.position.z;
    },
    /** Zeigt, dass das Fadenkreuz auf diesem Korb liegt. */
    aim(on) {
      aimed = on;
    },
    /** Ball am Ring oder Brett (0..1) oder im Netz. */
    knock(k = 1) {
      shake = k;
      time = 0;
    },
    swish() {
      swish = lit = 1;
    },
    /** Klappt den Korb für so viele Sekunden nach hinten weg. */
    rest(seconds) {
      rest = seconds;
    },
    /** Steht der Korb aufrecht, sodass man ihn treffen kann? */
    get up() {
      return rest <= 0;
    },
    update(dt) {
      time += dt;
      shake *= Math.exp(-5 * dt);
      swish *= Math.exp(-3.2 * dt);
      lit = Math.max(0, lit - dt * 1.6);
      rest -= dt;
      // Erst fällt der Ball durchs Netz, dann klappt das Brett nach hinten, kurz vor dem Ende kommt es wieder hoch
      fold = damp(fold, rest > 0.35 && swish < 0.25 ? 1 : 0, 9, dt);
      head.rotation.x = 0.07 * shake * Math.cos(time * 22) - 1.25 * fold;
      // Das Netz zieht sich zusammen, wenn der Ball hindurchrauscht
      net.scale.set(1 - 0.22 * swish, 1 + 0.3 * swish * Math.cos((1 - swish) * 9), 1 - 0.22 * swish);
      ring.emissiveIntensity = 0.15 + lit * 1.2 + (aimed ? 0.5 : 0);
    },
  };
}
