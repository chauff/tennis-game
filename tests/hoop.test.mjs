import test from 'node:test';
import assert from 'node:assert/strict';
import { HOOP, hoopHit } from '../src/assets/hoop.js';

const at = { x: 1, z: -6 },
  H = HOOP.height,
  p = (x, y, z) => ({ x, y, z });

test('Von oben durch die Mitte zählt', () => {
  const h = hoopHit(p(1, H + 0.1, -5.95), p(1, H - 0.1, -6.05), at);
  assert.equal(h.kind, 'in');
  assert.ok(Math.abs(h.y - H) < 1e-9 && Math.abs(h.z + 6) < 1e-9);
});
test('Von unten durch den Ring und daneben zählt nicht', () => {
  assert.equal(hoopHit(p(1, H - 0.1, -6), p(1, H + 0.1, -6), at), null);
  assert.equal(hoopHit(p(2.2, H + 0.1, -6), p(2.2, H - 0.1, -6), at), null);
});
test('Am Rand springt der Ball vom Ring, dahinter vom Brett', () => {
  const x = 1 + HOOP.radius + 0.02;
  assert.equal(hoopHit(p(x, H + 0.1, -6), p(x, H - 0.1, -6), at).kind, 'rim');
  assert.equal(hoopHit(p(1.3, H + 0.6, -6 - HOOP.back + 0.1), p(1.3, H + 0.5, -6 - HOOP.back - 0.1), at).kind, 'board');
});
