import * as THREE from 'three';
import { V, loft } from '../animal.js';
import { createBulbs } from '../fairy-lights.js';
import { sometimes } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';
import { createReindeer } from '../reindeer.js';
import { Batch } from '../street/batch.js';

const SANTA = {
    top: '#b01f28',
    coat: '#b01f28',
    pants: '#8c1820',
    shoes: '#17120f',
    hair: '#f1efe9',
    beard: true,
    beanie: '#b01f28',
    band: '#f4f2ec',
    scarf: '#f4f2ec',
    gloves: '#f4f2ec',
  },
  /** Abstand der Rentiere und des Schlittens in Metern. */
  GAP = 2.3;

/** Roter Schlitten mit goldenen Kufen, vorn bei -z, dahinter der Sack mit Geschenken. */
function sleigh() {
  const b = new Batch(),
    red = '#a3202a',
    gold = '#d9a53c';
  // Wanne: geschwungene Seitenwand
  const s = new THREE.Shape();
  s.moveTo(-1.05, 0.95);
  s.bezierCurveTo(-1.25, 0.75, -1.05, 0.42, -0.7, 0.34);
  s.lineTo(0.75, 0.34);
  s.bezierCurveTo(1.05, 0.4, 1.1, 0.8, 1.22, 1.28);
  s.bezierCurveTo(0.95, 1.2, 0.85, 1.0, 0.45, 0.86);
  s.bezierCurveTo(0, 0.74, -0.5, 0.74, -1.05, 0.95);
  for (const x of [-0.46, 0.42])
    b.add('m', new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }).rotateY(-Math.PI / 2), x + 0.04, 0, 0, red); // prettier-ignore
  b.box('m', 0.88, 0.05, 1.5, 0, 0.37, 0.02, '#6a141c');
  b.box('m', 0.88, 0.6, 0.05, 0, 0.66, -0.92, red, { rx: 0.35 });
  b.box('m', 0.88, 0.85, 0.05, 0, 0.8, 1.02, red, { rx: 0.22 });
  b.box('m', 0.84, 0.08, 0.42, 0, 0.62, 0.2, '#4a1016');
  for (const x of [-0.42, 0.42]) {
    const run = new THREE.CatmullRomCurve3([
      V(x, 0.62, -1.5),
      V(x, 0.34, -1.62),
      V(x, 0.1, -1.35),
      V(x, 0.04, -0.8),
      V(x, 0.04, 1.2),
    ]);
    b.add('gold', new THREE.TubeGeometry(run, 24, 0.028, 7), 0, 0, 0, gold);
    for (const z of [-0.6, 0.1, 0.8]) b.box('gold', 0.03, 0.32, 0.03, x, 0.2, z, gold);
  }
  // Sack und Pakete
  b.add('m', loft([[-0.32, 0, 0, 0], [-0.28, 0, 0.3, 0.3], [0, 0, 0.38, 0.36], [0.3, 0, 0.24, 0.22], [0.42, 0, 0.08, 0.08], [0.52, 0, 0.14, 0.14], [0.54, 0, 0, 0]], 16).rotateX(-Math.PI / 2), 0, 0.72, 0.72, '#7a5a38'); // prettier-ignore
  [
    ['#2f6a4a', 0.28, 1.05, 0.62, 0.3],
    ['#e9dcc0', -0.26, 1.12, 0.78, -0.4],
    ['#2f4f8c', 0.05, 1.2, 0.95, 0.8],
  ].forEach(([c, x, y, z, ry]) => {
    b.box('m', 0.26, 0.2, 0.22, x, y, z, c, { ry });
    b.box('gold', 0.27, 0.21, 0.04, x, y, z, gold, { ry });
  });
  return b.build({
    m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: '#ff9a50', emissiveIntensity: 0.06 }), // prettier-ignore
    gold: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.7, emissive: '#ff9a30', emissiveIntensity: 0.15 }), // prettier-ignore
  });
}

/**
 * Der Weihnachtsmann fliegt mit seinen Rentieren über den Markt, wie jedes Jahr vor dem Hamburger Rathaus.
 *   path: Flugbahn als [[x, y, z], …], beginnt und endet am besten hinter Dächern, deer: Rentiere, speed: Meter pro Sekunde, every / first: Pausen in Sekunden
 */
export function createFlyingSanta(
  { path, deer = 3, speed = 3.2, every = [24, 45], first = [2, 5] },
  { shared, sound },
) {
  const object = new THREE.Group(),
    train = new THREE.Group(),
    curve = new THREE.CatmullRomCurve3(path.map((q) => V(...q))),
    length = curve.getLength(),
    p = V(),
    q = V(),
    limbs = createLimbs([SANTA]),
    santa = createPerson(SANTA, 0, limbs, peopleFabric(), 1.08),
    sled = sleigh(),
    herd = Array.from({ length: deer }, (_, i) => ({ ...createReindeer(shared, { seed: i + 3 }), back: i * GAP })),
    trip = sometimes(every, first),
    // Lämpchen an Schlitten und Leine
    bulbs = createBulbs(
      [
        ...Array.from({ length: 9 }, (_, i) => [0.5, 0.92 + Math.abs(i / 4 - 1) ** 2 * 0.2, -1 + i * 0.25]),
        ...Array.from({ length: 9 }, (_, i) => [-0.5, 0.92 + Math.abs(i / 4 - 1) ** 2 * 0.2, -1 + i * 0.25]),
        ...Array.from({ length: deer * 4 }, (_, i) => [0, 1.25 + 0.05 * Math.sin(i * 1.57), -1.7 - i * 0.55]),
      ],
      { colors: ['#ffd58a'], size: 0.032, glow: 0.4, strength: 0.5 },
    ),
    hand = V(),
    pole = V(),
    foot = V();
  // Unter dem Schlitten hängt kein Bodenschatten
  for (const o of [santa.object, ...herd.map((h) => h.object)])
    o.children.forEach((c) => c.material?.polygonOffset && (c.visible = false));
  train.add(sled, limbs.object, santa.object, bulbs.object, ...herd.map((h) => h.object));
  herd.forEach((h) => {
    h.object.scale.setScalar(0.92);
    h.object.position.set(0, 0.06, -2.6 - h.back);
  });
  object.add(train);
  train.visible = false;
  let s = -1,
    bell = 0;
  return {
    object,
    update(dt, time) {
      if (s < 0) {
        if (!trip.tick(dt)) return;
        s = 0;
        bell = 0;
        train.visible = true;
      }
      s += speed * dt;
      const t = s / length;
      if (t > 1) {
        s = -1;
        train.visible = false;
        trip.rest();
        return;
      }
      curve.getPointAt(t, train.position);
      curve.getPointAt(Math.min(1, t + 0.02), q);
      curve.getPointAt(Math.max(0, t - 0.02), p);
      train.rotation.set(Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z)), Math.atan2(p.x - q.x, p.z - q.z), 0.03 * Math.sin(time * 1.4), 'YXZ'); // prettier-ignore
      herd.forEach((h, i) => {
        h.pose({ phase: time * 0.85 + i * 0.3, move: 1, time });
        h.object.position.y = 0.06 + 0.07 * Math.sin(time * 5.3 + i * 1.9);
      });
      // Santa sitzt, eine Hand an der Leine, mit der anderen winkt er
      santa.object.position.set(0, 0, 0.12);
      santa.trunk.position.set(0, 0.72, 0);
      santa.trunk.rotation.set(-0.02, 0, 0.05 * Math.sin(time * 2.2));
      santa.head.rotation.set(0.1, 0.5 * Math.sin(time * 0.7), 0);
      santa.ready();
      for (const k of [0, 1]) santa.leg(k, foot.set(k ? 0.14 : -0.14, 0.5, -0.62), pole.set(0, 1, -0.4));
      santa.arm(0, hand.set(-0.16, 1.0, -0.46), pole.set(-0.6, -0.8, 0.2));
      santa.arm(1, hand.set(0.46 + 0.1 * Math.sin(time * 6), 1.62, -0.12), pole.set(0.8, -0.5, 0.2));
      limbs.flush();
      bulbs.update(time);
      bell -= dt;
      if (bell < 0) {
        bell = 2.4;
        sound?.call('jingle', { at: train.position, level: 0.2 });
      }
    },
  };
}
