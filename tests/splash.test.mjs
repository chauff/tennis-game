import test from 'node:test';
import assert from 'node:assert/strict';
import { Coverage, splashShape } from '../src/assets/splash.js';

const field = () => new Coverage({ x: [-4, 4], z: [-12, 0] });

test('Ein Klecks deckt etwa seine Fläche zu', () => {
  const c = field(),
    gain = c.add(splashShape(0, -6, 1.2, 3));
  const area = gain * 8 * 12;
  assert.ok(area > 0.8 * Math.PI * 1.2 ** 2 && area < 1.3 * Math.PI * 1.2 ** 2, `${area} m²`);
  assert.equal(c.share, gain);
});

test('Derselbe Klecks zählt kein zweites Mal', () => {
  const c = field(),
    s = splashShape(1, -4, 1, 5);
  c.add(s);
  const before = c.share;
  assert.equal(c.add(s), 0);
  assert.equal(c.share, before);
});

test('Am Rand zählt nur, was im Feld liegt', () => {
  const inside = field().add(splashShape(0, -6, 1, 9)),
    edge = field().add(splashShape(4, -6, 1, 9));
  assert.ok(edge > 0.3 * inside && edge < 0.75 * inside);
});
