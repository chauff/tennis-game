import * as THREE from 'three';
import { clamp, damp, rng } from '../../core/noise.js';
import { quality } from '../../core/quality.js';
import { V } from '../animal.js';
import { between } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric, standing } from '../people.js';
import { castOf } from '../wardrobe.js';

/** Feinheit der Figuren: Es sind viele, und nah kommt der Kamera niemand. */
const FINE = 0.36,
  STRIDE = 1.42,
  /** So weit vorausgeschaut wird auf dem Rundweg, und ab wo man jemandem ausweicht (Meter). */
  AHEAD = 1.5,
  SIGHT = 2.2,
  ROOM = 0.52;

/**
 * Gedränge auf einem Markt: Viele Leute schlendern auf einem geschlossenen Rundweg in beide Richtungen, weichen einander aus, biegen zu den Buden ab, schauen, trinken und gehen weiter. Manche sind zu zweit oder mit einem Kind unterwegs.
 *   path: Rundweg [[x, z], …], seine Umkehrseite liegt außerhalb des Bilds, width: halbe Breite des Wegs
 *   avoid: Kreise [x, z, Radius], um die alle herumgehen, stops: [x, z, Blickrichtung] zum Stehenbleiben, sonst `place.stops`
 *   keepers: ob in den Buden (`place.counters`) jemand verkauft
 */
export function createCrowd(
  { path, width = 1.2, count = 40, speed = [0.7, 1.25], wear = 'winter', avoid = [], stops, stay = [5, 13], keepers = true }, // prettier-ignore
  { place, sound },
) {
  const object = new THREE.Group(),
    r = rng(count + 3),
    n = Math.round(count * (0.35 + 0.65 * quality.scatter)),
    counters = keepers ? (place.counters ?? []) : [],
    halts = (stops ?? place.stops ?? []).map(([x, z, yaw]) => ({ x, z, yaw, user: null })),
    /** Jede vierte Figur geht neben einer anderen her, die Hälfte davon sind Kinder. */
    friend = (i) => i % 4 === 3 && i < n,
    kid = (i) => i % 8 === 7 && i < n,
    extra = { fine: FINE },
    grown = castOf(wear, n + counters.length, { seed: 3, extra }),
    small = castOf('kinder', n, { seed: 5, extra }),
    looks = grown.map((o, i) => (kid(i) ? small[i] : o)),
    limbs = createLimbs(looks, { fine: FINE }),
    fabric = peopleFabric(),
    curve = new THREE.CatmullRomCurve3(
      path.map(([x, z]) => V(x, 0, z)),
      true,
      'centripetal',
    ),
    long = curve.getLength(),
    N = 360,
    /** Der Weg in gleichen Schritten: Ort und Richtung. */
    track = Array.from({ length: N }, (_, i) => ({ p: curve.getPointAt(i / N), t: curve.getTangentAt(i / N) })),
    on = (s) => track[Math.floor((((s / long) % 1) + 1) * N) % N],
    mugs = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.04, 0.034, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: '#b3282d', roughness: 0.35 }),
      n,
    ),
    none = new THREE.Matrix4().makeScale(0, 0, 0),
    m = new THREE.Matrix4(),
    hand = V(),
    pole = V(),
    foot = V(),
    clap = V();
  mugs.frustumCulled = false;
  object.add(limbs.object, mugs);

  const people = looks.slice(0, n).map((look, i) => {
    const p = createPerson(look, i, limbs, fabric, kid(i) ? 0.62 + r() * 0.12 : (look.long ? 0.94 : 0.99) + r() * 0.07),
      dir = i % 2 ? 1 : -1,
      s = (i / n) * long + r() * 1.2;
    object.add(p.object);
    return { ...p, i, dir, s, side: 0.25 + r() * (width - 0.25), v: speed[0] + r() * (speed[1] - speed[0]), x: 0, z: 0, vx: 0, vz: 0, yaw: null, go: 1, phase: r(), beat: r() * 6, look: 0, clap: 0, next: r() * 14, rest: 0, halt: null, mug: !kid(i) && r() < 0.34, sip: 0, small: kid(i) }; // prettier-ignore
  });
  people.forEach((p, i) => {
    if (friend(i)) {
      p.leader = people[i - 1];
      people[i - 1].mate = p;
      p.dir = p.leader.dir;
    }
    const { p: q, t } = on((p.leader ?? p).s),
      off = (p.leader ?? p).side + (p.leader ? 0.55 : 0);
    // Rechts gehen: Die Normale zeigt in Laufrichtung nach rechts
    p.x = q.x - t.z * p.dir * off;
    p.z = q.z + t.x * p.dir * off;
  });
  object.traverse((o) => (o.castShadow = false));
  let applause = 0;
  const cheer = place.cheer;
  place.cheer = () => {
    cheer?.();
    applause = 1.7;
    sound?.call('applause', { level: 0.34, far: 0.15, side: Math.random() - 0.5 });
  };

  /** Eine freie Bude in der Nähe, die vor der Person liegt. */
  function choose(p) {
    p.next = between([5, 16]);
    const near = halts.filter((h) => {
      const dx = h.x - p.x,
        dz = h.z - p.z,
        l = Math.hypot(dx, dz);
      return !h.user && l < 5.5 && (dx * p.vx + dz * p.vz) / (l || 1) > 0.1;
    });
    if (!near.length) return;
    p.halt = near[(Math.random() * near.length) | 0];
    p.halt.user = p;
    p.rest = between(stay);
    p.tries = 0;
  }
  function leave(p) {
    p.halt.user = null;
    p.halt = null;
    p.next = between([8, 20]);
    // Dort weiter, wo der Weg am nächsten vorbeiführt
    let best = 1e9;
    track.forEach((q, i) => {
      const d = (q.p.x - p.x) ** 2 + (q.p.z - p.z) ** 2;
      if (d < best) [best, p.s] = [d, (i / N) * long];
    });
  }

  function steer(p, dt) {
    let tx,
      tz,
      fast = p.v;
    if (p.leader) {
      const L = p.leader,
        still = L.go < 0.3,
        sx = Math.cos(L.yaw ?? 0),
        sz = -Math.sin(L.yaw ?? 0);
      tx = L.x + sx * 0.58;
      tz = L.z + sz * 0.58;
      const far = Math.hypot(tx - p.x, tz - p.z);
      fast = far < 0.13 && still ? 0 : Math.min(1.9, Math.hypot(L.vx, L.vz) + far * 1.4);
    } else if (p.halt) {
      [tx, tz] = [p.halt.x, p.halt.z];
      p.tries += dt;
      if (Math.hypot(tx - p.x, tz - p.z) < 0.2 || p.stay) {
        p.stay = true;
        fast = 0;
        if ((p.rest -= dt) < 0) {
          p.stay = false;
          leave(p);
        }
      } else if (p.tries > 9) leave(p);
    } else {
      if ((p.next -= dt) < 0) choose(p);
      const { t } = on(p.s);
      p.s += (p.vx * t.x + p.vz * t.z) * dt;
      const q = on(p.s + p.dir * AHEAD);
      tx = q.p.x - q.t.z * p.dir * p.side;
      tz = q.p.z + q.t.x * p.dir * p.side;
    }
    const dx = tx - p.x,
      dz = tz - p.z,
      l = Math.hypot(dx, dz) || 1,
      calm = p.halt || p.leader ? clamp(l / 0.4, 0.3, 1) : 1;
    let vx = (dx / l) * fast * calm,
      vz = (dz / l) * fast * calm;
    if (fast > 0) {
      const ux = dx / l,
        uz = dz / l;
      let slow = 1,
        aside = 0;
      for (const q of people) {
        if (q === p || q === p.leader || q === p.mate) continue;
        const ex = q.x - p.x,
          ez = q.z - p.z,
          far = Math.hypot(ex, ez);
        if (far > SIGHT) continue;
        const front = ex * ux + ez * uz,
          right = -ex * uz + ez * ux;
        // Entgegenkommenden und Stehenden weicht man nach rechts aus, Langsameren vor sich folgt man
        if (front > 0 && Math.abs(right) < 0.62) {
          const meets = q.vx * ux + q.vz * uz < 0.25;
          if (meets) aside += (right > 0.15 && q.go < 0.3 ? -1 : 1) * (1 - front / SIGHT) * 0.95;
          else if (front < 1.05) slow = Math.min(slow, clamp((front - 0.45) / 0.6, 0.15, 1));
        }
        if (far < ROOM) {
          const k = ((ROOM - far) * 3.2) / (far || 0.1);
          vx -= ex * k;
          vz -= ez * k;
        }
      }
      aside = clamp(aside, -0.8, 0.8);
      vx = vx * slow - uz * aside;
      vz = vz * slow + ux * aside;
      for (const [x, z, R] of avoid) {
        const ex = p.x - x,
          ez = p.z - z,
          far = Math.hypot(ex, ez) || 0.1,
          gap = far - R;
        if (gap > 0.9) continue;
        // Hinaus und seitlich vorbei
        const k = clamp((0.9 - gap) / 0.9) * 1.3,
          way = Math.sign(ex * uz - ez * ux) || 1;
        vx += (ex / far) * k * 0.7 + (ez / far) * way * k * 0.5;
        vz += (ez / far) * k * 0.7 - (ex / far) * way * k * 0.5;
      }
      const top = Math.hypot(vx, vz),
        most = Math.max(fast, 0.4) * 1.15;
      if (top > most) {
        vx *= most / top;
        vz *= most / top;
      }
    }
    p.vx = damp(p.vx, vx, 5, dt);
    p.vz = damp(p.vz, vz, 5, dt);
    p.x += p.vx * dt;
    p.z += p.vz * dt;
  }

  const sellers = counters.map(([x, z, yaw, y = 0], k) => {
    const p = createPerson(looks[n + k], n + k, limbs, fabric, 0.98);
    p.object.position.set(x, y, z);
    p.object.rotation.y = yaw;
    object.add(p.object);
    return { ...p, t: r() * 30 };
  });
  /** In der Bude: Die Hände arbeiten auf der Theke, ab und zu reicht jemand etwas hinaus. */
  function sell(p, dt) {
    p.t += dt;
    const { t } = p,
      give = Math.max(0, Math.sin(t * 0.55)) ** 6;
    p.trunk.position.set(0.16 * Math.sin(t * 0.23), standing(p.body), 0);
    p.trunk.rotation.set(-0.06 - 0.12 * give, 0.25 * Math.sin(t * 0.31), 0);
    p.head.rotation.set(0.12 - 0.16 * give, 0.4 * Math.sin(t * 0.4 + 1), 0);
    p.ready();
    for (const s of [0, 1]) {
      const q = s ? 1 : -1;
      p.leg(s, foot.set(q * 0.12, 0.088, 0), pole.set(q * 0.1, 0, -1));
      hand.set(q * 0.17 + 0.07 * Math.sin(t * 1.9 + s * 2), 1.12 + 0.05 * Math.abs(Math.sin(t * 2.3 + s)), -0.36 - 0.05 * Math.sin(t * 1.3 + s)); // prettier-ignore
      if (s) hand.lerp(clap.set(0.1, 1.26, -0.56), give);
      p.arm(s, hand, pole.set(q * 0.6, -1, 0.4));
    }
  }

  return {
    object,
    people,
    update(dt) {
      applause -= dt;
      for (const p of people) {
        steer(p, dt);
        const pace = Math.hypot(p.vx, p.vz),
          size = p.object.scale.y,
          host = p.leader ?? p;
        p.go = damp(p.go, clamp((pace - 0.1) / 0.55), 8, dt);
        p.phase = (p.phase + (pace * dt) / (STRIDE * size)) % 1;
        p.beat += dt * 13;
        let goal = pace > 0.25 ? Math.atan2(-p.vx, -p.vz) : (host.halt?.yaw ?? p.yaw ?? 0);
        p.yaw ??= goal;
        goal -= p.yaw;
        p.yaw += Math.atan2(Math.sin(goal), Math.cos(goal)) * (1 - Math.exp(-5 * dt));
        p.object.position.set(p.x, 0, p.z);
        p.object.rotation.y = p.yaw;
        const swing = p.walk(p.phase, p.go);
        // Kopf: zum Nachbarn, zum Ball oder zu den Buden
        const mate = p.mate ?? p.leader,
          chat = mate && Math.sin(p.beat * 0.05 + host.i) > 0,
          eye = chat ? mate.object.position : p.i % 3 === 0 ? place.focus : null;
        let see = 0.5 * Math.sin(p.beat * 0.031 + p.i);
        if (eye) {
          const q = Math.atan2(-(eye.x - p.x), -(eye.z - p.z)) - p.yaw;
          see = Math.atan2(Math.sin(q), Math.cos(q));
          see = Math.abs(see) > 1.9 ? 0 : clamp(see, -1.1, 1.1);
        }
        p.look = damp(p.look, see, 4, dt);
        p.sip = damp(p.sip, p.mug && Math.sin(p.beat * 0.045 + p.i * 2) > 0.8 ? 1 : 0, 4, dt);
        p.head.rotation.set((host.halt && p.go < 0.3 ? 0.12 : 0.02) - 0.1 * p.sip, p.look * (1 - p.sip), 0);
        p.clap = damp(p.clap, applause > 0 && p.go < 0.3 && !p.mug ? 1 : 0, 9, dt);
        for (const s of [0, 1]) {
          const q = s ? 1 : -1;
          p.hanging(s, swing[s], hand, p.go);
          if (p.clap > 0.01) hand.lerp(p.clapping(s, p.beat, clap), p.clap);
          if (s && p.mug) {
            hand.set(0.13, 1.06 + 0.015 * swing[0] * p.go, -0.3).lerp(clap.set(0.05, 1.5, -0.18), p.sip);
            m.makeRotationX(0.7 * p.sip).setPosition(hand.x - 0.045, hand.y + 0.03, hand.z - 0.03).premultiply(p.object.matrix); // prettier-ignore
            mugs.setMatrixAt(p.i, m);
          } else if (s) mugs.setMatrixAt(p.i, none);
          p.arm(s, hand, pole.set(q * (0.14 + 0.4 * (s && p.mug ? 1 : p.clap)), -0.2 - 0.6 * (s && p.mug ? 1 : 0), 1));
        }
      }
      for (const p of sellers) sell(p, dt);
      limbs.flush();
      mugs.instanceMatrix.needsUpdate = true;
    },
  };
}
