import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import Gemaelde from '../src/minigames/gemaelde.js';
import Farbfelder from '../src/minigames/farbfelder.js';
import { Drill } from '../src/minigames/drill.js';

test('Paris meldet das Ergebnis genau einmal, auch wenn erst ein Teil des Bilds gemalt wurde', () => {
  for (const left of [0, 4, 9]) {
    const results = [];
    const game = Object.assign(Object.create(Gemaelde.prototype), {
      options: { goal: 9 },
      picture: { left },
      finished: 0.01,
      won: left === 0,
      ui: { end: (...args) => results.push(args) },
      view: { update() {} },
    });
    for (let i = 0; i < 5; i++) game.close(1 / 30);
    assert.deepEqual(results, [[left === 0, `${9 - left} von 9 Feldern`]]);
    assert.equal(game.done, 9 - left);
  }
});

test('Beim Schlusssignal fliegt der letzte Ball aus, Hölzer dürfen noch umfallen', () => {
  let end = 0;
  const g = {
    started: true,
    time: 0.001,
    show() {},
    rally: { endRally() {} },
    finish() {
      end++;
    },
    flying: [{}],
  };
  const tick = () => Drill.prototype.tick.call(g, 1 / 30);
  tick();
  assert.equal(g.time, 0);
  assert.equal(end, 0);
  g.flying = [];
  g.settling = true;
  tick();
  assert.equal(end, 0);
  g.settling = false;
  tick();
  assert.equal(end, 1);
});

test('Nur ein gültiger Bodenkontakt zählt als Treffer, und zwar an der exakten Stelle', () => {
  for (const event of ['wall', 'net', 'bounce', 'abgelenkt', 'verpasst']) {
    const b = {
      pos: new Vector3(3, 0, -6),
      vel: new Vector3(),
      impact: new Vector3(2, 0, -6),
      live: true,
      step: () => (['wall', 'net'].includes(event) ? event : 'bounce'),
    };
    const f = {
      ball: b,
      age: 0,
      missed: event === 'verpasst',
      mesh: { scale: new Vector3(), position: new Vector3(), children: [] },
    };
    const hits = [];
    const g = {
      flying: [f],
      sound: { play() {} },
      rally: {},
      world: { place: {} },
      block: () => event === 'abgelenkt',
      landed: (_, hit) => hits.push(hit.x),
      fly() {},
      fadeAt: 0.3,
    };
    Drill.prototype.updateFlying.call(g, 1 / 240);
    assert.deepEqual(hits, event === 'bounce' ? [2] : []);
  }
});

test('Sevilla zählt nie ein Feld, das erst während des Flugs erscheint', () => {
  const tile = { x: 1, z: -4, size: 2, left: 1 };
  let score = 0;
  const g = {
    tile,
    bursts: { at() {} },
    score() {
      score++;
    },
  };
  const f = { ball: {} };
  Farbfelder.prototype.landed.call(g, { ...f, tile: { ...tile } }, tile);
  assert.equal(score, 0);
  Farbfelder.prototype.landed.call(g, { ...f, tile }, tile);
  assert.equal(score, 1);
});

test('Nur ein vorzeitiges Ziel im Zeitspiel liefert eine Bestzeit', () => {
  for (const [id, won, expected] of [
    ['dosen', true, 15],
    ['memory', true, 15],
    ['zugeschneit', true, undefined],
    ['dosen', false, undefined],
  ]) {
    const g = {
      started: true,
      options: { id, seconds: 50 },
      time: 35,
      ui: { call() {} },
      sound: { play() {} },
      rally: { player: { fig: { feel() {} } } },
    };
    Drill.prototype.finish.call(g, won);
    assert.equal(g.record, expected);
  }
});

test('Auch beim Einsinken in eine Schneebank zerplatzt der Schneeball genau einmal', async () => {
  const { default: Schneemann } = await import('../src/minigames/schneemann.js');
  let bursts = 0;
  const game = Object.assign(Object.create(Schneemann.prototype), {
    bursts: { at: () => bursts++ },
    sound: { play() {} },
  });
  const f = { ball: { live: false, pos: new Vector3() } };
  game.stopped(f);
  game.stopped(f);
  assert.equal(bursts, 1);
});

test('Burgenschlacht zählt den letzten Ballwechsel samt einstürzender Burg und spielt nur bei Gleichstand weiter', async () => {
  const { default: Burgen } = await import('../src/minigames/burgen.js');
  const results = [];
  let feeds = 0,
    score = [3, 5];
  const game = Object.assign(Object.create(Burgen.prototype), {
    time: 0.01,
    live: true,
    wait: 0,
    show() {},
    ui: { hint() {} },
    rally: {
      ball: { live: true },
      feed() {
        feeds++;
      },
      opponent: {},
    },
    score: () => score,
    finish: (won) => results.push(won),
  });
  game.tick(1 / 30);
  assert.equal(game.time, 0);
  game.live = false;
  game.fallen = {};
  game.tick(1 / 30);
  assert.deepEqual(results, []);
  assert.equal(feeds, 0);
  score = [5, 5];
  game.fallen = null;
  game.tick(1 / 30);
  assert.equal(feeds, 1);
  score = [6, 5];
  game.tick(1 / 30);
  assert.deepEqual(results, [true]);
  assert.equal(feeds, 1);
});
