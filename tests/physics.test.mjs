import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBodies, loadPhysics, physics } from '../src/core/physics.js';
import { HOOP, hoopParts } from '../src/assets/hoop.js';
import { BALL_SIZE } from '../src/assets/ball-marker.js';
import { castlePlan } from '../src/assets/castle/plan.js';
import { createTumble } from '../src/assets/castle/tumble.js';
import { createSimple } from '../src/assets/castle/simple.js';

const SIZE = 0.44,
  homes = castlePlan({ z: 0, size: SIZE }).map((b) => b.at),
  floor = [[-20, -1, -20, 20, 0, 20]],
  left = (c) => c.up.reduce((n, u) => n + u, 0),
  run = (c, seconds) => {
    for (let t = 0; t < seconds; t += 1 / 60) c.update(1 / 60);
  };

test('Die Physik-Engine lädt aus der eigenen Datei', async () => {
  await loadPhysics();
  assert.ok(physics()?.World);
});
test('Ohne Treffer steht die Burg still, auch wenn sie geweckt wird', () => {
  const c = createTumble(homes, SIZE, floor);
  c.hit(new THREE.Vector3(0, 30, 0), new THREE.Vector3(0, 0, -15), 1);
  run(c, 5);
  assert.equal(left(c), homes.length);
  assert.equal(c.awake, 0, 'alles ruht wieder');
  c.dispose();
});
for (const [name, make] of [
  ['mit Engine', () => createTumble(homes, SIZE, floor)],
  ['einfach', () => createSimple(homes, SIZE)],
])
  test(`Ein Treffer wirft einige Blöcke um, aber nicht die ganze Burg: ${name}`, () => {
    const lost = [-3, -1.5, 0, 1.5, 3].map((x) => {
      const c = make();
      c.hit(new THREE.Vector3(x, 0.8, 0.4), new THREE.Vector3(0, 0, -15), 1);
      run(c, 4);
      const n = homes.length - left(c);
      for (const v of c.pos) assert.ok(Number.isFinite(v));
      c.dispose();
      return n;
    });
    console.log(name, lost);
    assert.ok(Math.min(...lost) >= 1);
    assert.ok(Math.max(...lost) < homes.length / 3);
  });

const go = (w, seconds, dt = 1 / 60) => {
  for (let k = Math.round(seconds / dt); k--;) w.update(dt);
};
test('Eine Dose kippt, rollt über den Rand und geht im Wasser unter', () => {
  const lost = [],
    w = createBodies({
      ground: (x, z) => (Math.abs(z) < 3 ? { y: 0, kind: 'wood' } : { y: -0.6, kind: 'water' }),
      onWater: (e) => lost.push(e),
    }),
    can = (z) => w.add({ shape: { can: [0.34, 0.26] }, at: { x: 0, y: 0.345, z }, rest: true }),
    a = can(-1),
    b = can(1);
  go(w, 1);
  assert.equal(w.awake, 0, 'ohne Treffer passiert nichts');
  a.kick(new THREE.Vector3(0, 2.5, -7), new THREE.Vector3(-10, 0, 0));
  go(w, 4);
  assert.deepEqual(lost, [a]);
  assert.ok(Math.abs(b.p.z - 1) < 0.03);
  w.dispose();
});
test('Bei jeder Bildrate fällt etwas gleich weit und bleibt auf dem Boden liegen', () => {
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    const w = createBodies(),
      b = w.add({ shape: { ball: BALL_SIZE }, at: { x: 0, y: 3, z: 0 }, bounce: 0.1, drag: 2 });
    go(w, 0.5, dt);
    assert.ok(Math.abs(b.p.y - (3 - 4.9 * 0.25)) < 0.15, `${dt}: ${b.p.y}`);
    go(w, 5, dt);
    assert.ok(Math.abs(b.p.y - BALL_SIZE) < 0.01, `${dt}: ${b.p.y}`);
    w.dispose();
  }
});
test('Der Ball fällt durch den Korb, tanzt auf dem Ring oder prallt vom Brett', () => {
  const drop = (x, z, v = { x: 0, y: -6, z: 0 }) => {
    const w = createBodies();
    w.fixed(hoopParts({ x: 0, z: 0 }));
    const b = w.add({ shape: { ball: BALL_SIZE }, at: { x, y: HOOP.height + 0.6, z }, v, bounce: 0.75, fast: true });
    let inside = false,
      turned = false;
    for (let t = 0, y = b.p.y, vy = v.y; t < 2; t += 1 / 60) {
      w.update(1 / 60);
      if (y > HOOP.height && b.p.y <= HOOP.height && Math.hypot(b.p.x, b.p.z) < HOOP.radius) inside = true;
      if (b.p.y > HOOP.height - 0.1 && (b.v.y > vy + 1 || b.v.z > v.z + 2)) turned = true;
      [y, vy] = [b.p.y, b.v.y];
    }
    w.dispose();
    return { inside, turned };
  };
  assert.deepEqual(drop(0, 0), { inside: true, turned: false });
  assert.equal(drop(HOOP.radius + HOOP.rim, 0).turned, true);
  assert.equal(drop(0, -0.5, { x: 0, y: -2, z: -8 }).turned, true);
  assert.equal(drop(1.6, 0).inside, false);
});
