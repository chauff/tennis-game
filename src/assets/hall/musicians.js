import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { createLimbs, createPerson, peopleFabric, standing } from '../people.js';
import { Batch } from '../street/batch.js';

const BLACK = '#141317',
  FRONT = { shirt: '#f4f1ea', bow: '#f4f1ea' };
/** Abendgarderobe. */
export const PLAYERS = {
  pianist: { top: BLACK, pants: BLACK, shoes: '#0b0b0d', hair: '#8d8a88', front: FRONT },
  organist: { top: '#5e1220', pants: BLACK, shoes: '#0b0b0d', hair: '#e8e4dc', front: FRONT, beard: true },
  violins: [
    { top: BLACK, gown: BLACK, pants: BLACK, shoes: '#0b0b0d', hair: '#5a2f1a', long: true, skin: '#e2b494' },
    { top: BLACK, pants: BLACK, shoes: '#0b0b0d', hair: '#1c1512', beard: true, front: FRONT, skin: '#c08a62' },
    { top: BLACK, gown: BLACK, pants: BLACK, shoes: '#0b0b0d', hair: '#d0a868', long: true },
  ],
};

/** Maße der Geige in Metern, der Knopf am Ende liegt im Ursprung, die Schnecke zeigt nach -z, die Decke nach oben. */
const VIOLIN = { length: 0.59, body: 0.356, bridge: 0.165, top: 0.05 };

/** Halbe Breite des Geigenkörpers, `t` von 0 (unten) bis 1 (Halsansatz). */
const waist = (t) =>
  (0.104 * Math.sqrt(clamp(1 - ((t - 0.27) / 0.29) ** 2)) * (t < 0.42 ? 1 : 0) || 0) +
  (t >= 0.42 ? lerp(0.058, 0.084 * Math.sqrt(clamp(1 - ((t - 0.77) / 0.235) ** 2)), smoothstep(0.42, 0.7, t)) : 0);

function violinBody() {
  const b = new Batch(),
    s = new THREE.Shape(),
    n = 40,
    side = (q) => {
      for (let i = 0; i <= n; i++) {
        const t = q > 0 ? i / n : 1 - i / n;
        s[i || q < 0 ? 'lineTo' : 'moveTo'](q * Math.max(0.012, waist(t)), t * VIOLIN.body);
      }
    };
  side(1);
  side(-1);
  s.closePath();
  const plate = new THREE.ExtrudeGeometry(s, {
    depth: 0.026,
    bevelEnabled: true,
    bevelSize: 0.004,
    bevelThickness: 0.006,
    bevelSegments: 2,
  }).rotateX(-Math.PI / 2);
  b.add('wood', plate, 0, 0.006, 0, '#a8561c');
  b.box('wood', 0.03, 0.02, 0.15, 0, 0.034, -0.41, '#8f4a1c');
  b.box('wood', 0.034, 0.008, 0.27, 0, 0.052, -0.355, '#100c0b', { rx: 0.03 });
  b.box('wood', 0.03, 0.022, 0.07, 0, 0.026, -0.52, '#7d3412', { rx: -0.22 });
  b.add('wood', new THREE.TorusGeometry(0.012, 0.007, 8, 14).rotateY(Math.PI / 2), 0, 0.022, -0.566, '#7d3412');
  for (const q of [-1, 1])
    for (const z of [-0.505, -0.53]) b.box('wood', 0.03, 0.006, 0.008, q * 0.028, 0.026, z, '#100c0b');
  b.box('wood', 0.026, 0.008, 0.1, 0, 0.05, -0.062, '#100c0b', { rx: -0.08 });
  b.box('wood', 0.04, 0.032, 0.004, 0, 0.05, -VIOLIN.bridge, '#dcb87c');
  b.add('wood', new THREE.SphereGeometry(0.04, 12, 8).scale(1, 0.3, 0.7), -0.045, 0.05, -0.02, '#100c0b');
  for (const q of [-1, 1]) {
    b.box('wood', 0.005, 0.002, 0.07, q * 0.04, 0.039, -0.165, '#1a0a05', { ry: q * 0.16 });
    b.box('wood', 0.0018, 0.0018, 0.42, q * 0.0045, 0.064, -0.29, '#e9e6dc', { rx: 0.02 });
    b.box('wood', 0.0018, 0.0018, 0.42, q * 0.0135, 0.062, -0.29, '#e9e6dc', { rx: 0.02 });
  }
  return b;
}
/** Bogen: Frosch im Ursprung, Spitze nach -z, Haare unten. */
function bowBody() {
  const b = new Batch();
  b.add('wood', new THREE.CylinderGeometry(0.0045, 0.0055, 0.73, 6).rotateX(-Math.PI / 2), 0, 0.012, -0.345, '#5c2410');
  b.box('wood', 0.011, 0.002, 0.65, 0, -0.008, -0.36, '#f3efe2');
  b.box('wood', 0.012, 0.022, 0.05, 0, 0.001, -0.02, '#120d0c');
  b.box('wood', 0.009, 0.026, 0.012, 0, 0.002, -0.69, '#5c2410');
  return b;
}

const X = V(),
  Y = V(),
  Z = V(),
  M = new THREE.Matrix4(),
  hanging = new THREE.Quaternion();
/** Drehung, bei der -z nach `forward` und y möglichst nach `up` zeigt. */
function aim(q, forward, up) {
  Z.copy(forward).negate().normalize();
  X.crossVectors(up, Z).normalize();
  Y.crossVectors(Z, X);
  return q.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}

/** Haltung der Geige am Rumpf: beim Spielen am Kinn, in der Pause hängt sie am Hals in der linken Hand. */
const HOLD = {
    at: V(-0.045, 0.115, -0.07),
    dir: V(-0.62, -0.1, -0.78).normalize(),
    up: V(0.34, 0.94, 0.02),
  },
  REST = { at: V(-0.27, -0.52, -0.1), dir: V(0.02, 1, -0.12).normalize(), up: V(-0.75, 0.1, -0.6) },
  BOW_REST = { at: V(0.27, -0.11, -0.1), dir: V(0.06, -0.93, -0.36).normalize(), up: V(0, 0.3, -1) };

function createViolinist(look, id, limbs, fabric, parts, voice) {
  const p = createPerson(look, id, limbs, fabric),
    { body } = p,
    violin = new THREE.Mesh(parts.violin, parts.wood),
    bow = new THREE.Mesh(parts.bow, parts.wood),
    playing = new THREE.Quaternion(),
    resting = new THREE.Quaternion(),
    across = V(),
    strings = V(),
    hand = V(),
    pole = V(),
    foot = V(),
    chin = HOLD.at.clone().setY(body.shoulder.y + HOLD.at.y),
    low = REST.at.clone().setY(body.shoulder.y + REST.at.y),
    lowBow = BOW_REST.at.clone();
  violin.castShadow = bow.castShadow = true;
  p.trunk.add(violin, bow);
  aim(playing, HOLD.dir, HOLD.up);
  aim(resting, REST.dir, REST.up);
  let up = 0,
    last = -1,
    dir = 1,
    draw = 0.3,
    goal = 0.3,
    pace = 0,
    tilt = 0,
    finger = 0.42,
    sway = id * 2;

  return {
    ...p,
    update(dt, concert) {
      const s = concert.now(voice, 0.03),
        k = (up = damp(up, concert.playing ? 1 : 0, 3.2, dt)),
        e = smoothstep(0, 1, k),
        n = s?.note;
      // Jeder Ton ein neuer Bogenstrich, lange Töne brauchen mehr Bogen
      if (n && s.index !== last) {
        last = s.index;
        dir = -dir;
        const way = clamp(n.d * 0.42, 0.05, 0.42);
        if (dir > 0 ? draw + way > 0.54 : draw - way < 0.07) if (n.d < 0.4) dir = -dir;
        goal = clamp(draw + dir * way, 0.07, 0.54);
        pace = Math.abs(goal - draw) / n.d;
      }
      if (n) draw += clamp(goal - draw, -pace * dt, pace * dt);
      const midi = n?.midi ?? s?.next?.midi ?? 69;
      // Vier Saiten G, D, A, E: Je tiefer die Saite, desto höher der Bogenarm
      tilt = damp(tilt, lerp(0.34, -0.3, clamp((midi - 57) / 20)), 9, dt);
      finger = damp(finger, 0.455 - ((midi - 55) % 7) * 0.011 - Math.max(0, midi - 79) * 0.008, 14, dt);
      sway += dt * (n ? 1.5 : 0.6);
      const lean = Math.sin(sway) * 0.05 * (0.3 + 0.7 * e);
      p.trunk.position.set(lean * 0.35, standing(body), 0);
      p.trunk.rotation.set(-0.03 * e, Math.sin(sway * 0.63) * 0.09 * e, -lean * 0.5);
      p.head.rotation.set(-0.12 * e, 0.42 * e, 0.16 * e + 0.02 * Math.sin(sway));
      violin.position.lerpVectors(low, chin, e);
      violin.position.z -= 0.24 * Math.sin(e * Math.PI);
      violin.quaternion.slerpQuaternions(resting, playing, e);
      // Der Bogen liegt quer auf den Saiten, der Frosch ist rechts
      strings
        .set(0, VIOLIN.top + 0.016, -VIOLIN.bridge - 0.045)
        .applyQuaternion(playing)
        .add(chin);
      across.set(Math.cos(tilt), Math.sin(tilt), 0.02).applyQuaternion(playing);
      bow.position.copy(strings).addScaledVector(across, draw + 0.02);
      Y.set(-Math.sin(tilt), Math.cos(tilt), 0).applyQuaternion(playing);
      aim(bow.quaternion, across.negate(), pole.copy(Y));
      bow.position.lerp(lowBow, 1 - e);
      bow.quaternion.slerp(aim(hanging, BOW_REST.dir, BOW_REST.up), 1 - e);
      p.ready();
      violin.updateMatrix();
      // Linke Hand am Hals, mit Vibrato auf langen Tönen
      const shake = n && n.d > 0.35 ? 0.004 * Math.sin(sway * 23) : 0;
      hand.set(-0.02, lerp(0.02, 0.006, e), -lerp(0.43, finger + shake, e)).applyMatrix4(violin.matrix);
      p.arm(0, p.fromTrunk(hand), pole.set(lerp(-0.6, -0.15, e), -1, lerp(0.5, -0.1, e)));
      hand.copy(bow.position);
      p.arm(1, p.fromTrunk(hand), pole.set(1, lerp(-0.6, -0.55 + tilt, e), lerp(0.6, 0.35, e)));
      for (const q of [0, 1])
        p.leg(q, foot.set((q ? 1 : -1) * 0.12, 0.088, q ? 0.03 : -0.05), pole.set(0, 0, -1), { turn: 0.3 });
    },
  };
}

/** Sitzt am Flügel. Der Ursprung liegt auf dem Boden unter der Bank, die Tasten bei -z = `keys.z` in Höhe `keys.y`. */
export function createPianist(look, id, limbs, fabric, keys) {
  const p = createPerson(look, id, limbs, fabric),
    pole = V(),
    foot = V(),
    lap = [V(-0.12, 0.7, -0.24), V(0.12, 0.7, -0.24)],
    key = (midi) => ((midi - 21) / 87 - 0.5) * keys.width,
    hands = ['left', 'right'].map((voice, s) => ({
      voice,
      at: lap[s].clone(),
      x: s ? 0.2 : -0.25,
      press: 0,
      last: -1,
    }));
  let up = 0,
    sway = 0;
  return {
    ...p,
    update(dt, concert) {
      const e = smoothstep(0, 1, (up = damp(up, concert.playing ? 1 : 0, 3, dt)));
      sway += dt * 1.15;
      let mid = 0;
      for (const h of hands) {
        // Die Hand ist schon unterwegs, bevor der Ton kommt
        const s = concert.now(h.voice, 0.14),
          n = s?.note ?? s?.next;
        if (n && e > 0.2) h.x = damp(h.x, clamp(key(n.midi), -keys.width / 2, keys.width / 2), 13, dt);
        const hit = concert.now(h.voice);
        if (hit?.note && hit.index !== h.last) {
          h.last = hit.index;
          h.press = 1;
        }
        h.press = damp(h.press, 0, 11, dt);
        mid += h.x / 2;
      }
      p.trunk.position.set(0, keys.seat + 0.1, 0.04);
      p.trunk.rotation.set(-0.1 - 0.09 * e - 0.05 * e * Math.sin(sway), -mid * 0.3 * e, -mid * 0.22 * e);
      p.head.rotation.set(-0.16 * e - 0.05 * e * Math.sin(sway + 0.6), -mid * 0.5 * e, 0);
      p.ready();
      hands.forEach((h, s) => {
        // Überkreuzen vermeiden: jede Hand bleibt auf ihrer Seite der anderen
        const x = s ? Math.max(h.x, hands[0].x + 0.1) : h.x;
        h.at.set(x, keys.y + 0.055 - 0.022 * h.press, keys.z + 0.055).lerp(lap[s], 1 - e);
        p.arm(s, h.at, pole.set(s ? 0.75 : -0.75, -1, 0.35));
      });
      for (const s of [0, 1])
        p.leg(s, foot.set((s ? 1 : -1) * 0.13, 0.088, s ? -0.52 : -0.36), pole.set(s ? 0.15 : -0.15, 1, -0.6), {
          toe: s ? -0.1 * e : 0,
        });
    },
  };
}

const violinParts = () => {
  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }),
    single = (batch) => batch.build({ wood }).children[0].geometry;
  return { wood, violin: single(violinBody()), bow: single(bowBody()) };
};

/** Ein einzelner Geiger, etwa auf der Straße. Er spielt die Stimme `violin1` von `concert`. */
export function createFiddler(look) {
  const object = new THREE.Group(),
    limbs = createLimbs([look]),
    p = createViolinist(look, 0, limbs, peopleFabric(), violinParts(), 'violin1');
  object.add(limbs.object, p.object);
  return {
    object,
    update(dt, concert) {
      p.update(dt, concert);
      limbs.flush();
    },
  };
}

/**
 * Pianist und Geigen im Konzertsaal. `concert` gibt an, wer gerade welchen Ton spielt.
 * `violins`: Plätze [x, z, Drehung], `piano`: { x, z, turn, keys } Lage der Bank und der Tasten.
 */
export function createMusicians(concert, { violins, piano }) {
  const looks = [PLAYERS.pianist, ...violins.map((_, i) => PLAYERS.violins[i % PLAYERS.violins.length])],
    object = new THREE.Group(),
    limbs = createLimbs(looks),
    fabric = peopleFabric(),
    parts = violinParts(),
    people = [createPianist(looks[0], 0, limbs, fabric, piano.keys)];
  violins.forEach((_, i) => people.push(createViolinist(looks[i + 1], i + 1, limbs, fabric, parts, `violin${i + 1}`)));
  object.add(limbs.object);
  people.forEach((p, i) => {
    const [x, z, turn] = i ? violins[i - 1] : [piano.x, piano.z, piano.turn];
    p.object.position.set(x, 0, z);
    p.object.rotation.y = turn;
    object.add(p.object);
  });
  return {
    object,
    people,
    update(dt) {
      for (const p of people) p.update(dt, concert);
      limbs.flush();
    },
  };
}
