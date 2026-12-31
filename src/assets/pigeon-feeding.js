import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import { V } from './animal.js';
import { between } from './helpers.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { createPigeons } from './pigeon.js';

/** Touristen im Sommer. */
const TOURISTS = [
    { top: '#f0c24a', pants: '#3f5f86', shoes: '#f0ece2', hair: '#6b4526', long: true, sleeve: 'short', straw: { color: '#e6cf9a', band: '#b8482c' }, bag: '#8a5a36' },
    { top: '#5d8f78', pants: '#c9b48c', shoes: '#4a3526', hair: '#8f8a82', beard: true, sleeve: 'short', cap: '#f0ece2', pack: '#c8553a' },
    { top: '#e8e4da', pants: '#8c4a3a', shoes: '#efeade', hair: '#1f1612', long: true, sleeve: 'short', skin: '#a8714e' },
    { top: '#c8584a', pants: '#2f3b52', shoes: '#e9e4d8', hair: '#c9a05c', sleeve: 'short', pack: '#3f6f8c' },
  ], // prettier-ignore
  STRIDE = 1.42,
  /** Dauer eines Wurfs und der Augenblick, in dem das Brot die Hand verlässt (Sekunden). */
  TOSS = 1.1,
  LET_GO = 0.62,
  CRUMBS = 40,
  /** Tauben: Tempo zu Fuß, im Flug, Flügelschläge je Sekunde, so oft picken sie, bis ein Stück weg ist. */
  WALK = 0.55,
  FLY = 8,
  BEAT = 7,
  BITES = 3;

/**
 * Touristen bleiben stehen und werfen Brotstücke auf den Boden. Tauben kommen angeflogen, laufen hin und picken sie auf.
 * Kommt ein Ball, ein Spieler oder ein Mensch zu nah, flattern sie auf. Gibt es länger nichts, fliegen sie weg.
 *   crumbs: [x, z] wohin das Brot fällt, spots: [x, z] wo Touristen stehen, from: [x, z] woher sie kommen und wohin sie gehen
 *   count: Zahl der Tauben, stay: so lange füttert einer, every: Pause zwischen zwei Würfen, away: Pause bis zum nächsten (Sekunden)
 *   roofs: Punkte [x, y, z], von denen die Tauben kommen, size: Größe der Tauben (1 = naturgetreu)
 */
export function createPigeonFeeding(
  {
    crumbs: [X, Z],
    spots,
    from,
    count = 11,
    stay = [35, 60],
    every = [2.6, 5.5],
    away = [6, 16],
    roofs = [[-47, 13, -30], [-42, 11, -20], [58, 16, -46]], // prettier-ignore
    size = 1.4,
    radius = 1.5,
  },
  { place, sound },
) {
  const object = new THREE.Group(),
    looks = TOURISTS.map((o) => ({ fine: 0.7, ...o })),
    limbs = createLimbs(looks),
    fabric = peopleFabric(),
    flock = createPigeons(count),
    ground = (x, z) => place.ground(x, z).y;
  object.add(limbs.object, flock.object);

  // ---- Brot ----
  const bread = Array.from({ length: CRUMBS }, () => ({ state: 'gone', pos: V(), vel: V(), left: 0, by: null })),
    crumbMesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.031, 0).scale(1.2, 0.7, 1),
      new THREE.MeshStandardMaterial({ color: '#fff0cc', emissive: '#6b5a3a', roughness: 1 }),
      CRUMBS,
    ),
    loaves = looks.map(() => {
      const m = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.034, 0.13, 5, 12).rotateZ(Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: '#c98f4c', roughness: 0.9 }),
      );
      m.castShadow = true;
      object.add(m);
      return m;
    });
  crumbMesh.castShadow = true;
  crumbMesh.frustumCulled = false;
  object.add(crumbMesh);
  const m4 = new THREE.Matrix4();
  function drop(at) {
    for (let k = 0, n = 2 + ((Math.random() * 3) | 0); k < n; k++) {
      const c = bread.find((e) => e.state === 'gone');
      if (!c) return;
      const a = Math.random() * 6.283,
        r = radius * Math.sqrt(Math.random()),
        T = 0.62 + Math.random() * 0.12,
        x = X + Math.cos(a) * r,
        z = Z + Math.sin(a) * r;
      Object.assign(c, { state: 'air', left: BITES, by: null });
      c.pos.copy(at);
      c.vel.set((x - at.x) / T, (ground(x, z) + 0.015 - at.y) / T + 4.9 * T, (z - at.z) / T);
    }
  }
  function moveBread(dt) {
    bread.forEach((c, i) => {
      if (c.state === 'air') {
        c.vel.y -= 9.81 * dt;
        c.pos.addScaledVector(c.vel, dt);
        const y = ground(c.pos.x, c.pos.z) + 0.015;
        if (c.pos.y < y) {
          c.pos.y = y;
          c.state = 'down';
        }
      }
      const s = c.state === 'gone' ? 0 : 0.5 + (0.5 * c.left) / BITES;
      crumbMesh.setMatrixAt(
        i,
        m4
          .makeRotationY(i)
          .scale(V(s, s, s))
          .setPosition(c.pos),
      );
    });
    crumbMesh.instanceMatrix.needsUpdate = true;
  }

  // ---- Touristen ----
  const people = looks.map((o, i) => {
    const p = createPerson(o, i, limbs, fabric, o.long ? 0.95 : 1);
    p.object.visible = false;
    object.add(p.object);
    return {
      ...p,
      i,
      state: 'off',
      at: V(),
      turn: 0,
      go: 0,
      phase: 0,
      look: 0,
      next: 0,
      toss: -1,
      left: 0,
      spot: null,
    };
  });
  const posts = spots.map(([x, z]) => ({ x, z, wait: between(away), who: null })),
    hand = V(),
    want = V(),
    pole = V(),
    held = V();
  let turnOf = 0;
  function arrive(post, there = false) {
    const free = people.filter((p) => p.state === 'off');
    if (!free.length) return;
    const p = free[turnOf++ % free.length];
    post.who = p;
    Object.assign(p, { spot: post, state: there ? 'feed' : 'come', left: between(stay), next: 1, toss: -1 });
    p.at.set(there ? post.x : from[0], 0, there ? post.z : from[1]);
    p.turn = Math.atan2(-(X - p.at.x), -(Z - p.at.z));
  }
  arrive(posts[0], true);

  function movePerson(p, dt, time) {
    const on = p.state !== 'off';
    p.object.visible = on;
    loaves[p.i].visible = on && p.state !== 'go';
    if (!on) {
      p.park();
      return;
    }
    const goal = p.state === 'go' ? want.set(from[0], 0, from[1]) : want.set(p.spot.x, 0, p.spot.z),
      dx = goal.x - p.at.x,
      dz = goal.z - p.at.z,
      d = Math.hypot(dx, dz),
      walking = p.state !== 'feed';
    let face = Math.atan2(-(X - p.at.x), -(Z - p.at.z));
    if (walking) {
      p.go = damp(p.go, Math.min(1, 0.3 + d), 5, dt);
      const v = 1.25 * p.go * dt;
      if (d < 0.08) {
        if (p.state === 'come') p.state = 'feed';
        else {
          p.state = 'off';
          p.spot.who = null;
          p.spot.wait = between(away);
        }
      } else {
        p.at.x += (dx / d) * Math.min(v, d);
        p.at.z += (dz / d) * Math.min(v, d);
        p.phase += v / STRIDE;
        face = Math.atan2(-dx, -dz);
      }
    } else {
      p.go = damp(p.go, 0, 6, dt);
      if ((p.left -= dt) < 0 && p.toss < 0) p.state = 'go';
      else if (p.toss < 0 && (p.next -= dt) < 0) p.toss = 0;
    }
    p.turn += Math.atan2(Math.sin(face - p.turn), Math.cos(face - p.turn)) * (1 - Math.exp(-5 * dt));
    p.object.position.set(p.at.x, ground(p.at.x, p.at.z), p.at.z);
    p.object.rotation.y = p.turn;
    const swing = p.walk(p.phase, p.go),
      y = p.trunk.position.y,
      still = 1 - p.go;
    // Sie schauen den Tauben zu, ab und zu dem Ball
    const f = Math.sin(time * 0.37 + p.i * 2) > 0.6 ? place.focus : null;
    let look = 0;
    if (f && still > 0.5) {
      const q = Math.atan2(-(f.x - p.at.x), -(f.z - p.at.z)) - p.turn;
      look = clamp(Math.atan2(Math.sin(q), Math.cos(q)), -1.1, 1.1);
    }
    p.look = damp(p.look, look, 4, dt);
    p.head.rotation.set(-0.32 * still * (1 - Math.min(1, Math.abs(p.look) * 2)), p.look, 0);
    // Links hält er das Brot, rechts reißt er ein Stück ab und wirft es
    const carry = p.state === 'go' ? p.go : 0;
    p.hanging(0, swing[0], hand, p.go);
    hand.lerp(want.set(-0.1, y + 0.2, -0.28), 1 - carry);
    p.arm(0, hand, pole.set(-0.8, -1, 0.4));
    if (loaves[p.i].visible) {
      loaves[p.i].position
        .copy(hand)
        .add(want.set(0.03, 0.05, -0.05))
        .applyMatrix4(p.object.matrix);
      loaves[p.i].rotation.y = p.turn + 0.4;
      loaves[p.i].scale.x = lerp(0.45, 1, clamp(p.left / stay[1]));
    }
    p.hanging(1, swing[1], hand, p.go);
    if (p.toss >= 0) {
      const t = p.toss,
        tear = smoothstep(0, 0.22, t) * smoothstep(0.42, 0.3, t),
        back = smoothstep(0.28, 0.46, t) * smoothstep(0.62, 0.5, t),
        out = smoothstep(0.48, 0.64, t) * smoothstep(TOSS, 0.75, t);
      hand.lerp(want.set(0.04, y + 0.24, -0.3), tear);
      hand.lerp(want.set(0.3, y + 0.02, 0.14), back);
      hand.lerp(want.set(0.2, y + 0.3, -0.5), out);
      p.toss += dt;
      if (t < LET_GO && p.toss >= LET_GO) drop(held.copy(hand).applyMatrix4(p.object.matrix));
      if (p.toss > TOSS) {
        p.toss = -1;
        p.next = between(every);
      }
    }
    p.arm(1, hand, pole.set(0.5, -0.4, 1));
  }

  // ---- Tauben ----
  const around = (r = radius * 1.35) => {
    const a = Math.random() * 6.283,
      q = r * Math.sqrt(Math.random());
    return V(X + Math.cos(a) * q, 0, Z + Math.sin(a) * q);
  };
  const birds = Array.from({ length: count }, (_, i) => ({
    i,
    state: i < 5 ? 'down' : 'away',
    pos: i < 5 ? around() : V(0, -50, 0),
    yaw: Math.random() * 6,
    seat: V(),
    far: V(),
    t: 0,
    time: 1,
    step: Math.random(),
    peck: 0,
    look: 0,
    busy: 0,
    hungry: 0,
    crumb: null,
    beat: Math.random() * 6,
    aim: null,
  }));
  /** Fliegt nach `seat`. Bei `hop` bleibt sie in der Nähe, sonst kommt sie von weit her. */
  function fly(b, seat, state, high = 1.2) {
    if (b.crumb) b.crumb.by = b.crumb = null;
    b.far.copy(b.pos);
    b.seat.copy(seat);
    Object.assign(b, { state, t: 0, high, time: Math.max(0.7, b.far.distanceTo(b.seat) / FLY) });
  }
  let quiet = 0;
  function scare() {
    let n = 0;
    const threat = [
      ...(place.players ?? []).map((p) => [p, 1.7]),
      [place.focus, place.focus && place.focus.y < 1.2 ? 1.3 : 0],
      ...people.filter((p) => p.state !== 'off').map((p) => [p.at, p.go > 0.3 ? 0.75 : 0.42]),
    ];
    for (const b of birds) {
      if (b.state !== 'down') continue;
      for (const [p, r] of threat)
        if (p && Math.hypot(p.x - b.pos.x, p.z - b.pos.z) < r) {
          let to = around();
          for (let k = 0; k < 8 && Math.hypot(p.x - to.x, p.z - to.z) < r + 0.3; k++) to = around(radius * 1.8);
          to.y = ground(to.x, to.z);
          fly(b, to, 'in', 0.8);
          n++;
          break;
        }
    }
    if (n && quiet <= 0) {
      quiet = 1.5;
      sound?.call('flutter', { level: 0.2, at: { x: X, z: Z } });
    }
  }
  function onGround(b, dt) {
    // Wohin? Zum nächsten Brotstück, um das sich noch keine andere kümmert, sonst ein paar Schritte umher
    if (b.crumb && b.crumb.state !== 'down') b.crumb = null;
    if (!b.crumb) {
      let best = 9;
      for (const c of bread) {
        if (c.state !== 'down' || (c.by && c.by !== b)) continue;
        const d = Math.hypot(c.pos.x - b.pos.x, c.pos.z - b.pos.z);
        if (d < best) {
          best = d;
          b.crumb = c;
        }
      }
      if (b.crumb) {
        b.crumb.by = b;
        b.aim = null;
      }
    }
    b.hungry = b.crumb ? 0 : b.hungry + dt;
    const goal = b.crumb?.pos ?? b.aim,
      dx = goal ? goal.x - b.pos.x : 0,
      dz = goal ? goal.z - b.pos.z : 0,
      d = Math.hypot(dx, dz),
      near = 0.16 * size;
    let peck = 0;
    if (goal && (d > near || b.busy <= 0)) {
      const face = Math.atan2(-dx, -dz),
        q = Math.atan2(Math.sin(face - b.yaw), Math.cos(face - b.yaw));
      b.yaw += q * (1 - Math.exp(-9 * dt));
      if (d > near && Math.abs(q) < 1) {
        // Zum Brot läuft sie schneller
        const v = Math.min(d - near + 0.01, WALK * (b.crumb ? 1.7 : 0.6) * dt);
        b.pos.x += (dx / d) * v;
        b.pos.z += (dz / d) * v;
        b.step += v / 0.13;
      }
    }
    if (!goal || d <= near) {
      b.busy -= dt;
      if (b.busy > 0) peck = b.nip ? Math.sin(clamp(1 - b.busy / b.len) * Math.PI) ** 0.7 : 0;
      else {
        if (b.nip && b.crumb && --b.crumb.left <= 0) {
          b.crumb.state = 'gone';
          b.crumb = b.crumb.by = null;
        }
        b.nip = !!b.crumb || Math.random() < 0.5;
        b.busy = b.len = b.nip ? 0.3 : between([0.3, 1.1]);
        b.gaze = b.nip ? 0 : (Math.random() - 0.5) * 2;
        if (!b.crumb && Math.random() < 0.35) b.aim = around();
      }
    }
    // Abstand halten: Wer zu dicht steht, wird sanft beiseite geschoben
    for (const o of birds) {
      if (o === b || o.state !== 'down') continue;
      const ax = b.pos.x - o.pos.x,
        az = b.pos.z - o.pos.z,
        l = Math.hypot(ax, az) || 0.01,
        push = Math.max(0, 0.26 * size - l) * Math.min(1, 5 * dt);
      b.pos.x += (ax / l) * push;
      b.pos.z += (az / l) * push;
    }
    b.peck = damp(b.peck, peck, 30, dt);
    b.look = damp(b.look, b.gaze ?? 0, 18, dt);
    b.pos.y = ground(b.pos.x, b.pos.z);
  }
  function inAir(b, dt) {
    b.t += dt;
    if (b.t < 0) return;
    const q = clamp(b.t / b.time),
      s = b.state === 'in' ? 1 - (1 - q) ** 1.6 : q ** 1.4,
      x = b.pos.x,
      z = b.pos.z;
    b.pos.lerpVectors(b.far, b.seat, s);
    b.pos.y += Math.sin(s * Math.PI) * b.high;
    const mx = b.pos.x - x,
      mz = b.pos.z - z;
    if (mx * mx + mz * mz > 1e-8) b.yaw = Math.atan2(-mx, -mz);
    b.beat += dt * BEAT * 6.283;
    b.peck = 0;
    if (q >= 1) {
      b.state = b.state === 'in' ? 'down' : 'away';
      b.hungry = b.busy = 0;
      b.aim = null;
      if (b.state === 'away') b.pos.set(0, -50, 0);
    }
  }
  const roof = () => V(...roofs[(Math.random() * roofs.length) | 0]).add(V(Math.random() * 3, Math.random(), Math.random() * 3)); // prettier-ignore
  let call = 1;

  return {
    object,
    birds,
    people,
    bread,
    update(dt, time) {
      quiet -= dt;
      for (const post of posts) if (!post.who && (post.wait -= dt) < 0) arrive(post);
      for (const p of people) movePerson(p, dt, time);
      moveBread(dt);
      scare();
      // Liegt Brot da, kommen nach und nach weitere Tauben. Ohne Brot fliegen sie einzeln fort, ein paar bleiben
      if ((call -= dt) < 0) {
        call = between([0.3, 1.2]);
        const lying = bread.filter((c) => c.state === 'down').length,
          idle = birds.find((b) => b.state === 'away'),
          down = birds.filter((b) => b.state === 'down');
        if (lying && idle) {
          idle.pos.copy(roof());
          const to = around();
          to.y = ground(to.x, to.z);
          fly(idle, to, 'in', 0.5);
        } else if (!lying && down.length > 3) {
          const b = down.find((q) => q.hungry > 14);
          if (b) fly(b, roof(), 'out', 0.5);
        }
      }
      for (const b of birds) {
        if (b.state === 'down') onGround(b, dt);
        else if (b.state !== 'away') inAir(b, dt);
        flock.pose(b.i, {
          pos: b.pos,
          yaw: b.yaw,
          size,
          fly: b.state === 'down' ? 0 : 1,
          beat: b.beat,
          step: b.step,
          peck: b.peck,
          look: b.look,
        });
      }
      limbs.flush();
      flock.flush();
    },
  };
}
