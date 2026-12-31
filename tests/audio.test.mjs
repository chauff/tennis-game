import test from 'node:test';
import assert from 'node:assert/strict';
import { BEDS, bed } from '../src/audio/beds.js';
import { CALLS, VARIANTS, call } from '../src/audio/calls.js';
import { EFFECTS } from '../src/audio/effects.js';
import { SPACES, impulse } from '../src/audio/spaces.js';
import { ROUTE } from '../src/campaign/route.js';

const sane = (d) => d.every((v) => Number.isFinite(v) && Math.abs(v) <= 1);

test('Dauergeräusche und Rufe: berechenbar, nicht übersteuert, gleich laut', () => {
  for (const name of Object.keys(BEDS)) {
    const c = bed(name);
    assert.ok(sane(c.data), name);
    assert.ok(c.rms > 0.03 && c.rms < 0.06, `${name}: ${c.rms}`);
    // Ohne Naht: Der Sprung vom Ende zum Anfang ist nicht größer als sonst zwischen zwei Werten
    const { data: d } = c;
    let most = 0;
    for (let i = 1; i < d.length; i++) most = Math.max(most, Math.abs(d[i] - d[i - 1]));
    assert.ok(Math.abs(d[0] - d.at(-1)) <= most, name);
  }
  for (const name of Object.keys(CALLS))
    for (let v = 0; v < VARIANTS; v++) {
      const c = call(name, v);
      assert.ok(sane(c.data), name);
      assert.ok(Math.abs(c.peak - 0.7) < 0.01, name);
      assert.ok(Math.abs(c.data.at(-1)) < 0.05, `${name} bricht am Ende ab`);
    }
  assert.throws(() => call('quietscheente'));
});

test('Jeder Ort klingt anders und nennt nur Geräusche, die es gibt', () => {
  const seen = new Set();
  for (const { location: L } of ROUTE.filter((s) => s.location)) {
    const s = L.sound;
    for (const n of [`bounce-${s.ground}`, `step-${s.ground}`, s.net ?? 'net']) assert.ok(EFFECTS[n], `${L.id}: ${n}`);
    if (s.space) assert.ok(SPACES[s.space], `${L.id}: ${s.space}`);
    for (const n of Object.keys(s.beds ?? {})) assert.ok(BEDS[n], `${L.id}: ${n}`);
    for (const c of s.calls ?? []) assert.ok(CALLS[c.name] && c.every.length === 2, `${L.id}: ${c.name}`);
    // Kein Ort darf dieselbe Mischung aus Untergrund, Hintergrund und Rufen haben wie ein anderer
    const mix = [s.ground, ...Object.keys(s.beds ?? {}).sort(), ...(s.calls ?? []).map((c) => c.name).sort()].join();
    assert.ok(!seen.has(mix), `${L.id}: klingt genau wie ein anderer Ort`);
    seen.add(mix);
  }
});

test('Nachhall klingt aus', () => {
  for (const [name, o] of Object.entries(SPACES))
    for (const d of impulse(o, 22050)) {
      assert.ok(d.every(Number.isFinite), name);
      assert.ok(Math.abs(d.at(-1)) < 0.01, name);
    }
});
