import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../../core/noise.js';
import { createActor } from '../actor.js';
import { V } from '../animal.js';
import { between } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';
import { castOf } from '../wardrobe.js';

/**
 * Einzelne Zuschauer, die zwischendurch hereinkommen, sich in die Reihe setzen, dem Ball zuschauen und wieder gehen.
 *   way: Weg [x, z] von draußen (nicht zu sehen) bis in die Reihe, für die andere Seite gespiegelt, seats: [von, bis] Abstand des Platzes zur Mitte
 *   lane: z des Gangs vor den Sesseln, row: z der Sessel, seat: Sitzhöhe, floor(x): Höhe des Bodens
 *   every, stay, first: Sekunden
 */
export function createLatecomers(
  { way, seats, lane, row, seat = 0.48, pitch = 0.62, floor, count = 4, every = [14, 34], stay = [22, 46], first = [6, 10], wear = 'stadt' }, // prettier-ignore
  { place },
) {
  const object = new THREE.Group(),
    // Lange Röcke und Mäntel sitzen sich schlecht
    looks = castOf(wear, count * 3, { seed: 5 })
      .filter((o) => !o.skirt && !o.coat && !o.gown)
      .slice(0, count),
    limbs = createLimbs(looks),
    fabric = peopleFabric(),
    pole = V(),
    lap = V();
  object.add(limbs.object);
  let clap = 0,
    wait = between(first);
  const cheer = place.cheer;
  place.cheer = (...a) => {
    cheer?.(...a);
    clap = 1.8;
  };

  const guests = looks.map((look, i) => {
    const p = createPerson(look, i, limbs, fabric),
      me = createActor(p, { floor: (x) => floor(Math.abs(x)) }),
      side = i % 2 ? -1 : 1,
      points = way.map(([x, z]) => [side * x, z]);
    object.add(p.object);
    me.stand(points[0][0], floor(way[0][0]), points[0][1]);
    me.rest();
    let look2 = 0,
      hands = 0;

    /** Kopf zum Ball, Hände im Schoß oder klatschend. */
    function watch(k, dt) {
      const f = place.focus,
        q = f ? Math.atan2(-(f.x - p.object.position.x), -(f.z - p.object.position.z)) - me.turn : 0;
      look2 = damp(look2, clamp(Math.atan2(Math.sin(q), Math.cos(q)), -1, 1), 5, dt);
      p.head.rotation.set(-0.12 * k, look2 * k, 0);
      hands = damp(hands, clap > 0 && k > 0.95 ? 1 : 0, 9, dt);
      for (const s of [0, 1]) {
        const q2 = s ? 1 : -1;
        p.hanging(s, 0, me.hands[s], 0).lerp(lap.set(q2 * 0.1, seat + 0.2, -0.3), k);
        if (hands > 0.01) me.hands[s].lerp(p.clapping(s, me.clock.time * 13 + i, lap), hands);
        p.arm(s, me.hands[s], pole.set(q2 * 0.8, -1, 0.3));
      }
    }
    const settle = (x) => (q) => {
      const k = smoothstep(0.15, 1, q);
      me.face(Math.PI, 7);
      me.stand(x, floor(Math.abs(x)), lane + (row - lane) * smoothstep(0, 0.9, q));
      me.sit(k, seat);
      watch(k, me.clock.dt);
    };
    return {
      me,
      busy: null,
      *visit() {
        const n = Math.round(between(seats) / pitch),
          x = side * (n - 0.5) * pitch;
        yield* me.follow([...points.slice(1), [x, lane]], 1.15 + 0.1 * i);
        yield* me.turnTo(Math.PI);
        yield* me.during(1.2, settle(x));
        yield* me.during(between(stay), () => settle(x)(1));
        yield* me.during(1.1, (q) => settle(x)(1 - q));
        yield* me.follow(points.slice().reverse(), 1.2);
        me.rest();
      },
    };
  });
  let turn = 0;
  limbs.flush();
  return {
    object,
    update(dt, time) {
      clap -= dt;
      wait -= dt;
      if (wait < 0) {
        const g = guests[turn++ % guests.length];
        g.busy ??= g.visit();
        wait = between(every);
      }
      let moved = false;
      for (const g of guests) {
        if (!g.busy) continue;
        Object.assign(g.me.clock, { dt, time });
        if (g.busy.next().done) g.busy = null;
        moved = true;
      }
      if (moved) limbs.flush();
    },
  };
}
