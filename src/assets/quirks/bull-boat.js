import * as THREE from 'three';
import { damp, lerp, smoothstep } from '../../core/noise.js';
import { createCow } from '../alpine/cow.js';
import { V, loft } from '../animal.js';
import { atRest, furMaterial } from '../creature/fur.js';
import { sculpt } from '../creature/sculpt.js';
import { createTube } from '../creature/tube.js';
import { createGlow } from '../glow.js';
import { attach, litUp, onCheer, sometimes } from '../helpers.js';
import { bend, createLimbs, createPerson, peopleFabric } from '../people.js';
import { createRowboat } from '../rowboat.js';
import { STROKE, createOars, row } from '../rowing.js';

const TORERO = { top: '#ffffff', vest: '#d9a53c', front: { shirt: '#ffffff', bow: '#c4141f' }, arms: '#d9a53c', shorts: '#c4141f', socks: '#ff8fb0', shoes: '#141014', hair: '#17100c', skin: '#c98f68' }, // prettier-ignore
  /** Platz des Stiers im Heck. */
  SEAT = 1.0;

/** Fächer, halb offen im Ursprung, zeigt nach +y. `open(k)` klappt ihn auf. */
function createFan() {
  const object = new THREE.Group(),
    lace = [new THREE.MeshStandardMaterial({ color: '#d5202c', roughness: 0.7, side: THREE.DoubleSide, emissive: '#d5202c', emissiveIntensity: 0.18 }), new THREE.MeshStandardMaterial({ color: '#fbf0dc', roughness: 0.7, side: THREE.DoubleSide })], // prettier-ignore
    wood = new THREE.MeshStandardMaterial({ color: '#2a1712', roughness: 0.5 }),
    N = 11,
    ribs = Array.from({ length: N }, (_, i) => {
      const o = new THREE.Group();
      attach(o, new THREE.BoxGeometry(0.014, 0.46, 0.008).translate(0, 0.23, 0), wood, 0, 0, i * 0.002);
      attach(o, new THREE.CylinderGeometry(0.05, 0.028, 0.3, 4, 1, true).scale(1.5, 1, 0.15).translate(0, 0.31, 0), lace[i % 2], 0, 0, i * 0.002); // prettier-ignore
      object.add(o);
      return o;
    });
  return { object, open: (k) => ribs.forEach((o, i) => (o.rotation.z = (i / (N - 1) - 0.5) * 2.5 * k)) };
}

/** Rose mit Stiel, liegt quer im Ursprung. */
function createRose() {
  const o = new THREE.Group(),
    red = new THREE.MeshStandardMaterial({ color: '#d5101c', roughness: 0.6, side: THREE.DoubleSide, emissive: '#d5101c', emissiveIntensity: 0.25 }), // prettier-ignore
    green = new THREE.MeshStandardMaterial({ color: '#3a6a34', roughness: 0.8 });
  attach(o, new THREE.CylinderGeometry(0.008, 0.008, 0.42, 8).rotateZ(Math.PI / 2), green);
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    attach(g, new THREE.SphereGeometry(0.05, 12, 8, 0, 2.4, 0.3, 1.5).scale(1, 1, 0.8), red);
    g.position.set(0.23, 0.01, 0);
    g.rotation.set(i * 0.7, 0, -1.57 + 0.1 * i);
    g.scale.setScalar(0.6 + i * 0.09);
    o.add(g);
  }
  return o;
}

/**
 * Romantische Bootsfahrt: Ein Torero rudert einen Stier mit Rose im Maul spazieren. Der Stier fächelt sich Luft zu und klappt bei jedem Punkt den Fächer auf.
 *   path: Punkte [x, z] der geschlossenen Runde, speed: Meter pro Sekunde
 */
export function createBullBoat({ path, speed = 0.55, hull = '#b8392c' }, { shared, place, sound }) {
  const object = new THREE.Group(),
    boat = createRowboat(shared, hull, { oars: false }),
    oars = createOars(boat, new THREE.MeshStandardMaterial({ color: '#c79a62', roughness: 0.7 })),
    limbs = createLimbs([TORERO]),
    p = createPerson(TORERO, 0, limbs, peopleFabric()),
    curve = new THREE.CatmullRomCurve3(
      path.map(([x, z]) => V(x, 0, z)),
      true,
    ),
    length = curve.getLength(),
    bull = new THREE.Group(),
    hide = furMaterial(shared, { key: 'bull', flow: 'y', color: '#33221b', roughness: 0.55, hair: 2.6, relief: 0.003, down: 0.9 }), // prettier-ignore
    hoof = new THREE.MeshStandardMaterial({ color: '#8a7a66', roughness: 0.4 }),
    fan = createFan(),
    snort = sometimes([16, 30], [5, 9]),
    ahead = V(),
    line = [V(), V(), V()],
    pole = V(),
    hand = V();
  // Montera: schwarze Kappe mit zwei Bommeln
  const felt = new THREE.MeshStandardMaterial({ color: '#141014', roughness: 0.95 });
  attach(p.head, new THREE.SphereGeometry(0.118, 22, 12, 0, 7, 0, 1.6).scale(1, 0.75, 1.05), felt, 0, 0.075, 0);
  for (const s of [-1, 1]) attach(p.head, new THREE.SphereGeometry(0.042, 12, 10), felt, s * 0.12, 0.09, 0);
  p.object.children[1].visible = false;

  // Stier: massige Schultern, sitzt aufrecht
  attach(
    bull,
    atRest(
      sculpt(
        loft([[-0.1, 0, 0, 0], [-0.04, 0, 0.27, 0.27], [0.2, 0, 0.35, 0.33], [0.5, 0.02, 0.38, 0.33], [0.74, 0.04, 0.33, 0.3], [0.94, 0.03, 0.2, 0.22], [1.06, 0, 0, 0]], 28).rotateX(-Math.PI / 2), // prettier-ignore
        [[[0.3, 0.72, 0], [0.15, 0.15, 0.2], 0.07]],
      ),
    ),
    hide,
  );
  const { head } = createCow(shared, { fur: '#33221b', white: '#33221b', bell: 0 });
  head.removeFromParent();
  head.position.set(0, 1.08, -0.12);
  head.scale.setScalar(1.2);
  const rose = createRose();
  rose.position.set(0.02, -0.075, -0.47);
  head.add(rose);
  attach(head, new THREE.TorusGeometry(0.035, 0.007, 8, 22), new THREE.MeshStandardMaterial({ color: '#e0b04a', metalness: 0.9, roughness: 0.2 }), 0, -0.085, -0.5); // prettier-ignore
  bull.add(head, fan.object);
  const tube = (profile) => {
      const t = createTube(profile, { seg: 14, rings: 7, soft: 0.28 });
      attach(bull, t.geometry, hide).frustumCulled = false;
      return t;
    },
    arms = [0, 1].map(() =>
      tube([
        [0, 0.13, 0.14],
        [0.8, 0.105, 0.11],
        [1.2, 0.08, 0.085],
        [2, 0.058, 0.06],
      ]),
    ),
    legs = [0, 1].map(() =>
      tube([
        [0, 0.15, 0.17],
        [0.9, 0.115, 0.12],
        [1.2, 0.08, 0.085],
        [2, 0.055, 0.06],
      ]),
    ),
    hooves = [0, 1, 2, 3].map(() => attach(bull, new THREE.CylinderGeometry(0.058, 0.075, 0.11, 16), hoof));
  bull.position.set(0, 0.2, SEAT);
  boat.add(bull);
  // Laterne am Bug, sie beleuchtet die beiden
  const post = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.5, metalness: 0.6 }),
    light = new THREE.PointLight('#ffc07a', 16, 8, 1.6);
  attach(boat, new THREE.CylinderGeometry(0.018, 0.022, 0.9, 8), post, 0, 0.62, -1.35);
  attach(boat, new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshStandardMaterial({ color: '#ffe3b0', emissive: '#ffa94a', emissiveIntensity: 5 }), 0, 1.12, -1.35).castShadow = false; // prettier-ignore
  light.position.set(0.7, 1.9, -0.5);
  boat.add(light, createGlow([[0, 1.12, -1.35]], { size: 3, strength: 0.8 }));
  litUp(bull, '#ffc090', 0.5);
  litUp(p.object, '#ffb070', 0.4);
  litUp(limbs.object, '#ffb070', 0.4);
  object.add(boat, p.object, limbs.object);
  let s = 0,
    beat = 0,
    joy = 0,
    open = 0.4;
  onCheer(place, () => (joy = 2.4));
  return {
    object,
    update(dt, time) {
      joy = Math.max(0, joy - dt);
      const was = beat;
      beat = (beat + dt / STROKE) % 1;
      if (was > beat) place.onOar?.(boat.position);
      s = (s + (speed * (0.8 + 0.45 * Math.exp(-((beat - 0.4) ** 2) * 14)) * dt) / length) % 1;
      curve.getPointAt(s, boat.position);
      curve.getTangentAt(s, ahead);
      // Das Heck liegt unter dem Gewicht des Stiers tiefer
      boat.position.y = place.waterY + 0.2 + 0.02 * Math.sin(time * 1.2);
      boat.rotation.set(0.075 + 0.012 * Math.sin(time * 1.2 + 1), Math.atan2(-ahead.x, -ahead.z), 0.03 * Math.sin(time * 1.1), 'YXZ'); // prettier-ignore
      boat.updateMatrix();
      row(p, boat, oars, beat);
      p.head.rotation.set(0.05, 0.25 * Math.sin(time * 0.4), 0);
      limbs.flush();

      if (snort.tick(dt)) {
        sound?.call('moo', { at: boat.position, level: 0.22 });
        snort.rest();
      }
      open = damp(open, joy ? 1 : 0.55 + 0.45 * smoothstep(-0.4, 0.2, Math.sin(time * 0.35)), 7, dt);
      fan.open(open);
      const wave = Math.sin(time * (joy ? 13 : 6.5)) * 0.4;
      head.rotation.set(-0.12 + 0.08 * Math.sin(time * 0.7), 0.4 * Math.sin(time * 0.33), 0.12 * Math.sin(time * 0.9) + (joy ? 0.1 * Math.sin(time * 9) : 0), 'YXZ'); // prettier-ignore
      arms.forEach((t, i) => {
        const q = i ? 1 : -1;
        line[0].set(q * 0.34, 0.74, -0.04);
        // Rechts der Fächer vor der Brust, links lässig auf dem Bootsrand
        if (i) hand.set(0.36, 0.84 + (joy ? 0.2 : 0), -0.46);
        else hand.set(-0.66, 0.24, -0.1);
        bend(line[0], hand, 0.36, 0.36, pole.set(q, -0.7, 0.3), line[1]);
        line[2].copy(hand);
        t.pose(line);
        hooves[i].position.copy(hand);
        hooves[i].rotation.set(i ? 0.6 : 0, 0, i ? 0 : 0.7);
      });
      fan.object.position.set(0.36, 0.88 + (joy ? 0.2 : 0), -0.5);
      fan.object.rotation.set(-0.15 + wave * 0.5, 0.5 + wave, 0.35);
      legs.forEach((t, i) => {
        const q = i ? 1 : -1;
        line[0].set(q * 0.17, 0.06, -0.08);
        hand.set(q * 0.2, lerp(-0.14, -0.12, i), -0.72);
        bend(line[0], hand, 0.42, 0.42, pole.set(q * 0.4, 1, -0.2), line[1]);
        line[2].copy(hand);
        t.pose(line);
        hooves[i + 2].position.copy(hand);
      });
    },
  };
}
