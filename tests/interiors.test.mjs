import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Batch } from '../src/assets/street/batch.js';
import { roomPane, roomBox, rooms } from '../src/assets/interiors.js';
import { outline, clad } from '../src/assets/street/facade.js';
import { shopUV } from '../src/assets/street/vitrines.js';
import { bridgeGate } from '../src/assets/bridge/gate.js';
import heidelberg from '../src/locations/heidelberg/index.js';

const seeds = (part) => new Set(part.c.filter((_, i) => i % 3 === 0));

test('Brückentor bei Nacht hat acht Turmfenster und zwei im Torhaus, ohne Brandgeräusch', () => {
  const b = new Batch();
  bridgeGate(b);
  assert.equal(heidelberg.second.look.fires, undefined);
  assert.equal(heidelberg.second.sound.beds.fire, undefined);
  const ids = new Set();
  for (const key of ['tower', 'towerLit']) {
    const part = b.parts.get(key);
    for (const id of seeds(part)) ids.add(id);
  }
  assert.equal(ids.size, 10);
});

test('Rundbogen auch nach Verschieben und Drehen mit genau einem Licht und vollständigen UVs', () => {
  const b = new Batch(),
    pane = () => roomPane(b, 'office', new THREE.ShapeGeometry(clad(outline(4, 5, 1.3, 2.4, true))), 0, 0, -0.2);
  pane();
  const q = b.parts.get('office');
  assert.equal(seeds(q).size, 1);
  for (const axis of [0, 1]) {
    const values = q.u.filter((_, j) => j % 2 === axis);
    assert.ok(Math.abs(Math.min(...values)) < 1e-6);
    assert.ok(Math.abs(1 - Math.max(...values)) < 1e-6);
  }
  b.at.makeRotationY(1.2).setPosition(91, 1, 16);
  pane();
  assert.equal(seeds(q).size, 2);
});
test('Fenster längs und quer behalten ihre Proportionen und leuchten nur auf den Glasflächen', () => {
  for (const [w, d] of [
    [1.2, 0.06],
    [0.06, 1.2],
  ]) {
    const b = new Batch();
    roomBox(b, 'glass', w, 2, d, 3, 7, -4);
    const { c, u } = b.parts.get('glass');
    assert.equal(u.filter((v, j) => j % 2 === 0 && v < 0).length, 16);
    assert.ok(Math.abs(c[1] - 0.6) < 1e-6);
    assert.equal(seeds(b.parts.get('glass')).size, 1);
  }
});
test('32 Raumvarianten ohne Überschneidungen oder freie Felder', () => {
  assert.deepEqual(
    Object.values(rooms).flatMap(([start, n]) => Array.from({ length: n }, (_, i) => start + i)),
    Array.from({ length: 32 }, (_, i) => i),
  );
});
test('Edinburgh zeigt in Fenster, Tür und Oberlicht das gleiche Sortiment', () => {
  for (const [sign, tile] of [
    [0, 3],
    [2, 0],
    [3, 2],
    [5, 4],
    [6, 1],
    [8, 6],
    [9, 7],
    [10, 5],
  ]) {
    for (const args of [[], [0.3, 0.67], [0.3, 0.67, 0.14]]) {
      const uv = shopUV(new THREE.PlaneGeometry(), sign, ...args).attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        assert.equal(Math.floor(uv.getX(i) * 4) + 4 * (1 - Math.floor(uv.getY(i) * 2)), tile);
      }
    }
  }
});
