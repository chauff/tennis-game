import test from 'node:test';
import assert from 'node:assert/strict';
import { BONES } from '../src/assets/human/data.js';
import { part } from '../src/assets/human/parts.js';
import { clip, compact, geometryOf, join, rebone, rims, subdivide } from '../src/tennis/human/mesh.js';

const area = ({ points, tri, own }) => {
  let sum = 0;
  for (let i = 0; i < tri.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => own[tri[i + k]] * 3),
      [ux, uy, uz, vx, vy, vz] = [b, c].flatMap((q) => [0, 1, 2].map((k) => points[q + k] - points[a + k]));
    sum += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  return sum;
};
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-4, `${what}: ${a} statt ${b}`);

test('Alle Teile passen zu ihren Knochen', () => {
  for (const [name, sexes] of Object.entries({
    body: 'fm',
    tee: 'fm',
    long: 'fm',
    blouse: 'fm',
    jeans: 'fm',
    shoe: 'fm',
    ponytail: 'f',
    short: 'm',
  }))
    // prettier-ignore
    for (const sex of sexes) {
      const p = part(name, sex);
      assert.equal(p.bone.length, (p.points.length / 3) * 4, name);
      assert.ok(Math.max(...p.bone) < BONES.length, name);
      assert.ok(Math.max(...p.own) < p.points.length / 3, name);
    }
});

test('Kleidung geht mit Armen und Beinen mit', () => {
  const leads = (name, bone) => {
    const p = part(name, 'f'),
      id = BONES.indexOf(bone);
    return p.bone.some((b, i) => b === id && p.weight[i] > 120);
  };
  assert.ok(leads('long', 'foreR'));
  assert.ok(leads('jeans', 'shankL'));
  assert.ok(leads('shoe', 'footR'));
});

test('Schneiden lässt nichts verschwinden und macht gerade Kanten', () => {
  const tee = part('long', 'f'),
    side = (p) => p[1] - 0.2,
    [above, below] = [clip(tee, side), clip(tee, (p) => -side(p))];
  near(area(above) + area(below), area(tee), 'Fläche');
  assert.ok(rims(above).some((r) => r.every((i) => Math.abs(above.points[i * 3 + 1] - 0.2) < 1e-4)));
  near(area(subdivide(tee)), area(tee), 'geteilt');
  near(area(join([above, below])), area(tee), 'zusammengelegt');
  near(area(compact(above)), area(above), 'aufgeräumt');
});

test('Gewichte ergeben immer genau 255, sonst klaffen Nähte', () => {
  const half = clip(part('long', 'm'), (p) => 0.31 - Math.abs(p[0])),
    moved = rebone(half, (p, w) => w.set(0, 0.2)),
    { array } = geometryOf(moved).attributes.skinWeight;
  for (let i = 0; i < array.length; i += 4) assert.equal(array[i] + array[i + 1] + array[i + 2] + array[i + 3], 255);
});
