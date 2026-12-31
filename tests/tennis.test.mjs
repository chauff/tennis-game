import test from 'node:test';
import assert from 'node:assert/strict';
import { Score } from '../src/tennis/score.js';
import { Ball, G, bounceOf, solveShot } from '../src/tennis/ball.js';
import { SHOTS } from '../src/tennis/rally.js';
import { servePower, serveQuality } from '../src/tennis/serve.js';
import { COURT } from '../src/world/court.js';
import * as THREE from 'three';

const deck = (x, z) => (Math.abs(x) <= 6.4 && Math.abs(z) <= 16 ? { y: 0, kind: 'wood' } : { y: -0.6, kind: 'water' });

test('Vier Punkte in Folge gewinnen ein Spiel, Aufschlag wechselt', () => {
  const s = new Score(3);
  for (let i = 0; i < 3; i++) assert.equal(s.point(0), 'punkt');
  assert.deepEqual(s.labels, ['40', '0']);
  assert.equal(s.point(0), 'spiel');
  assert.deepEqual(s.games, [1, 0]);
  assert.equal(s.server, 1);
});

test('Einstand und Vorteil', () => {
  const s = new Score(1);
  for (let i = 0; i < 3; i++) {
    s.point(0);
    s.point(1);
  }
  assert.equal(s.call, 'Einstand');
  s.point(1);
  assert.deepEqual(s.labels, ['–', 'Vorteil']);
  s.point(0);
  assert.equal(s.call, 'Einstand');
  s.point(0);
  assert.equal(s.point(0), 'match');
  assert.equal(s.winner, 0);
});

test('Schläge kommen am Ziel an und gehen über das Netz', () => {
  for (const [fx, fz, tx, tz] of [
    [0, 12, 3.4, -10.5],
    [-4, 14, -3.8, -6],
    [5, 3, -3, -10],
    [2, -12, 0, 9],
    [3, 12, -3, -2.5],
  ]) {
    const b = new Ball(deck),
      from = new THREE.Vector3(fx, 1, fz),
      { vel } = solveShot(from, { x: tx, z: tz });
    b.launch(from, vel, 9.81 * 1.45);
    let e = null;
    for (let i = 0; i < 2000 && !e; i++) e = b.step(1 / 240);
    assert.equal(e, 'bounce', `von ${fx}/${fz}`);
    assert.ok(Math.hypot(b.pos.x - tx, b.pos.z - tz) < 0.25, `Ziel verfehlt: ${b.pos.x}, ${b.pos.z}`);
  }
});

test('Ein Ball neben dem Ponton landet im Wasser', () => {
  const b = new Ball(deck);
  b.launch(new THREE.Vector3(6, 1, -8), new THREE.Vector3(6, 0, 0));
  let e = null;
  for (let i = 0; i < 2000 && !e; i++) e = b.step(1 / 240);
  assert.equal(e, 'water');
  assert.equal(b.live, false);
});

test('Ein flacher Ball bleibt im Netz hängen', () => {
  const b = new Ball(deck);
  b.launch(new THREE.Vector3(0, 0.5, 5), new THREE.Vector3(0, 0, -20));
  let e = null;
  for (let i = 0; i < 400 && !e; i++) e = b.step(1 / 240);
  assert.equal(e, 'net');
  assert.ok(b.pos.z > 0);
  assert.ok(COURT.netCenter > b.pos.y);
});

test('Im Sand springt der Ball flacher und langsamer ab als auf festem Boden', () => {
  const run = (kind) => {
    const b = new Ball(() => ({ y: 0, kind }));
    b.launch(new THREE.Vector3(0, 1, 5), new THREE.Vector3(0, 2, 12));
    let e = null;
    while (e !== 'bounce') e = b.step(1 / 240);
    return b.vel;
  };
  const hard = run('wood'),
    sand = run('sand');
  assert.ok(sand.y > 0 && sand.y < hard.y * 0.7);
  assert.ok(sand.z < hard.z * 0.8);
});

test('Pflastersteine lenken den Ball ab, und die Vorhersage stimmt mit dem Flug überein', async () => {
  const { StoneField } = await import('../src/assets/ruins/stones.js'),
    field = new StoneField(),
    ground = () => ({ y: 0, kind: 'stone', slope: (x, z) => field.slope(x, z) }),
    drift = [];
  for (let i = 0; i < 400; i++) {
    const b = new Ball(ground),
      from = { x: 0.3, y: 1, z: -11 },
      { vel } = solveShot(from, { x: -3 + i * 0.015, z: 8 }, { speed: 18 });
    b.launch(new THREE.Vector3(from.x, from.y, from.z), vel, G * 1.45, 0.8);
    const path = b.predict(3),
      hit = path.find((p) => p.bounces === 1),
      before = vel.x / vel.z;
    let t = 0;
    while (t < hit.t + 0.4) {
      b.step(1 / 240);
      t += 1 / 240;
    }
    const p = path.reduce((q, e) => (Math.abs(e.t - t) < Math.abs(q.t - t) ? e : q));
    assert.ok(Math.hypot(p.x - b.pos.x, p.z - b.pos.z) < 0.35, `Abweichung ${i}`);
    drift.push(b.vel.x / b.vel.z - before);
  }
  const mean = drift.reduce((a, b) => a + Math.abs(b), 0) / drift.length;
  assert.ok(mean > 0.04 && Math.max(...drift) > 0.08 && Math.min(...drift) < -0.08, `Ablenkung ${mean}`);
});

const hall = (x, z) => (z < -17.4 ? { y: 9, kind: 'wall' } : { y: 0, kind: 'wood' });

test('Ein zu langer Ball prallt an der Wand ab und kommt nicht ins Feld zurück', () => {
  for (const [y, vy, vz] of [
    [1, 8, -25],
    [2.5, 6, -32],
    [1, 9, -22],
  ]) {
    const b = new Ball(hall);
    b.launch(new THREE.Vector3(0, y, 11), new THREE.Vector3(0, vy, vz), 14);
    assert.ok(!b.predict(4).some((p) => p.bounces), 'die Flugbahn endet an der Wand');
    const seen = [];
    for (let i = 0; i < 240 * 4; i++) {
      const e = b.step(1 / 240);
      if (e) seen.push(e);
      if (seen.includes('wall')) assert.ok(b.pos.z < -COURT.halfLength - 1, `wieder im Feld: ${b.pos.z}`);
    }
    assert.equal(seen[0], 'wall');
  }
});

test('Nach dem Aufkommen bleibt der Ball an der Wand noch im Spiel', () => {
  const b = new Ball(hall);
  b.launch(new THREE.Vector3(0, 1, 5), new THREE.Vector3(0, 3, -22));
  const path = b.predict(3);
  assert.ok(path.some((p) => p.bounces === 1 && p.z < -17));
  assert.ok(path.some((p) => p.bounces === 2));
});

test('Aufschlag: Der Balken füllt sich von selbst, voll gibt den besten Schlag, danach fällt er wieder', () => {
  const full = 1.17,
    q = (t) => serveQuality(servePower(t, full));
  assert.equal(servePower(0, full), 0);
  assert.equal(servePower(full, full), 1);
  assert.equal(q(full), 1);
  for (let t = 0.05; t < full; t += 0.05) assert.ok(q(t) >= q(t - 0.05), `wird bis zum vollen Balken besser (${t})`);
  // Ein Zehntel zu früh ist noch perfekt, eine halbe Sekunde zu früh ist schwach
  assert.ok(q(full - 0.1) > 0.85);
  assert.ok(q(full - 0.5) < 0.45);
  assert.ok(q(full + 0.3) < 0.4);
  assert.equal(servePower(full + 2, full), 0);
});

test('Mit kleinem `hop` bleibt der Ball nach dem Aufprall flach, die Vorhersage weiß davon', () => {
  const peak = (hop) => {
    const b = new Ball(() => ({ y: 0, kind: 'parquet' }));
    b.launch(new THREE.Vector3(0, 1, -11), new THREE.Vector3(0, 7, 15), G, 0.8, hop);
    return Math.max(...b.predict(3).map((p) => (p.bounces === 1 ? p.y : 0)));
  };
  assert.ok(peak(0.6) < peak(1) * 0.45);
});

test('Der Slice bleibt auf jedem Boden niedrig, aber hoch genug zum Zurückschlagen', () => {
  const s = SHOTS.slice,
    peak = (kind, low) => {
      const b = new Ball(() => ({ y: 0, kind })),
        from = new THREE.Vector3(1, 0.8, 11),
        { vel } = solveShot(from, { x: -2, z: -s.depth[1] }, { speed: s.speed, g: G * s.g, clearance: 0.3 });
      b.launch(from, vel, G * s.g, s.grip, low ? Math.min(1, s.low / bounceOf(kind)) : 1);
      const path = b.predict(3);
      assert.ok(Math.abs(path.find((p) => p.bounces).z + s.depth[1]) < 0.4);
      return Math.max(...path.filter((p) => p.bounces === 1).map((p) => p.y));
    };
  for (const kind of ['wood', 'clay', 'grass', 'sand']) {
    const y = peak(kind, true);
    assert.ok(y > 0.24 && y < 0.55, `${kind}: ${y.toFixed(2)} m`);
    if (kind !== 'sand') assert.ok(y < peak(kind, false) * 0.6);
  }
});

test('Nach einem Aufschlagfehler klatscht niemand, nach einem Punkt schon', async () => {
  const { Match } = await import('../src/tennis/match.js');
  let claps = 0;
  const player = { fig: { feel() {} }, side: 1 },
    opponent = { fig: { feel() {} }, side: -1 },
    m = Object.assign(Object.create(Match.prototype), {
      world: { place: { cheer: () => claps++ } },
      rally: { player, opponent, endRally() {}, other: (a) => (a === player ? opponent : player) },
      ui: { call() {}, point() {} },
      sound: { play() {} },
      score: { point: () => 'punkt', labels: [], games: [] },
      names: ['Du', 'Gegner'],
      stats: { rally: 0, serve: 0, aces: 0 },
      rallyLen: 1,
      fault: 0,
      server: player,
      showScore() {},
    });
  m.badServe('Aus');
  assert.equal(claps, 0, 'erster Fehler');
  m.badServe('Netz');
  assert.equal(claps, 0, 'Doppelfehler');
  m.award(player, null);
  assert.equal(claps, 1);
});
