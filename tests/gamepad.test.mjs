import test from 'node:test';
import assert from 'node:assert/strict';
import { deadzone } from '../src/core/gamepad.js';

test('Ein Stick in Ruhe bewegt niemanden, voll ausgelenkt gilt er ganz', () => {
  assert.deepEqual(deadzone(0.1, -0.1), { x: 0, y: 0 });
  assert.ok(Math.abs(deadzone(0.95, 0).x - 1) < 1e-9);
  const half = deadzone(0.5, 0).x;
  assert.ok(half > 0.3 && half < 0.6);
  const d = deadzone(1, 1);
  assert.ok(Math.hypot(d.x, d.y) <= 1.0001);
});
