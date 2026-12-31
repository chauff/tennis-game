import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { clamp, damp, lerp } from '../../core/noise.js';
import { V, span } from '../animal.js';
import { createBursts } from '../burst.js';
import { createDog } from '../dogs.js';
import { between, sometimes } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';
import { Batch } from '../street/batch.js';

const MUSHER = {
    top: '#2f6a86',
    coat: '#2a5f7a',
    pants: '#23262c',
    shoes: '#5a3f2a',
    hair: '#8a5a32',
    beard: true,
    beanie: '#b8322c',
    band: '#efe7d8',
    scarf: '#efe7d8',
    gloves: '#2a2320',
  },
  /** Länge eines Galoppsprungs und Abstand der Hundepaare in Metern. */
  LEAP = 1.5,
  PAIR = 1.75,
  FIRST = 3.1;

/** Hölzerner Schlitten mit Kufen, Lehne und einem festgezurrten Packen, vorn bei -z. */
function createSled() {
  const b = new Batch(),
    wood = '#a8794a',
    rod = (a, e, r = 0.018, c = wood) => {
      const d = e.clone().sub(a),
        g = new THREE.CylinderGeometry(r, r, d.length(), 7).applyQuaternion(
          new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()),
        );
      a.add(e).multiplyScalar(0.5);
      b.add('m', g, a.x, a.y, a.z, c);
    };
  for (const s of [-1, 1]) {
    b.box('m', 0.05, 0.025, 2.1, s * 0.27, 0.02, 0.25, '#c9ccd0');
    rod(V(s * 0.27, 0.02, -0.8), V(s * 0.24, 0.32, -1.12));
    for (const z of [-0.6, 0, 0.55]) rod(V(s * 0.27, 0.02, z), V(s * 0.23, 0.28, z));
    rod(V(s * 0.23, 0.28, -0.95), V(s * 0.23, 0.28, 0.7));
    rod(V(s * 0.25, 0.2, 0.5), V(s * 0.21, 1.02, 0.82));
    rod(V(s * 0.24, 0.45, -0.6), V(s * 0.22, 0.62, 0.68), 0.013);
  }
  rod(V(-0.24, 0.32, -1.12), V(0.24, 0.32, -1.12), 0.022);
  rod(V(-0.23, 1.02, 0.82), V(0.23, 1.02, 0.82), 0.022);
  for (let i = 0; i < 8; i++) b.box('m', 0.46, 0.02, 0.12, 0, 0.29, -0.85 + i * 0.19, '#8a6038');
  // Gepäck: Plane, Fell und Riemen
  b.add('m', new THREE.CapsuleGeometry(0.2, 0.75, 6, 14).rotateX(Math.PI / 2).scale(1.05, 0.85, 1), 0, 0.46, -0.25, '#7a2f28'); // prettier-ignore
  b.add('m', new THREE.CapsuleGeometry(0.13, 0.3, 6, 14).rotateZ(Math.PI / 2), 0, 0.62, 0.28, '#d9cbb4');
  for (const z of [-0.5, -0.05]) b.add('m', new THREE.TorusGeometry(0.212, 0.012, 6, 24).scale(1.05, 0.88, 1.4), 0, 0.46, z, '#26231f'); // prettier-ignore
  return b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }) });
}

/**
 * Hundeschlitten, der ab und zu vorbeikommt: Huskys zu zweit im Galopp, dahinter der Schlitten mit Fahrer, Schnee stiebt auf.
 *   path: Strecke als [[x, z], …], sie wird abwechselnd in beide Richtungen gefahren, pairs: Hundepaare, speed: Meter pro Sekunde
 *   every: Pause bis zur nächsten Fahrt, first: bis zur ersten
 */
export function createHuskySled(
  { path, pairs = 3, speed = 7.5, every = [16, 34], first = [1, 3] },
  { shared, place, sound },
) {
  const n = Math.max(1, Math.round(pairs * (quality.scatter < 0.5 ? 0.67 : 1))),
    object = new THREE.Group(),
    snow = createBursts(object, { count: 260 }),
    curve = new THREE.CatmullRomCurve3(
      path.map(([x, z]) => V(x, 0, z)),
      false,
      'centripetal',
    ),
    length = curve.getLength(),
    team = new THREE.Group(),
    sled = createSled(),
    limbs = createLimbs([MUSHER]),
    driver = createPerson(MUSHER, 0, limbs, peopleFabric()),
    rope = new THREE.MeshStandardMaterial({ color: '#26364a', roughness: 0.9 }),
    lines = Array.from({ length: n * 3 }, () => new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 5).translate(0, 0.5, 0), rope)), // prettier-ignore
    dogs = Array.from({ length: n * 2 }, (_, i) => {
      const d = createDog(shared, i % 3 === 1 ? 'schlittenhund' : 'husky');
      d.object.scale.setScalar(1.12);
      team.add(d.object);
      return { ...d, back: FIRST + Math.floor(i / 2) * PAIR, side: i % 2 ? 1 : -1, phase: i * 0.29, turn: 0 };
    }),
    trip = sometimes(every, first),
    at = V(),
    next = V(),
    p = V(),
    q = V(),
    hand = V(),
    pole = V(),
    foot = V(),
    /** Punkt der Strecke bei `s` Metern, `dir` gibt die Fahrtrichtung an. */
    along = (s, dir, out) => curve.getPointAt(clamp((dir > 0 ? s : length - s) / length), out);
  team.add(sled, limbs.object, driver.object, ...lines);
  object.add(team);
  team.visible = false;
  // Der Weiche Schatten unter dem Fahrer läge in der Luft
  driver.object.children[1].visible = false;
  const reach = FIRST + (n - 1) * PAIR + 1.2;
  let s = -1,
    dir = 1,
    v = 0,
    puff = 0,
    bark = 0,
    y = 0;
  /** Setzt `node` auf die Strecke, `off`: seitlicher Versatz. Liefert die Drehung. */
  function put(node, dist, off, dt) {
    along(dist, dir, at);
    along(Math.min(dist + 0.6, length), dir, next);
    if (dist + 0.6 > length) next.copy(at).add(p.copy(at).sub(along(length - 1, dir, q)));
    const turn = Math.atan2(at.x - next.x, at.z - next.z),
      c = Math.cos(turn),
      k = Math.sin(turn);
    node.position.set(at.x + c * off, 0, at.z - k * off);
    node.position.y = (place.footing ?? ((a, b) => place.ground(a, b).y))(node.position.x, node.position.z);
    node.rotation.y = turn;
    return dt;
  }
  return {
    object,
    update(dt, time) {
      snow.update(dt);
      if (s < 0) {
        if (!trip.tick(dt)) return;
        s = 0;
        v = speed;
        team.visible = true;
        bark = 1;
        sound?.call('jingle', { level: 0.3, far: 0.4 });
      }
      v = damp(v, speed * (0.95 + 0.08 * Math.sin(time * 0.7)), 1.5, dt);
      s += v * dt;
      if (s + reach > length) {
        s = -1;
        dir = -dir;
        team.visible = false;
        trip.rest();
        return;
      }
      put(sled, s, 0, dt);
      // Der Schlitten gleitet über kleine Buckel hinweg und neigt sich in die Kurve
      y = damp(y, sled.position.y, 9, dt);
      sled.position.y = y + 0.02;
      sled.rotation.z = Math.sin(time * 5.2) * 0.02;
      sled.rotation.x = Math.sin(time * 6.7) * 0.012;
      sled.updateMatrix();
      for (const d of dogs) {
        put(d.object, s + d.back + Math.sin(time * 1.3 + d.phase * 9) * 0.08, d.side * 0.34, dt);
        d.phase += (v * dt) / LEAP;
        d.pose({ phase: d.phase, run: 1, wag: 0, look: 0.1 * Math.sin(time * 1.1 + d.back), time: time + d.phase });
      }
      // Leinen: eine in der Mitte, von ihr eine zu jedem Hund
      p.set(0, 0.32, -1.12).applyMatrix4(sled.matrix);
      for (let i = 0; i < n; i++) {
        const [a, b] = [dogs[i * 2].object.position, dogs[i * 2 + 1].object.position];
        q.copy(a)
          .add(b)
          .multiplyScalar(0.5)
          .setY(lerp(a.y, b.y, 0.5) + 0.42);
        span(lines[i * 3], p, q);
        for (const k of [0, 1]) {
          const d = dogs[i * 2 + k].object;
          at.set(0, 0.5, 0.12).applyMatrix4((d.updateMatrix(), d.matrix));
          span(lines[i * 3 + 1 + k], q, at);
        }
        p.copy(q);
      }
      // Der Fahrer steht hinten auf den Kufen, die Hände am Griff
      driver.object.position.set(0, 0.03, 1.02).applyMatrix4(sled.matrix);
      driver.object.rotation.set(0, sled.rotation.y, sled.rotation.z);
      const dip = 0.05 + 0.02 * Math.sin(time * 6.7);
      driver.trunk.position.set(0, 0.86 - dip, 0.02);
      driver.trunk.rotation.set(-0.16, 0, 0);
      driver.head.rotation.set(0.1, 0.3 * Math.sin(time * 0.5), 0);
      driver.ready();
      for (const k of [0, 1]) {
        const side = k ? 1 : -1;
        driver.arm(k, hand.set(side * 0.18, 1.03, -0.22), pole.set(side * 0.7, -1, 0.3));
        driver.leg(k, foot.set(side * 0.27, 0.09, -0.02), pole.set(side * 0.2, 0, -1));
      }
      limbs.flush();
      if ((puff -= dt) < 0) {
        puff = 0.05;
        const d = dogs[Math.floor(Math.random() * dogs.length)].object.position;
        snow.at(at.copy(d).setY(d.y + 0.06), 0.24);
        snow.at(at.set((Math.random() - 0.5) * 0.6, 0.04, 1.2).applyMatrix4(sled.matrix), 0.3);
      }
      if ((bark -= dt) < 0) {
        bark = between([2.5, 6]);
        sound?.call('bark', { at: sled.position, level: between([0.2, 0.4]) });
      }
    },
  };
}
