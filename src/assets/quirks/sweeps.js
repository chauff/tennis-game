import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { attach, onCheer } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric, standing } from '../people.js';

const SOOT = { top: '#17171b', pants: '#141418', shoes: '#0f0e10', bow: '#c8262e' },
  LOOKS = [
    { hair: '#2a1a12', skin: '#c99a7c' },
    { hair: '#c9803c', skin: '#e0b090', beard: true, bulk: 1.12 },
    { hair: '#1a1412', skin: '#9a6a4a', tall: 1.05 },
    { hair: '#d8b070', skin: '#deae8c', long: true, tall: 0.96 },
    { hair: '#4a3020', skin: '#cda080', beard: true },
  ].map((l) => ({ ...SOOT, ...l })),
  /** Eine Viertel des Lieds `cancan` und wie viele es sind. */
  BEAT = 0.29,
  LENGTH = 32,
  GAP = 0.82;

/** Rundbürste an einem langen Stiel, Griff unten. */
function broom() {
  const g = new THREE.Group(),
    wood = new THREE.MeshStandardMaterial({ color: '#8a5f36', roughness: 0.7 }),
    hair = new THREE.MeshStandardMaterial({ color: '#141216', roughness: 1, side: THREE.DoubleSide });
  attach(g, new THREE.CylinderGeometry(0.014, 0.014, 1.75, 8), wood, 0, 0.55, 0);
  const star = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * 6.283;
    star.push(0, 0, 0, Math.cos(a) * 0.24, 0.03 * Math.sin(i * 2.4), Math.sin(a) * 0.24, Math.cos(a + 0.12) * 0.23, 0.03 * Math.sin(i * 2.4 + 1), Math.sin(a + 0.12) * 0.23); // prettier-ignore
  }
  const s = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(star, 3));
  s.computeVertexNormals();
  for (const y of [1.36, 1.41, 1.46]) attach(g, s, hair, 0, y, 0);
  return g;
}

/**
 * Fünf Schornsteinfeger auf dem Dach gegenüber. Erst stehen sie da und ruhen sich aus, dann legen sie einen Cancan hin, mit Beinen bis zum Zylinder.
 *   at: [x, y, z] Mitte der Reihe auf dem Dachfirst
 */
export function createSweeps({ at, first = 5, every = 21 }, { place, sound }) {
  const object = new THREE.Group(),
    limbs = createLimbs(LOOKS),
    fabric = peopleFabric(),
    silk = new THREE.MeshStandardMaterial({ color: '#121216', roughness: 0.35 }),
    red = new THREE.MeshStandardMaterial({ color: '#b3202c', roughness: 0.6 }),
    hand = V(),
    pole = V(),
    foot = V();
  object.position.set(...at);
  object.add(limbs.object);
  const crew = LOOKS.map((look, i) => {
    const p = createPerson(look, i, limbs, fabric),
      hat = new THREE.Group(),
      brush = broom();
    attach(hat, new THREE.CylinderGeometry(0.112, 0.1, 0.2, 28), silk, 0, 0.1, 0);
    attach(hat, new THREE.CylinderGeometry(0.175, 0.175, 0.012, 32), silk);
    attach(hat, new THREE.CylinderGeometry(0.103, 0.102, 0.03, 28), red, 0, 0.022, 0);
    hat.position.set(0, 0.17, 0.01);
    hat.rotation.set(-0.06, 0, 0.09 * (i % 2 ? 1 : -1));
    p.head.add(hat);
    p.object.position.set((i - 2) * GAP, 0, 0);
    p.object.rotation.y = Math.PI;
    p.trunk.add(brush);
    brush.position.set(0.1, -0.1, 0.17);
    brush.rotation.z = -0.42;
    object.add(p.object);
    return { ...p, i, hat, t: i * 3.1 };
  });
  let wait = first,
    song = -1,
    dance = 0,
    cheer = 0;
  onCheer(place, () => (cheer = 2.4));
  return {
    object,
    update(dt, time) {
      cheer -= dt;
      if (song >= 0) {
        song += dt / BEAT;
        if (song >= LENGTH) {
          song = -1;
          wait = every;
        }
      } else if ((wait -= dt) <= 0) {
        song = 0;
        sound?.call('cancan', { at: object.position, level: 0.62, far: 0.3 });
      }
      dance = damp(dance, song >= 0 && song < LENGTH - 1 ? 1 : 0, 6, dt);
      const bow =
        song < 0 ? smoothstep(every - 0.1, every - 0.7, wait) * smoothstep(every - 2.6, every - 1.8, wait) : 0;
      crew.forEach((p) => {
        // Vier Schläge: Hüpfer, Knie, Hüpfer, hoch das Bein. Danach mit dem anderen Bein, die Reihe leicht versetzt wie eine Welle
        const w = Math.max(0, song - p.i * 0.09),
          side = Math.floor(w / 4) % 2,
          u = w % 4,
          hop = Math.abs(Math.sin(Math.PI * w)) * 0.11 * dance,
          knee = smoothstep(0.6, 1.2, u) * smoothstep(2.1, 1.5, u) * dance,
          kick = smoothstep(2.5, 3.1, u) * smoothstep(4, 3.45, u) * dance,
          joy = clamp(cheer) * (1 - dance),
          s0 = time * 0.5 + p.t,
          hip = standing(p.body) + 0.004;
        p.trunk.position.set(0.03 * Math.sin(s0) * (1 - dance), hip - 0.035 * dance * (1 - hop * 8) * (1 - kick), 0);
        p.trunk.rotation.set(0.14 * kick - 0.75 * bow, 0.1 * Math.sin(s0 * 0.7) * (1 - dance), 0.1 * kick * (side ? 1 : -1)); // prettier-ignore
        p.object.position.y = hop + 0.09 * joy * Math.abs(Math.sin(time * 8 + p.i));
        p.head.rotation.set(-0.12 * kick + 0.1 * bow, 0.3 * Math.sin(s0 * 0.9) * (1 - dance), 0);
        p.hat.position.y = 0.17 + 0.13 * joy;
        p.ready();
        for (const s of [0, 1]) {
          const q = s ? 1 : -1,
            on = s === side ? 1 : 0;
          foot.set(q * 0.1, 0.088, 0);
          foot.lerp(hand.set(q * 0.12, 0.62, -0.34), on * knee);
          foot.lerp(hand.set(q * 0.16, 1.62, -0.66), on * kick);
          p.leg(s, foot, pole.set(q * 0.15, 0.2 * on, -1), { toe: -0.9 * on * Math.max(knee, kick), turn: 0.2 });
        }
        for (const s of [0, 1]) {
          const q = s ? 1 : -1,
            { shoulder } = p.body;
          // untergehakt auf den Schultern der Nachbarn, sonst hängen die Arme, im Jubel gehen sie hoch
          hand.set(q * (shoulder.x + 0.05), shoulder.y - 0.55, -0.05).applyMatrix4(p.trunk.matrix);
          foot.set(q * GAP * 0.72, hip + shoulder.y - 0.03, 0.12);
          hand.lerp(foot, dance);
          foot.set(q * 0.34, hip + shoulder.y + lerp(0.3, 0.42, Math.sin(time * 9 + s + p.i)), -0.12);
          hand.lerp(foot, joy);
          p.arm(s, hand, pole.set(q * 0.6, -0.6, 0.6));
        }
      });
      limbs.flush();
    },
  };
}
