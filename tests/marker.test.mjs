import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { aces, displayColor } from '../src/core/display-color.js';
import { BallMarker, GOLD, MARKER, YELLOW } from '../src/assets/ball-marker.js';
import { createTennisBall } from '../src/assets/tennis-ball.js';

test('Leuchtfarbe kommt nach der Belichtung so auf dem Bildschirm an', () => {
  for (const color of [GOLD, '#1a35ff', '#dfeaf6'])
    for (const exposure of [0.7, 1, 1.4]) {
      const want = new THREE.Color(color).toArray(),
        got = aces(displayColor(color, exposure).toArray(), exposure);
      want.forEach((w, i) => assert.ok(Math.abs(w - got[i]) < 0.25, `${color} ${exposure}: ${got}`));
    }
});

test('Gelb bleibt satt, auch wo der Film es ausbleichen will', () => {
  const [r, g, b] = aces(displayColor(YELLOW, 1).toArray(), 1);
  assert.ok(g > 0.65 && r > 0.55 && b < g * 0.45, `${r} ${g} ${b}`);
});

test('Eine Kopie des Balls nimmt Farbe und Rand mit', () => {
  const marker = new BallMarker({ color: GOLD }),
    copy = marker.clone();
  assert.ok(copy instanceof BallMarker);
  assert.equal(copy.color, GOLD);
  assert.equal(copy.material, marker.material);
  assert.ok(MARKER.core <= 4, 'Der Ball bleibt klein');
  assert.equal(typeof createTennisBall, 'function');
});
