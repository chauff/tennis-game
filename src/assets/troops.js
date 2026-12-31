import * as THREE from 'three';
import { damp } from '../core/noise.js';
import { V } from './animal.js';
import { chase } from './chase.js';
import { between } from './helpers.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';

/**
 * Gruppen, die geordnet hintereinander auf einem geschlossenen Rundweg ziehen, etwa eine Reisegruppe oder ein Fackelumzug.
 *   path: Rundweg [[x, z], …], troops: [[{ look, side, back, scale }, …], …], side: Meter rechts der Linie, back: Meter hinter der Spitze
 *   from: [x, z] dort beginnt die erste Gruppe, die anderen verteilen sich über den Weg
 *   stops: [{ at: [x, z], seconds: [von, bis], … }] dort bleibt jede Gruppe stehen, gap: Abstand, den Gruppen halten
 *   look(p, t, time): [x, z] wohin jemand im Stehen schaut, pose(p, t, time): stellt Arme und Kopf
 */
export function createTroops(
  { path, troops, from, speed = 1, stops = [], gap = 9, fine = 0.6, look, pose },
  { place },
) {
  const object = new THREE.Group(),
    curve = new THREE.CatmullRomCurve3(
      path.map(([x, z]) => V(x, 0, z)),
      true,
      'centripetal',
    ),
    long = curve.getLength(),
    spot = (s, o) => curve.getPointAt((((s / long) % 1) + 1) % 1, o),
    looks = troops.flat().map((m) => ({ fine, ...m.look })),
    limbs = createLimbs(looks, { fine }),
    fabric = peopleFabric(),
    a = V(),
    b = V();
  object.add(limbs.object);
  /** Weg in Metern, der dem Punkt am nächsten liegt. */
  const nearest = ([x, z]) => {
    let best = 0,
      least = Infinity;
    for (let s = 0; s < long; s += 0.4) {
      spot(s, a);
      const d = Math.hypot(a.x - x, a.z - z);
      if (d < least) [best, least] = [s, d];
    }
    return best;
  };
  const halts = stops.map((q) => ({ ...q, s: nearest(q.at) })),
    start = from ? nearest(from) : 0;
  let id = 0;
  const all = troops.map((members, i) => ({
    s: start + (i / troops.length) * long,
    pace: 1,
    rest: 0,
    stop: null,
    tail: Math.max(...members.map((m) => m.back)),
    people: members.map((m, k) => {
      const p = createPerson(looks[id], id, limbs, fabric, m.scale ?? 1);
      object.add(p.object);
      return { ...p, ...m, id: id++, troop: i, rank: k, x: null, z: 0, y: 0, v: speed, yaw: 0, phase: (id * 0.37) % 1, seed: id * 1.7 }; // prettier-ignore
    }),
  }));
  const floor = (x, z) => place.ground(x, z).y;

  function lead(t, dt) {
    const before = all.reduce(
        (m, o) => (o === t ? m : Math.min(m, (((o.s - o.tail - t.s) % long) + long) % long)),
        long,
      ),
      was = t.s;
    if (t.rest > 0) {
      t.rest -= dt;
      if (t.rest <= 0) t.stop = null;
    }
    t.pace = damp(t.pace, t.rest > 0 || (all.length > 1 && before < gap) ? 0 : 1, 2.6, dt);
    t.s += speed * t.pace * dt;
    for (const h of halts) {
      const d = (((h.s - was) % long) + long) % long;
      if (d <= t.s - was) {
        t.stop = h;
        t.rest = between(h.seconds);
      }
    }
  }

  return {
    object,
    all,
    fabric,
    update(dt, time) {
      for (const t of all) {
        lead(t, dt);
        for (const p of t.people) {
          spot(t.s - p.back, a);
          spot(t.s - p.back + 0.5, b);
          const yaw = Math.atan2(a.x - b.x, a.z - b.z),
            to = { x: a.x + Math.cos(yaw) * p.side, z: a.z - Math.sin(yaw) * p.side, yaw };
          chase(p, to, dt, { pace: speed * t.pace, look: t.rest > 0 ? look?.(p, t, time) : null, turn: 4.5, floor });
          p.object.position.set(p.x, p.y, p.z);
          p.object.rotation.y = p.yaw;
          p.swing = p.walk(p.phase, p.go);
          p.object.updateMatrix();
          pose(p, t, dt, time);
        }
      }
      limbs.flush();
    },
  };
}
