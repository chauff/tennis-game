import * as THREE from 'three';
import { clamp, damp, lerp, rng } from '../core/noise.js';
import { V, span } from './animal.js';
import { chase, glance } from './chase.js';
import { between } from './helpers.js';
import { createLeashDog } from './leash-dog.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { castOf } from './wardrobe.js';

const STRIDE = 1.36,
  FINE = 0.6,
  /** Aufstellung beim Gehen: [quer, voraus] in Metern. Das zweite Kind läuft vorneweg. */
  SPOTS = { left: [-0.36, 0], right: [0.36, 0], hand: [0.86, 0.05], ahead: [-0.2, 1.35] };

/**
 * Familien beim Spazierengehen: Eltern nebeneinander, ein Kind an der Hand, eines hüpft voraus, manche haben einen Hund an der Leine.
 * Alle ziehen auf einem geschlossenen Rundweg in dieselbe Richtung, bleiben ab und zu stehen und schauen dem Tennis zu.
 *   path: Rundweg [[x, z], …], bend: true zählt x von der Mittellinie `place.bend(z)` aus
 *   groups: [{ who: 'mfkk', dog: { coat, size }, balloon: Farbe }], m = Mann, f = Frau, k = Kind
 *   watch: [von, bis] in z, dort bleiben sie stehen, wear: Kleidung aus wardrobe.js, speed: Meter pro Sekunde
 */
export function createFamilies(
  { path, bend = false, groups, wear = 'sommer', watch = [-20, 8], speed = 0.92, stop = [5, 10] },
  { shared, place, sound },
) {
  const object = new THREE.Group(),
    r = rng(groups.length * 13 + Math.round(Math.abs(path[0][0]))),
    middle = bend ? (place.bend ?? (() => 0)) : () => 0,
    curve = new THREE.CatmullRomCurve3(
      path.map(([x, z]) => V(x, 0, z)),
      true,
      'centripetal',
    ),
    long = curve.getLength(),
    all = groups.flatMap((g, i) => [...g.who].map((kind) => ({ kind, group: i }))),
    cast = castOf(wear, 40, { seed: 5, extra: { fine: FINE } }),
    women = cast.filter((o) => o.long),
    men = cast.filter((o) => !o.long),
    looks = all.map(({ kind }, i) => {
      const from = kind === 'f' || (kind === 'k' && i % 2) ? women : men,
        o = from[(i * 3 + groups.length) % from.length];
      return kind === 'k' ? { ...o, beard: false, bag: null, pack: null } : o;
    }),
    limbs = createLimbs(looks, { fine: FINE }),
    fabric = peopleFabric(),
    at = V(),
    next = V(),
    hand = V(),
    pole = V(),
    held = V(),
    inverse = new THREE.Matrix4();
  object.add(limbs.object);
  const floor = (x, z) => {
      const g = place.ground(x, z);
      return g.kind === 'wall' || g.kind === 'water' ? null : g.y;
    },
    spot = (s, o) => {
      curve.getPointAt((((s / long) % 1) + 1) % 1, o);
      o.x += middle(o.z);
      return o;
    };

  const people = all.map(({ kind, group }, i) => {
    const small = kind === 'k',
      p = createPerson(looks[i], i, limbs, fabric, small ? 0.56 + r() * 0.16 : kind === 'm' ? 1.02 : 0.95);
    object.add(p.object);
    return { ...p, kind, group, small, x: null, z: 0, y: 0, v: 0, yaw: 0, phase: r(), look: 0, seed: r() * 9 };
  });
  const troops = groups.map((g, i) => {
    const own = people.filter((p) => p.group === i),
      grown = own.filter((p) => !p.small),
      kids = own.filter((p) => p.small);
    grown.forEach((p, k) => (p.spot = grown.length === 1 ? SPOTS.right : k ? SPOTS.right : SPOTS.left));
    kids.forEach((p, k) => (p.spot = k ? SPOTS.ahead : SPOTS.hand));
    // Das erste Kind geht an der Hand
    if (kids[0]) [kids[0].parent, grown.at(-1).child] = [grown.at(-1), kids[0]];
    const t = { own, kids, s: ((i + 0.15 + r() * 0.3) / groups.length) * long, pace: 1, rest: 0, next: 4 + r() * 14 };
    if (g.dog) {
      t.dog = createLeashDog(shared, { side: -1, ...g.dog });
      t.dog.owner = grown[0];
      grown[0].leash = 0;
      object.add(t.dog.object);
    }
    if (g.balloon && kids[0]) {
      const owner = kids.at(-1),
        ball = new THREE.Mesh(
          new THREE.SphereGeometry(0.15, 20, 16).scale(1, 1.18, 1),
          new THREE.MeshPhysicalMaterial({ color: g.balloon, roughness: 0.25, clearcoat: 0.6, emissive: g.balloon, emissiveIntensity: 0.12 }), // prettier-ignore
        ),
        cord = new THREE.Mesh(
          new THREE.CylinderGeometry(0.004, 0.004, 1, 4, 1, true).translate(0, 0.5, 0),
          new THREE.MeshBasicMaterial({ color: '#e9e4da' }),
        );
      cord.frustumCulled = false;
      object.add(ball, cord);
      owner.balloon = { ball, cord, at: null };
    }
    return t;
  });

  function lead(t, i, dt) {
    spot(t.s, at);
    const before = troops.length > 1 ? troops.reduce((m, o) => (o === t ? m : Math.min(m, (((o.s - t.s) % long) + long) % long)), long) : long, // prettier-ignore
      inside = at.z > watch[0] && at.z < watch[1];
    if (t.rest > 0) t.rest -= dt;
    else if ((t.next -= dt) < 0 && inside) {
      t.rest = between(stop);
      t.next = t.rest + 16 + Math.random() * 22;
      if (t.dog && Math.random() < 0.4) sound?.call('bark', { at: t.dog.at, level: 0.16, far: 0.3 });
    }
    t.pace = damp(t.pace, t.rest > 0 || before < 4.2 ? 0 : 1, 2.6, dt);
    t.s += speed * t.pace * dt;
    spot(t.s, at);
    spot(t.s + 0.5, next);
    t.x = at.x;
    t.z = at.z;
    t.yaw = Math.atan2(at.x - next.x, at.z - next.z);
  }

  function step(p, t, dt, time) {
    const [side, front] = p.spot,
      fx = -Math.sin(t.yaw),
      fz = -Math.cos(t.yaw),
      // Das vorauslaufende Kind schlenkert von einer Seite zur anderen
      free = p.spot === SPOTS.ahead,
      q = side + (free ? 0.75 * Math.sin(time * 0.7 + p.seed) : 0.05 * Math.sin(time * 0.9 + p.seed)),
      f = front + (free ? 0.6 * Math.sin(time * 0.43 + p.seed) : 0.05 * Math.sin(time * 0.6 + p.seed)),
      tx = t.x + fx * f - fz * q,
      tz = t.z + fz * f + fx * q;
    const eye = place.focus;
    chase(p, { x: tx, z: tz, yaw: t.yaw }, dt, { pace: speed * t.pace, top: free ? 2.4 : 1.7, turn: free ? 5 : 3.6, look: t.rest > 0 && eye ? [eye.x, eye.z] : null, stride: STRIDE, floor }); // prettier-ignore
    const { go, still } = p;
    // Kinder hüpfen beim Laufen, im Stehen wippen sie vor Aufregung
    const hop = free ? 0.05 * Math.abs(Math.sin(p.phase * Math.PI * 2)) * go : p.small && still ? 0.025 * Math.max(0, Math.sin(time * 5 + p.seed)) : 0; // prettier-ignore
    p.object.position.set(p.x, p.y + hop, p.z);
    p.object.rotation.y = p.yaw;
    p.swing = p.walk(p.phase, go, free ? 0.25 * go : 0);
    // Eltern schauen mal zueinander, mal zum Kind, im Stehen zum Ball
    let see = 0.5 * Math.sin(time * 0.4 + p.seed) * Math.sin(time * 0.17 + p.seed * 2);
    if (still && eye) see = glance(p, [eye.x, eye.z]);
    p.look = damp(p.look, see, 4, dt);
    p.head.rotation.set(p.small && !still ? -0.05 : 0.03, p.look, 0);
    p.object.updateMatrix();
  }

  function arms(p, time) {
    for (const s of [0, 1]) {
      const side = s ? 1 : -1;
      if (p.parent && s === 0) continue; // an der Hand, siehe unten
      p.hanging(s, p.swing[s] * (p.leash === s || (p.child && s) ? 0.25 : 1), hand, p.go);
      if (p.leash === s) hand.add(pole.set(0.02, 0.17, -0.16));
      if (p.balloon && s) hand.set(0.14, 1.05, -0.3);
      // Die Hand mit dem Kind hängt etwas nach außen und unten
      if (p.child && s) hand.add(pole.set(0.08, -0.04, 0.02));
      p.arm(s, hand, pole.set(side * 0.15, -0.1, 1));
      if (p.leash === s) (p.grip ??= V()).copy(hand).applyMatrix4(p.object.matrix);
      if (p.child && s === 1) (p.hold ??= V()).copy(hand).applyMatrix4(p.object.matrix);
      if (p.balloon && s) {
        const b = p.balloon;
        held.copy(hand).applyMatrix4(p.object.matrix);
        next.set(held.x + 0.1 * Math.sin(time * 0.9 + p.seed), held.y + 0.95, held.z + 0.1 * Math.sin(time * 1.2));
        b.at = b.at ? b.at.lerp(next, 0.09) : next.clone();
        b.ball.position.copy(b.at);
        b.ball.rotation.z = clamp((held.x - b.at.x) * 0.6, -0.5, 0.5);
        span(b.cord, held, next.copy(b.at).add(pole.set(0, -0.17, 0)));
      }
    }
  }

  return {
    object,
    people,
    update(dt, time) {
      troops.forEach((t, i) => {
        lead(t, i, dt);
        for (const p of t.own) step(p, t, dt, time);
        for (const p of t.own) if (!p.parent) arms(p, time);
        for (const p of t.own) {
          if (!p.parent) continue;
          arms(p, time);
          // Hand in Hand, solange die Eltern nah genug sind
          inverse.copy(p.object.matrix).invert();
          held.copy(p.parent.hold).applyMatrix4(inverse);
          p.hanging(0, p.swing[0], hand, p.go);
          p.arm(0, hand.lerp(held, clamp(2.4 - held.distanceTo(hand) * 2)), pole.set(-0.35, -1, 0.15));
        }
        const { dog } = t;
        if (dog) dog.follow(dt, time, { x: dog.owner.x, z: dog.owner.z, yaw: dog.owner.yaw, speed: dog.owner.v }, dog.owner.grip, (x, z) => floor(x, z) ?? dog.owner.y); // prettier-ignore
      });
      limbs.flush();
    },
  };
}
