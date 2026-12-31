import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HUMANS, humanOf } from '../src/tennis/human/build.js';
import {
  FEELINGS,
  READY,
  RACKET,
  TOSS,
  armScale,
  createStroke,
  createToss,
  gesture,
  sample,
  shoulder,
  vec,
} from '../src/tennis/strokes.js';

/** Mitte der Saiten in einer Haltung. */
const strings = (p, body = HUMANS.m) =>
  shoulder(p, 1, body)
    .addScaledVector(vec(p, 'hand'), armScale(body))
    .addScaledVector(vec(p, 'racket').normalize(), RACKET);
const at = (stroke, t) => sample(stroke.keys, t, Float32Array.from(READY));

const BALLS = [
  ['Vorhand', 'drive', [0.86, 0.95, -0.38]],
  ['tiefe Vorhand', 'drive', [0.86, 0.45, -0.38]],
  ['hohe Vorhand', 'drive', [0.86, 1.6, -0.38]],
  ['Rückhand', 'drive', [-0.64, 0.95, -0.38]],
  ['Lob', 'lob', [0.86, 0.8, -0.38]],
  ['Stoppball', 'drop', [0.86, 0.8, -0.38]],
  ['Slice Vorhand', 'slice', [0.86, 0.8, -0.38]],
  ['Slice Rückhand', 'slice', [-0.64, 0.6, -0.38]],
  ['Volley', 'volley', [-0.64, 1.3, -0.38]],
  ['Aufschlag', 'smash', [0.14, 2.58, -0.42]],
];
for (const [name, kind, ball] of BALLS)
  test(`${name}: die Saiten treffen den Ball, egal wie viel Zeit zum Ausholen bleibt`, () => {
    for (const build of ['m', 'f'])
      for (const lead of [0.07, 0.3, 0.7]) {
        const s = createStroke(kind, new THREE.Vector3(...ball), lead, READY, HUMANS[build]),
          off = strings(at(s, 0), HUMANS[build]).distanceTo(new THREE.Vector3(...ball));
        assert.ok(off < 0.06, `${name} (${build}) bei ${lead} s: ${off.toFixed(3)} m daneben`);
      }
  });

test('Grundschläge holen hinter dem Körper aus und schwingen auf der anderen Seite aus', () => {
  for (const x of [0.86, -0.64]) {
    const s = createStroke('drive', new THREE.Vector3(x, 0.95, -0.38), 0.5, READY);
    assert.ok(strings(at(s, -0.18)).z > 0.5, 'Schläger ist nicht hinten');
    assert.ok(strings(at(s, 0.16)).x * Math.sign(x) < 0, 'kein Ausschwung');
  }
});

test('Aufschlag: Schläger fällt hinter den Rücken, im Treffpunkt ist der Arm lang', () => {
  const toss = sample(createToss(READY), TOSS.loaded, Float32Array.from(READY)),
    s = createStroke('smash', new THREE.Vector3(0.14, 2.58, -0.42), 0.3, toss);
  assert.ok(vec(at(s, -0.12), 'racket').y < -0.7, 'Schläger fällt nicht');
  assert.ok(vec(at(s, 0), 'hand').length() > 0.52, 'Arm ist nicht gestreckt');
});

test('Körperbau: menschliche Proportionen, zwei verschiedene Figuren', () => {
  for (const b of Object.values(HUMANS)) {
    const base = b.hip.y + 0.05,
      tall = base + b.head.y + 0.114,
      near = (value, target, what) =>
        assert.ok(Math.abs(value / tall - target) < 0.025, `${what}: ${(value / tall).toFixed(3)} statt ${target}`);
    near(b.hip.y, 0.53, 'Hüfthöhe');
    near(base + b.shoulder.y, 0.8, 'Schulterhöhe');
    near(b.upper + b.fore, 0.34, 'Arm bis Griff');
    near(b.thigh, 0.235, 'Oberschenkel');
    near(b.shank, 0.25, 'Unterschenkel');
    assert.ok(b.thigh + b.shank + b.ankle > b.hip.y, 'Beine zu kurz');
  }
  const [m, f] = [HUMANS.m, HUMANS.f];
  assert.ok(m.shoulder.x / m.hip.x > f.shoulder.x / f.hip.x, 'Schultern im Verhältnis zur Hüfte');
  assert.equal(humanOf({ long: true }), f);
  assert.equal(humanOf({ long: true, build: 'm' }), m);
  assert.equal(humanOf({}), m);
});

test('Nach einem Punkt kommt nie zweimal dieselbe Geste, und jede beginnt und endet in Ruhe', () => {
  for (const kind of ['glad', 'thrilled', 'sorry', 'upset']) {
    let last = null;
    for (let i = 0; i < 40; i++) {
      const g = gesture(kind, last);
      assert.notEqual(g.name, last);
      assert.ok(FEELINGS[kind].includes(g.name));
      const [first, end] = [g.keys[0][1], g.keys.at(-1)[1]];
      assert.ok(vec(first, 'hand').distanceTo(vec(end, 'hand')) < 0.05, g.name);
      for (const [, p] of g.keys) assert.ok(vec(p, 'free').length() < 0.6 && p.every(Number.isFinite), g.name);
      last = g.name;
    }
  }
});
