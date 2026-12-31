import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseLevel, levelByName, thin, demote, quality, setLevel } from '../src/core/quality.js';
import * as THREE from 'three';
import { Pace } from '../src/core/pace.js';
import { showAll } from '../src/core/warm.js';

const run = (p, dt, seconds) => {
  for (let t = 0; t < seconds; t += dt) p.tick(dt);
};

test('Grafikkarten bekommen eine passende Stufe', () => {
  const cases = {
    'ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)': 'hoch',
    'ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Max, Unspecified Version)': 'maximal',
    'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)': 'niedrig',
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Direct3D11)': 'maximal',
    'Google SwiftShader': 'niedrig',
    'Intel(R) Iris(TM) Plus Graphics': 'mittel',
    'Apple GPU': null,
  };
  for (const [name, level] of Object.entries(cases)) assert.equal(levelByName(name), level, name);
  assert.equal(chooseLevel({ name: 'Apple GPU', score: 1200 }), 'hoch');
  assert.equal(chooseLevel({ name: 'Apple GPU', score: 1200 }, { phone: true }), 'mittel');
  assert.equal(chooseLevel({ name: '', score: null }), 'mittel');
});
test('Ausdünnen behält ungefähr den Anteil', () => {
  const n = thin(
    Array.from({ length: 1000 }, (_, i) => i),
    0.35,
  ).length;
  assert.ok(Math.abs(n - 350) < 15);
});
test('Flüssiges Spiel bleibt unverändert', () => {
  const p = new Pace();
  run(p, 1 / 60, 30);
  assert.equal(p.scale, 1);
  assert.equal(p.relief, 0);
});
test('Extrem langsame Bilder greifen sofort durch', () => {
  const p = new Pace();
  run(p, 0.4, 5);
  assert.ok(p.scale < 0.6, `${p.scale}`);
  assert.ok(p.relief > 0);
});
test('Mäßig langsam senkt nur die Auflösung', () => {
  const p = new Pace();
  for (let i = 0; i < 400; i++) p.tick(0.036 * p.scale ** 2 + 0.004);
  assert.ok(p.scale > 0.6 && p.scale < 1);
  assert.equal(p.relief, 0);
});
test('Ein Browser mit 30 Bildern behält das scharfe Bild', () => {
  const p = new Pace();
  run(p, 1 / 30, 20);
  assert.equal(p.scale, 1);
});
test('Reicht alles nicht, sinkt die Stufe', () => {
  let n = 0;
  const p = new Pace({ demote: () => ++n });
  run(p, 0.2, 60);
  assert.ok(n > 0);
});

test('Bei der Siegesshow beginnt das Bild in voller Schärfe, danach gilt wieder die Auflösung aus dem Spiel', () => {
  const p = new Pace();
  p.skip = 0;
  p.scale = 0.55;
  p.show(true);
  assert.equal(p.scale, 1);
  // Auch auf einem sehr langsamen Gerät bleibt sie scharf genug
  for (let i = 0; i < 900; i++) p.tick(0.09);
  assert.ok(p.scale >= 0.8, `${p.scale}`);
  p.show(false);
  assert.equal(p.scale, 0.55);
  assert.equal(p.least, 0.5);
});

/** Gerät, dessen Bild `fest` Sekunden braucht und dazu `flaeche` Sekunden bei voller Auflösung. */
const device = (p, fest, flaeche) => () => fest / (1 + p.relief * 0.3) + flaeche * p.scale ** 2;
test('Vor dem Start wird die Auflösung so gewählt, dass das Bild rechtzeitig fertig ist', () => {
  const p = new Pace({ limit: 1 / 54 });
  p.settle(device(p, 0.004, 0.006));
  assert.equal(p.scale, 1, 'schnelles Gerät: volle Schärfe');
  p.settle(device(p, 0.005, 0.016));
  assert.ok(p.scale > 0.7 && p.scale < 0.85 && p.relief === 0, `${p.scale}`);
  assert.ok(device(p, 0.005, 0.016)() < 1 / 60);
});
test('Reicht die Auflösung nicht, werden erst Schatten und Spiegelungen seltener, dann sinkt die Stufe', () => {
  let n = 0;
  const p = new Pace({ limit: 1 / 54, demote: () => ++n < 3 });
  p.settle(device(p, 0.016, 0.01));
  assert.ok(p.relief > 0 && n === 0);
  p.settle(device(p, 0.1, 0.05));
  assert.ok(n > 0);
});
test('Ein Schirm mit 60 Hertz, auf dem jedes zweite Bild ausfällt, wird nicht für einen gedrosselten Browser gehalten', () => {
  const p = new Pace({ limit: 1 / 54 });
  // Das Bild erscheint immer erst beim nächsten Takt: 28 ms Arbeit werden zu 33
  for (let i = 0; i < 1500; i++) p.tick(Math.ceil((0.028 * p.scale ** 2) / (1 / 60) - 1e-9) / 60);
  assert.ok(p.scale < 0.78, `${p.scale}`);
  assert.equal(p.limit, 1 / 54);
});
test('Ein einzelner Hänger ändert nichts', () => {
  const p = new Pace({ limit: 1 / 54 });
  for (let i = 0; i < 3000; i++) p.tick(i % 100 === 50 ? 0.4 : 1 / 60);
  assert.equal(p.scale, 1);
});
test('Was einmal zu groß war, wird im Spiel nicht immer wieder versucht', () => {
  const p = new Pace({ limit: 1 / 54 });
  let changes = 0;
  p.scale = 0.8;
  for (let i = 0; i < 12000; i++) changes += p.tick(p.scale > 0.85 ? 0.025 : 1 / 60);
  assert.ok(changes <= 3, `${changes}`);
  assert.ok(p.scale <= 0.85);
});

test('Hinter der Ladetafel ist alles einmal sichtbar, danach steht alles wie vorher', () => {
  const scene = new THREE.Scene(),
    group = new THREE.Group(),
    mesh = new THREE.Mesh(),
    many = new THREE.InstancedMesh(undefined, undefined, 5),
    off = new THREE.PointLight(),
    on = new THREE.PointLight();
  group.visible = false;
  group.add(mesh, off);
  many.count = 0;
  scene.add(group, many, on);
  let seen;
  showAll(scene, () => (seen = [group.visible, mesh.frustumCulled, many.count, off.visible, on.visible]));
  assert.deepEqual(seen, [true, false, 1, false, true]);
  assert.deepEqual(
    [group.visible, mesh.frustumCulled, many.count, off.visible, on.visible],
    [false, true, 0, true, true],
  );
});
test('Gibt die Grafikkarte auf, geht es eine Stufe tiefer weiter, auch wenn der Spieler die Stufe gewählt hat', () => {
  setLevel('maximal');
  assert.equal(demote(), false);
  assert.equal(demote(true), true);
  assert.equal(quality.level, 'hoch');
  assert.equal(quality.auto, false);
});
