import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUTE } from '../src/campaign/route.js';
import { MAP } from '../src/campaign/projection.js';
import { DOT, placeName, stopName } from '../src/map/labels.js';
import { Progress } from '../src/campaign/progress.js';
import { Hints } from '../src/campaign/hints.js';

const stops = ROUTE.filter((s) => s.location).map(({ at, location: L }) => ({
  name: L.name,
  at,
  dot: [at[0] - DOT, at[1] - DOT, at[0] + DOT, at[1] + DOT],
  label: placeName(at, L.mapName ?? L.name, L.mapSide, L.mapNudge).box,
}));
const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

test('Karte: Namen und Bälle überlappen sich nicht', () => {
  for (const a of stops)
    for (const b of stops) {
      if (a !== b) assert.ok(!hit(a.dot, b.dot), `Bälle: ${a.name} und ${b.name}`);
      assert.ok(!hit(a.label, b.dot), `Name ${a.name} liegt auf dem Ball von ${b.name}`);
      if (a !== b) assert.ok(!hit(a.label, b.label), `Namen: ${a.name} und ${b.name}`);
    }
});
test('Karte: Orte lassen sich mit dem Finger treffen und liegen im Bild', () => {
  for (const a of stops) {
    const [l, t, r, b] = a.label;
    assert.ok(l > 0 && t > 0 && r < MAP.width && b < MAP.height, `${a.name} ragt aus der Karte`);
    for (const b of stops)
      if (a !== b) assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) > 78, `${a.name} und ${b.name} zu eng`);
  }
});
test('Erklärungen bleiben abgeschaltet, bis man das Häkchen wegnimmt', () => {
  const data = {},
    storage = { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = v) };
  const h = new Hints(storage);
  assert.equal(h.hidden('match'), false);
  h.hide('match');
  assert.equal(new Hints(storage).hidden('match'), true);
  h.hide('match', false);
  assert.equal(new Hints(storage).hidden('match'), false);
});

test('Karte: Das Fragezeichen bleibt bis zum letzten Sieg in Runde zwei, auch bei anderer Reihenfolge', () => {
  const p = new Progress(ROUTE),
    last = ROUTE.findIndex((s) => s.final),
    name = () => stopName(ROUTE[last], last, !p.canPlay(last));
  assert.equal(name(), '?');
  for (const round of [1, 2]) {
    for (let k = 0; k < last; k++) {
      const i = round === 1 ? k : last - 1 - k;
      p.win(i, 'match', round);
      if (round === 2 && i === 0) break;
      p.win(i, 'game', round);
    }
  }
  assert.equal(name(), '?');
  assert.deepEqual(p.win(0, 'game', 2), ['bonus']);
  assert.equal(name(), 'Baiae');
  assert.equal(p.canPlayGame(last), false);
  assert.deepEqual(p.win(0, 'game', 2), []);
  p.win(last, 'match');
  assert.equal(p.canPlayGame(last), true);
  p.win(last, 'game');
  assert.equal(ROUTE.flatMap((_, i) => p.tasks(i)).filter((t) => t.done).length, 66);
});
