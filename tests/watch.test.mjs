import test from 'node:test';
import assert from 'node:assert/strict';
import { Watch } from '../src/core/watch.js';
import { Pace } from '../src/core/pace.js';

const store = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};

test('Wer normal geht, hinterlässt keinen Zettel', () => {
  const s = store(),
    w = new Watch(s, () => 0);
  w.enter('skagen', 'spiel');
  w.beat('toss');
  w.leave();
  assert.equal(new Watch(s).where('skagen'), null);
});
test('Ein hängengebliebener Ort wird beim nächsten Start erkannt, mit dem Abschnitt', () => {
  const s = store(),
    w = new Watch(s, () => 0);
  w.enter('skagen', 'spiel');
  w.beat('toss');
  const next = new Watch(s);
  assert.equal(next.where('skagen'), 'beim Aufschlag');
  assert.equal(next.where('athen'), null);
  next.forget('skagen');
  assert.equal(new Watch(s).where('skagen'), null);
});
test('Kamen lange keine Bilder mehr, zählt auch das normale Verlassen als Hänger, ein verdecktes Fenster nicht', () => {
  let t = 0;
  const w = new Watch(store(), () => t);
  w.enter('skagen', 'spiel');
  t = 9000;
  w.leave();
  assert.equal(w.where('skagen'), 'im Spiel');
  w.enter('athen', 'spiel');
  w.hide(true);
  t = 90000;
  w.hide(false);
  w.leave();
  assert.equal(w.where('athen'), null);
});
test('Zwei Bilder über drei Sekunden hintereinander schalten sofort herunter', () => {
  const p = new Pace();
  for (let i = 0; i < 10; i++) p.tick(1 / 60);
  assert.equal(p.tick(20), false);
  assert.equal(p.tick(5), true);
  assert.equal(p.scale, 0.5);
  assert.equal(p.relief, 2);
});
