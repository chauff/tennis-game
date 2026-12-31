import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, fbm, lerp, smoothstep } from '../core/noise.js';
import { V } from './animal.js';
import { between, sometimes } from './helpers.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { createSkiTrail } from './skiers.js';
import { Batch } from './street/batch.js';

/** Die beiden Kinder, `size` 1 = erwachsen. */
const KIDS = [
    {
      size: 0.74,
      top: '#2f7fc0',
      pants: '#2a2f45',
      shoes: '#5a3a26',
      beanie: '#f2b632',
      band: '#f8efd8',
      scarf: '#f2b632',
      gloves: '#c8322b',
      hair: '#7a4a28',
    },
    {
      size: 0.63,
      top: '#d83a6a',
      pants: '#4a3560',
      shoes: '#f0e6da',
      beanie: '#fbf3e4',
      band: '#d83a6a',
      scarf: '#4fae8a',
      gloves: '#fbf3e4',
      hair: '#c99a55',
      long: true,
    },
  ],
  /** Kugeln: Radius am Ende, Höhe der Mitte im fertigen Schneemann, Weg beim Rollen (relativ zum Bauplatz) und Ende des Wegs. */
  BALLS = [
    { r: 0.43, y: 0.37, path: [[1.4, 3.9], [-0.4, 4.2], [-1.3, 3.0], [-0.8, 1.5], [0, 0]] }, // prettier-ignore
    { r: 0.32, y: 0.96, path: [[-1.7, -5.4], [0.9, -5.1], [1.5, -3.2], [0.8, -1.7], [0.35, -0.74]] }, // prettier-ignore
    { r: 0.22, y: 1.4, path: [[-0.6, -4.2], [-2.2, -3.4], [-2.3, -1.4], [-1.5, -0.2], [-0.72, 0.12]] }, // prettier-ignore
  ],
  /** Wohin der Schneemann schaut: zum Platz und zum Betrachter. */
  FACE = 0.65,
  STRIDE = 1.42,
  WALK = 1.15,
  ROLL = 0.52;

/** Von Hand gerollte Schneekugel mit Dellen. */
function snowBall(seed) {
  // Ohne Textur und Naht, sonst sieht man eine Kante
  const round = new THREE.SphereGeometry(1, 28, 20).deleteAttribute('uv').deleteAttribute('normal'),
    g = mergeVertices(round),
    p = g.attributes.position,
    v = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + 0.1 * fbm(v.x * 2.4 + seed * 5, v.y * 2.4 + v.z * 1.9, 3) - 0.03);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Was der Schneemann bekommt, jedes Teil einzeln zum Anstecken. Koordinaten im Schneemann, Gesicht nach +z. */
function createTrimmings() {
  const [belly, chest, head] = BALLS,
    mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
    on = (o, a, e, out = 0) => [
      Math.sin(a) * Math.cos(e) * (o.r + out),
      o.y + Math.sin(e) * (o.r + out),
      Math.cos(a) * Math.cos(e) * (o.r + out),
    ],
    made = (fill, reach) => {
      const b = new Batch();
      fill(b);
      const m = b.build({ m: mat });
      m.visible = false;
      return { mesh: m, reach: V(...reach) };
    },
    coal = (b, s, at) => b.add('m', new THREE.IcosahedronGeometry(s, 1), ...at, '#1d1b1c');
  return {
    eyes: made(
      (b) => {
        for (const s of [-1, 1]) coal(b, 0.028, on(head, s * 0.38, 0.28));
        for (let i = -2; i <= 2; i++) coal(b, 0.015, on(head, i * 0.19, -0.42 + 0.05 * i * i));
      },
      on(head, 0.3, 0.2),
    ),
    nose: made(
      (b) =>
        b.add(
          'm',
          new THREE.ConeGeometry(0.032, 0.27, 12).rotateX(Math.PI / 2),
          0,
          head.y + 0.01,
          head.r + 0.11,
          '#f0741e',
        ),
      [0, head.y, head.r + 0.2],
    ),
    buttons: made(
      (b) => {
        for (const e of [0.35, 0, -0.35]) coal(b, 0.027, on(chest, 0, e));
        coal(b, 0.027, on(belly, 0, 0.5));
      },
      on(chest, 0, 0),
    ),
    scarf: made(
      (b) => {
        const y = (chest.y + chest.r + head.y - head.r) / 2;
        b.add('m', new THREE.TorusGeometry(0.17, 0.045, 10, 26).rotateX(Math.PI / 2), 0, y, 0, '#b8292c');
        b.box('m', 0.09, 0.34, 0.03, 0.11, y - 0.16, 0.27, '#b8292c', { rx: -0.32, rz: 0.12 });
        for (const k of [0.06, 0.24]) b.box('m', 0.094, 0.03, 0.034, 0.11 + k * 0.1, y - 0.03 - k, 0.23 + k * 0.32, '#f4ead6', { rx: -0.32, rz: 0.12 }); // prettier-ignore
      },
      [0.05, chest.y + chest.r, 0.24],
    ),
    arms: made(
      (b) => {
        const twig = (l, r, x, y, a) =>
          b.add('m', new THREE.CylinderGeometry(r * 0.55, r, l, 6).translate(0, l / 2, 0), x, y, 0.03, '#5a3d28', {
            rz: a,
          });
        for (const s of [-1, 1]) {
          twig(0.62, 0.017, s * (chest.r - 0.06), chest.y + 0.06, -s * 1.0);
          twig(0.17, 0.01, s * (chest.r + 0.3), chest.y + 0.3, -s * 0.35);
          twig(0.16, 0.01, s * (chest.r + 0.32), chest.y + 0.31, -s * 1.7);
        }
      },
      [chest.r + 0.12, chest.y + 0.14, 0.05],
    ),
    hat: made(
      (b) => {
        const y = head.y + head.r - 0.035;
        b.add('m', new THREE.CylinderGeometry(0.25, 0.26, 0.025, 28), 0, y, 0, '#2a2628', { rz: -0.1 });
        b.add('m', new THREE.CylinderGeometry(0.155, 0.17, 0.23, 28), 0.01, y + 0.12, 0, '#2a2628', { rz: -0.1 });
        b.add('m', new THREE.CylinderGeometry(0.17, 0.174, 0.055, 28), 0.005, y + 0.045, 0, '#b8292c', { rz: -0.1 });
      },
      [0.12, head.y + head.r + 0.08, 0.12],
    ),
  };
}

/**
 * Zwei Kinder bauen einen Schneemann: Sie rollen Kugeln, die dabei wachsen, heben sie aufeinander, klopfen den Schnee fest,
 * stecken Augen, Möhre, Knöpfe, Arme, Schal und Hut an und hüpfen vor Freude. Danach spielen sie um ihn herum weiter.
 *   at: [x, z] Bauplatz, ringsum brauchen sie etwa 2,5 m zur Seite und 5,5 m nach vorn und hinten
 *   begun: wie weit die ersten Kugeln schon sind, wenn der Ort beginnt (0..1)
 */
export function createSnowmanBuilders({ at: [X, Z], begun = 0.2 }, { place, sound }) {
  const object = new THREE.Group(),
    height = (x, z) => place.ground(X + x, Z + z).y - 0.03,
    base = height(0, 0),
    man = new THREE.Group(),
    trim = createTrimmings(),
    white = new THREE.MeshStandardMaterial({ color: '#dfe6ee', roughness: 0.95 }),
    limbs = createLimbs(KIDS),
    fabric = peopleFabric(),
    here = V();
  // Alles liegt relativ zum Bauplatz
  object.position.set(X, 0, Z);
  man.position.y = base;
  man.rotation.y = FACE;
  object.add(man, limbs.object);
  for (const k in trim) man.add(trim[k].mesh);

  const balls = BALLS.map((d, i) => {
    const mesh = new THREE.Mesh(snowBall(i), white),
      curve = new THREE.CatmullRomCurve3(d.path.map(([x, z]) => V(x, height(x, z), z))),
      // Spur im Schnee, die mit der Kugel länger wird
      track = createSkiTrail(curve, (x, z) => height(x, z) + 0.02, { width: d.r * 1.5, lanes: [], step: 0.12, color: '#93a5c2' }); // prettier-ignore
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.visible = false;
    track.geometry.setDrawRange(0, 0);
    object.add(mesh, track);
    return { ...d, mesh, curve, track, len: curve.getLength(), q: 0 };
  });
  const axis = V(),
    ahead = V(),
    spin = new THREE.Quaternion();
  /** Rollt eine Kugel bis zum Anteil `q` ihres Wegs. */
  function rollTo(b, q) {
    const ds = (q - b.q) * b.len,
      r = lerp(0.42, 1, q ** 0.6) * b.r;
    b.q = q;
    b.now = r;
    b.curve.getPointAt(q, b.mesh.position);
    b.curve.getTangentAt(q, ahead);
    b.mesh.position.y += r * 0.86;
    b.mesh.quaternion.premultiply(spin.setFromAxisAngle(axis.set(ahead.z, 0, -ahead.x).normalize(), ds / r));
    b.mesh.scale.setScalar(r);
    b.mesh.visible = true;
    const n = b.track.geometry.index.count;
    b.track.geometry.setDrawRange(0, Math.floor((n * q) / 24) * 24);
  }

  const kids = KIDS.map(({ size, ...look }, i) => {
    const p = createPerson(look, i, limbs, fabric, size);
    // Dick eingepackt
    p.object.scale.set(size * 1.16, size, size * 1.16);
    object.add(p.object);
    return { ...p, size, x: 0, z: 0, yaw: 0, v: 0, go: 0, phase: 0, lean: 0, reach: 0, hop: 0, t: 0, queue: [], hands: [V(), V()] }; // prettier-ignore
  });

  // ---------- Bauplan ----------
  const roll = (ball) => ({ do: 'roll', ball }),
    go = (x, z) => ({ do: 'go', x, z }),
    lift = (ball) => ({ do: 'lift', ball, for: 2.6 }),
    pat = (s) => ({ do: 'pat', for: s }),
    put = (item) => ({ do: 'put', item, for: 2.4 }),
    look = (s) => ({ do: 'look', for: s }),
    cheer = (s) => ({ do: 'cheer', for: s }),
    /** Platz rund um den Schneemann, `a` = 0 ist genau vor seinem Gesicht. */
    round = (a, d = 0.66) => go(Math.sin(FACE + a) * d, Math.cos(FACE + a) * d),
    plan = [
      [[roll(0)], [roll(1)]],
      [[go(0.68, -0.28)], [go(-0.42, -0.62)]],
      [[lift(1)], [lift(1)]],
      [
        [pat(6), round(1.5), pat(10)],
        [go(-0.8, -3.6), roll(2)],
      ],
      [[go(-0.72, 0.72)], [round(0.2, 1.15)]],
      [[lift(2)], [look(2.6)]],
      [
        [round(0.35), put('eyes'), put('nose'), look(1.5), round(0.7), put('hat')],
        [round(-1.2), put('arms'), round(-0.3), put('buttons'), round(-0.6), put('scarf')],
      ],
      [
        [round(0.5, 1.5), cheer(4)],
        [round(-0.4, 1.5), cheer(4)],
      ],
    ],
    giggle = sometimes([9, 20], [4, 8]);
  let step = -1,
    crunch = 0;
  /** Nach dem Bauen: um ihn herumlaufen, nachklopfen, anschauen, hüpfen. */
  const play = (i) => {
    const a = (i ? -1 : 1) * between([0.3, 1.6]);
    return [round(a, between([0.64, 0.8])), pat(between([2, 5])), round(a * 0.7, between([1.4, 2.4])), Math.random() < 0.4 ? cheer(2.5) : look(between([2, 5]))]; // prettier-ignore
  };
  function next() {
    step++;
    kids.forEach((k, i) => {
      k.queue = step < plan.length ? [...plan[step][i]] : play(i);
      k.t = 0;
    });
  }

  // ---------- Bewegung ----------
  const turnTo = (k, yaw, dt) => {
    k.yaw += Math.atan2(Math.sin(yaw - k.yaw), Math.cos(yaw - k.yaw)) * (1 - Math.exp(-7 * dt));
  };
  /** Setzt das Kind hinter seine Kugel. */
  function push(k, b) {
    const d = b.now * 0.75 + 0.42 * k.size;
    b.curve.getTangentAt(b.q, ahead);
    const l = Math.hypot(ahead.x, ahead.z);
    k.x = b.mesh.position.x - (ahead.x / l) * d;
    k.z = b.mesh.position.z - (ahead.z / l) * d;
    return Math.atan2(-ahead.x, -ahead.z);
  }
  const grab = V(),
    side = V();
  /** Hände links und rechts an eine Stelle legen, `wide` Meter auseinander. */
  function hold(k, x, y, z, wide) {
    side.set(Math.cos(k.yaw), 0, -Math.sin(k.yaw));
    for (const s of [0, 1]) k.hands[s].set(x, y, z).addScaledVector(side, (s ? 1 : -1) * wide);
  }

  /** Führt die aktuelle Aufgabe aus und meldet, ob sie fertig ist. */
  function act(k, task, dt) {
    let want = 0,
      lean = 0,
      reach = 0,
      hop = 0,
      done = (k.t += dt) > (task.for ?? Infinity);
    const d = Math.hypot(k.x, k.z) || 1,
      home = Math.atan2(k.x, k.z);
    if (task.do === 'roll') {
      const b = balls[task.ball];
      if (k.t <= dt) {
        rollTo(b, step === 0 ? begun : 0);
        const yaw = push(k, b);
        if (step === 0) k.yaw = yaw;
      }
      k.v = damp(k.v, ROLL * (0.85 + 0.3 * Math.sin(k.t * 2.3)), 4, dt);
      rollTo(b, Math.min(1, b.q + (k.v * dt) / b.len));
      turnTo(k, push(k, b), dt);
      want = k.v;
      lean = lerp(1.05, 0.55, smoothstep(0.12, 0.4, b.now));
      reach = 1;
      b.curve.getTangentAt(b.q, ahead);
      grab.copy(b.mesh.position).addScaledVector(ahead, -b.now * 0.62);
      hold(k, grab.x, grab.y + b.now * 0.72, grab.z, b.now * 0.38);
      done = b.q >= 1;
    } else if (task.do === 'go') {
      let dx = task.x - k.x,
        dz = task.z - k.z;
      const far = Math.hypot(dx, dz);
      done = far < 0.07;
      if (!done) {
        dx /= far;
        dz /= far;
        // Nicht durch den Schneemann laufen, sondern um ihn herum
        const into = -(dx * k.x + dz * k.z) / d;
        if (d < 1.1 && into > 0 && far > into * d && Math.abs(k.x * dz - k.z * dx) < 0.6) {
          const way = k.x * dz - k.z * dx > 0 ? 1 : -1,
            out = clamp((0.72 - d) * 5);
          dx = (-k.z / d) * way + (k.x / d) * out;
          dz = (k.x / d) * way + (k.z / d) * out;
          const l = Math.hypot(dx, dz);
          dx /= l;
          dz /= l;
        }
        k.v = damp(k.v, Math.min(WALK, 0.25 + far * 2), 6, dt);
        k.x += dx * Math.min(far, k.v * dt);
        k.z += dz * Math.min(far, k.v * dt);
        turnTo(k, Math.atan2(-dx, -dz), dt);
        want = k.v;
      }
    } else {
      turnTo(k, home, dt);
      k.v = 0;
      if (task.do === 'lift') {
        const b = balls[task.ball],
          q = smoothstep(0.7, 2.2, k.t);
        if (k.t <= dt) b.from = b.mesh.position.clone();
        b.mesh.position.lerpVectors(b.from, here.set(0, base + b.y, 0), smoothstep(0.25, 1, q));
        b.mesh.position.y = lerp(b.from.y, base + b.y, smoothstep(0, 0.75, q)) + 0.06 * Math.sin(q * Math.PI);
        turnTo(k, Math.atan2(k.x - b.mesh.position.x, k.z - b.mesh.position.z), dt);
        const m = b.mesh.position,
          l = Math.hypot(k.x - m.x, k.z - m.z) || 1;
        hold(k, m.x + ((k.x - m.x) / l) * b.r * 0.6, m.y - b.r * 0.45, m.z + ((k.z - m.z) / l) * b.r * 0.6, b.r * 0.7);
        lean = 0.75 * (1 - q);
        reach = smoothstep(0, 0.5, k.t) * smoothstep(2.6, 2.3, k.t);
      } else if (task.do === 'pat') {
        const y = base + 0.62 + 0.28 * Math.sin(k.t * 0.8) * k.size;
        hold(k, (k.x / d) * 0.4, y, (k.z / d) * 0.4, 0.13);
        // Abwechselnd klopfen
        for (const s of [0, 1])
          k.hands[s].addScaledVector(
            side.set(k.x / d, 0.3, k.z / d),
            0.13 * Math.max(0, Math.sin(k.t * 9 + s * Math.PI)),
          );
        lean = 0.28;
        reach = smoothstep(0, 0.4, k.t);
      } else if (task.do === 'put') {
        const item = trim[task.item];
        here.copy(item.reach).applyAxisAngle(axis.set(0, 1, 0), FACE);
        // Von beiden Seiten erreichbar: Er nimmt die Stelle, die ihm am nächsten ist
        hold(k, here.x, base + here.y, here.z, 0.05);
        reach = smoothstep(0.2, 1, k.t) * smoothstep(2.4, 1.8, k.t);
        lean = 0.12 * reach;
        if (task.item === 'hat') hop = 0.1 * reach;
        if (k.t > 1.2) item.mesh.visible = true;
      } else if (task.do === 'cheer') {
        reach = smoothstep(0, 0.3, k.t) * smoothstep(task.for, task.for - 0.4, k.t);
        hop = 0.2 * Math.abs(Math.sin(k.t * 5.2 + k.size * 9)) * reach;
        const y = k.y + hop + 1.75 * k.size;
        hold(k, k.x, y + 0.05 * Math.sin(k.t * 14), k.z, 0.36 * k.size);
      }
    }
    k.go = damp(k.go, clamp(want / 0.7), 9, dt);
    k.phase += (want * dt) / (STRIDE * k.size);
    k.lean = damp(k.lean, lean, 5, dt);
    k.reach = damp(k.reach, reach, 14, dt);
    k.hop = hop;
    return done;
  }

  const hand = V(),
    pole = V();
  function pose(k, i, dt, time) {
    k.y = damp(k.y ?? height(k.x, k.z), height(k.x, k.z), 10, dt);
    k.object.position.set(k.x, k.y + k.hop, k.z);
    k.object.rotation.y = k.yaw;
    const swing = k.walk(k.phase, k.go);
    k.trunk.rotation.x -= k.lean;
    k.ready();
    k.head.rotation.set(k.lean * 0.55, 0.2 * Math.sin(time * 0.6 + i * 2) * (1 - k.reach), 0);
    for (const s of [0, 1]) {
      k.hanging(s, swing[s], hand, k.go);
      if (k.reach > 0.01)
        hand.lerp(grab.copy(k.hands[s]).applyMatrix4(k.inverse.copy(k.object.matrix).invert()), k.reach);
      k.arm(s, hand, pole.set((s ? 1 : -1) * 0.7, -0.3, 0.8));
    }
  }
  for (const k of kids) k.inverse = new THREE.Matrix4();
  next();

  return {
    object,
    kids,
    balls,
    get step() {
      return step;
    },
    update(dt, time) {
      kids.forEach((k, i) => {
        if (k.queue.length && act(k, k.queue[0], dt)) {
          k.queue.shift();
          k.t = 0;
        } else if (!k.queue.length) act(k, { do: 'look' }, dt);
        // Nach dem Bauen ist jedes Kind für sich beschäftigt
        if (step >= plan.length && !k.queue.length) k.queue = play(i);
        pose(k, i, dt, time);
      });
      limbs.flush();
      if (step < plan.length && kids.every((k) => !k.queue.length)) next();
      const busy = kids.some((k) => k.queue[0]?.do === 'roll' || k.queue[0]?.do === 'pat');
      if (busy && (crunch -= dt) < 0) {
        crunch = between([1.6, 3]);
        sound?.call('crunch', { at: object.position, level: 0.16, far: 0.1 });
      }
      if (giggle.tick(dt) || (kids[0].queue[0]?.do === 'cheer' && kids[0].t <= dt)) {
        giggle.rest();
        sound?.call('giggle', { at: object.position, level: 0.26, far: 0.2 });
      }
    },
  };
}
