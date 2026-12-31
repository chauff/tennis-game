import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise.js';
import { V } from './animal.js';
import { between } from './helpers.js';
import { createLimbs, createPerson, peopleFabric, standing } from './people.js';

const LOOK = { coat: '#e0b02c', top: '#e0b02c', pants: '#3a4a63', shoes: '#3f7048', hair: '#a5502a', skin: '#e8bda0' };
const G = 9.81,
  /** Ablauf in Sekunden: bücken und Stein greifen, aufrichten, ausholen, werfen, hinterherschauen. */
  BEND = 1.1,
  RISE = 1.9,
  BACK = 2.6,
  RELEASE = 2.82,
  FOLLOW = 3.2,
  WATCH = 5;

/**
 * Ein Kind, das am Ufer Steine aufhebt und ins Wasser wirft. Manche springen ein paar Mal, bevor sie versinken.
 * at: [x, z], aim: [xMin, xMax, zMin, zMax] dorthin wirft es, every: Pause zwischen zwei Würfen, skip: Anteil der springenden Steine
 */
export function createStoneThrower({ at: [x, z], aim, every = [1, 5], size = 0.7, skip = 0.35 }, { place, sound }) {
  const object = new THREE.Group(),
    limbs = createLimbs([LOOK]),
    p = createPerson(LOOK, 0, limbs, peopleFabric(), size),
    stone = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.042, 1).scale(1.2, 0.6, 1),
      new THREE.MeshStandardMaterial({ color: '#77746c', roughness: 0.9 }),
    ),
    hip = standing(p.body),
    ground = place.ground(x, z).y,
    v = V(),
    hand = V(),
    pole = V(),
    foot = V(),
    goal = V(),
    spot = V();
  object.add(limbs.object, p.object, stone);
  stone.castShadow = true;
  stone.visible = false;
  p.object.position.set(x, ground, z);
  let t = -between(every),
    turn = 0,
    face = 0,
    hops = 0,
    fly = false,
    held = false;

  const pick = () => {
    goal.set(lerp(aim[0], aim[1], Math.random()), place.waterY, lerp(aim[2], aim[3], Math.random()));
    face = Math.atan2(-(goal.x - x), -(goal.z - z));
    hops = Math.random() < skip ? 2 + Math.floor(Math.random() * 3) : 0;
  };
  function launch() {
    held = false;
    fly = true;
    // Springende Steine fliegen flach, die anderen im Bogen
    const T = hops ? 0.62 : lerp(0.95, 1.3, Math.random());
    v.set(
      (goal.x - stone.position.x) / T,
      (goal.y - stone.position.y) / T + (G * T) / 2,
      (goal.z - stone.position.z) / T,
    );
  }
  function flight(dt) {
    const q = stone.position;
    v.y -= G * dt;
    q.addScaledVector(v, dt);
    stone.rotation.x += 9 * dt;
    stone.rotation.y += 14 * dt;
    if (q.y > place.waterY) return;
    q.y = place.waterY;
    place.onWater?.(q.x, q.z, hops ? 0.35 : 0.6);
    sound?.play('plop', hops ? 0.5 : 1);
    if (hops-- > 0) {
      v.multiplyScalar(0.72);
      v.y = 1.9 + hops * 0.25;
    } else fly = stone.visible = false;
  }

  pick();
  turn = face;
  return {
    object,
    stone,
    update(dt, time) {
      const before = t;
      t += dt;
      if (t > WATCH && !fly) {
        t = -between(every);
        pick();
      }
      turn += Math.atan2(Math.sin(face - turn), Math.cos(face - turn)) * (1 - Math.exp(-3 * dt));
      const low = smoothstep(0, BEND, t) * smoothstep(RISE, BEND + 0.15, t),
        back = smoothstep(RISE - 0.2, BACK, t) * smoothstep(RELEASE, BACK, t),
        out = smoothstep(BACK, RELEASE, t) * smoothstep(WATCH - 0.8, FOLLOW, t);
      p.object.rotation.y = turn;
      p.trunk.position.set(0, lerp(hip, 0.42, low) + 0.012 * Math.sin(time * 2), 0.1 * low);
      p.trunk.rotation.set(-0.75 * low + 0.12 * back - 0.25 * out, -0.75 * back + 0.5 * out, 0);
      p.head.rotation.set(0.25 * low, 0.6 * back - 0.4 * out + 0.15 * Math.sin(time * 0.8) * (1 - out), 0);
      p.ready();
      // Linker Fuß vorn, beim Wurf geht das Gewicht darauf
      const wide = clamp(back + out);
      p.leg(0, foot.set(-0.11, 0.088, lerp(-0.03, -0.26, wide)), pole.set(-0.25, 0, -1));
      p.leg(1, foot.set(0.12, 0.088, lerp(0.03, 0.2, wide)), pole.set(0.25, 0, -1), { toe: -0.45 * out });
      const { x: sx, y: sy } = p.body.shoulder;
      // Rechte Hand: hängt, greift zum Boden, holt hinter dem Kopf aus, schnellt nach vorn
      hand.set(sx + 0.06, sy - 0.5, -0.05);
      hand.lerp(spot.set(sx + 0.17, sy + 0.14, 0.33), back);
      hand.lerp(spot.set(0.06, sy - 0.02 - 0.3 * smoothstep(RELEASE, FOLLOW, t), -0.46), out);
      p.fromTrunk(hand);
      hand.lerp(spot.set(0.16, 0.07, -0.34), low);
      p.arm(1, hand, pole.set(0.8, -0.3, 0.8));
      if (t >= BEND && before < BEND) held = stone.visible = true;
      if (held)
        stone.position
          .copy(hand)
          .add(spot.set(0, -0.03, -0.05))
          .applyMatrix4(p.object.matrix);
      if (t >= RELEASE - 0.06 && before < RELEASE - 0.06) launch();
      if (fly) flight(dt);
      // Linke Hand: hält das Gleichgewicht
      hand.set(-sx - 0.07, sy - 0.5, -0.04);
      hand.lerp(spot.set(-0.22, sy + 0.05, -0.4), back);
      hand.lerp(spot.set(-sx - 0.24, sy - 0.28, 0.16), out);
      p.fromTrunk(hand);
      hand.lerp(spot.set(-0.12, 0.42, -0.2), low);
      p.arm(0, hand, pole.set(-0.8, -0.4, 0.7));
      limbs.flush();
    },
  };
}
