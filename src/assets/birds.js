import * as THREE from 'three';
import { lerp, clamp, smoothstep } from '../core/noise.js';
import { loft } from './animal.js';
import { sculpt } from './creature/sculpt.js';
import { between, sometimes, inView, skyline } from './helpers.js';

/**
 * Vogelarten. span: Spannweite in Metern, chord: Flügeltiefe, flap: Flügelschläge pro Sekunde, glide: Anteil Gleitflug 0..1.
 *   under: Farbe der Flügelunterseite, nape: Nacken, slot 0..1: gespreizte Handschwingen („Finger“), long: Rumpflänge im Verhältnis zur Spannweite
 *   tail: [Farbe, Länge im Verhältnis zum Rumpf, Öffnung in Rad, dunkle Endbinde 0..1], bill: [Länge, Haken 0..1]
 */
export const KINDS = {
  moewe: {
    span: 1.4,
    chord: 0.19,
    speed: 9.5,
    flap: 2.5,
    glide: 0.45,
    body: '#f1f0ec',
    nape: '#f1f0ec',
    back: '#97a2ac',
    tip: '#1d1f22',
    under: '#e6e6e4',
    beak: '#e0a62c',
    tail: ['#f3f2ee', 0.3, 0.5, 0],
    slot: 0,
    long: 0.3,
    bill: [0.12, 0.35],
  },
  adler: {
    span: 2.2,
    chord: 0.44,
    speed: 8.5,
    flap: 1.3,
    glide: 0.8,
    body: '#4a3322',
    nape: '#96683a',
    back: '#5d432c',
    tip: '#1d140e',
    under: '#5a4634',
    beak: '#c9992f',
    tail: ['#7d6a52', 0.52, 0.72, 1],
    slot: 1,
    long: 0.25,
    bill: [0.13, 1],
  },
  kranich: {
    span: 2.3,
    chord: 0.3,
    speed: 10,
    flap: 1.9,
    glide: 0.3,
    body: '#9ba1a6',
    nape: '#33363b',
    back: '#a8adb0',
    tip: '#25272b',
    under: '#8f959b',
    beak: '#8a8468',
    tail: ['#4c5056', 0.3, 0.35, 0],
    slot: 0.8,
    long: 0.5,
    bill: [0.13, 0],
  },
  taube: {
    span: 0.68,
    chord: 0.13,
    speed: 10.5,
    flap: 5.2,
    glide: 0.2,
    body: '#7f8894',
    nape: '#4d6a66',
    back: '#a3abb4',
    tip: '#33373f',
    under: '#c9cdd1',
    beak: '#5a5450',
    tail: ['#7a838e', 0.42, 0.55, 1],
    slot: 0.1,
    long: 0.33,
    bill: [0.08, 0.2],
  },
  kraehe: {
    span: 0.95,
    chord: 0.2,
    speed: 8.5,
    flap: 3.2,
    glide: 0.15,
    body: '#17181b',
    nape: '#1b1c20',
    back: '#1f2127',
    tip: '#0d0e10',
    under: '#1a1b1f',
    beak: '#1b1b1c',
    tail: ['#141518', 0.45, 0.6, 0],
    slot: 0.7,
    long: 0.33,
    bill: [0.17, 0.25],
  },
};

const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);

/** Sammelt einzelne Federn zu einem Netz mit Farben je Punkt. Flugrichtung ist -z, +y ist oben. */
function plumage(side) {
  const pos = [],
    col = [],
    ix = [],
    SHAPE = [0.35, 0.8, 1, 0.98, 0.72, 0.12];
  return {
    /** root: Kiel, angle: 0 = nach hinten, π/2 = nach außen, slim: nach vorn schmaler (gespreizte Schwingen), lift: Spitze biegt sich hoch */
    feather(root, angle, len, width, color, tip, { slim = 0, lift = 0, from = 0.6 } = {}) {
      const dx = Math.sin(angle) * side,
        dz = Math.cos(angle),
        base = pos.length / 3,
        c = new THREE.Color();
      SHAPE.forEach((w, i) => {
        const t = i / (SHAPE.length - 1),
          half = width * 0.5 * w * (1 - slim * smoothstep(0.3, 0.6, t) * 0.45),
          y = root[1] - t * t * len * 0.05 + lift * t * t * len;
        for (const k of [-1, 0, 1]) {
          pos.push(root[0] + dx * len * t + dz * side * half * k, y + (k ? -0.012 * width * (1 + k * 6) : 0.03 * width), root[2] + dz * len * t - Math.abs(dx) * half * k); // prettier-ignore
          c.copy(color)
            .lerp(tip, smoothstep(from, 1, t))
            .multiplyScalar(k === 0 ? 0.78 : k < 0 ? 1.1 : 0.92);
          col.push(c.r, c.g, c.b);
        }
        if (i < SHAPE.length - 1)
          for (const o of [0, 1]) {
            const q = base + i * 3 + o;
            if (side > 0) ix.push(q, q + 3, q + 1, q + 1, q + 3, q + 4);
            else ix.push(q, q + 1, q + 3, q + 1, q + 4, q + 3);
          }
      });
    },
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(ix);
      g.computeVertexNormals();
      return g;
    },
  };
}

/** Unterarm: Armschwingen und drei Reihen Deckfedern. `len` in Metern, `c`: Flügeltiefe. */
function armWing(k, len, c, side) {
  const p = plumage(side),
    back = new THREE.Color(k.back),
    bone = (u) => -c * (0.3 + 0.26 * u);
  const row = (n, l, lift, color, tip, z = 0.06) => {
    for (let i = 0; i < n; i++) {
      const u = (i + 0.4) / n;
      p.feather([side * u * len * 1.04, c * lift, bone(u) + c * z], 0.04 + 0.16 * u, l * c, (len / n) * 2.1, color(i), tip); // prettier-ignore
    }
  };
  const vary = (base, by) => (i) => base.clone().multiplyScalar(1 + by * Math.sin(i * 7.7));
  row(11, 0.98, 0, vary(mix(k.back, k.tip, k.slot * 0.55), 0.08), mix(k.back, k.tip, 0.25 + k.slot * 0.6));
  row(11, 0.62, 0.03, vary(back, 0.1), mix(k.back, k.tip, k.slot * 0.3));
  row(12, 0.42, 0.055, vary(mix(k.back, k.nape, k.slot * 0.35), 0.12), back);
  row(13, 0.24, 0.075, vary(mix(k.back, k.nape, k.slot * 0.5), 0.12), back, 0.0);
  return p.build();
}

/** Hand: zehn Handschwingen, die sich fächern, mit Deckfedern. */
function handWing(k, len, c, side) {
  const p = plumage(side),
    back = new THREE.Color(k.back),
    dark = new THREE.Color(k.tip),
    N = 10,
    bone = (u) => -c * 0.3 + c * (0.1 * u + 0.35 * u * u);
  for (let i = 0; i < N; i++) {
    const q = i / (N - 1),
      u = 0.02 + 0.5 * q,
      long = lerp(c * 0.95, len * (k.slot > 0.5 ? 0.62 : 0.66), q ** 0.8) * (i === N - 1 ? 0.92 : 1);
    p.feather([side * u * len, -c * 0.004 * i, bone(u) + c * 0.04], 0.2 + 1.13 * q ** 1.15, long, c * lerp(0.3, 0.2, q), mix(k.back, k.tip, clamp(k.slot + q * 0.6, 0, 1)), dark, { slim: k.slot, lift: k.slot * 0.16 * q, from: lerp(0.75, 0.35, q) }); // prettier-ignore
  }
  for (const [n, l, lift, end] of [
    [9, 0.55, 0.03, 0.5],
    [9, 0.34, 0.055, 0.46],
    [9, 0.2, 0.075, 0.42],
  ])
    for (let i = 0; i < n; i++) {
      const q = i / (n - 1),
        u = end * q;
      p.feather([side * u * len, c * lift, bone(u)], 0.2 + 1.0 * q, l * c, c * 0.24, mix(k.back, k.tip, 0.4 * k.slot * q), back.clone().multiplyScalar(1 + 0.1 * Math.sin(i * 5))); // prettier-ignore
    }
  return p.build();
}

/** Schwanzfedern als Fächer, die mittleren liegen oben. */
function fan([color, , open, band], len, dark) {
  const p = plumage(1),
    c = new THREE.Color(color);
  for (let i = 0; i < 12; i++) {
    const q = (Math.ceil(i / 2) * (i % 2 ? 1 : -1)) / 6;
    p.feather([q * len * 0.12, -Math.abs(q) * len * 0.05, 0], q * open, len * (1 - 0.1 * q * q), len * 0.3, c, band ? new THREE.Color(dark) : c, { from: 0.72 }); // prettier-ignore
  }
  return p.build();
}

/** Ein einzelner Vogel. `pose(flap, bank)` stellt Flügel und Schräglage. */
export function createBird(kind = 'moewe') {
  const k = KINDS[kind],
    L = k.span * k.long,
    half = k.span / 2,
    root = new THREE.Group(),
    tilt = new THREE.Group();
  root.add(tilt);
  const mat = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness }),
    skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    feather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }),
    under = new THREE.Color(k.under);
  feather.onBeforeCompile = (s) => {
    s.uniforms.uUnder = { value: under };
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uUnder;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, uUnder * (.55 + .45 * smoothstep(0., .2, dot(diffuseColor.rgb, vec3(.333)))), .7);',
      );
  };
  feather.customProgramCacheKey = () => 'vogelfeder';
  const add = (geo, m, x = 0, y = 0, z = 0, parent = tilt) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  // Rumpf, Hals und Kopf aus einem Stück; Bauch, Rücken und Nacken gefärbt
  const body = sculpt(
      loft(
        [
          [0.5, 0.02, 0, 0],
          [0.46, 0.02, 0.05, 0.03],
          [0.3, 0.005, 0.1, 0.075],
          [0.08, -0.012, 0.142, 0.125],
          [-0.12, -0.015, 0.15, 0.14],
          [-0.28, 0.0, 0.115, 0.115],
          [-0.38, 0.018, 0.08, 0.082],
          [-0.46, 0.026, 0.07, 0.072],
          [-0.52, 0.022, 0.05, 0.05],
          [-0.555, 0.014, 0, 0],
        ].map((r) => r.map((v) => v * L)),
        16,
      ),
      [[[0.05 * L, 0.05 * L, -0.48 * L], 0.03 * L, 0.006 * L]],
    ),
    P = body.attributes.position,
    tint = new Float32Array(P.count * 3),
    [cb, cn, ck] = [k.body, k.nape, k.back].map((c) => new THREE.Color(c)),
    c = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i) / L,
      y = P.getY(i) / L,
      z = P.getZ(i) / L;
    c.copy(cb).lerp(ck, smoothstep(0.03, 0.08, y) * smoothstep(-0.34, -0.2, z));
    c.lerp(cn, smoothstep(-0.2, -0.36, z) * (kind === 'adler' ? smoothstep(-0.03, 0.05, y) : 1));
    c.multiplyScalar(0.9 + 0.2 * Math.sin(z * 90 + Math.cos(x * 60) * 2) * (1 - 0.6 * smoothstep(-0.3, -0.4, z)) * 0.5);
    tint.set([c.r, c.g, c.b], i * 3);
  }
  body.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  add(body, skin);
  const [bl, hook] = k.bill,
    B = bl * L;
  add(
    loft(
      [
        [0.35, 0, 0, 0],
        [0.3, 0, 0.26, 0.3],
        [-0.2, 0.0, 0.2, 0.24],
        [-0.65, -0.03 - 0.08 * hook, 0.12, 0.17],
        [-0.92, -0.1 - 0.28 * hook, 0.05, 0.1],
        [-1, -0.12 - 0.5 * hook, 0, 0],
      ].map((r) => r.map((v) => v * B)),
      10,
    ),
    mat(k.beak, 0.4),
    0,
    0.018 * L,
    -0.53 * L,
  );
  for (const s of [-1, 1])
    add(new THREE.SphereGeometry(0.0125 * L, 8, 6), mat('#0b0b0b', 0.1), s * 0.058 * L, 0.04 * L, -0.487 * L);
  const tailLength = k.tail[1] * L * 1.25;
  add(fan(k.tail, tailLength, k.tip), feather, 0, 0.022 * L, 0.36 * L);
  const ARM = 0.42,
    wings = [-1, 1].map((s) => {
      const arm = new THREE.Group(),
        hand = new THREE.Group(),
        edge = (len, r0, parent, z0, z1) => {
          // Vorderkante mit Muskeln, vom Rumpf zur Hand dünner
          const g = new THREE.CylinderGeometry(r0 * 0.55, r0, len, 8, 4).scale(1, 1, 1.7).rotateZ(-s * Math.PI * 0.5); // prettier-ignore
          const q = g.attributes.position;
          for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) + lerp(z0, z1, (q.getX(i) * s) / len + 0.5));
          g.computeVertexNormals();
          add(g, mat(mix(k.back, k.nape, 0.3)), (s * len) / 2, 0.012 * k.chord, 0, parent);
        };
      arm.position.set(s * 0.1 * L, 0.055 * L, -0.12 * L);
      tilt.add(arm);
      add(armWing(k, half * ARM, k.chord, s), feather, 0, 0, 0, arm);
      edge(half * ARM, k.chord * 0.1, arm, -k.chord * 0.28, -k.chord * 0.54);
      hand.position.set(s * half * ARM, 0, -k.chord * 0.26);
      arm.add(hand);
      add(handWing(k, half * (1 - ARM), k.chord, s), feather, 0, 0, 0, hand);
      edge(half * 0.26, k.chord * 0.055, hand, -k.chord * 0.28, -k.chord * 0.18);
      return { arm, hand, s };
    });
  return {
    object: root,
    kind: k,
    /** `phase` läuft mit dem Flügelschlag, `power` 0 = Gleiten, 1 = kräftiger Schlag. */
    pose(phase, power, bank = 0) {
      const a = lerp(0.13, 0.08 + 0.62 * Math.sin(phase), power),
        b = lerp(k.slot > 0.5 ? 0.02 : -0.14, -0.12 + 0.55 * Math.sin(phase - 1.1), power);
      for (const w of wings) {
        w.arm.rotation.z = w.s * a;
        w.hand.rotation.z = w.s * b;
        w.hand.rotation.y = -w.s * 0.25 * power * Math.max(0, Math.cos(phase));
      }
      tilt.rotation.z = bank;
      tilt.position.y = -Math.sin(phase) * 0.05 * power * k.span;
    },
  };
}

/**
 * Ab und zu fliegen ein paar Vögel durchs Bild.
 * routes: feste Flugwege als [[x, y, z], [x, y, z]], wo Häuser im Weg stehen; sonst quer durchs Bild.
 * kind: Art aus KINDS, count: [min, max], every: Sekunden Pause [min, max], height und distance in Metern, night: auch nachts.
 */
export function createBirds(
  {
    kind = 'moewe',
    count = [1, 2],
    every = [14, 32],
    first = [3, 8],
    height = [7, 12],
    distance = [26, 55],
    routes = null,
    night = false,
  } = {},
  { atmosphere: a },
) {
  const object = new THREE.Group(),
    timer = sometimes(every, first),
    flock = Array.from({ length: count[1] }, () => ({ ...createBird(kind), phase: 0, power: 0 })),
    k = KINDS[kind],
    from = new THREE.Vector3(),
    to = new THREE.Vector3(),
    at = new THREE.Vector3(),
    next = new THREE.Vector3();
  let t = 0,
    time = 0,
    bend = 0;
  for (const b of flock) {
    b.object.visible = false;
    object.add(b.object);
  }
  /** Leicht gebogene Bahn von Bildrand zu Bildrand. */
  const path = (q, out) =>
    out.lerpVectors(from, to, q).add(at.set(to.z - from.z, 0, from.x - to.x).multiplyScalar(bend * q * (1 - q)));

  function start(camera) {
    if (routes) {
      const way = routes[(Math.random() * routes.length) | 0];
      from.set(...way[0]);
      to.set(...way[1]);
    } else {
      const side = Math.random() < 0.5 ? -1 : 1,
        d = between(distance),
        d2 = clamp(d * (0.75 + Math.random() * 0.6), ...distance);
      from.copy(inView(camera, d, side * 1.35));
      to.copy(inView(camera, d2, -side * 1.35));
      const high = (m) => Math.min(between(height), Math.max(3, skyline(camera, m) - 2.4));
      from.y = high(d);
      to.y = high(d2);
    }
    bend = (Math.random() - 0.5) * (routes ? 0.12 : 0.7);
    time = Math.max(4, from.distanceTo(to) / k.speed);
    t = 0;
    const n = Math.round(between(count));
    flock.forEach((b, i) => {
      b.object.visible = i < n;
      b.lag = i * (0.9 + Math.random() * 0.8);
      b.off = [i * (1.2 + Math.random()), (Math.random() - 0.5) * 1.6];
      b.phase = Math.random() * 6;
      b.seed = Math.random() * 20;
    });
  }

  return {
    object,
    flock,
    start,
    update(dt, clock, camera) {
      if (a.stars && !night) return;
      if (timer.tick(dt)) start(camera);
      if (!time) return;
      t += dt;
      let busy = false;
      for (const b of flock)
        if (b.object.visible) {
          const q = (t - b.lag) / time;
          if (q > 1) {
            b.object.visible = false;
            continue;
          }
          busy = true;
          const s = b.seed;
          path(q, b.object.position);
          path(q + 0.01, next);
          const o = b.object.position;
          o.y += b.off[1] + Math.sin(t * 0.7 + s) * 0.5;
          const dx = next.x - o.x,
            dz = next.z - o.z;
          b.object.rotation.y = Math.atan2(-dx, -dz);
          o.x += (dz / (Math.hypot(dx, dz) || 1)) * b.off[0];
          const glide = Math.sin(t * 0.9 + s) * 0.5 + 0.5 < k.glide;
          b.power = lerp(b.power, glide ? 0 : 1, 1 - Math.exp(-4 * dt));
          b.phase += dt * k.flap * 6.283;
          b.pose(b.phase, b.power, bend * 0.55 + Math.sin(t * 0.8 + s) * 0.1);
        }
      if (!busy) {
        time = 0;
        timer.rest();
      }
    },
  };
}
