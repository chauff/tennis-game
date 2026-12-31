import * as THREE from 'three';
import { clamp, damp, lerp, rng, smoothstep } from '../core/noise.js';
import { V } from './animal.js';
import { createGlow } from './glow.js';
import { between, sometimes } from './helpers.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { createReindeer } from './reindeer.js';
import { Batch } from './street/batch.js';

const BOY = {
    coat: '#e8432a',
    top: '#e8432a',
    pants: '#2a3752',
    shoes: '#4a3526',
    beanie: '#fdf3dc',
    band: '#2f6fa3',
    scarf: '#2f6fa3',
    hair: '#c99a55',
    skin: '#efc9ae',
  },
  FUR = ['#6f6255', '#82766a', '#5c5047'],
  /** Größe des Jungen, 1 = erwachsen, sein Tempo in Metern pro Sekunde und die Länge eines Doppelschritts. */
  SIZE = 0.74,
  SPEED = 1.15,
  STRIDE = 1.02,
  /** Krippe: Länge, Breite, Höhe des Rands. */
  CRIB = { l: 2.7, w: 0.86, h: 0.6 },
  /** Pfosten und Laterne an der Krippe, [x, y, z] von ihrer Mitte aus. */
  POST = [0.72, 1.05, -0.62],
  LAMP = [0.72, 1.8, -0.28],
  /** Ein Tier füttern, jeweils Ende des Abschnitts in Sekunden: hinhalten, abbeißen, weiter kauen. */
  OFFER = 1,
  EATEN = 3.6,
  SERVED = 4.4;

/** Hölzerne Futterkrippe voller Heu. Lose Halme hängen über den Rand und liegen ringsum im Schnee. */
function createCrib() {
  const b = new Batch(),
    r = rng(8),
    { l, w, h } = CRIB,
    wood = ['#7a5a3c', '#6b4d33', '#866544'];
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++)
      b.box('wood', l, 0.17, 0.035, 0, h - 0.1 - k * 0.2, s * (w / 2 - 0.02 - k * 0.09), wood[k], { rx: s * 0.42 });
    b.box('wood', 0.035, 0.36, w - 0.16, s * (l / 2 - 0.06), h - 0.2, 0, wood[2]);
    // Gekreuzte Beine an beiden Enden
    for (const q of [-1, 1]) b.box('wood', 0.07, 1.02, 0.07, s * (l / 2 - 0.16), 0.42, 0, wood[1], { rx: q * 0.62 });
  }
  b.box('wood', l - 0.3, 0.05, 0.3, 0, 0.17, 0, wood[1]);
  // Laterne an einem Pfosten hinter der Krippe
  b.box('wood', 0.09, 2.1, 0.09, ...POST, wood[0]);
  b.box('wood', 0.07, 0.07, 0.42, POST[0], 2.02, POST[2] + 0.18, wood[1]);
  b.add('iron', new THREE.CylinderGeometry(0.085, 0.095, 0.04, 14), LAMP[0], LAMP[1] - 0.14, LAMP[2], '#2b2d2c');
  b.add('iron', new THREE.ConeGeometry(0.105, 0.09, 14), LAMP[0], LAMP[1] + 0.15, LAMP[2], '#2b2d2c');
  b.add('lit', new THREE.CylinderGeometry(0.06, 0.06, 0.22, 12), ...LAMP);

  const pile = new THREE.SphereGeometry(1, 40, 14, 0, 7, 0, 1.6),
    p = pile.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      n = 1 + 0.16 * Math.sin(x * 9 + z * 5) * Math.sin(z * 11 + 1) + 0.08 * Math.sin(x * 23 + z * 17);
    p.setXYZ(i, x * (l / 2 - 0.08), h - 0.1 + y * 0.34 * n, z * (w / 2 - 0.05));
  }
  pile.computeVertexNormals();
  b.add('hay', pile, 0, 0, 0, '#b8923f');

  // Halme: auf dem Haufen, über dem Rand und am Boden
  const straw = new THREE.CylinderGeometry(0.006, 0.006, 1, 3),
    tones = ['#e2c46c', '#c9a44a', '#a9873a', '#d8bd7a'];
  for (let i = 0; i < 620; i++) {
    const down = i > 440,
      a = r() * 6.283,
      q = down ? 0.75 + r() ** 1.5 * 0.75 : Math.sqrt(r()),
      x = Math.cos(a) * q * (l / 2) * (down ? 1 : 0.98),
      z = Math.sin(a) * q * (down ? 1.05 : w / 2),
      y = down ? 0.05 : h - 0.1 + 0.36 * Math.sqrt(Math.max(0, 1 - q * q)) + 0.02,
      size = 0.16 + r() * 0.24;
    b.add('hay', straw.clone().scale(1, size, 1), x, y, z, tones[(r() * 4) | 0], {
      rx: 1.571 + (r() - 0.5) * (down ? 0.35 : 1.3),
      rz: r() * 6.283,
    });
  }
  const crib = b.build({
    iron: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
    lit: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc46a').multiplyScalar(2.4) }),
    wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    // leuchtet ein wenig, damit man das Heu nachts erkennt
    hay: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      emissive: '#7a5a1e',
      emissiveIntensity: 0.75,
      side: THREE.DoubleSide,
    }),
  });
  crib.add(createGlow([LAMP], { color: '#ffb066', size: 3.6, strength: 0.7 }));
  return crib;
}

/** Eine Möhre mit Grün, die Spitze zeigt nach -y. */
function carrot(b, x, y, z, turn = {}) {
  const o = b.at.clone();
  b.at.multiply(
    new THREE.Matrix4().compose(
      V(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(turn.rx ?? 0, 0, turn.rz ?? 0)),
      V(1, 1, 1),
    ),
  );
  b.add('m', new THREE.ConeGeometry(0.03, 0.24, 10).rotateX(Math.PI), 0, 0, 0, '#ff7a1a');
  for (const k of [-1, 0, 1])
    b.add('m', new THREE.ConeGeometry(0.009, 0.13, 5), k * 0.014, 0.17, 0, '#4f9a3a', { rz: -k * 0.3 });
  b.at.copy(o);
}
const paint = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });

/** Blecheimer: `full` ist der Griff voller Möhren, der verschwindet, wenn alle verfüttert sind. */
function createBucket() {
  const g = new THREE.Group(),
    b = new Batch(),
    c = new Batch(),
    m = paint();
  b.add('m', new THREE.CylinderGeometry(0.135, 0.1, 0.23, 20, 1, true), 0, -0.3, 0, '#8fb0c4');
  b.add('m', new THREE.CircleGeometry(0.1, 20).rotateX(-Math.PI / 2), 0, -0.41, 0, '#5d7686');
  b.add('m', new THREE.TorusGeometry(0.135, 0.01, 6, 20).rotateX(Math.PI / 2), 0, -0.185, 0, '#c9d8e2');
  b.add('m', new THREE.TorusGeometry(0.135, 0.006, 5, 16, Math.PI).scale(1, 1.36, 1), 0, -0.185, 0, '#c9d8e2');
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785;
    carrot(c, Math.cos(a) * 0.065, -0.19 + (i % 3) * 0.02, Math.sin(a) * 0.065, {
      rx: Math.sin(a) * 0.45,
      rz: -Math.cos(a) * 0.45,
    });
  }
  const full = c.build({ m });
  g.add(b.build({ m }), full);
  return { object: g, full };
}

/**
 * Rentiere fressen Heu aus einer Krippe: Kopf ins Heu, zupfen, aufschauen und kauen. Ab und zu bringt ein Junge einen Eimer Möhren aus dem Haus,
 * dann heben alle den Kopf, jedes Tier bekommt eine Möhre aus der Hand, und er geht wieder hinein.
 *   at: [x, z] Mitte der Krippe, every: Pause zwischen zwei Besuchen in Sekunden, first: Wartezeit bis zum ersten, size: Größe der Tiere
 * Der Ort liefert `place.porch` (Weg aus dem Haus als Liste [x, z], beginnt drinnen) und `place.footing(x, z)` (Höhe zum Gehen).
 */
export function createReindeerFeeding(
  { at: [X, Z], every = [30, 55], first = [6, 10], size = 1.2 },
  { shared, place },
) {
  const object = new THREE.Group(),
    crib = createCrib(),
    wisp = new Batch(),
    r = rng(5);
  crib.position.set(X, place.footing(X, Z) - 0.05, Z);
  for (let i = 0; i < 16; i++)
    wisp.add(
      'm',
      new THREE.CylinderGeometry(0.004, 0.004, 0.2, 3),
      (r() - 0.5) * 0.07,
      -0.02,
      (r() - 0.5) * 0.05,
      '#e0c06a',
      {
        rz: 1.57 + (r() - 0.5) * 1.6,
        ry: (r() - 0.5) * 1.2,
      },
    );
  const tuft = wisp.build({ m: paint() });
  object.add(crib);

  // Je ein Tier an beiden Enden, eins dahinter. `front` ist die Richtung zur Krippe.
  const herd = [
    { x: X + CRIB.l / 2 + 1.28, z: Z - 0.1, yaw: Math.PI / 2 - 0.1, stop: X + 0.95, antler: 0.9, k: 0.96 },
    { x: X + 0.12, z: Z - 1.62, yaw: Math.PI + 0.12, stop: X + 0.02, antler: 0.72, k: 0.88 },
    { x: X - CRIB.l / 2 - 1.4, z: Z + 0.05, yaw: -Math.PI / 2 + 0.06, stop: X - 0.95, antler: 1, k: 1 },
  ].map((d, i) => {
    const deer = createReindeer(shared, { seed: i * 7 + 3, fur: FUR[i], antler: d.antler }),
      hay = tuft.clone(),
      o = deer.object;
    hay.position.set(0, -0.075, -0.36);
    deer.head.add(hay);
    o.scale.setScalar(size * d.k);
    o.position.set(d.x, place.footing(d.x, d.z) - 0.03, d.z);
    o.rotation.y = d.yaw;
    object.add(o);
    return { ...d, deer, hay, up: false, left: 2 + i * 2.3, down: 0.52, turn: 0, chew: 0 };
  });

  const limbs = createLimbs([BOY]),
    p = createPerson(BOY, 0, limbs, peopleFabric(), SIZE),
    bucket = createBucket(),
    treatBatch = new Batch(),
    clock = sometimes(every, first);
  carrot(treatBatch, 0, 0, 0);
  const treat = treatBatch.build({ m: paint() });
  object.add(limbs.object, p.object, bucket.object, treat);

  // Weg: aus dem Haus, vor der Krippe entlang, an jedem Tier halten, denselben Weg zurück
  const reach = Z + CRIB.w / 2 + 0.42,
    porch = place.porch.map(([x, z]) => ({ x, z })),
    corner = { x: X + CRIB.l / 2 + 2.6, z: Z + 1.5 },
    path = [
      ...porch.slice(1),
      corner,
      ...herd.map((d, i) => ({ x: d.stop, z: reach, feed: i })),
      { x: X + 0.4, z: Z + 2 },
      corner,
      ...porch.slice().reverse(),
    ],
    at = { ...porch[0] };
  let step = -1,
    serve = 0,
    speed = 0,
    phase = 0,
    turn = 0,
    height = 0,
    give = 0;
  const hand = V(),
    pole = V(),
    goal = V(),
    muzzle = V();

  const show = (on) => {
    limbs.object.visible = p.object.visible = bucket.object.visible = on;
    treat.visible = false;
  };
  function advance(dt) {
    const s = path[step];
    if (serve > 0 || (s.feed !== undefined && Math.hypot(s.x - at.x, s.z - at.z) < 0.05)) {
      serve += dt;
      if (serve > SERVED) {
        serve = 0;
        if (s.feed === herd.length - 1) bucket.full.visible = false;
        step++;
      }
      return 0;
    }
    const dx = s.x - at.x,
      dz = s.z - at.z,
      d = Math.hypot(dx, dz);
    if (d < (s.feed === undefined ? 0.25 : 0.05)) {
      if (++step >= path.length) {
        step = -1;
        clock.rest();
        show(false);
      }
      return SPEED;
    }
    at.x += (dx / d) * Math.min(d, speed * dt);
    at.z += (dz / d) * Math.min(d, speed * dt);
    turnTo(Math.atan2(-dx, -dz), dt);
    return s.feed === undefined ? SPEED : Math.min(SPEED, 0.2 + d * 1.6);
  }
  const turnTo = (to, dt) => {
    turn += Math.atan2(Math.sin(to - turn), Math.cos(to - turn)) * (1 - Math.exp(-5 * dt));
  };

  function boy(dt, time) {
    if (step < 0) {
      if (!clock.tick(dt)) return;
      step = 0;
      Object.assign(at, porch[0]);
      height = place.footing(at.x, at.z);
      turn = Math.atan2(-(porch[1].x - at.x), -(porch[1].z - at.z));
      bucket.full.visible = true;
      show(true);
    }
    speed = damp(speed, advance(dt), 6, dt);
    if (step < 0) return;
    const eater = serve > 0 ? herd[path[step].feed] : null,
      go = clamp(speed / SPEED);
    height = damp(height, place.footing(at.x, at.z), 9, dt);
    if (eater) turnTo(0, dt);
    give = damp(give, serve > 0.2 && serve < EATEN + 0.2 ? 1 : 0, 5, dt);
    phase += (speed * dt) / STRIDE;
    p.object.position.set(at.x, height, at.z);
    p.object.rotation.y = turn;
    const swing = p.walk(phase, go);
    p.head.rotation.set(0.04 - 0.1 * give, 0.18 * Math.sin(time * 0.7) * (1 - give), 0);
    // Links trägt er den Eimer, rechts hält er die Möhre hin
    p.hanging(0, swing[0] * 0.35, hand, go);
    hand.x -= 0.05;
    p.arm(0, hand, pole.set(-0.8, 0, 1));
    bucket.object.position.copy(hand).applyMatrix4(p.object.matrix);
    bucket.object.rotation.set(0.07 * Math.sin(phase * 12.57) * go, turn, 0);
    p.hanging(1, swing[1], hand, go);
    hand.lerp(goal.set(0.07, p.trunk.position.y + 0.33, -0.52), give);
    p.arm(1, hand, pole.set(0.8, -0.6, 0.6));
    const left = clamp((EATEN - serve) / (EATEN - OFFER - 0.5));
    treat.visible = !!eater && serve > 0.25 && left > 0.03;
    if (treat.visible) {
      treat.position
        .copy(hand)
        .add(goal.set(0, 0.02, -0.12))
        .applyMatrix4(p.object.matrix);
      treat.rotation.set(-1.35, turn, 0, 'YXZ');
      treat.scale.set(1, left, 1);
    }
    limbs.flush();
  }

  show(false);
  return {
    object,
    herd,
    get visiting() {
      return step >= 0;
    },
    update(dt, time) {
      boy(dt, time);
      herd.forEach((h, i) => {
        const fed = serve > 0 && path[step]?.feed === i,
          near = step >= 0 && step < path.length - porch.length - 1 && Math.hypot(at.x - h.x, at.z - h.z) < 7.5;
        h.left -= dt;
        if (h.left <= 0) {
          h.up = !h.up;
          h.left = between(h.up ? [2.5, 5] : [5, 10]);
        }
        let down = h.up ? 0.12 : 0.52 + 0.05 * Math.sin(time * 2.1 + i * 2) + 0.03 * Math.sin(time * 5.3 + i),
          look = h.up ? 0.35 * Math.sin(time * 0.35 + i * 2.4) : 0.16 * Math.sin(time * 0.8 + i);
        if (near) {
          // Der Kopf folgt dem Jungen, beim Füttern geht das Maul zur Hand
          const to = Math.atan2(-(at.x - h.x), -(at.z - h.z));
          look = clamp(Math.atan2(Math.sin(to - h.yaw), Math.cos(to - h.yaw)), -0.9, 0.9) * (fed ? 0.6 : 0.8);
          down = fed ? 0.42 + (serve > OFFER ? 0.03 * Math.sin(time * 9) : 0) : 0.15;
          h.chew = fed && serve > OFFER ? 4 : h.chew;
        }
        h.chew = Math.max(0, h.chew - dt);
        h.down = damp(h.down, down, near ? 3.2 : 2.4, dt);
        h.turn = damp(h.turn, look, 2.4, dt);
        h.hay.visible = h.up && !near && h.chew <= 0;
        h.deer.pose({ down: h.down, turn: h.turn, time });
        // Kauen: der Unterkiefer mahlt seitlich, der ganze Kopf wippt ein wenig mit
        if (h.up || h.chew > 0) {
          h.deer.head.rotation.z = 0.05 * Math.sin(time * 7 + i);
          h.deer.head.rotation.x += 0.025 * Math.sin(time * 14 + i);
        }
      });
    },
  };
}
