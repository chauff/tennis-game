import * as THREE from 'three';
import { rng } from '../../core/noise.js';
import { inkLine, toon } from '../../map/ink.js';
import { canvas, brushed, INK } from '../../map/paint.js';
import { castlePlan, COLUMNS, GATE } from './plan.js';
import { createSimple } from './simple.js';
import { createTumble } from './tumble.js';

/** Gemalte Blockseite mit Tuschrand. */
function face(color, light, seed) {
  const [c, g] = canvas(128, 128),
    r = rng(seed);
  g.fillStyle = color;
  g.fillRect(0, 0, 128, 128);
  brushed(g, 0, 0, 128, 128, [light, color], {
    count: 26,
    len: 70,
    wide: 22,
    angle: -0.3,
    spread: 0.4,
    alpha: 0.5,
    seed,
  });
  g.strokeStyle = INK;
  g.lineWidth = 9;
  g.strokeRect(1, 1, 126, 126);
  g.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const x = 20 + r() * 80,
      y = 20 + r() * 80;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 8 + r() * 16, y + 10 - r() * 16);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Die Fahnen stehen auf den drei Türmen: Spalte und Versatz zur Mitte des Turms in Blöcken. */
const FLAGS = [
  [0, 0.5],
  [10, 0],
  [19, 0.5],
];

/**
 * Burg aus gemalten Blöcken, Mitte bei (0, 0, z), `side` 1 = Vorderseite zeigt zum Netz bei -z, -1 = zu +z.
 * `solids` sind feste Kästen, auf und an denen Schutt liegen bleibt, siehe `createBodies`.
 * `trace(a, b)` prüft, ob eine Flugstrecke sie trifft, `hit(point, velocity, power)` stößt die Blöcke dort an.
 * `left` ist die Zahl der Blöcke, die noch stehen, `share` ihr Anteil (0..1), `moving` heißt: Es fällt noch etwas.
 */
export function createCastle(
  parent,
  { z, side = 1, size: S = 0.44, color = '#e8b04a', light = '#ffd98a', roof = '#c43a4a', depth = 2, solids = [] } = {},
) {
  const blocks = castlePlan({ z, side, size: S, depth }),
    total = blocks.length,
    homes = blocks.map((b) => b.at),
    mover = createTumble(homes, S, solids) ?? createSimple(homes, S),
    { pos, turn, up, scale } = mover,
    group = new THREE.Group(),
    geo = new THREE.BoxGeometry(S, S, S),
    hull = new THREE.BoxGeometry(S + 0.03, S + 0.03, S + 0.03);
  parent.add(group);
  const tones = [
      [color, light],
      [light, '#fff1c8'],
      ['#4a2a3a', '#6b3f52'],
    ].map(([c, l], k) => toon({ map: face(c, l, k + 3) })),
    toneOf = ({ i, y, d }) => (GATE.has(`${i},${y}`) && d === 0 ? 2 : (i + y + d) % 2),
    // Jeder Block hat seinen festen Platz in einem der drei Netze
    seat = [],
    nets = tones.map((m, t) => {
      const mine = blocks.filter((b) => toneOf(b) === t),
        n = new THREE.InstancedMesh(geo, m, mine.length);
      mine.forEach((b, k) => (seat[blocks.indexOf(b)] = [n, k]));
      n.castShadow = n.receiveShadow = true;
      return n;
    }),
    lines = new THREE.InstancedMesh(hull, inkLine(0.001), total);
  for (const n of [...nets, lines]) n.frustumCulled = false;
  group.add(...nets, lines);

  const cloth = toon({ color: roof, side: THREE.DoubleSide }),
    wood = toon({ color: '#6b3f2a' }),
    // Jede Fahne steckt im obersten Block ihres Turms und fällt mit ihm
    flags = FLAGS.map(([c, off]) => {
      const g = new THREE.Group(),
        pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.75, 6), wood),
        s = new THREE.Shape();
      s.moveTo(0, 0);
      s.lineTo(0.5, 0.14);
      s.lineTo(0, 0.3);
      const f = new THREE.Mesh(new THREE.ShapeGeometry(s), cloth);
      pole.position.y = 0.37;
      f.position.set(0.02, 0.42, 0);
      g.add(pole, f);
      g.matrixAutoUpdate = false;
      group.add(g);
      const on = blocks.findLastIndex((b) => b.i === c && b.d === 0);
      return { g, f, on, at: new THREE.Matrix4().makeTranslation(off * S, S / 2, 0) };
    });
  const m = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    s = new THREE.Vector3(),
    place = (i) => m.compose(p.fromArray(pos, i * 3), q.fromArray(turn, i * 4), s.setScalar(scale[i]));
  let time = 0,
    still = false;
  const draw = () => {
    for (let i = 0; i < total; i++) {
      place(i);
      seat[i][0].setMatrixAt(seat[i][1], m);
      lines.setMatrixAt(i, m);
    }
    for (const n of [...nets, lines]) n.instanceMatrix.needsUpdate = true;
    for (const f of flags) f.g.matrix.multiplyMatrices(place(f.on), f.at);
  };

  const api = {
    object: group,
    total,
    width: COLUMNS * S,
    z,
    get left() {
      return up.reduce((n, u) => n + u, 0);
    },
    get share() {
      return api.left / total;
    },
    get moving() {
      return mover.moving;
    },
    /** Erster Treffer auf der Strecke von `a` nach `b` oder null. */
    trace(a, b) {
      const n = Math.max(2, Math.ceil(a.distanceTo(b) / 0.08)),
        t = new THREE.Vector3(),
        r = S / 2 + 0.05;
      for (let k = 0; k <= n; k++) {
        t.lerpVectors(a, b, k / n);
        if (Math.abs(t.z - z) > (depth + 1) * S) continue;
        for (let i = 0; i < total; i++)
          if (
            up[i] &&
            Math.abs(t.x - pos[i * 3]) < r &&
            Math.abs(t.y - pos[i * 3 + 1]) < r &&
            Math.abs(t.z - pos[i * 3 + 2]) < r
          )
            return t;
      }
      return null;
    },
    hit(point, vel, power = 1) {
      still = false;
      mover.hit(point, vel, power);
    },
    /** Liefert, wie viele Blöcke gerade aufgeschlagen sind. */
    update(dt) {
      time += dt;
      const thuds = mover.update(dt);
      if (!still) draw();
      still = !mover.moving && !thuds && !mover.awake;
      flags.forEach((f, k) => (f.f.rotation.y = Math.sin(time * 3 + k * 2) * 0.35));
      return thuds;
    },
    dispose: () => mover.dispose(),
  };
  api.update(0);
  return api;
}
