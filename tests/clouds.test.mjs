import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUTE } from '../src/campaign/route.js';
import { inRound, ROUNDS } from '../src/campaign/rounds.js';
import { atmosphere, TIMES, WEATHERS } from '../src/world/conditions.js';
import { createClouds } from '../src/world/clouds.js';

const skies = ROUTE.flatMap(({ location }) =>
  ROUNDS.filter((r) => !location.indoor && (r === 1 || location.second)).map((round) => {
    const L = inRound(location, round),
      a = atmosphere(L, { time: L.time, weather: L.weather });
    return { name: `${L.id}, Runde ${round}`, a, clouds: createClouds(a, a.moonDir) };
  }),
);

/** Anteil verdeckter Sonne, Wechsel und längste dunkle Zeit in den ersten drei Minuten. */
function rhythm(c) {
  let dark = 0,
    changes = 0,
    run = 0,
    longest = 0,
    first = 0,
    was = false;
  for (let t = 0; t < 180; t++) {
    const on = c.coverAfter(t) > 0.5;
    if (on) dark++;
    if (on && !first) first = t || 1;
    if (on !== was) changes++;
    run = on ? run + 1 : 0;
    longest = Math.max(longest, run);
    was = on;
  }
  return { share: dark / 180, changes, longest, first };
}

test('an jedem Ort im Freien ziehen Wolken vor die Sonne und wieder weg', () => {
  for (const { name, clouds, a } of skies) {
    if (a.shade === 0) continue;
    const r = rhythm(clouds);
    if (process.env.ZEIGEN) console.log(name, r.share.toFixed(2), r.changes, r.longest, r.first);
    assert.ok(r.share > 0.08 && r.share < 0.65, `${name}: ${r.share.toFixed(2)} der Zeit verdeckt`);
    assert.ok(r.changes >= 3, `${name}: nur ${r.changes} Wechsel`);
    assert.ok(r.longest <= 60, `${name}: ${r.longest} s am Stück verdeckt`);
    assert.ok(r.first <= 60, `${name}: die erste Wolke kommt erst nach ${r.first} s`);
  }
});

test('das Licht folgt den Wolken und wird nie ganz dunkel', () => {
  for (const { name, clouds } of skies)
    for (let t = 0; t < 60; t++) {
      clouds.update(1);
      assert.ok(clouds.light > 0.2 && clouds.light < 1.3, `${name}: ${clouds.light}`);
      assert.equal(clouds.uniforms.uDeck.value.w > 0, true);
    }
});

test('auch bei frei gewählter Tageszeit und jedem Wetter bleibt das Licht im Rahmen', () => {
  const L = ROUTE[0].location;
  for (const time of Object.keys(TIMES))
    for (const weather of Object.keys(WEATHERS)) {
      const clouds = createClouds(atmosphere(L, { time, weather }));
      for (let t = 0; t < 90; t++) {
        clouds.update(1);
        assert.ok(clouds.light > 0.25 && clouds.light < 1.3, `${time}, ${weather}: ${clouds.light}`);
      }
    }
});
