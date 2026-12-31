import test from 'node:test';
import assert from 'node:assert/strict';
import { Aim, courtShot, direction } from '../src/tennis/aim.js';

/** Zielt `time` Sekunden lang. `stick(t)` ist die Stellung des Daumens; `t` < 0 ist vor dem Drücken. */
const swing = (time, stick) => {
  const input = { x: 0, y: 0 },
    aim = new Aim(input),
    dt = 1 / 120;
  for (let t = -0.1; t < time - 1e-6; t += dt) {
    Object.assign(input, stick(t));
    aim.follow(t < 0 ? null : { total: time }, dt);
  }
  return courtShot(aim);
};
const right = { x: 1, y: 0 },
  none = { x: 0, y: 0 };

test('Halten wirkt auch bei spätem Drücken deutlich, bei frühem geht es ins Aus', () => {
  for (const time of [0.2, 0.3, 0.4]) {
    const { to, wrong } = swing(time, (t) => (t < 0 ? none : right));
    assert.ok(to.x > 2.8 && !wrong, `${time} s: ${to.x}`);
  }
  assert.ok(swing(0.6, (t) => (t < 0 ? none : right)).wrong);
});

test('Länger halten geht weiter zur Seite, nicht zielen bleibt in der Mitte', () => {
  const x = [0, 0.1, 0.2, 0.3].map((held) => swing(0.35, (t) => (t < 0 || t > held ? none : right)).to.x);
  assert.equal(x[0] < 0.2, true);
  for (let i = 1; i < x.length; i++) assert.ok(x[i] > x[i - 1] + 0.3, String(x));
});

test('Gegen die Laufrichtung zielen klappt auch mit Reaktionszeit', () => {
  const { to } = swing(0.33, (t) => (t < 0.12 ? { x: -1, y: 0 } : right));
  assert.ok(to.x > 2, String(to.x));
});

test('Ein kurzer Laufrest zielt nicht mit', () => {
  const { to } = swing(0.33, (t) => (t < 0.05 ? { x: -1, y: 0 } : none));
  assert.ok(Math.abs(to.x) < 0.1, String(to.x));
});

test('Der Daumen darf schräg liegen, Tastatur bleibt gleich', () => {
  assert.deepEqual(direction(0.6, 0.12), { x: 1, y: 0 });
  assert.deepEqual(direction(0, -1), { x: 0, y: -1 });
  assert.deepEqual(direction(1, 1), { x: 1, y: 1 });
  assert.deepEqual(direction(0.1, 0.1), { x: 0, y: 0 });
});

test('Der Daumen auf dem Schlagknopf zielt allein, die Laufhand stört nicht', () => {
  const run = { x: -1, y: 0 },
    slide = { x: 1, y: 0 },
    { to } = swing(0.6, (t) => ({ ...run, slide: t > 0.1 && t < 0.4 ? slide : null }));
  assert.ok(to.x > 1.5, String(to.x));
});

test('Schon auf dem Weg zum Ball darf der Daumen auf dem Schlagknopf zielen', () => {
  const input = { x: 0, y: 0, slide: null },
    aim = new Aim(input);
  input.slide = { x: 1, y: 0 };
  for (let i = 0; i < 30; i++) aim.follow(null, 1 / 60, { type: 'drive' });
  assert.ok(aim.x > 0.3, String(aim.x));
  // Kam der Schlag nicht zustande, bleibt das Ziel kurz stehen, dann geht es zurück in die Mitte
  const { x } = aim;
  input.slide = null;
  aim.follow(null, 1 / 60, null);
  assert.equal(aim.x, x);
  for (let i = 0; i < 90; i++) aim.follow(null, 1 / 60, null);
  assert.equal(aim.x, 0);
});

test('Verrutscht der Daumen beim Antippen, zielt die Laufhand trotzdem in jede Richtung', () => {
  for (const way of [-1, 1])
    for (const roll of [0.4, 1]) {
      const { to, wrong } = swing(0.35, (t) => ({
        ...(t < 0 ? none : { x: way, y: 0 }),
        slide: t > 0.02 && t < 0.1 ? { x: -way * roll, y: 0.1 } : null,
      }));
      assert.ok(to.x * way > 2.5 && !wrong, `${way} ${roll}: ${to.x}`);
    }
});

test('Ruht der Daumen leicht verrutscht auf dem Knopf, zielt die Laufhand', () => {
  const { to } = swing(0.35, (t) => ({ ...(t < 0 ? none : { x: -1, y: 0 }), slide: { x: 0.45, y: 0 } }));
  assert.ok(to.x < -2.5, String(to.x));
});

test('Das Ziel springt nie zurück, wenn der Daumen den Schlagknopf wieder berührt', () => {
  // Aufschlag: mit der Laufhand zielen, loslassen, dann mit einem rollenden Daumen den zweiten Klick setzen
  for (const [x, y, roll] of [
    [-1, 0, 0.1],
    [1, 0, 0.3],
    [0, -1, 0.1],
    [-1, 0, 0.5],
  ])
    // prettier-ignore
    for (const still of [true, false]) {
      const input = { x: 0, y: 0, slide: null },
        aim = new Aim(input);
      let last = { x: 0, y: 0 };
      for (let t = 0; t < 1.4; t += 1 / 60) {
        const on = t > 0.2 && (still ? t < 0.6 : true);
        Object.assign(input, { x: on ? x : 0, y: on ? y : 0, slide: t > 0.8 && t < 0.8 + roll ? { x: 0.5, y: 0.2 } : null });
        aim.update(1 / 60);
        assert.ok(Math.hypot(aim.x - last.x, aim.y - last.y) < 0.06, `Sprung bei ${t.toFixed(2)}`);
        last = { x: aim.x, y: aim.y };
      }
      if (roll < 0.12) assert.ok(aim.x * x - aim.y * y > 0.35, `${x} ${y}: ${aim.x} ${aim.y}`);
    }
});

test('Schiebt erst der Daumen und dann die Laufhand, zählt beides', () => {
  const input = { x: 0, y: 0, slide: null },
    aim = new Aim(input);
  for (let t = 0; t < 1; t += 1 / 60) {
    Object.assign(input, { x: t > 0.5 ? 1 : 0, slide: t < 0.3 ? { x: 1, y: 0 } : null });
    aim.update(1 / 60);
  }
  assert.ok(aim.x > 0.7, String(aim.x));
});
