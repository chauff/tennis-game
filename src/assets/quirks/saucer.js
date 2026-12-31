import * as THREE from 'three';
import { damp, lerp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { createBeam } from '../beam.js';
import { createGlow } from '../glow.js';
import { attach, onCheer, sometimes } from '../helpers.js';
import { createSeal } from '../seal.js';

const LAMPS = 18;

/** Fliegende Untertasse, 6,4 m breit, mit Glaskuppel und Pilot. Der Strahl geht nach unten. */
export function createSaucer() {
  const object = new THREE.Group(),
    metal = new THREE.MeshStandardMaterial({ color: '#c9d2da', metalness: 0.85, roughness: 0.24, emissive: '#7f9ab4', emissiveIntensity: 0.12 }), // prettier-ignore
    profile = [[0, -0.62], [0.9, -0.6], [1.15, -0.42], [2.2, -0.24], [3.05, -0.04], [3.2, 0.05], [3.05, 0.13], [2.1, 0.36], [1.4, 0.62], [1.25, 0.66], [0, 0.66]].map((q) => new THREE.Vector2(...q)), // prettier-ignore
    hull = attach(object, new THREE.LatheGeometry(profile, 72), metal),
    glass = new THREE.MeshPhysicalMaterial({ color: '#cfeef2', roughness: 0.04, transparent: true, opacity: 0.3, clearcoat: 1, depthWrite: false }), // prettier-ignore
    pilot = new THREE.Group(),
    skin = new THREE.MeshStandardMaterial({ color: '#7fce5a', roughness: 0.45, emissive: '#7fce5a', emissiveIntensity: 0.45 }), // prettier-ignore
    dark = new THREE.MeshStandardMaterial({ color: '#0c0a14', roughness: 0.05 });
  hull.castShadow = false;
  // Pilot: großer Kopf, große Augen, Fühler
  attach(pilot, new THREE.SphereGeometry(0.5, 30, 22).scale(1, 0.88, 0.9), skin, 0, 0.42, 0);
  attach(pilot, new THREE.CapsuleGeometry(0.22, 0.3, 6, 16), skin, 0, -0.1, 0);
  for (const s of [-1, 1]) {
    attach(pilot, new THREE.SphereGeometry(0.17, 22, 16).scale(0.8, 1.15, 0.6), dark, s * 0.21, 0.42, -0.38).rotation.z = s * 0.35; // prettier-ignore
    attach(pilot, new THREE.CylinderGeometry(0.02, 0.028, 0.4, 8).translate(0, 0.2, 0), skin, s * 0.16, 0.8, 0).rotation.z = -s * 0.4; // prettier-ignore
    attach(pilot, new THREE.SphereGeometry(0.06, 12, 10), skin, s * 0.33, 1.19, 0);
  }
  pilot.position.y = 0.75;
  object.add(pilot);
  const dome = attach(object, new THREE.SphereGeometry(1.3, 40, 20, 0, 7, 0, 1.57).scale(1, 1.02, 1), glass, 0, 0.62, 0); // prettier-ignore
  dome.castShadow = false;
  dome.renderOrder = 3;
  const lamps = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.115, 12, 8),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      LAMPS,
    ),
    m = new THREE.Matrix4(),
    c = new THREE.Color(),
    points = Array.from({ length: LAMPS }, (_, i) => {
      const a = (i / LAMPS) * Math.PI * 2;
      return [Math.cos(a) * 2.72, -0.13, Math.sin(a) * 2.72];
    });
  points.forEach((p, i) => {
    lamps.setMatrixAt(i, m.makeTranslation(...p));
    lamps.setColorAt(i, c.set('#ffd58a'));
  });
  const beam = createBeam({ length: 13, spread: 0.17, start: 0.7, color: '#a8ffd0', strength: 0 });
  beam.object.rotation.x = -Math.PI / 2;
  beam.object.position.y = -0.5;
  object.add(lamps, createGlow(points, { color: '#ffd58a', size: 1.5, strength: 0.5 }), beam.object, createGlow([[0, 1.3, 0]], { color: '#9cff7a', size: 5, strength: 0.4 })); // prettier-ignore
  return {
    object,
    pilot,
    beam,
    /** Lauflicht rundherum, `wild` 0..1: alle blitzen. */
    shine(time, wild) {
      for (let i = 0; i < LAMPS; i++) {
        const run = 0.35 + 1.5 * Math.max(0, Math.cos((i / LAMPS) * Math.PI * 6 - time * 5)) ** 4,
          flash = 0.3 + 2 * (Math.sin(time * 26 + i * 2.4) > 0);
        c.set(i % 3 ? '#ffd58a' : '#8affc0').multiplyScalar(lerp(run, flash, wild));
        lamps.setColorAt(i, c);
      }
      lamps.instanceColor.needsUpdate = true;
    },
  };
}

/**
 * Eine fliegende Untertasse kommt vom Horizont, zieht eine Robbe hoch, betrachtet sie von allen Seiten, setzt sie wieder ab und verschwindet.
 *   at: [x, z] dort liegt die Robbe, height: so hoch schwebt die Untertasse, far: [x, y, z] Punkt am Horizont, every / first: Pausen in Sekunden
 */
export function createSaucerVisit(
  { at: [x, z], face = 0.6, height = 9, far = [-900, 330, -2600], size = 1, every = [14, 26], first = [3, 5] },
  { shared, place, sound },
) {
  const object = new THREE.Group(),
    ship = createSaucer(),
    seal = createSeal(shared, 'hell'),
    trip = sometimes(every, first),
    floor = place.ground(x, z).y - 0.1,
    hover = V(x, floor + height, z),
    home = V(...far),
    away = V(-far[0] * 0.8, far[1] * 1.5, far[2]);
  seal.object.scale.setScalar(1.75);
  ship.object.scale.setScalar(size);
  ship.object.position.copy(home);
  ship.object.visible = false;
  object.add(ship.object, seal.object);
  let run = null,
    lift = 0,
    beam = 0,
    wild = 0,
    fright = 0,
    spin = face,
    t = 0,
    step = 0;
  onCheer(place, () => (wild = 1));
  function* phase(seconds, make) {
    for (let q = 0; q < 1;) {
      q = Math.min(1, q + step / seconds);
      make(q);
      yield;
    }
  }
  function* visit() {
    const o = ship.object;
    o.visible = true;
    sound?.call('saucer', { at: hover, level: 0.3 });
    // Rast heran und bremst weich ab
    yield* phase(5.5, (q) => {
      const k = 1 - (1 - q) ** 4;
      o.position.lerpVectors(home, hover, k);
      o.position.y += Math.sin(k * Math.PI) * -40 * (1 - q);
    });
    yield* phase(1, (q) => (beam = q));
    sound?.call('seal', { at: seal.object.position, level: 0.35 });
    fright = 1;
    yield* phase(4, (q) => (lift = smoothstep(0, 1, q)));
    sound?.call('saucer', { at: hover, level: 0.22 });
    yield* phase(6.5, () => {});
    yield* phase(4, (q) => (lift = 1 - smoothstep(0, 1, q)));
    fright = 0;
    yield* phase(1, (q) => (beam = 1 - q));
    yield* phase(4, (q) => {
      const k = q ** 4;
      o.position.lerpVectors(hover, away, k);
    });
    o.visible = false;
  }
  return {
    object,
    update(dt, time) {
      t = time;
      step = dt;
      if (run) {
        if (run.next().done) {
          run = null;
          trip.rest();
        }
      } else if (trip.tick(dt)) run = visit();
      wild = Math.max(0, wild - dt * 0.6);
      if (ship.object.visible) {
        const o = ship.object;
        ship.beam.strength = beam * 1.5 * (0.9 + 0.1 * Math.sin(t * 17));
        ship.beam.update(dt);
        ship.shine(t, wild > 0.1 ? 1 : 0);
        o.rotation.set(0.07 * Math.sin(t * 1.3) + 0.12 * wild * Math.sin(t * 9), t * 0.5, 0.07 * Math.sin(t * 1.1 + 1));
        ship.pilot.rotation.set(0.25 * beam, -t * 0.5 + Math.PI + 0.4 * Math.sin(t * 0.9), 0.12 * Math.sin(t * 2.1));
      }
      const h = seal.object;
      spin += dt * 1.1 * lift;
      h.position.set(x + 0.12 * lift * Math.sin(t * 1.7), floor + lift * (height * 0.46 + 0.25 * Math.sin(t * 1.2)), z);
      h.rotation.set(0.22 * lift * Math.sin(t * 0.8), spin, 0.18 * lift * Math.sin(t * 1.1), 'YXZ');
      const up = damp(lift, Math.max(lift, beam * 0.6), 6, dt);
      seal.pose({
        head: 0.1 + 0.8 * up,
        tail: 0.08 + 0.75 * lift + 0.15 * lift * Math.sin(t * 5),
        turn: 0.2 * Math.sin(t * 0.5) + 0.5 * lift * Math.sin(t * 2.2),
        nod: 0,
        roll: 0,
        wave: fright * lift * (0.5 + 0.5 * Math.sin(t * 11)),
        breath: Math.sin(t * 1.6),
      });
    },
  };
}
