import * as THREE from 'three';
import { surfaceMaterial } from '../core/materials.js';
import { quality } from '../core/quality.js';
import { lerp, clamp, damp, smoothstep, rng } from '../core/noise.js';
import { between } from './helpers.js';
import { V, loft } from './animal.js';

/** Fellfarben: Rücken, Bauch, Flecken. */
export const SEAL_COATS = {
  grau: ['#6f6e6a', '#b9b3a6', '#2f2e2d'],
  hell: ['#a3998a', '#d6ccb8', '#574d42'],
  dunkel: ['#3f3f41', '#8b867c', '#1b1b1d'],
};
const REACH = 0.95;

/** Robbe, liegt auf dem Bauch, Blick nach -z, 1,8 m lang. `pose({ head, tail, turn, roll, wave, breath })`: head/tail 0..1 heben Kopf und Hinterflossen (zusammen die „Banane“). */
export function createSeal(shared, coat = 'grau') {
  const [back, belly, spot] = SEAL_COATS[coat],
    root = new THREE.Group(),
    body = new THREE.Group(),
    c = (v) => ({ value: new THREE.Color(v) });
  root.add(body);
  const fur = (key) =>
    surfaceMaterial(shared, {
      color: back,
      roughness: 0.42,
      key: `seal-${key}`,
      uniforms: { cBelly: c(belly), cSpot: c(spot) },
      pars: 'uniform vec3 cBelly, cSpot; varying vec3 vL;',
      vertexPars: 'attribute vec3 aRest; varying vec3 vL;',
      vertex: 'vL = aRest;',
      surface:
        'vec4 n = texture2D(uNoise, vL.zy * .55 + vL.x * .4), s = texture2D(uNoise, vL.zy * vec2(1.3, 1.6) + vL.x * .9), f = texture2D(uNoise, vL.zy * vec2(3., 14.) + vL.x * 5.); col = mix(cBelly, col, smoothstep(.1, .27, vL.y + (n.r - .5) * .16)); col = mix(col, cSpot, smoothstep(.56, .68, s.g * .7 + n.g * .35) * smoothstep(.1, .3, vL.y) * .75); col *= .8 + .4 * f.b; rough = mix(.36, .7, f.b); bump = f.b * .003;',
    });
  const skin = fur('body'),
    fin = fur('fin'),
    dark = new THREE.MeshStandardMaterial({ color: '#0b0a0a', roughness: 0.08 }),
    parts = [];
  fin.side = THREE.DoubleSide;
  /** Merkt sich die Ruheform, damit `pose` sie jedes Mal neu biegen kann. */
  const soft = (geo) => {
    geo.setAttribute('aRest', geo.attributes.position.clone());
    geo.attributes.position.setUsage(THREE.DynamicDrawUsage);
    geo.attributes.normal.setUsage(THREE.DynamicDrawUsage);
    const m = new THREE.Mesh(geo, skin);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    body.add(m);
    parts.push(geo);
    return m;
  };
  soft(
    loft(
      [
        [0.86, 0.1, 0, 0],
        [0.82, 0.1, 0.05, 0.04],
        [0.66, 0.13, 0.1, 0.09],
        [0.42, 0.18, 0.19, 0.165],
        [0.12, 0.225, 0.27, 0.22],
        [-0.18, 0.235, 0.285, 0.232],
        [-0.44, 0.215, 0.235, 0.205],
        [-0.63, 0.2, 0.165, 0.16],
        [-0.76, 0.21, 0.125, 0.13],
        [-0.87, 0.22, 0.115, 0.12],
        [-0.96, 0.205, 0.085, 0.085],
        [-1.02, 0.19, 0.055, 0.052],
        [-1.05, 0.187, 0, 0],
      ],
      24,
    ),
  );
  // Hinterflossen: zwei Fächer
  for (const s of [-1, 1]) {
    const p = [],
      ix = [],
      N = 8;
    for (let i = 0; i <= 6; i++)
      for (let j = 0; j <= N; j++) {
        const u = i / 6,
          v = j / N - 0.5,
          w = 0.035 + 0.12 * u ** 0.8;
        p.push(s * (0.035 + 0.07 * u) + Math.sin(v * 9) * 0.006, 0.1 + v * w * 1.5, 0.78 + u * 0.28 - v * v * 0.12 * u);
        if (i < 6 && j < N) {
          const a = i * (N + 1) + j;
          ix.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    soft(g).material = fin;
  }
  const flipper = new THREE.SphereGeometry(1, 14, 10).scale(0.026, 0.07, 0.21).translate(0, -0.01, 0.17);
  {
    const p = flipper.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1.15 - p.getZ(i) * 1.6));
    flipper.computeVertexNormals();
    flipper.setAttribute(
      'aRest',
      new THREE.BufferAttribute(new Float32Array(p.array.map((q, i) => q + [0.24, 0.32, -0.4][i % 3])), 3),
    );
  }
  const flip = [-1, 1].map((s) => {
    const m = new THREE.Mesh(flipper, skin);
    m.castShadow = true;
    body.add(m);
    return { m, s };
  });
  const face = [],
    pin = (geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat);
      body.add(m);
      face.push({ m, at: V(x, y, z) });
      return m;
    };
  for (const s of [-1, 1]) {
    pin(new THREE.SphereGeometry(0.021, 14, 10), dark, s * 0.07, 0.265, -0.935);
    pin(new THREE.SphereGeometry(0.03, 10, 8).scale(1, 0.8, 1), skin, s * 0.027, 0.18, -1.015).geometry.setAttribute(
      'aRest',
      new THREE.BufferAttribute(new Float32Array(99 * 3).fill(0.05), 3),
    );
    for (let i = 0; i < 4; i++) {
      const w = pin(
        new THREE.CylinderGeometry(0.0009, 0.0006, 0.13, 3)
          .rotateZ(Math.PI / 2 + s * (i - 1.5) * 0.2)
          .translate(s * 0.06, 0, 0),
        new THREE.MeshStandardMaterial({ color: '#d8d0c0' }),
        s * 0.045,
        0.17 + i * 0.008,
        -1.02,
      );
      w.castShadow = false;
    }
  }
  const nose = pin(new THREE.SphereGeometry(0.0165, 10, 8).scale(1.2, 0.8, 0.7), dark, 0, 0.207, -1.045);

  const o = V(),
    e = V(),
    up = V(0, 1, 0),
    mx = new THREE.Matrix4();
  /** Biegt einen Punkt der Ruheform: vorn und hinten entlang eines Kreisbogens nach oben, der Kopf dreht zur Seite. */
  function bend(x, y, z, q, out) {
    const k = 1 + q.breath * 0.025 * smoothstep(0.7, 0, Math.abs(z));
    x *= k;
    y *= k;
    const front = z < -0.25,
      L = front ? -0.25 - z : Math.max(0, z - 0.3),
      A = front ? q.head * 1.05 : q.tail * 0.95;
    if (!L) return out.set(x, y, z);
    const s = L / (front ? REACH - 0.15 : 0.6),
      a = A * Math.min(s, 1.15),
      R = a > 1e-3 ? L / a : 0,
      py = y - 0.2,
      dy = a > 1e-3 ? R * (1 - Math.cos(a)) : 0,
      dz = a > 1e-3 ? R * Math.sin(a) : L;
    let nod = front ? smoothstep(0.62, 0.95, s) * (A * 0.85 + q.nod) : 0;
    let ly = 0.2 + dy + py * Math.cos(a - nod),
      lz = dz - py * Math.sin(a - nod);
    if (nod && L > 0.45) {
      const l = L - 0.45;
      ly -= Math.sin(nod) * l;
      lz -= (1 - Math.cos(nod)) * l;
    }
    if (front) {
      const w = q.turn * smoothstep(0.3, 0.95, s),
        c0 = Math.cos(w),
        s0 = Math.sin(w),
        zz = lz - 0.25;
      return out.set(x * c0 - zz * s0, ly, -0.25 - 0.25 - (zz * c0 + x * s0));
    }
    return out.set(x, ly, 0.3 + lz);
  }
  function pose(p = {}) {
    const q = { head: 0, tail: 0, turn: 0, roll: 0, wave: 0, breath: 0, nod: 0, ...p };
    for (const g of parts) {
      const P = g.attributes.position,
        S = g.attributes.aRest;
      for (let i = 0; i < P.count; i++) {
        bend(S.getX(i), S.getY(i), S.getZ(i), q, o);
        P.setXYZ(i, o.x, o.y, o.z);
      }
      P.needsUpdate = true;
      g.computeVertexNormals();
    }
    for (const f of face) {
      const { x, y, z } = f.at;
      bend(x, y, z, q, o);
      bend(x, y, z + 0.04, q, e);
      f.m.position.copy(o);
      mx.lookAt(e, o, up);
      f.m.quaternion.setFromRotationMatrix(mx);
    }
    for (const f of flip) {
      bend(f.s * 0.235, 0.15, -0.42, q, o);
      f.m.position.copy(o);
      f.m.rotation.set(
        0.42 - (f.s > 0 ? q.wave : 0) * 1.1,
        f.s * 0.5,
        f.s * (1.05 + (f.s > 0 ? q.wave * 0.9 : 0)),
        'YXZ',
      );
    }
    body.rotation.z = q.roll;
    body.position.y = -Math.abs(q.roll) * 0.06;
  }
  pose();
  return { object: root, pose, nose };
}

/** Robben, die am Strand liegen: dösen, den Kopf heben, sich umsehen, sich kratzen oder zur Banane biegen. spots: [x, z, Drehung, Fell?]. */
export function createSealColony({ spots, size = 1.55, coats = ['grau', 'hell', 'dunkel'] }, { shared, place, sound }) {
  const object = new THREE.Group(),
    r = rng(8);
  const seals = spots.map(([x, z, yaw = 0, coat], i) => {
    const s = createSeal(shared, coat ?? coats[i % coats.length]),
      o = s.object,
      h = 0.5,
      y = (a, b) => place.ground(a, b).y;
    o.position.set(x, y(x, z) - 0.085, z);
    o.scale.setScalar(size * (1 - (i % 3) * 0.08));
    const f = V(-Math.sin(yaw), 0, -Math.cos(yaw)),
      slope = (y(x + f.x * h, z + f.z * h) - y(x - f.x * h, z - f.z * h)) / (2 * h);
    o.rotation.set(Math.atan(slope), yaw, 0, 'YXZ');
    object.add(o);
    return {
      s,
      mood: i ? 'doze' : 'watch',
      left: 2 + r() * 5,
      now: { head: 0.1, tail: 0, turn: 0, roll: 0, wave: 0, nod: 0 },
      want: {},
      seed: r() * 9,
    };
  });
  const MOODS = {
    doze: () => ({ head: 0.02, tail: 0.03, turn: 0, nod: 0.05 }),
    watch: () => ({ head: 0.72 + Math.random() * 0.25, tail: 0.12, turn: (Math.random() - 0.5) * 1.6, nod: 0 }),
    banana: () => ({ head: 0.85, tail: 0.95, turn: (Math.random() - 0.5) * 0.5, nod: -0.1 }),
    scratch: () => ({ head: 0.35, tail: 0.1, turn: -0.5, roll: 0.35, nod: 0.1 }),
  };
  const pick = (h) => {
    const list = h.mood === 'doze' ? ['watch', 'watch', 'scratch', 'banana'] : ['doze', 'doze', 'banana', 'watch'];
    h.mood = list[(Math.random() * list.length) | 0];
    h.want = MOODS[h.mood]();
    h.left = h.mood === 'doze' ? between([6, 14]) : between([3, 7]);
    if (h.mood === 'banana' && Math.random() < 0.4) sound?.call('seal', { at: h.s.object.position, level: 0.4 });
  };
  for (const h of seals) h.want = MOODS[h.mood]();
  let turn = 0,
    late = 0;
  return {
    object,
    seals,
    update(step, time) {
      // Robben sind träge: Es reicht, sie in jedem dritten Bild zu biegen und neu auf die Grafikkarte zu schicken
      late += step;
      if (++turn % 3 || (quality.still && turn > 3)) return;
      const dt = late;
      late = 0;
      for (const h of seals) {
        if ((h.left -= dt) <= 0) pick(h);
        for (const k of Object.keys(h.now)) h.now[k] = damp(h.now[k], h.want[k] ?? 0, 2.1, dt);
        h.now.wave =
          h.mood === 'scratch' && h.now.roll > 0.2 ? 0.55 + 0.45 * Math.sin(time * 13) : damp(h.now.wave, 0, 5, dt);
        h.s.pose({
          ...h.now,
          breath: Math.sin(time * 1.5 + h.seed),
          turn: h.now.turn + 0.06 * Math.sin(time * 0.7 + h.seed) * h.now.head,
        });
      }
    },
  };
}
