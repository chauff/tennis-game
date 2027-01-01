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

test('Nach verlorenem Touch-Kontakt oder Fensterwechsel bleiben Laufen und Zielen nicht hängen', async () => {
  const { input, press } = await keyboard();
  function surface() {
    const node = new EventTarget();
    return Object.assign(node, {
      style: { setProperty() {} },
      dataset: { action: 'drive' },
      setPointerCapture() {},
      send(type, pointerId, clientX = 0) {
        this.dispatchEvent(Object.assign(new Event(type), { pointerId, clientX, clientY: 0 }));
      },
    });
  }
  const pad = surface(),
    knob = surface(),
    hit = surface();
  input.bindTouch(pad, knob, [hit]);
  for (const id of [1, 3, 5]) {
    pad.send('pointerdown', id);
    hit.send('pointerdown', id + 1);
    pad.send('pointermove', id, 50);
    hit.send('pointermove', id + 1, -50);
    pad.send('lostpointercapture', id + 1);
    assert.equal(input.x, 1);
    assert.equal(input.slide.x, -1);
    if (id === 1) {
      pad.send('lostpointercapture', id);
      hit.send('lostpointercapture', id + 1);
      assert.deepEqual(input.take(), ['drive']);
    } else {
      press('keydown', 'ArrowDown');
      press('blur');
      assert.deepEqual(input.take(), []);
    }
    assert.equal(input.x, 0);
    assert.equal(input.y, 0);
    assert.equal(input.slide, null);
    assert.equal(knob.style.transform, '');
  }
});
