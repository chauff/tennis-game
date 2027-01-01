import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Ball, solveShot, G, RADIUS } from '../src/tennis/ball.js';
import { COURT, netHeight } from '../src/world/court.js';

const court = () => ({ kind: 'stone', y: 0 });
const close = (x, y, eps = 1e-8) => assert.ok(Math.abs(x - y) < eps, `${x} ≠ ${y}`);

test('Seiten- und Gegenwind: Aufprall auf der Linie und Flug nach dem Sprung sind unabhängig von der Bildrate', () => {
  for (const windZ of [-1.4, 0, 1.4]) {
    const from = new Vector3(-2, 1.2, 12.2),
      to = { x: COURT.halfWidth, z: -COURT.halfLength },
      opt = { wind: 1.75, windZ, g: 1.45 * G, speed: 32 },
      { vel, time } = solveShot(from, to, opt);
    let at;
    for (const dt of [1 / 24, 1 / 30, 1 / 60, 1 / 144, 1 / 240]) {
      const b = new Ball(court);
      b.wind = opt.wind;
      b.windZ = opt.windZ;
      b.launch(from, vel, opt.g);
      const forecast = b.predict(3).find((p) => p.bounces === 1);
      close(forecast.x, to.x);
      close(forecast.z, to.z);
      close(forecast.t, time);
      let t = 0;
      while (t < time + 0.1) {
        const step = Math.min(dt, time + 0.1 - t),
          event = b.step(step);
        if (event) {
          assert.equal(event, 'bounce');
          close(t + b.hitTime, time);
          close(b.impact.x, to.x);
          close(b.impact.z, to.z);
          close(b.impact.y, RADIUS);
        }
        t += step;
      }
      assert.equal(b.bounces, 1);
      if (at) close(at.distanceTo(b.pos), 0);
      at = b.pos.clone();
    }
  }
});

test('Die Kante des Pontons entscheidet beim Kontakt, auch wenn der Ball danach schon über dem Wasser ist', () => {
  const sea = (x, z) => (z >= -16 ? { y: 0, kind: 'wood' } : { y: -0.65, kind: 'water' });
  for (const z of [-15.999, -16.001]) {
    const b = new Ball(sea),
      from = new Vector3(1, 1, 1.4);
    const { vel, time } = solveShot(from, { x: 1, z }, { g: G, speed: 17 });
    b.launch(from, vel);
    let event;
    for (let i = 0; i < 150 && !event; i++) event = b.step(1 / 60);
    assert.equal(event, z > -16 ? 'bounce' : 'water');
    assert.equal(b.live, z > -16);
    if (b.live) close(b.impact.z, z);
    assert.ok(time > 0);
  }
});

test('Einsinken von der Seite in eine hohe Schneebank zählt einmal und beendet den Flug', () => {
  const b = new Ball((x) => (x < 1 ? court() : { y: 1, kind: 'snow' }));
  b.launch(new Vector3(0.9, 0.2, 2), new Vector3(10, 1, 0));
  assert.equal(b.step(0.025), 'snow');
  close(b.pos.x, 1, 0.0001);
  assert.equal(b.step(0.025), null);
  assert.equal(b.live, false);
});

test('Eine Böe kann einen Ball auch aus dem Stand oder nach einer Umkehr ins Netz treiben', () => {
  for (const vz of [0, 0.03]) {
    const b = new Ball(court);
    b.windZ = -4;
    b.launch(new Vector3(1, netHeight(1) * 0.86, 0.008), new Vector3(0, 0, vz));
    assert.equal(b.step(0.11), 'net');
    assert.ok(b.netted && b.pos.z > 0 && Number.isFinite(b.pos.y));
  }
});

test('Die Flugvorschau mutiert den laufenden Ball nicht und endet am zweiten Bodenkontakt', () => {
  const b = new Ball(court),
    from = new Vector3(0, 1, 2);
  b.launch(from, new Vector3(1, 0, 1));
  assert.equal(b.predict(10).at(-1).bounces, 2);
  assert.deepEqual(b.pos, from);
  assert.equal(b.bounces, 0);
  assert.deepEqual(b.predict(10, 0), []);
  let last = 0;
  for (let i = 0; i < 1000; i++) if (b.step(1 / 60) === 'bounce') last = i;
  assert.ok(last < 350 && b.rolling);
  close(b.vel.y, 0);
});

test('Ein gültig aufgesprungener Ball bleibt nach dem Abprall an der Rückwand spielbar', async () => {
  const { Rally } = await import('../src/tennis/rally.js');
  const ball = new Ball((x, z) => (z > 12 ? { kind: 'wall', y: 3 } : court()));
  const r = Object.assign(Object.create(Rally.prototype), {
    ball,
    player: { plan: {}, side: 1, pos: new Vector3(0, 0, 12.25) },
    hitter: { side: -1 },
    sound: { play() {} },
    world: { place: {} },
    show() {},
    on: {},
    clock: 1,
    path: [],
  });
  for (const n of [0, 1]) {
    ball.launch(new Vector3(0, 1, 11.99), new Vector3(0, 0, 12));
    ball.bounces = n;
    r.stepBall(1 / 120);
    assert.ok(ball.vel.z < 0);
    assert.equal(r.incoming, n === 1);
    assert.equal(r.player.plan, null);
    assert.equal(!!r.contact(r.player), n === 1);
  }
  ball.netted = true;
  assert.equal(r.incoming, false);
});
