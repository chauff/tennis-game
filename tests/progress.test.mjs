import test from 'node:test';
import assert from 'node:assert/strict';
import { Progress } from '../src/campaign/progress.js';
import { sinceNote, spell } from '../src/campaign/playtime.js';

const store = () => {
  const m = {};
  return {
    getItem: (k) => m[k] ?? null,
    setItem: (k, v) => {
      m[k] = v;
    },
  };
};
const A = { location: { id: 'a', minigame: {} } },
  B = { location: { id: 'b', minigame: {} } },
  C = { location: { id: 'c' } },
  OPEN = {},
  END = { final: true, location: { id: 'end', minigame: {} } };

test('Am Anfang ist nur der erste Ort offen, das Minispiel ist gesperrt', () => {
  const p = new Progress([A, B, OPEN], store());
  assert.deepEqual(
    [0, 1, 2].map((i) => p.isOpen(i)),
    [true, false, false],
  );
  assert.equal(p.canPlayGame(0), false);
  assert.equal(p.bonus, false);
});
test('Match öffnet das Minispiel, Minispiel öffnet den nächsten Ort', () => {
  const p = new Progress([A, B, OPEN], store());
  assert.deepEqual(p.win(0, 'match'), ['minispiel']);
  assert.equal(p.canPlayGame(0), true);
  assert.equal(p.isOpen(1), false);
  assert.deepEqual(p.win(0, 'game'), ['ort']);
  assert.equal(p.isOpen(1), true);
  assert.deepEqual(p.win(0, 'game'), []);
});
const all = (p, i, round) => [...p.win(i, 'match', round), ...p.win(i, 'game', round)];
test('Runde 2 öffnet sich erst, wenn alle Orte Runde 1 geschafft haben', () => {
  const p = new Progress([A, B], store());
  all(p, 0);
  assert.equal(p.canPlay(0, 2), false);
  assert.deepEqual(all(p, 1), ['minispiel', 'runde2']);
  assert.deepEqual([p.canPlay(0, 2), p.canPlay(1, 2), p.canPlayGame(0, 2)], [true, true, false]);
  assert.deepEqual(p.win(0, 'match', 2), ['minispiel']);
  assert.equal(p.canPlayGame(0, 2), true);
  assert.deepEqual(
    p.tasks(0).map((t) => t.done),
    [true, true, true, false],
  );
});
test('Die letzte Station und die freie Wahl von Wetter und Licht gibt es, wenn alles geschafft ist', () => {
  const s = store(),
    p = new Progress([A, B, END], s);
  assert.equal(all(p, 0).includes('ort'), true);
  assert.equal(all(p, 1).includes('ort'), false);
  assert.equal(p.canPlay(2), false);
  all(p, 0, 2);
  assert.equal(p.bonus, false);
  assert.deepEqual(all(p, 1, 2), ['minispiel', 'bonus']);
  assert.deepEqual([p.bonus, p.canPlay(2), p.tasks(2).length], [true, true, 2]);
  // Kommt später ein Ort dazu, bleibt alles offen, nur der neue Ort beginnt mit Runde 1
  const later = new Progress([A, B, C, END], s);
  assert.deepEqual(
    [later.canPlay(0, 2), later.canPlay(3), later.canPlay(2), later.canPlay(2, 2)],
    [true, true, true, false],
  );
});
test('Alte Spielstände mit nur einer Runde gelten weiter', () => {
  const s = store();
  s.setItem('tennis-rundreise', JSON.stringify({ v: 1, places: { a: { match: true, game: true } }, bonus: true }));
  const p = new Progress([A, OPEN], s);
  assert.deepEqual([p.canPlay(0, 2), p.canPlayGame(0, 2), p.bonus], [true, false, false]);
});
test('Zum Testen lässt sich alles öffnen, auch nach dem Neuladen und dem Löschen des Spielstands', () => {
  const s = store(),
    p = new Progress([A, B], s);
  p.workshop = true;
  p.reset();
  assert.equal(new Progress([A, B], s).canPlayGame(1, 2), true);
});
test('Ein Ort ohne Minispiel ist nach dem Match geschafft', () => {
  const p = new Progress([C, B], store());
  assert.deepEqual(p.win(0, 'match'), ['ort']);
  assert.equal(p.canPlayGame(0), false);
  assert.equal(p.isOpen(1), true);
});
test('Kaputter Spielstand und fehlender Speicher stören nicht', () => {
  assert.equal(new Progress([A], { getItem: () => '{kaputt' }).isOpen(0), true);
  assert.doesNotThrow(() => new Progress([A], null).win(0, 'match'));
});
test('Die schnellste Zeit bleibt gespeichert', () => {
  const s = store(),
    p = new Progress([A, B, OPEN], s);
  assert.deepEqual(p.time(0, 50), { best: 50, fresh: true, first: true });
  assert.deepEqual(p.time(0, 61), { best: 50, fresh: false, first: false });
  assert.equal(p.time(0, 42).best, 42);
  p.win(0, 'game');
  assert.equal(new Progress([A, B, OPEN], s).place(0).best, 42);
});
test('Die Spielzeit läuft weiter, auch nach dem Neuladen, und beginnt nach dem Löschen von vorn', () => {
  const s = store(),
    p = new Progress([A, B], s);
  for (let i = 0; i < 700; i++) p.play(0.1);
  p.save();
  const q = new Progress([A, B], s);
  assert.ok(Math.abs(q.played - 70) < 0.01);
  assert.equal(q.since, null);
  q.reset();
  assert.equal(new Progress([A, B], s).played, 0);
});
test('Ein alter Spielstand erfindet keine Stunden, sondern nennt den Tag, ab dem gezählt wird', () => {
  const s = store(),
    day = new Date('2026-12-26T12:00:00Z');
  s.setItem('tennis-rundreise', JSON.stringify({ v: 1, places: { a: { match: true } } }));
  const p = new Progress([A, B], s, () => day);
  assert.equal(p.played, 0);
  p.play(20);
  // Der Tag bleibt stehen, auch wenn man später wiederkommt
  const later = new Progress([A, B], s, () => new Date('2027-02-01T12:00:00Z'));
  assert.equal(+later.since, +day);
  assert.equal(sinceNote(later.since), 'Gezählt seit dem 26. Dezember 2026, was davor war, fehlt.');
  assert.equal(sinceNote(new Progress([A], store()).since), '');
});
test('Spielzeit in Worten', () => {
  assert.deepEqual(spell(20), ['weniger als', 'eine Minute']);
  assert.deepEqual(spell(61), ['1 Minute']);
  assert.deepEqual(spell(3600), ['1 Stunde']);
  assert.deepEqual(spell(12 * 3600 + 34 * 60 + 59), ['12 Stunden', '34 Minuten']);
});

test('Jeder Sieg bekommt eine neue Nummer für die Siegesshow, auch nach dem Neuladen', () => {
  const s = store();
  assert.equal(new Progress([A], s).cheer(), 0);
  const p = new Progress([A], s);
  assert.deepEqual([p.cheer(), p.cheer()], [1, 2]);
});
