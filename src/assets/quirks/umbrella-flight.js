import * as THREE from 'three';
import { clamp, damp, lerp } from '../../core/noise.js';
import { V } from '../animal.js';
import { createGlow } from '../glow.js';
import { sometimes } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric, standing } from '../people.js';
import { createUmbrellas } from '../umbrellas.js';

const LOOK = {
  top: '#26304a',
  coat: '#2a4a9a',
  pants: '#1c1a22',
  shoes: '#15110f',
  hair: '#3a2012',
  long: true,
  style: 'dutt',
  straw: { color: '#20242e', band: '#c8322b' },
  scarf: '#c8322b',
  gloves: '#efe6d6',
};
/** So hoch über dem Hüftgelenk hält die Hand den Griff, und so viel größer als normal ist der Schirm. */
const GRIP = V(0.13, 0.86, -0.1),
  SIZE = 1.75;

/**
 * Eine Dame schwebt am aufgespannten Schirm durch die Straße, die Reisetasche in der Hand.
 *   path: [[x, y, z], …] von einem Versteck zum anderen (hinter Dächern oder außerhalb des Bilds), y ist die Höhe der Füße
 *   speed: Meter pro Sekunde, every, first: Pausen in Sekunden
 */
export function createUmbrellaFlight({ path, speed = 1.7, every = [18, 36], first = [4, 8] }, { atmosphere }) {
  const object = new THREE.Group(),
    curve = new THREE.CatmullRomCurve3(
      path.map((p) => V(...p)),
      false,
      'centripetal',
    ),
    length = curve.getLength(),
    limbs = createLimbs([LOOK]),
    p = createPerson(LOOK, 0, limbs, peopleFabric()),
    umbrella = createUmbrellas(1, ['#d8232a']),
    leather = new THREE.MeshStandardMaterial({ color: '#7a4a26', roughness: 0.6 }),
    bag = new THREE.Group(),
    trip = sometimes(every, first),
    at = V(),
    ahead = V(),
    hand = V(),
    pole = V(),
    foot = V(),
    m = new THREE.Matrix4(),
    grow = new THREE.Matrix4().makeScale(SIZE, SIZE, SIZE),
    hip = standing(p.body);
  p.object.children[1].visible = false;
  // Reisetasche: gewölbter Teppichstoff mit Messingbügel
  const cloth = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 14).scale(0.23, 0.15, 0.1).translate(0, -0.2, 0),
      new THREE.MeshStandardMaterial({ color: '#8c3a3f', roughness: 0.95 }),
    ),
    clasp = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.018, 0.32, 4, 10).rotateZ(Math.PI / 2).translate(0, -0.075, 0),
      new THREE.MeshStandardMaterial({ color: '#d2a24a', metalness: 0.8, roughness: 0.3 }),
    ),
    grip = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 8, 20, Math.PI).translate(0, -0.07, 0), leather);
  bag.add(cloth, clasp, grip);
  for (const c of bag.children) c.castShadow = true;
  object.add(p.object, limbs.object, umbrella.object, bag);
  if (atmosphere.stars > 0) {
    // Nachts leuchtet eine Laterne am Bügel der Tasche und von unten in den Schirm
    const flame = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 14, 10).scale(1, 1.25, 1),
      new THREE.MeshBasicMaterial({ color: '#ffe2a6' }),
    );
    flame.position.set(-0.24, -0.02, 0);
    bag.add(flame, createGlow([[-0.24, -0.02, 0]], { size: 3.4, strength: 0.75 }));
    for (const [part, color, k] of [
      [umbrella.object, '#ff3a28', 0.32],
      [p.object, '#ffb070', 0.11],
      [limbs.object, '#ffb070', 0.11],
    ])
      part.traverse((o) => {
        if (!o.isMesh || !o.material.emissive) return;
        o.material = o.material.clone();
        o.material.emissive.set(color);
        o.material.emissiveIntensity = k;
      });
  }
  let s = -1,
    dir = 1,
    yaw = null,
    tilt = 0;
  const hide = () => {
    s = -1;
    object.visible = false;
    p.park();
    limbs.flush();
    trip.rest();
  };
  /** `k` 0..1 ist die Stelle auf dem Weg. */
  const start = (k = 0) => {
    s = k;
    object.visible = p.object.visible = true;
  };
  hide();
  return {
    object,
    start,
    update(dt, time) {
      if (s < 0) {
        if (trip.tick(dt)) start();
        else return;
      }
      s += (speed * dt * (1 + 0.25 * Math.sin(time * 0.7))) / length;
      if (s >= 1) {
        dir = -dir;
        return hide();
      }
      const k = dir > 0 ? s : 1 - s,
        gust = Math.sin(time * 1.3) * 0.5 + Math.sin(time * 0.61 + 2) * 0.5;
      curve.getPointAt(k, at);
      curve.getPointAt(clamp(k + dir * 0.02), ahead);
      at.y += 0.25 * gust;
      const way = Math.atan2(at.x - ahead.x, at.z - ahead.z),
        turn = Math.atan2(Math.sin(way - (yaw ?? way)), Math.cos(way - (yaw ?? way)));
      yaw = (yaw ?? way) + turn * Math.min(1, dt * 1.6);
      // Sie hängt wie ein Pendel am Schirm, die Füße bleiben etwas zurück
      tilt = damp(tilt, 0.12 + 0.07 * gust * (1 + atmosphere.wind), 2, dt);
      p.object.position.copy(at);
      p.object.rotation.set(-tilt, yaw + 0.12 * Math.sin(time * 0.5), 0.07 * Math.sin(time * 0.9), 'YXZ');
      p.trunk.position.set(0, hip, 0);
      p.trunk.rotation.set(0.05, 0, -0.03);
      p.head.rotation.set(-0.08 + 0.05 * Math.sin(time * 0.8), 0.35 * Math.sin(time * 0.43), 0);
      p.ready();
      for (const q of [0, 1]) {
        const e = q ? 1 : -1;
        p.leg(q, foot.set(e * 0.075, 0.1 + (q ? 0.015 : 0), 0.05 + 0.05 * Math.sin(time * 1.1 + q)), pole.set(e * 0.1, 0, -1), { toe: 0.55, turn: 0.55 }); // prettier-ignore
      }
      p.fromTrunk(hand.copy(GRIP));
      p.arm(1, hand, pole.set(0.8, -0.2, 0.2));
      m.makeTranslation(hand.x, hand.y, hand.z).multiply(grow).premultiply(p.object.matrix);
      umbrella.set(0, m);
      umbrella.flush();
      hand.set(-0.27, hip - 0.12, lerp(-0.02, -0.08, gust));
      p.arm(0, hand, pole.set(-0.6, -0.4, 0.8));
      bag.position.copy(hand).applyMatrix4(p.object.matrix);
      bag.rotation.set(0.1 * gust, p.object.rotation.y + 1.4, 0.06 * Math.sin(time * 1.4));
      limbs.flush();
    },
  };
}
