import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryBoard } from '../src/minigames/memory-board.js';

const board = () => {
  const b = new MemoryBoard(5);
  b.symbols = [0, 1, 2, 3, 4, 0, 1, 2, 3, 4];
  return b;
};

test('Jedes Zeichen kommt genau zweimal vor', () => {
  const { symbols } = new MemoryBoard(5);
  assert.deepEqual([...symbols].sort(), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
});
test('Gleiche Platten verschwinden', () => {
  const b = board();
  assert.equal(b.hit(0).result, 'open');
  assert.deepEqual(b.hit(5), { result: 'pair', closed: [], pair: [0, 5] });
  assert.equal(b.found, 1);
  assert.equal(b.hit(0).result, 'gone');
});
test('Verschiedene Platten werden wieder zugedeckt', () => {
  const b = board();
  b.hit(0);
  assert.equal(b.hit(1).result, 'miss');
  assert.ok(b.wrong);
  assert.deepEqual(b.close(), [0, 1]);
  assert.equal(b.found, 0);
});
test('Wer schnell weiterspielt, deckt die falschen mit dem nächsten Treffer zu', () => {
  const b = board();
  b.hit(0);
  b.hit(1);
  assert.deepEqual(b.hit(6), { result: 'open', closed: [0, 1] });
  assert.equal(b.hit(1).result, 'pair');
});
test('Dieselbe Platte zweimal zählt nicht als Versuch', () => {
  const b = board();
  b.hit(3);
  assert.equal(b.hit(3).result, 'same');
  assert.equal(b.tries, 0);
});
test('Am Ende ist alles abgeräumt', () => {
  const b = board();
  for (let i = 0; i < 5; i++) {
    b.hit(i);
    b.hit(i + 5);
  }
  assert.ok(b.cleared);
  assert.equal(b.tries, 5);
});
