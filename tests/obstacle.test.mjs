import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { deflect } from '../src/tennis/obstacle.js';

const fly = (from, to, vel, box = {}) => {
  const ball = { pos: new THREE.Vector3(...to), vel: new THREE.Vector3(...vel) },
    hard = deflect(ball, new THREE.Vector3(...from), {
      at: new THREE.Vector3(0, 0, -6),
      half: [0.32, 0.55, 0.32],
      ...box,
    });
  return { ball, hard };
};

test('Ein Ball prallt von der Vorderseite der Ballmaschine zurück statt hindurchzufliegen', () => {
  const { ball, hard } = fly([0, 0.6, -5.4], [0, 0.6, -7], [1, 0, -20]);
  assert.equal(hard, 20);
  assert.ok(ball.pos.z > -5.68 && ball.vel.z > 5 && ball.vel.x > 0, JSON.stringify(ball));
});

test('Auch mitten in einem langen Rechenschritt und gedreht wird er aufgehalten', () => {
  const { ball, hard } = fly([0, 0.6, 5], [0, 0.6, -12], [0, 0, -20], { turn: 0.5 });
  assert.ok(hard > 10 && ball.pos.z > -5.7 && ball.vel.z > 0, JSON.stringify(ball));
});

test('Wer darüber oder daneben zielt, trifft sie nicht', () => {
  for (const [x, y] of [
    [0, 1.3],
    [0.6, 0.5],
    [-0.6, 0.5],
  ]) {
    const { ball, hard } = fly([x, y, -5], [x, y, -7], [0, 0, -20]);
    assert.equal(hard, 0);
    assert.equal(ball.vel.z, -20);
  }
});

test('Von oben springt er vom Trichter hoch', () => {
  const { ball } = fly([0, 1.4, -6], [0, 0.9, -6], [0, -8, 0]);
  assert.ok(ball.vel.y > 2 && ball.pos.y > 1.1, JSON.stringify(ball));
});
