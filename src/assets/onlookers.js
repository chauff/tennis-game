import * as THREE from 'three';
import { clamp, damp, lerp, rng, smoothstep } from '../core/noise.js';
import { V } from './animal.js';
import { createLimbs, createPerson, peopleFabric, standing } from './people.js';
import { createUmbrellas } from './umbrellas.js';
import { castOf } from './wardrobe.js';

const MUG = V(0.1, 1.08, -0.3),
  SIP = V(0.035, 1.5, -0.17);

/** Dampfender Becher, der Henkel zeigt zur Hand. */
function createMugs(count, color) {
  const g = new THREE.CylinderGeometry(0.04, 0.034, 0.1, 14),
    m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.35 }), count);
  m.frustumCulled = false;
  return m;
}

/**
 * Leute, die in einer Gruppe stehen und zuschauen, zuhören oder am Stand etwas trinken. Sie verlagern ihr Gewicht, drehen die Köpfe und klatschen nach Punkten.
 *   spots: [x, z] oder [x, z, Blickrichtung], face: [x, z] dorthin schauen alle anderen, wear: Kleidung aus wardrobe.js, from: ab welcher Figur
 *   hold: was sie in der Hand haben, der Reihe nach: 'umbrella', 'mug' oder null, watch: Anteil, der dem Ball nachschaut
 *   bounce: wie sehr sie im Takt mitwippen, 0..1, scale: Größe je Figur (Kinder 0.6)
 */
export function createOnlookers(
  {
    spots,
    face = [0, 0],
    wear = 'stadt',
    from = 0,
    hold = [null],
    watch = 0.5,
    bounce = 0,
    scale = [1],
    mug = '#a3322c',
    fine = 0.7,
  },
  { place },
) {
  const object = new THREE.Group(),
    looks = castOf(wear, spots.length, { seed: from + 1, extra: { fine } }),
    limbs = createLimbs(looks, { fine }),
    fabric = peopleFabric(),
    r = rng(from * 7 + spots.length),
    holds = spots.map((_, i) => hold[i % hold.length]),
    umbrellas = holds.includes('umbrella') && createUmbrellas(spots.length),
    mugs = holds.includes('mug') && createMugs(spots.length, mug),
    m = new THREE.Matrix4(),
    turn = new THREE.Matrix4(),
    hand = V(),
    other = V(),
    pole = V(),
    foot = V();
  object.add(limbs.object);
  if (umbrellas) object.add(umbrellas.object);
  if (mugs) object.add(mugs);
  const people = spots.map(([x, z, dir], i) => {
    const p = createPerson(looks[i], i, limbs, fabric, scale[i % scale.length] * (0.96 + r() * 0.08)),
      y = place.ground(x, z).y;
    p.object.position.set(x, y, z);
    object.add(p.object);
    return {
      ...p,
      face: dir ?? Math.atan2(-(face[0] - x), -(face[1] - z)),
      t: r() * 50,
      beat: r() * 6,
      sip: 0,
      wait: 2 + r() * 8,
      look: 0,
      clap: 0,
      keen: r() < watch,
      rate: 0.8 + r() * 0.5,
    };
  });
  let applause = 0;
  const cheer = place.cheer;
  place.cheer = () => {
    cheer?.();
    applause = 1.8;
  };
  return {
    object,
    people,
    /** Alle klatschen, zum Beispiel nach einem Lied. */
    applaud: (seconds = 3) => (applause = seconds),
    update(dt, time) {
      applause -= dt;
      people.forEach((p, i) => {
        p.t += dt * p.rate;
        p.beat += dt * 13;
        const { t } = p,
          shift = Math.sin(t * 0.37) * smoothstep(0.2, 0.9, Math.abs(Math.sin(t * 0.37))),
          hop = bounce * Math.abs(Math.sin(time * 3.4 + i * 0.35)),
          hip = standing(p.body) + 0.004;
        p.object.rotation.y = p.face + Math.sin(t * 0.21) * 0.1;
        p.trunk.position.set(shift * 0.045, hip - 0.018 * hop - 0.012 * Math.abs(shift), 0);
        p.trunk.rotation.set(-0.015 - 0.02 * hop, Math.sin(t * 0.29) * 0.08, -shift * 0.035);
        p.ready();
        for (const s of [0, 1]) {
          const q = s ? 1 : -1,
            light = clamp(shift * -q);
          p.leg(s, foot.set(q * (0.1 + 0.02 * light), 0.088, -0.05 * light * q), pole.set(q * 0.15, 0, -1), {
            turn: 0.22,
          });
        }
        // Kopf: zum Ball oder ruhig umherschauen
        let see = Math.sin(t * 0.31 + i) * 0.45;
        if (p.keen && place.focus) {
          const a = Math.atan2(-(place.focus.x - p.object.position.x), -(place.focus.z - p.object.position.z));
          see = a - p.object.rotation.y;
          see = Math.atan2(Math.sin(see), Math.cos(see));
          see = Math.abs(see) > 2 ? 0 : clamp(see, -1.1, 1.1);
        }
        p.look = damp(p.look, see, 4, dt);
        p.head.rotation.set(0.02 - 0.05 * hop + 0.12 * p.sip, p.look, 0.02 * Math.sin(t * 0.5));
        const h = holds[i];
        p.clap = damp(p.clap, applause > 0 && !h ? 1 : 0, 9, dt);
        for (const s of [0, 1]) {
          const q = s ? 1 : -1;
          if (s && h === 'umbrella') {
            hand.set(0.13, 1.17 + 0.012 * Math.sin(t), -0.2);
            p.arm(s, hand, pole.set(0.6, -1, 0.2));
            umbrellas.set(i, m.makeTranslation(hand.x - 0.02, hand.y, hand.z).multiply(turn.makeRotationFromEuler(new THREE.Euler(-0.08 + 0.02 * Math.sin(t * 1.3), i, -0.05))).premultiply(p.object.matrix)); // prettier-ignore
          } else if (s && h === 'mug') {
            if ((p.wait -= dt) < 0) p.wait = 6 + Math.random() * 9;
            p.sip = damp(p.sip, p.wait < 2 ? 1 : 0, 4, dt);
            hand.lerpVectors(MUG, SIP, p.sip);
            p.arm(s, hand, pole.set(0.7, -1, 0.2));
            mugs.setMatrixAt(i, m.makeTranslation(hand.x - 0.045, hand.y + 0.03, hand.z - 0.03).multiply(turn.makeRotationX(0.7 * p.sip)).premultiply(p.object.matrix)); // prettier-ignore
          } else {
            p.hanging(s, 0, hand, 0);
            hand.x += q * 0.015 * Math.sin(t * 0.8);
            // Manche stecken die Hände vor dem Bauch zusammen
            if (i % 3 === 0 && h !== 'mug') hand.lerp(other.set(q * 0.05, 0.98, -0.21), 0.92);
            if (p.clap > 0.01) hand.lerp(p.clapping(s, p.beat, other), p.clap);
            p.arm(s, hand, pole.set(q * (0.25 + 0.4 * p.clap), -0.3, lerp(0.9, 0.2, p.clap)));
          }
        }
      });
      limbs.flush();
      umbrellas?.flush?.();
      if (mugs) mugs.instanceMatrix.needsUpdate = true;
    },
  };
}
