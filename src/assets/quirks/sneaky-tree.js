import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { createSpruces } from '../alpine/spruce.js';
import { createTreeLights } from '../fairy-lights.js';
import { attach, between, onCheer } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';
import { Batch } from '../street/batch.js';

const LOOK = { top: '#1f3a24', pants: '#c22b2f', shoes: '#2a1a12', hair: '#2a1d14' };

/**
 * Ein geschmückter Weihnachtsbaum schleicht auf Zehenspitzen über den Markt. Sobald ein Punkt fällt, steht er still und tut, als wäre nichts.
 *   path: Punkte [x, z], er schleicht hin und wieder zurück, height: Höhe in Metern
 */
export function createSneakyTree({ path, height = 2.7, speed = 0.8 }, { place, sound }) {
  const object = new THREE.Group(),
    tree = new THREE.Group(),
    limbs = createLimbs([LOOK]),
    p = createPerson(LOOK, 0, limbs, peopleFabric(), 1.1),
    lights = createTreeLights([0, 0, 0], height, { turns: 6, count: 60, wide: 0.27, colors: ['#ffd08a', '#ff5a3a', '#ffd08a', '#ffd08a'] }), // prettier-ignore
    curve = new THREE.CatmullRomCurve3(path.map(([x, z]) => V(x, 0, z))),
    length = curve.getLength(),
    ahead = V(),
    hand = V(),
    pole = V(),
    foot = V(),
    white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, emissive: '#fff4dc', emissiveIntensity: 0.55 }), // prettier-ignore
    black = new THREE.MeshStandardMaterial({ color: '#0c0a0c', roughness: 0.1 }),
    balls = new Batch(),
    eyes = new THREE.Group();
  tree.add(createSpruces([{ x: 0, y: 0.15, z: 0, h: height }], 9, { fine: true, shadow: true }), lights.object);
  // Christbaumkugeln und Stern
  const gold = new THREE.MeshStandardMaterial({ color: '#ffb52a', emissive: '#ff9a1a', emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.3 }), // prettier-ignore
    red = new THREE.MeshStandardMaterial({ color: '#c81e28', emissive: '#a01018', emissiveIntensity: 0.4, metalness: 0.4, roughness: 0.2 }), // prettier-ignore
    star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2,
      r = i % 2 ? 0.085 : 0.2;
    star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  attach(tree, new THREE.ExtrudeGeometry(star, { depth: 0.05, bevelSize: 0.015, bevelThickness: 0.02, bevelSegments: 1 }).translate(0, 0, -0.025), gold, 0, height + 0.12, 0); // prettier-ignore
  for (let i = 0; i < 22; i++) {
    const t = 1 - Math.sqrt(1 - ((i + 0.6) / 22) * 0.9),
      a = i * 2.4 + 0.6,
      r = height * 0.25 * (1 - t) + 0.03;
    balls.add(
      i % 3 ? 'red' : 'gold',
      new THREE.SphereGeometry(0.075, 14, 10),
      Math.cos(a) * r,
      height * (0.13 + 0.8 * t),
      Math.sin(a) * r,
    );
  }
  tree.add(balls.build({ red, gold }));
  // Zwei Augen spähen zwischen den Zweigen hervor, zum Platz (+z)
  const pupils = [-1, 1].map((s) => {
    attach(eyes, new THREE.SphereGeometry(0.085, 20, 14), white, s * 0.1, 0, 0);
    return attach(eyes, new THREE.SphereGeometry(0.04, 14, 10), black, s * 0.1, 0, 0.062);
  });
  eyes.position.set(0, height * 0.5, height * 0.16);
  tree.add(eyes);
  p.object.visible = false;
  object.add(tree, p.object, limbs.object);

  let s = 0.12,
    way = 1,
    go = 0,
    hide = 0,
    left = 4,
    pause = 0,
    phase = 0,
    lean = 0;
  onCheer(place, () => (hide = between([3, 4.2])));
  return {
    object,
    update(dt, time) {
      hide -= dt;
      // Von selbst bleibt er auch mal stehen und lugt nach links und rechts
      if ((left -= dt) < 0) {
        pause = pause ? 0 : 1;
        left = pause ? between([1.5, 3]) : between([4, 8]);
      }
      const still = hide > 0 || pause;
      go = damp(go, still ? 0 : 1, hide > 0 ? 14 : 5, dt);
      const crouch = damp(object.userData.crouch ?? 0, hide > 0 ? 1 : 0, 9, dt);
      object.userData.crouch = crouch;
      // Schleichen: jeder Schritt ein Ruck, dazwischen ein Zögern
      const creep = speed * go * (0.55 + 0.75 * Math.max(0, Math.sin(phase * Math.PI * 4)));
      s += (way * creep * dt) / length;
      if (s > 0.995 || s < 0.005) {
        way = -way;
        s = clamp(s, 0.005, 0.995);
      }
      phase = (phase + (creep * dt) / 1.0 + (go > 0.2 ? dt * 0.12 : 0)) % 1;
      curve.getPointAt(s, tree.position);
      curve.getTangentAt(s, ahead).multiplyScalar(way);
      const { x, z } = tree.position,
        y = place.ground(x, z).y,
        yaw = Math.atan2(-ahead.x, -ahead.z);
      lean = damp(lean, go * 0.1, 4, dt);
      p.object.position.set(x, y, z);
      p.object.rotation.y = yaw;
      const step = Math.sin(phase * Math.PI * 2);
      p.trunk.position.set(0, 0.8 - 0.42 * crouch + 0.03 * Math.abs(step) * go, 0);
      p.trunk.rotation.set(0, 0, 0);
      p.ready();
      for (const k of [0, 1]) {
        const a = phase * Math.PI * 2 + k * Math.PI,
          up = Math.max(0, Math.sin(a)) * go;
        p.leg(k, foot.set((k ? 1 : -1) * 0.12, 0.13 + 0.26 * up, -0.3 * Math.cos(a) * go), pole.set((k ? 1 : -1) * 0.2, 0, -1), { toe: 0.35 * go }); // prettier-ignore
        // Die Arme stecken im Baum und halten den Stamm
        p.arm(k, hand.set((k ? 1 : -1) * 0.05, p.trunk.position.y + 0.45, -0.12), pole.set(k ? 1 : -1, -0.3, 0));
      }
      tree.position.y = y + 0.56 - 0.5 * crouch + 0.05 * Math.abs(step) * go;
      tree.rotation.set(ahead.z * lean, 0, -ahead.x * lean + 0.05 * step * go);
      // Augen: beim Schleichen nach vorn, beim Lauern hin und her, ertappt geradeaus
      const look = hide > 0 ? 0 : pause ? Math.sin(time * 2.6) : ahead.x * 0.8,
        blink = Math.sin(time * 1.3) > 0.985 || Math.sin(time * 0.77 + 2) > 0.99;
      pupils.forEach((m, i) => (m.position.x = (i ? 0.1 : -0.1) + 0.045 * look));
      eyes.scale.y = damp(eyes.scale.y, blink ? 0.08 : hide > 0 ? 1.25 : 1, 20, dt);
      lights.update(time);
      if (go > 0.5 && smoothstep(0.96, 1, Math.abs(step)) > 0.9 && Math.random() < dt * 2)
        sound?.call('crunch', { at: tree.position, level: 0.12 });
      limbs.flush();
    },
  };
}
