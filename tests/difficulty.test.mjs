import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUTE } from '../src/campaign/route.js';
import { inRound } from '../src/campaign/rounds.js';
import { atDifficulty, validLevel } from '../src/campaign/difficulty.js';
import { Progress } from '../src/campaign/progress.js';

test('Alle 33 Varianten behalten auf Leicht den bisherigen Gegner und steigern Match und Minispiel getrennt', () => {
  let n = 0;
  for (const { location, final } of ROUTE)
    for (const round of final ? [1] : [1, 2]) {
      const base = inRound(location, round),
        snapshot = JSON.stringify(base);
      let last = atDifficulty(base, 'leicht');
      assert.equal(last, base);
      for (const level of ['mittel', 'schwer']) {
        const current = atDifficulty(base, level),
          rival = current.match.opponent,
          previous = last.match.opponent;
        assert.ok(rival.speed > previous.speed && rival.power >= previous.power && rival.power <= 1);
        assert.ok(rival.accuracy > previous.accuracy && rival.accuracy <= 1);
        assert.ok(rival.pace > (previous.pace ?? 1));
        assert.ok(rival.react[1] < (previous.react ?? [0.12, 0.28])[1]);
        assert.notDeepEqual(current.minigame, last.minigame);
        assert.equal(current.minigame.id, last.minigame.id);
        if (current.minigame.seconds != null) assert.ok(current.minigame.seconds > 0);
        JSON.stringify(current.minigame, (key, v) => {
          if (typeof v === 'number') assert.ok(Number.isFinite(v), location.id + ' ' + key);
          return v;
        });
        last = current;
      }
      assert.equal(JSON.stringify(base), snapshot);
      n++;
    }
  assert.equal(n, 33);
});

test('Alte Spielstände, getrennte Bestzeiten und Wechsel zwischen freigespielten Stationen', () => {
  let saved = JSON.stringify({ v: 1, places: { 'loch-ness': { match: true, game: true, best: 28, best2: 34 } } });
  const storage = { getItem: () => saved, setItem: (_, s) => (saved = s) };
  let progress = new Progress(ROUTE, storage);
  assert.equal(progress.difficulty, 'leicht');
  assert.equal(progress.best(0), 28);
  assert.equal(progress.best(0, 2), 34);
  progress.difficulty = 'schwer';
  assert.ok(progress.canPlay(1));
  assert.equal(progress.best(0), undefined);
  assert.equal(progress.time(0, 36).first, true);
  assert.equal(progress.time(0, 40).best, 36);
  progress.win(1, 'match');
  progress = new Progress(ROUTE, storage);
  assert.equal(progress.difficulty, 'schwer');
  assert.equal(progress.best(0), 36);
  progress.difficulty = 'mittel';
  assert.ok(progress.canPlayGame(1));
  assert.equal(progress.best(0), undefined);
  progress.difficulty = 'leicht';
  assert.equal(progress.best(0), 28);
  progress.workshop = true;
  assert.equal(progress.canPlay(16, 2), false);
  assert.equal(progress.canPlayGame(16, 2), false);
  progress.difficulty = 'mittel';
  progress.reset();
  assert.equal(progress.difficulty, 'mittel');
  assert.equal(progress.has(0, 'match'), false);
  for (const v of ['__proto__', 'unbekannt', 'constructor', null]) assert.equal(validLevel(v), 'leicht');
});

test('Kein Wechsel der Spielstärke ändert die Zahl der nötigen Siege', () => {
  const p = new Progress(ROUTE);
  let i = 0;
  for (const round of [1, 2])
    for (const station of ROUTE.keys()) {
      if (ROUTE[station].final) continue;
      for (const task of ['match', 'game']) {
        p.difficulty = ['schwer', 'mittel', 'leicht'][i++ % 3];
        assert.ok(task === 'game' ? p.canPlayGame(station, round) : p.canPlay(station, round));
        assert.equal(p.canPlay(16), false);
        p.win(station, task, round);
      }
    }
  assert.equal(i, 64);
  assert.ok(p.canPlay(16));
});
