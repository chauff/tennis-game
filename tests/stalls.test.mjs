import test from 'node:test';
import assert from 'node:assert/strict';
import { Stalls } from '../src/core/stalls.js';

test('Aussetzer werden gezählt und der Taste davor zugeordnet', () => {
  const s = new Stalls();
  let now = 0;
  const play = (dt, work = 0.004) => s.frame(dt, work, (now += dt));
  assert.equal(s.text, '');
  for (let i = 0; i < 600; i++) play(1 / 60);
  assert.equal(s.text, 'Zuletzt 60 Bilder pro Sekunde, ohne Aussetzer.');
  play(0.3, 0.29);
  for (let i = 0; i < 60; i++) play(1 / 60);
  s.key('left', now + 0.05);
  play(0.62);
  assert.deepEqual(
    s.list.map((x) => x.after),
    [null, 'left'],
  );
  assert.match(
    s.text,
    /2 Aussetzer, davon 1 nach einer Taste\. Der längste: 0,62 s nach Pfeil links, das Spiel selbst brauchte davon 0,00 s/,
  );
  s.clear();
  assert.equal(s.text, '');
});
