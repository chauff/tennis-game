import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { ROUTE } from '../src/campaign/route.js';
import { MINIGAMES } from '../src/minigames/index.js';
import { ROUNDS, inRound } from '../src/campaign/rounds.js';
import { TIMES, WEATHERS } from '../src/world/conditions.js';
import { ACTS, ACT_ORDER } from '../src/ceremony/acts.js';
import { EMBLEMS } from '../src/assets/show/emblems.js';
import { LIFE } from '../src/assets/index.js';
import { GOLD, YELLOW } from '../src/assets/ball-marker.js';

// Fängt Tippfehler in den Dateien der Orte ab, bevor man sie im Spiel bemerkt.
const places = ROUTE.map((s) => s.location).filter(Boolean);
const share = (v) => typeof v === 'number' && v >= 0 && v <= 1;

test('Jeder Ort hat eine eigene id', () => {
  assert.equal(new Set(places.map((p) => p.id)).size, places.length);
});

test('Jeder Ort hat in jeder Runde eine eigene Verrücktheit', () => {
  // Eine je Runde, der letzte Ort hat nur eine Runde
  const quirks = places.flatMap((p) =>
    ROUNDS.filter((r) => r === 1 || p.second).map((r) => [p, r, inRound(p, r).quirk]),
  );
  for (const [p, r, q] of quirks) assert.ok(LIFE[q?.asset], `${p.name}, Runde ${r}`);
  assert.equal(new Set(quirks.map(([, , q]) => q.asset)).size, quirks.length);
});

test('Jeder Ort hat ein eigenes Lichtbild für die Siegesshow, und seine Überraschungen gibt es wirklich', () => {
  for (const p of places) {
    assert.ok(EMBLEMS[p.id], p.name);
    for (const a of p.ceremony?.acts ?? []) assert.ok(ACTS[a], `${p.name}: ${a}`);
    if (p.ceremony?.creature) assert.ok(EMBLEMS[p.ceremony.creature], p.name);
  }
  assert.deepEqual([...ACT_ORDER].sort(), Object.keys(ACTS).sort());
});

test('Überall sind die Bälle gelb oder golden', () => {
  for (const p of places)
    for (const q of [p, inRound(p, 2)]) assert.ok([undefined, YELLOW, GOLD].includes(q.ball?.color), p.name);
});

test('Bausteine laufen auch ohne `this`, denn die Welt ruft `update` lose auf', async () => {
  const dir = new URL('../src/assets/quirks/', import.meta.url);
  for (const f of await readdir(dir)) assert.doesNotMatch(await readFile(new URL(f, dir), 'utf8'), /\bthis\./, f);
});

for (const { final, location: place } of ROUTE.filter((s) => s.location)) {
  test(`${place.name}: Angaben sind vollständig`, () => {
    for (const key of ['id', 'name', 'country', 'intro']) assert.equal(typeof place[key], 'string', key);
    const [lon, lat] = place.lonLat;
    assert.ok(lon > -30 && lon < 45 && lat > 30 && lat < 73, 'lonLat liegt nicht in Europa');
    assert.equal(typeof place.build, 'function');
    const { gamesToWin, opponent } = place.match;
    assert.equal(gamesToWin, undefined, 'Die Länge des Matches ist überall gleich, siehe GAMES_TO_WIN');
    assert.ok(opponent.name && opponent.speed > 2 && opponent.speed < 10);
    assert.ok(share(opponent.accuracy) && share(opponent.power), 'accuracy und power liegen zwischen 0 und 1');
    if (place.minigame) assert.ok(MINIGAMES[place.minigame.id], `Minispiel ${place.minigame.id} gibt es nicht`);
    for (const { asset } of place.life ?? []) assert.ok(LIFE[asset], `Baustein ${asset} gibt es nicht`);
  });
  // Die letzte Station hat nur eine Runde
  if (final) continue;
  test(`${place.name}: Runde 2 ist anders und schwerer`, () => {
    const two = inRound(place, 2),
      o = place.match.opponent,
      p = two.match.opponent;
    assert.equal(typeof place.second.label, 'string');
    assert.ok(p.speed > o.speed && p.accuracy > o.accuracy && share(p.accuracy) && share(p.power));
    if (two.time) assert.ok(TIMES[two.time]);
    if (two.weather) assert.ok(WEATHERS[two.weather]);
    assert.notDeepEqual(two.minigame, place.minigame);
    assert.equal(two.minigame.id, place.minigame.id);
  });
}
