import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';
import { clamp, damp, lerp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { between, onCheer } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';
import { createStrawHat } from '../straw-hat.js';

const LOOK = { top: '#f3ece0', vest: '#a3262b', shorts: '#6b4a2a', socks: '#e9e2cf', shoes: '#3a2416', hair: '#a8713a', beard: true, sleeve: 'short' }, // prettier-ignore
  WALK = 1.42;

/** Käselaib mit Löchern, steht aufrecht im Ursprung und rollt um die x-Achse. */
function createCheese(r, thick) {
  const face = canvasTexture(256, 256, (g, rnd) => {
      g.fillStyle = '#f2c23c';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(${rnd() < 0.5 ? '255,236,150' : '196,130,20'},.14)`;
        g.beginPath();
        g.arc(rnd() * 256, rnd() * 256, 2 + rnd() * 9, 0, 7);
        g.fill();
      }
      for (let i = 0; i < 26; i++) {
        const a = rnd() * 6.283,
          d = Math.sqrt(rnd()) * 104,
          s = 5 + rnd() * 12,
          x = 128 + Math.cos(a) * d,
          y = 128 + Math.sin(a) * d;
        g.fillStyle = '#a8700f';
        g.beginPath();
        g.ellipse(x, y, s, s * 0.85, a, 0, 7);
        g.fill();
        g.fillStyle = '#d99a22';
        g.beginPath();
        g.ellipse(x + s * 0.16, y + s * 0.2, s * 0.78, s * 0.64, a, 0, 7);
        g.fill();
      }
      g.lineWidth = 9;
      g.strokeStyle = '#c4872a';
      g.beginPath();
      g.arc(128, 128, 123, 0, 7);
      g.stroke();
    }),
    rind = new THREE.MeshStandardMaterial({ color: '#c98f32', roughness: 0.55 }),
    side = new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 }),
    h = thick / 2,
    body = new THREE.Group(),
    rim = new THREE.LatheGeometry([[r * 0.96, -h], [r * 0.99, -h * 0.9], [r, -h * 0.5], [r * 1.01, 0], [r, h * 0.5], [r * 0.99, h * 0.9], [r * 0.96, h]].map((q) => new THREE.Vector2(...q)), 64).rotateZ(Math.PI / 2); // prettier-ignore
  face.colorSpace = THREE.SRGBColorSpace;
  body.add(new THREE.Mesh(rim, rind));
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r * 0.965, 64).rotateY((s * Math.PI) / 2), side);
    m.position.x = s * h;
    body.add(m);
  }
  for (const m of body.children) m.castShadow = m.receiveShadow = true;
  return body;
}

/**
 * Ein Senner schiebt einen riesigen Käse den Hang hinauf. Bei jedem Punkt reißt er jubelnd die Arme hoch, der Käse rollt davon, und er rennt hinterher.
 *   foot, top: [x, z] unterstes und oberstes Ende des Wegs, radius: Größe des Käses in Metern
 */
export function createCheeseRoller({ foot: low, top, radius = 0.95, size = 1.2, pace = 0.85 }, { place, sound }) {
  const object = new THREE.Group(),
    limbs = createLimbs([LOOK]),
    p = createPerson(LOOK, 0, limbs, peopleFabric(), size),
    tilted = new THREE.Group(),
    wheel = createCheese(radius, radius * 0.62),
    dir = V(top[0] - low[0], 0, top[1] - low[1]),
    L = dir.length(),
    GAP = radius + 0.42 * size,
    hand = V(),
    pole = V(),
    uphill = Math.atan2(-dir.x, -dir.z);
  dir.divideScalar(L);
  const side = V(-dir.z, 0, dir.x),
    height = (x, z) => place.ground(x, z).y;
  tilted.add(wheel);
  object.add(tilted, p.object, limbs.object);
  p.head.add(createStrawHat('#4f7048'));

  let step = 0,
    now = 0,
    hurray = false,
    /** Käse: Weg, Tempo und Neigung (1 = liegt flach), Senner: Weg, seitlicher Versatz, Blick */
    w = L * 0.35,
    v = 0,
    flat = 0,
    twist = 0,
    man = w - GAP,
    off = 0,
    turn = uphill,
    phase = 0,
    far = L * 0.8;
  onCheer(place, () => (hurray = true));

  const face = (goal, rate) => {
      const d = goal - turn;
      turn += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-rate * step));
    },
    put = () => {
      const x = low[0] + dir.x * man + side.x * off,
        z = low[1] + dir.z * man + side.z * off;
      p.object.position.set(x, height(x, z), z);
      p.object.rotation.set(0, turn, 0);
    },
    lay = () => {
      const x = low[0] + dir.x * w,
        z = low[1] + dir.z * w,
        lean = (flat * Math.PI) / 2;
      tilted.position.set(x, height(x, z) + radius * Math.cos(lean) + radius * 0.31 * Math.sin(lean), z);
      tilted.rotation.set(0, uphill + twist, lean, 'YXZ');
      wheel.rotation.x = -w / radius;
    };
  /** Der Käse rollt für sich allein: bergab schneller, unten läuft er aus. */
  const roll = () => {
    v = w > L * 0.2 ? Math.min(8.5, v + 2.4 * step) : Math.max(0.35, v - 4 * step);
    w = Math.max(0, w - v * step);
  };
  function* story() {
    for (;;) {
      // Schieben, ab und zu verschnaufen
      hurray = false;
      far = L * between([0.72, 0.98]);
      while (w < far && !(hurray && w > L * 0.3)) {
        const heave = 0.65 + 0.35 * Math.sin(phase * Math.PI * 4);
        w += pace * heave * step;
        man = w - GAP;
        phase = (phase + (pace * heave * step) / (WALK * 0.8)) % 1;
        face(uphill, 8);
        off = damp(off, 0, 6, step);
        put();
        p.walk(phase, 0.85);
        p.trunk.rotation.x = -0.52;
        p.trunk.position.z = 0.1;
        p.head.rotation.set(0.35, 0.1 * Math.sin(now * 1.3), 0);
        p.ready();
        p.trunk.position.z = 0;
        for (const s of [0, 1]) p.arm(s, hand.set((s ? 1 : -1) * 0.2, 1.16 + 0.03 * Math.sin(now * 3 + s), -0.68), pole.set(s ? 1 : -1, -0.6, 0.4)); // prettier-ignore
        yield;
      }
      // Oben angekommen oder Punkt: Jubel, und der Käse macht sich davon
      sound?.call('whoop', { at: p.object.position, level: 0.25 });
      v = 0;
      for (let t = 0; t < 1.5; t += step) {
        if (t > 0.35) roll();
        // Er springt gerade noch zur Seite
        off = damp(off, t > 0.3 ? 1.5 : 0, 9, step);
        face(uphill + (t > 0.7 ? Math.PI * 0.8 : 0), 7);
        put();
        const hop = Math.abs(Math.sin(t * 6.5)) * 0.16 * (t < 1);
        p.object.position.y += hop;
        p.walk(0, 0);
        p.head.rotation.set(-0.15, 0, 0);
        for (const s of [0, 1]) p.arm(s, hand.set((s ? 1 : -1) * 0.42, 1.95 - 0.5 * smoothstep(0.9, 1.4, t), -0.1), pole.set(s ? 1 : -1, 0, 0.4)); // prettier-ignore
        yield;
      }
      // Hinterher, mit den Armen rudernd
      let fall = 0,
        speed = 1;
      while (man > -GAP + 0.05 || flat < 1) {
        if (w > 0) roll();
        else {
          // Ausgerollt: Er kreiselt wie eine Münze und legt sich hin
          fall = Math.min(1, fall + step / 1.7);
          flat = smoothstep(0, 1, fall ** 1.5);
          twist = fall * (1 - fall) * 9;
          if (fall === 1) twist = 0;
        }
        const left = man + GAP;
        speed = damp(speed, left > 0.05 ? clamp(left * 1.6, 0.8, 4.6) : 0, 4, step);
        man = Math.max(-GAP, man - speed * step);
        if (left < GAP) off = damp(off, 0, 3, step);
        const run = smoothstep(1.4, 3.2, speed),
          go = smoothstep(0, 0.8, speed);
        phase = (phase + (speed * step) / lerp(WALK, 2.5, run)) % 1;
        face(left > 0.4 ? uphill + Math.PI : uphill, 6);
        put();
        const legs = p.walk(phase, go, run);
        p.head.rotation.set(0, 0, 0);
        for (const s of [0, 1]) {
          const q = s ? 1 : -1;
          p.hanging(s, legs[s], hand, go, run);
          const wave = run * (0.5 + 0.5 * Math.sin(now * 9 + s * 3));
          hand.x += q * 0.3 * wave;
          hand.y += 0.85 * wave;
          p.arm(s, hand, pole.set(q * (0.2 + 0.8 * wave), -0.3, 1 - wave));
        }
        yield;
      }
      // Aufstellen: bücken, anpacken, hochwuchten
      for (let t = 0; t < 3; t += step) {
        const k = smoothstep(0, 0.8, t) * (1 - smoothstep(1.4, 2.8, t));
        flat = 1 - smoothstep(1, 2.7, t);
        face(uphill, 8);
        put();
        p.walk(0, 0);
        p.trunk.position.y -= 0.3 * k;
        p.trunk.position.z = 0.12 * k;
        p.trunk.rotation.x = -1.05 * k;
        p.ready();
        for (const s of [0, 1]) {
          const q = s ? 1 : -1;
          p.leg(s, hand.set(q * 0.15, 0.088, 0), pole.set(q * 0.3, 0, -1));
          p.arm(s, hand.set(q * 0.22, lerp(1.1, 0.42, k), -0.58), pole.set(q, -0.2, 0.5));
        }
        yield;
      }
      flat = twist = 0;
    }
  }
  const run = story();
  return {
    object,
    update(dt, time) {
      step = dt;
      now = time;
      run.next();
      lay();
      limbs.flush();
    },
  };
}
