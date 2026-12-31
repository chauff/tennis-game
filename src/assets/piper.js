import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import { Concert } from '../music/concert.js';
import { bagpipe } from '../music/instruments.js';
import { PRACTICE } from '../music/practice.js';
import { V } from './animal.js';
import { createBoatErrand } from './boat-errand.js';
import { tartanCloth } from './kilt.js';
import { createLimbs, createPerson, peopleFabric, standing } from './people.js';
import { createReceiver } from './quirks/phone-box.js';
import { Batch } from './street/batch.js';

const LOOK = {
  top: '#26324a',
  front: { shirt: '#ece7d8', bow: '#7a231f' },
  kilt: '#7c2620',
  socks: '#e4ddca',
  shoes: '#171412',
  hair: '#8d857a',
  beard: true,
};
const UP = V(0, 1, 0),
  WOOD = '#1c1614',
  MOUNT = '#e9e0c8';
/** Griffe an der Spielpfeife im Raum des Rumpfs, links oben, rechts unten. */
const GRIP = [V(-0.045, 0.2, -0.292), V(0.005, 0.075, -0.33)],
  STOCK = V(-0.075, 0.275, -0.255);

/** Pfeife von a nach b mit hellen Ringen, `r`: Radius am Anfang und am Ende. */
function pipe(b, a, e, [r0, r1], rings = [0, 1]) {
  const d = e.clone().sub(a),
    l = d.length(),
    turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()),
    part = (r, s, len, t, color) => {
      const c = a.clone().addScaledVector(d, t);
      b.add('m', new THREE.CylinderGeometry(s, r, len, 12).applyQuaternion(turn), c.x, c.y, c.z, color);
    };
  part(r0, r1, l, 0.5, WOOD);
  for (const t of rings) part(lerp(r0, r1, t) * 1.5, lerp(r0, r1, t) * 1.5, 0.022, t, MOUNT);
}

/** Dudelsack unter dem linken Arm: Sack mit Karobezug, Mundrohr, Spielpfeife und drei Brummer über der Schulter. */
function createBagpipe(cover) {
  const b = new Batch(),
    g = new THREE.Group(),
    root = V(-0.17, 0.36, -0.1);
  // Brummer: der Bass am längsten, alle mit Schnüren verbunden
  const drones = [
    [V(-0.33, 1.2, 0.2), 0.021],
    [V(-0.25, 0.92, 0.2), 0.016],
    [V(-0.17, 0.9, 0.22), 0.016],
  ].map(([top, r], i) => {
    const from = root.clone().add(V(-0.03 + i * 0.03, 0, i * 0.02));
    pipe(b, from, top, [r, r * 0.82], [0.12, 0.42, 0.66, 1]);
    b.add('m', new THREE.SphereGeometry(r * 1.9, 12, 8).scale(1, 0.8, 1), top.x, top.y, top.z, MOUNT);
    return (t) => from.clone().lerp(top, t);
  });
  for (const [p, q] of [
    [0, 1],
    [1, 2],
  ]) {
    const curve = new THREE.QuadraticBezierCurve3(
      drones[p](0.7),
      drones[p](0.55)
        .add(drones[q](0.55))
        .multiplyScalar(0.5)
        .add(V(0, -0.1, 0.02)),
      drones[q](0.8),
    );
    b.add('m', new THREE.TubeGeometry(curve, 10, 0.006, 5), 0, 0, 0, '#b8322c');
  }
  pipe(b, V(-0.13, 0.36, -0.2), V(0, 0.672, -0.118), [0.013, 0.008], [0, 0.55]);
  pipe(b, STOCK, V(0.018, 0.01, -0.35), [0.013, 0.017], [0, 0.98]);
  const pipes = b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }) }),
    bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.26, 8, 20), tartanCloth(cover, 3, 2));
  bag.position.set(-0.155, 0.255, -0.12);
  bag.rotation.set(1.25, 0, 0.25, 'YXZ');
  bag.castShadow = bag.receiveShadow = true;
  g.add(pipes, bag);
  return { object: g, bag };
}

/** Schiffchenmütze mit rotem Bommel und Karoband. */
function createGlengarry() {
  const b = new Batch();
  b.add('m', new THREE.SphereGeometry(1, 24, 14).scale(0.097, 0.07, 0.128), 0, 0.083, 0.005, '#1d2436', { rx: -0.08 });
  b.add('m', new THREE.CylinderGeometry(0.097, 0.099, 0.028, 28, 1, true).scale(1, 1, 1.24), 0, 0.066, 0, '#a32e28', {
    rx: -0.08,
  });
  b.add('m', new THREE.SphereGeometry(0.018, 10, 8), 0, 0.152, 0.0, '#c23a30');
  return b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }) });
}

/** Wie der Dudelsack im Gras liegt: Abstand zum Spieler und Drehung. */
const LAID = {
  at: V(-0.15, 0.12, -0.45),
  turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, 0, 1.5)),
};

/**
 * Dudelsackspieler, der übt: Er spielt ein Stück, verspielt sich, setzt neu an und macht danach `pause` Sekunden Pause.
 * at: [x, z], face: Blickrichtung (0 = nach -z), level: Lautstärke. Was er spielt, steht in src/music/practice.js.
 * phone: { mooring, shore, loop } Klingelt die Telefonzelle auf dem See, hört er auf, rudert hin, telefoniert und kommt zurück (boat-errand.js).
 */
export function createPiper({ at: [x, z], face = 2.6, level = 0.5, pause = 45, first = 5, phone }, ctx) {
  const { place, sound } = ctx,
    object = new THREE.Group(),
    limbs = createLimbs([LOOK]),
    p = createPerson(LOOK, 0, limbs, peopleFabric()),
    { object: pipes, bag } = createBagpipe('#2d5a43'),
    concert = new Concert(sound, { program: PRACTICE, band: bagpipe, pause, first, level, wet: 0.25 }),
    hip = standing(p.body),
    foot = V(),
    hand = V(),
    pole = V();
  const kilt = p.trunk.children.find((c) => c !== p.head),
    ear = phone && createReceiver(),
    inverse = new THREE.Matrix4(),
    grip = [V(), V()],
    turn = new THREE.Quaternion();
  /** Der Dudelsack zwischen Arm (0) und Gras (1). Liefert, wo die Hände ihn halten. */
  function lay(k) {
    p.object.updateMatrix();
    p.trunk.updateMatrix();
    p.object.matrix.multiplyMatrices(p.object.matrix, p.trunk.matrix).decompose(pipes.position, pipes.quaternion, foot);
    p.object.updateMatrix();
    if (k > 0) {
      hand.copy(LAID.at).applyAxisAngle(UP, face);
      pipes.position.lerp(hand.set(x + hand.x, place.ground(x + hand.x, z + hand.z).y + LAID.at.y, z + hand.z), k);
      pipes.quaternion.slerp(turn.setFromAxisAngle(UP, face).multiply(LAID.turn), k);
    }
    pipes.updateMatrix();
    inverse.copy(p.object.matrix).invert();
    grip.forEach((g, i) => g.copy(GRIP[i]).applyMatrix4(pipes.matrix).applyMatrix4(inverse));
    return grip;
  }
  /** Im Sitzen fällt der Kilt über die Knie. */
  const sitting = (k) => {
    kilt.scale.set(1 + 0.12 * k, 1 - 0.5 * k, 1 + 0.25 * k);
    kilt.position.set(0, -0.15 + 0.12 * k, -0.02 - 0.08 * k);
  };
  object.add(pipes);
  p.head.add(createGlengarry());
  object.add(limbs.object, p.object);
  p.object.position.set(x, place.ground(x, z).y, z);
  const errand = phone && createBoatErrand({ ...phone, home: [x, z, face] }, { p, lay, sitting }, ctx);
  if (errand) {
    ear.visible = false;
    p.head.add(ear);
    object.add(errand.object);
  }
  let away = null;
  let up = 0,
    blow = 0,
    no = 0,
    beat = 0;
  return {
    object,
    concert,
    update(dt, time) {
      concert.update(dt);
      errand?.tick(dt, time);
      if (errand && !away && place.phone?.calling) {
        concert.halt();
        up = blow = 0;
        away = errand.run(ear);
      }
      if (away) {
        if (!away.next().done) return limbs.flush();
        away = null;
        concert.resume(2.5);
      }
      const busy = !!concert.now('drones', 0.5)?.note,
        s = concert.now('chanter');
      if (blow > 0.5 && !busy) no = 1.6;
      no -= dt;
      up = damp(up, concert.playing ? 1 : 0, 3, dt);
      blow = damp(blow, busy ? 1 : 0, 5, dt);
      beat += dt * 9.2 * blow;
      p.object.rotation.y = face + 0.22 * Math.sin(time * 0.23);
      p.trunk.position.y = hip - 0.004 - 0.004 * Math.sin(beat);
      p.trunk.rotation.set(
        0.02 - 0.03 * Math.sin(time * 1.1) * blow,
        0.05 * Math.sin(time * 0.6),
        0.012 * Math.sin(beat / 2),
      );
      p.ready();
      // Verspielt: Kopf schütteln, dann neu ansetzen
      const shake = concert.playing ? smoothstep(0, 0.4, no) * smoothstep(1.6, 1.2, no) : 0;
      p.head.rotation.set(
        lerp(0.3, 0.05, blow),
        0.28 * Math.sin(time * 9) * shake + 0.35 * (1 - up) * Math.sin(time * 0.5),
        0,
      );
      // Der Arm drückt den Sack, die Luft geht langsam heraus und kommt mit jedem Atemzug zurück
      const breath = (time * 0.36) % 1,
        full = lerp(0.82, 1 - 0.14 * smoothstep(0.2, 1, breath) - 0.14 * smoothstep(0.2, 0, breath), blow);
      bag.scale.set(full, 1, full);
      for (const k of [0, 1]) {
        const side = k ? 1 : -1;
        // Finger an der Spielpfeife: Bei jedem neuen Ton hebt sich die Hand ein wenig
        const lift = s?.note ? 0.012 * clamp(1 - s.progress * 6) * ((s.note.midi >> k) % 2) : 0;
        hand.copy(GRIP[k]).add(foot.set(side * (0.028 + lift), 0, 0.01));
        if (!k) hand.x -= 0.004;
        p.arm(k, p.fromTrunk(hand), pole.set(side * (k ? 0.75 : 1), -0.7, 0.35));
        const tap = k ? Math.max(0, Math.sin(beat)) * 0.32 * blow : 0;
        p.leg(k, foot.set(side * 0.12, 0.088 + tap * 0.12, k ? -0.07 : 0.03), pole.set(side * 0.2, 0, -1), {
          toe: tap,
          turn: 0.25,
        });
      }
      lay(0);
      limbs.flush();
    },
    dispose: () => concert.dispose(),
  };
}
