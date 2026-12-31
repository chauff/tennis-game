import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOTS } from '../src/tennis/rally.js';

/** Tut so, als gäbe es ein Fenster, und liefert `press(art, code)`. */
async function keyboard() {
  const on = {};
  globalThis.addEventListener = (type, f) => (on[type] ??= []).push(f);
  const { Input, KEYS } = await import('../src/core/input.js'),
    input = new Input();
  const press = (type, code, repeat = false) =>
    on[type].forEach((f) => f({ code, repeat, target: {}, preventDefault() {}, stopImmediatePropagation() {} }));
  return { input, KEYS, press };
}

test('Pfeiltasten laufen nur, sie lösen keinen Schlag aus', async () => {
  const { input, KEYS, press } = await keyboard();
  for (const code of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
    press('keydown', code);
    press('keydown', code, true);
    assert.ok(input.x || input.y);
    assert.deepEqual(input.take(), []);
    press('keyup', code);
    assert.ok(!input.x && !input.y);
  }
  // Was sonst gemeldet wird, kennt das Match
  for (const code of Object.keys(KEYS)) press('keydown', code);
  for (const a of input.take()) assert.ok(a === 'pause' || SHOTS[a], a);
});
