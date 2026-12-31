import * as THREE from 'three';
import { createThemedNet } from '../../assets/nets.js';
import { createGlow } from '../../assets/glow.js';
import { rng, clamp } from '../../core/noise.js';
import { Batch } from '../../assets/street/batch.js';
import { streetMaterials } from '../../assets/street/materials.js';
import { facade } from '../../assets/street/facade.js';
import { createCobbles } from '../../assets/street/paving.js';
import {
  Flowers,
  wallLantern,
  hangingBasket,
  windowBox,
  hangingSign,
  parasol,
  bicycle,
  planter,
} from '../../assets/street/props.js';
import { createPuddles } from '../../assets/street/puddles.js';
import { createBunting } from '../../assets/bunting.js';
import { createFestoon } from '../../assets/fairy-lights.js';
import { SIGNS, RIGHT, LEFT, UPPER, BACK } from './houses.js';

/** Die Straße läuft gerade nach hinten und biegt ab `BEND` nach links. Maße in Metern. */
const START = 38,
  BEND = -16,
  RADIUS = 45,
  KERB = 6.3,
  WALL = 9.2,
  KERB_H = 0.12,
  TERRACE = 6.5;

/** Punkt am Straßenrand: `s` Meter vom Anfang, `side` seitlicher Abstand von der Mitte (rechts positiv). */
function along(s, side) {
  const straight = START - BEND;
  if (s <= straight) return [side, START - s];
  const t = (s - straight) / (RADIUS + side);
  return [-RADIUS + Math.cos(t) * (RADIUS + side), BEND - Math.sin(t) * (RADIUS + side)];
}
/** Seitlicher Abstand eines Punkts von der Straßenmitte. */
const across = (x, z) => (z > BEND ? x : Math.hypot(x + RADIUS, z - BEND) - RADIUS);

/** Lage einer Fassade von links unten `a` nach rechts unten `b`, von der Straße aus gesehen. */
function between([ax, az], [bx, bz], y = 0) {
  const m = new THREE.Matrix4().makeRotationY(Math.atan2(-(bz - az), bx - ax));
  m.setPosition(ax, y, az);
  return [m, Math.hypot(bx - ax, bz - az)];
}

export function buildVictoriaStreet({ scene, stage, shared, atmosphere: a, sun, onUpdate }, look) {
  const dark = a.stars ? 1 : a.time === 'abend' ? 0.45 : 0,
    r = rng(8),
    mats = streetMaterials(shared, { signs: SIGNS, lit: dark }),
    flowers = new Flowers(4),
    lamps = [],
    /** Läden an der Straße: `s` und `side` wie bei `along`, dazu die Lage der Tür. */
    shops = [];
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, far: 200 });
  sun.shadow.normalBias = 0.05;
  stage.add(
    createCobbles(shared, {
      stone: look.cobbles,
      line: look.lines,
      wear: look.wear,
      kerb: KERB,
      bend: { z: BEND, radius: RADIUS },
    }),
    createThemedNet(shared, 'tartan'),
  );

  /** Baut eine Zeile Häuser und schmückt sie. */
  const row = (houses, offset, { y = 0, from = 0, decorate } = {}) => {
    let s = from;
    const b = new Batch();
    for (const h of houses) {
      const near = along(s, offset),
        far = along(s + h.w, offset),
        [m, w] = offset > 0 ? between(far, near, y) : between(near, far, y);
      b.at = m;
      const hooks = facade(b, w, h, r);
      decorate?.(b, w, h, hooks, s);
      if (hooks.door && !y) {
        const at = (u) => s + (offset > 0 ? w - u : u);
        shops.push({
          side: Math.sign(offset),
          door: at(hooks.door.x),
          window: at(hooks.window.x),
          width: hooks.window.w,
          leaf: hooks.door,
          matrix: m.clone().multiply(new THREE.Matrix4().makeTranslation(hooks.door.x, 0, 0)),
        });
      }
      s += h.w;
    }
    stage.add(b.build(mats));
  };
  let k = 0;
  const dress = (b, w, h, hooks) => {
    for (const [x, y, z, len] of hooks.boxes) {
      if (len < 3) windowBox(b, flowers, x, y, z, len);
      else flowers.row(b.at, x, y + 0.1, z, len);
    }
    for (const [x, y, z] of hooks.baskets) hangingBasket(b, flowers, x, y - 0.35, z);
    const i = k++;
    if (i % 2 === 0) lamps.push(wallLantern(b, 0.05, 3.15, 0.12));
    if (i % 3 === 1) hangingSign(b, w - 0.35, 4, h.shop.color, '#e2c36a');
  };
  const terrace = (b, w, h, hooks, s) => {
    dress(b, w, h, hooks);
    if (h.plain) return;
    const y = hooks.height + 0.14;
    b.box('flags', w + 0.6, 0.12, TERRACE + 1.4, w / 2, y - 0.02, -TERRACE / 2 - 0.4, '#8f887c');
    const g = new THREE.PlaneGeometry(w, 1.1),
      u = g.attributes.uv;
    for (let i = 0; i < 4; i++) u.setX(i, (u.getX(i) * w) / 1.05);
    b.add('rails', g, w / 2, y + 0.6, 0.2);
    for (const x of [0.03, w - 0.03]) b.box('iron', 0.07, 1.2, 0.07, x, y + 0.62, 0.2, '#1b1c1f');
    const colors = ['#e8a02c', '#1f2f55', '#efe9da', '#e8a02c'],
      n = Math.floor(w / 3.4);
    for (let i = 0; i < n; i++)
      parasol(b, ((i + 0.5) * w) / n, y, -1.7 - (i % 2) * 0.5, colors[Math.floor(s / 9) % 4], 1.4);
  };
  row(RIGHT, WALL, { decorate: terrace });
  row(LEFT, -WALL, { decorate: dress });
  row(UPPER, WALL + TERRACE, { y: 9.9 });
  {
    const b = new Batch();
    let x = 9.6;
    for (const h of BACK) {
      [b.at] = between([x, START - 0.5], [x - h.w, START - 0.5]);
      dress(b, h.w, h, facade(b, h.w, h, r));
      x -= h.w;
    }
    stage.add(b.build(mats));
  }

  // Gehwege mit Bordstein, in kurzen Stücken der Straße folgend
  const walk = new Batch(),
    LEN = START - BEND + RADIUS * 1.4;
  for (const side of [-1, 1])
    for (let s = 0; s < LEN; s += s < START - BEND - 0.1 ? 6 : 1.5) {
      const e = s + (s < START - BEND - 0.1 ? 6 : 1.5),
        top = (d0, d1, y0, y1, key, c) => {
          const q = [along(s, side * d0), along(e, side * d0), along(e, side * d1), along(s, side * d1)],
            hs = [y0, y0, y1, y1],
            g = new THREE.BufferGeometry(),
            flip = side > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
          g.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(
              q.flatMap(([x, z], i) => [x, hs[i], z]),
              3,
            ),
          );
          g.setAttribute(
            'uv',
            new THREE.Float32BufferAttribute([s, d0, e, d0, e, d1 + (y1 - y0), s, d1 + (y1 - y0)], 2),
          );
          g.setIndex(flip);
          g.computeVertexNormals();
          walk.add(key, g, 0, 0, 0, c);
        };
      top(KERB, KERB + 0.01, 0, KERB_H, 'flags', '#8c867c');
      top(KERB, KERB + 0.24, KERB_H, KERB_H, 'stone', '#b8b0a2');
      top(KERB + 0.24, WALL + 0.3, KERB_H, KERB_H, 'flags', '#9a9286');
    }
  // Kleinkram auf dem Gehweg, außerhalb der Laufwege
  walk.at = new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(8.75, KERB_H, 0);
  bicycle(walk, flowers, -7.6, 0, '#8fcabf');
  for (const x of [-15.4, 1.1, 9]) planter(walk, flowers, x, 0.1);
  walk.at = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-8.75, KERB_H, 0);
  bicycle(walk, flowers, 6, 0, '#b8402e');
  for (const x of [-1.4, 11.8, 14]) planter(walk, flowers, x, 0.1, '#4a3a2c');
  stage.add(walk.build(mats), flowers.build());

  // Wimpel oder Lichterketten quer über die Straße
  const strings = [
    [7, 8.6, 9.2, 0.9],
    [-7, 8.3, 9.3, 1.1],
    [-14.5, 8.8, 9.4, 0.9],
    [-21, 7.6, 9, 0.9],
    [-28, 8.8, 9.3, 0.8],
  ].map(([z, y0, y1, sag], i) => {
    const s = START - z,
      [x0, z0] = along(s, -WALL),
      [x1, z1] = along(s + 2.5, WALL);
    if (look.festoon) {
      const f = createFestoon({ from: [x0, y0 - 0.4, z0], to: [x1, y1 - 0.4, z1], sag: sag * 1.2 });
      stage.add(f.object);
      return f;
    }
    const b = createBunting({
      from: [x0, y0, z0],
      to: [x1, y1, z1],
      sag,
      count: 34,
      size: 0.95,
      colors: i % 2 ? [...look.bunting].reverse() : look.bunting,
      cord: '#d8d2c2',
      wind: 0.6 + a.wind,
    });
    stage.add(b.object);
    return b;
  });
  if (dark) stage.add(createGlow(lamps, { size: 2.2, strength: a.stars ? 0.7 : 0.35 }));
  if (dark > 0.3)
    for (const p of [...lamps].sort((p, q) => Math.abs(p.z + 3) - Math.abs(q.z + 3)).slice(0, a.stars ? 6 : 4)) {
      const l = new THREE.PointLight('#ffb668', a.stars ? 70 : 16, 26, 1.6);
      l.position.copy(p);
      l.position.x += p.x > 0 ? -1.2 : 1.2;
      l.position.y += 0.8;
      stage.add(l);
    }
  const puddles = look.puddles && createPuddles(shared, look.puddles, { rain: a.weather === 'regen' ? 1 : 0 });
  if (puddles) stage.add(puddles.object);
  onUpdate((dt, t) => {
    for (const b of strings) b.update(t);
    puddles?.update(dt);
  });

  return {
    /** Grenzen der Laufwege: vor dem Bordstein und ganz im Bild. */
    bounds: { x: 5.4, z: 14.4 },
    /** Gehwege für `shoppers`: Kante, Hauswand und Höhe, und die Läden daran. */
    pavement: { along, shops, kerb: KERB, wall: WALL, y: KERB_H, zero: START },
    ground: (x, z) => {
      const d = Math.abs(across(x, z));
      return d > WALL - 0.12 || z > START - 1
        ? { y: 9.9, kind: 'wall' }
        : d > KERB
          ? { y: KERB_H, kind: 'stone' }
          : { y: 0, kind: puddles?.covers(x, z) ? 'puddle' : 'stone' };
    },
    onBounce: (p, v) => puddles?.covers(p.x, p.z) && puddles.hit(p, 0.7 + v * 0.25),
    /** Wer durch eine Pfütze läuft, tritt Wasser nach vorn weg. */
    onStep:
      puddles &&
      ((p, turn) => puddles.covers(p.x, p.z) && puddles.hit(p, 0.55, [-Math.sin(turn) * 0.8, -Math.cos(turn) * 0.8])),
    /** Hält die freie Kamera in der Straße. */
    keepInside(p) {
      p.z = clamp(p.z, -58, START - 2);
      p.y = Math.min(p.y, 24);
      const d = across(p.x, p.z),
        q = clamp(d, -WALL + 1.1, WALL - 1.1);
      if (d === q) return;
      if (p.z > BEND) p.x = q;
      else {
        const k = (RADIUS + q) / (RADIUS + d);
        p.x = -RADIUS + (p.x + RADIUS) * k;
        p.z = BEND + (p.z - BEND) * k;
      }
    },
  };
}
