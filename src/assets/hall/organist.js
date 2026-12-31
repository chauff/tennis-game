import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../core/noise.js';
import { Concert } from '../../music/concert.js';
import { ORGAN, organBand } from '../../music/organ.js';
import { createActor } from '../actor.js';
import { V } from '../animal.js';
import { createLimbs, peopleFabric } from '../people.js';
import { PLAYERS, createPianist } from './musicians.js';

/**
 * Der Organist: In der Pause des Ensembles kommt er durch die kleine Tür neben der Orgel, verbeugt sich, spielt ein Stück und geht wieder.
 *   y: Höhe der Empore, way: Weg [x, z] von hinter der Tür bis neben die Bank, door: { x, z, w, h, side }: Angel auf der Seite `side`
 *   bench: { z, seat }, keys wie bei `createPianist`, ensemble: das `Concert`, auf dessen Pause er wartet, thanks(): Beifall
 */
export function createOrganist({ y, way, door, bench, keys, ensemble, thanks, material, level = 1.3 }, { sound }) {
  const object = new THREE.Group(),
    limbs = createLimbs([PLAYERS.organist]),
    p = createPianist(PLAYERS.organist, 0, limbs, peopleFabric(), keys),
    me = createActor(p, { floor: () => y, turn: Math.PI }),
    concert = new Concert(sound, { program: ORGAN, band: organBand, level, wet: 0.7 }),
    hinge = new THREE.Group(),
    leaf = new THREE.Mesh(new THREE.BoxGeometry(door.w, door.h, 0.06), material),
    knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 12, 8),
      new THREE.MeshStandardMaterial({ color: '#d9a55c', metalness: 0.8, roughness: 0.3 }),
    ),
    pole = V(),
    foot = V(),
    lap = [V(-0.12, 0.7, -0.24), V(0.12, 0.7, -0.24)],
    pedal = { x: 0, side: 0, last: -1 };
  hinge.position.set(door.x + (door.side * door.w) / 2, y + door.h / 2, door.z);
  leaf.position.x = (-door.side * door.w) / 2;
  knob.position.set(-door.side * door.w * 0.88, -0.05, 0.05);
  leaf.castShadow = leaf.receiveShadow = true;
  hinge.add(leaf, knob);
  object.add(limbs.object, p.object, hinge);
  concert.halt();

  const start = way[0],
    last = way.at(-1);
  me.stand(start[0], y, start[1]);
  me.rest();
  limbs.flush();
  let open = 0,
    ajar = 0;

  /** Rutscht auf die Bank (0 nach 1) oder steht neben ihr auf. */
  const slide = (q) => {
    const k = smoothstep(0.25, 1, q);
    me.face(0, 7);
    me.stand(lerp(last[0], 0, smoothstep(0, 0.9, q)), y, bench.z);
    me.sit(k, bench.seat, 0.1);
    p.head.rotation.set(-0.1 * k, 0, 0);
    for (const s of [0, 1])
      p.arm(s, p.hanging(s, 0, me.hands[s], 0).lerp(lap[s], k), pole.set(s ? 0.75 : -0.75, -1, 0.35));
  };

  /** Füße auf den Pedalen, abwechselnd links und rechts. */
  function feet(dt) {
    const s = concert.now('pedal', 0.1);
    if (s?.note && s.index !== pedal.last) {
      pedal.last = s.index;
      pedal.side = 1 - pedal.side;
      pedal.x = clamp(((s.note.midi - 50) / 28) * 0.9, -0.34, 0.34);
    }
    for (const k of [0, 1]) {
      const q = k ? 1 : -1,
        on = pedal.side === k && s?.note;
      p.at ??= [V(-0.13, 0, 0), V(0.13, 0, 0)];
      p.at[k].x = damp(p.at[k].x, on ? pedal.x : q * 0.15, 9, dt);
      p.leg(k, foot.set(p.at[k].x, on ? 0.09 : 0.115, -0.42), pole.set(q * 0.18, 1, -0.6), { toe: on ? -0.18 : 0 });
    }
  }

  function* visit() {
    ajar = 1;
    sound?.call('creak', { at: hinge.position, level: 0.14 });
    yield* me.during(0.7, () => me.rest());
    yield* me.follow(way.slice(1), 1.35);
    ajar = 0;
    yield* me.turnTo(Math.PI);
    yield* me.during(1.7, me.bow);
    yield* me.during(1.7, slide);
    concert.resume(1.9);
    while (!(concert.t > concert.piece.seconds + 1)) {
      me.face(0, 7);
      me.stand(0, y, bench.z);
      p.update(me.clock.dt, concert);
      feet(me.clock.dt);
      yield;
    }
    concert.halt();
    yield* me.during(0.8, () => (p.update(me.clock.dt, concert), feet(me.clock.dt)));
    yield* me.during(1.5, (q) => slide(1 - q));
    yield* me.turnTo(Math.PI);
    thanks?.();
    yield* me.during(2, me.bow);
    ajar = 1;
    yield* me.follow(way.slice(0, -1).reverse(), 1.35);
    ajar = 0;
    yield* me.turnTo(Math.PI);
  }

  let scene = null;
  return {
    object,
    concert,
    update(dt, time) {
      Object.assign(me.clock, { dt, time });
      concert.update(dt);
      open = damp(open, ajar, 4, dt);
      hinge.rotation.y = -door.side * 1.5 * open;
      // Das Ensemble hat gerade aufgehört und macht noch lange genug Pause
      if (!scene && ensemble.t < -90 && ensemble.t > -115) scene = visit();
      if (!scene) return;
      if (scene.next().done) scene = null;
      limbs.flush();
    },
    dispose: () => concert.dispose(),
  };
}
