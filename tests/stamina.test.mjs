import test from 'node:test';
import assert from 'node:assert/strict';
import { Stamina } from '../src/tennis/stamina.js';

/** Ein Ballwechsel: alle 1,3 Sekunden ein eigener Schlag, dazwischen etwa die halbe Zeit laufen. */
const rally = (s, shots) => {
  for (let i = 0; i < shots; i++) {
    for (let t = 0; t < 2.6; t += 0.05) s.update(0.05, t < 1.4 ? 5 : 0, true);
    s.shot();
  }
};

test('kurze Ballwechsel machen nicht langsamer, lange schon', () => {
  const s = new Stamina();
  rally(s, 2);
  assert.equal(s.pace, 1);
  rally(s, 6);
  assert.ok(s.level < 0.5 && s.pace < 0.92, `${s.level} ${s.pace}`);
  rally(s, 20);
  assert.ok(s.level >= 0 && s.pace > 0.6);
});

test('nach dem Punkt kommt die Kraft in wenigen Sekunden zurück, aber nicht sofort', () => {
  const s = new Stamina();
  s.level = 0.2;
  for (let t = 0; t < 1.6; t += 0.05) s.update(0.05, 0, false);
  assert.ok(s.level > 0.4 && s.level < 0.7, s.level);
  for (let t = 0; t < 4; t += 0.05) s.update(0.05, 0, false);
  assert.equal(s.level, 1);
});
