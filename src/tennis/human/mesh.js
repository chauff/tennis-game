import * as THREE from 'three';

/**
 * Werkzeuge für die Netze aus src/assets/human/parts.js. Ein Netz ist { points, tri, own, uv, bone, weight }, dazu `uv1` für Muster, die im Code entstehen, und `color` ([r, g, b, a] je Texturpunkt).
 * Alle Funktionen geben ein neues Netz zurück und lassen das alte, wie es ist.
 */
const p3 = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];

/** Normalen je Körperpunkt, also ohne Kanten an Texturnähten. */
export function normalsOf({ points, tri, own }) {
  const n = new Float32Array(points.length);
  for (let i = 0; i < tri.length; i += 3) {
    const [a, b, c] = [own[tri[i]] * 3, own[tri[i + 1]] * 3, own[tri[i + 2]] * 3],
      ux = points[b] - points[a],
      uy = points[b + 1] - points[a + 1],
      uz = points[b + 2] - points[a + 2],
      vx = points[c] - points[a],
      vy = points[c + 1] - points[a + 1],
      vz = points[c + 2] - points[a + 2],
      x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx;
    for (const k of [a, b, c]) {
      n[k] += x;
      n[k + 1] += y;
      n[k + 2] += z;
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l;
    n[i + 1] /= l;
    n[i + 2] /= l;
  }
  return n;
}

/** Verschiebt jeden Punkt: `at(punkt, normale, nummer)` liefert die neue Lage. */
export function shape(mesh, at) {
  const n = normalsOf(mesh),
    points = new Float32Array(mesh.points.length);
  for (let i = 0; i < points.length / 3; i++) points.set(at(p3(mesh.points, i), p3(n, i), i), i * 3);
  return { ...mesh, points };
}
/** Schicht außen herum, `more` Meter dicker, eine Zahl oder `more(punkt)`. */
export const inflate = (mesh, more) =>
  shape(mesh, (p, n) => {
    const k = typeof more === 'number' ? more : more(p);
    return p.map((v, i) => v + n[i] * k);
  });

/** Glättet das Netz, `keep(punkt)` 0..1: wie viel ein Punkt mitmacht. */
export function relax(mesh, rounds, keep = () => 1) {
  const count = mesh.points.length / 3,
    near = Array.from({ length: count }, () => new Set()),
    { tri, own } = mesh;
  for (let i = 0; i < tri.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = own[tri[i + k]],
        b = own[tri[i + ((k + 1) % 3)]];
      near[a].add(b);
      near[b].add(a);
    }
  // Ränder bleiben, wo sie sind: Dort gehört eine Kante nur zu einem Dreieck
  const seen = new Map();
  for (let i = 0; i < tri.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = own[tri[i + k]],
        b = own[tri[i + ((k + 1) % 3)]],
        id = a < b ? a * 65536 + b : b * 65536 + a;
      seen.set(id, (seen.get(id) ?? 0) + 1);
    }
  const rim = new Uint8Array(count);
  for (const [id, n] of seen) if (n === 1) rim[Math.floor(id / 65536)] = rim[id % 65536] = 1;
  let points = Float32Array.from(mesh.points);
  for (let r = 0; r < rounds; r++) {
    const next = points.slice();
    for (let i = 0; i < count; i++) {
      if (rim[i] || !near[i].size) continue;
      const k = keep(p3(mesh.points, i));
      if (k <= 0) continue;
      for (let c = 0; c < 3; c++) {
        let s = 0;
        for (const j of near[i]) s += points[j * 3 + c];
        next[i * 3 + c] += (s / near[i].size - points[i * 3 + c]) * k * 0.6;
      }
    }
    points = next;
  }
  return { ...mesh, points };
}

/** Teilt jedes Dreieck in vier, damit Falten und Wülste Platz haben. */
export function subdivide(mesh) {
  const points = [...mesh.points],
    own = [...mesh.own],
    uv = [...mesh.uv],
    bone = [...mesh.bone],
    weight = [...mesh.weight],
    tri = [],
    mids = new Map(),
    ends = new Map();
  const middle = (a, b) => {
    const id = a < b ? a * 65536 + b : b * 65536 + a;
    if (ends.has(id)) return ends.get(id);
    const A = own[a],
      B = own[b],
      key = A < B ? A * 65536 + B : B * 65536 + A;
    if (!mids.has(key)) {
      mids.set(key, points.length / 3);
      for (let c = 0; c < 3; c++) points.push((points[A * 3 + c] + points[B * 3 + c]) / 2);
      const [ids, w] = blend(bone, weight, A, B, 0.5);
      bone.push(...ids);
      weight.push(...w);
    }
    const i = own.length;
    own.push(mids.get(key));
    uv.push((uv[a * 2] + uv[b * 2]) / 2, (uv[a * 2 + 1] + uv[b * 2 + 1]) / 2);
    ends.set(id, i);
    return i;
  };
  for (let i = 0; i < mesh.tri.length; i += 3) {
    const [a, b, c] = [mesh.tri[i], mesh.tri[i + 1], mesh.tri[i + 2]],
      [x, y, z] = [middle(a, b), middle(b, c), middle(c, a)];
    tri.push(a, x, z, x, b, y, z, y, c, x, y, z);
  }
  return { points: Float32Array.from(points), tri, own, uv, bone, weight };
}
/** Mischt die Gewichte zweier Punkte, `t` ist der Anteil von `b`. */
function blend(bone, weight, a, b, t) {
  const sum = new Map();
  for (const [k, f] of [
    [a, 1 - t],
    [b, t],
  ])
    for (let c = 0; c < 4; c++) {
      const w = weight[k * 4 + c] * f;
      if (w > 0) sum.set(bone[k * 4 + c], (sum.get(bone[k * 4 + c]) ?? 0) + w);
    }
  return strongest(sum);
}

/** Ändert, welchen Knochen ein Punkt folgt: `change(punkt, gewichte)` bekommt eine Map Knochen → Anteil. */
export function rebone(mesh, change) {
  const count = mesh.points.length / 3,
    bone = new Uint8Array(count * 4),
    weight = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) {
    const w = new Map();
    for (let c = 0; c < 4; c++) if (mesh.weight[i * 4 + c]) w.set(mesh.bone[i * 4 + c], mesh.weight[i * 4 + c] / 255);
    change(p3(mesh.points, i), w);
    const [ids, v] = strongest(w);
    bone.set(ids, i * 4);
    weight.set(v, i * 4);
  }
  return { ...mesh, bone, weight };
}
/** Die vier stärksten Knochen, zusammen 255. */
function strongest(sum) {
  const top = [...sum].sort((x, y) => y[1] - x[1]).slice(0, 4),
    all = top.reduce((s, x) => s + x[1], 0);
  return [
    [0, 1, 2, 3].map((c) => top[c]?.[0] ?? 0),
    [0, 1, 2, 3].map((c) => (top[c] ? Math.round((top[c][1] / all) * 255) : 0)),
  ];
}

/** Schneidet das Netz ab: Es bleibt, wo `side(punkt)` positiv ist. Die Schnittkante wird genau gerade. */
export function clip(mesh, side) {
  const count = mesh.points.length / 3,
    d = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    d[i] = side(p3(mesh.points, i));
    if (Math.abs(d[i]) < 1e-6) d[i] = 1e-6;
  }
  const points = [...mesh.points],
    own = [...mesh.own],
    uv = [...mesh.uv],
    bone = [...mesh.bone],
    weight = [...mesh.weight],
    tri = [],
    cutPoint = new Map(),
    cutCorner = new Map();
  /** Neuer Punkt auf der Kante zwischen zwei Körperpunkten. */
  const between = (a, b) => {
    const id = a < b ? a * 65536 + b : b * 65536 + a;
    if (cutPoint.has(id)) return cutPoint.get(id);
    const t = d[a] / (d[a] - d[b]),
      i = points.length / 3;
    for (let c = 0; c < 3; c++) points.push(points[a * 3 + c] + (points[b * 3 + c] - points[a * 3 + c]) * t);
    const [ids, w] = blend(bone, weight, a, b, t);
    bone.push(...ids);
    weight.push(...w);
    cutPoint.set(id, i);
    return i;
  };
  const corner = (a, b) => {
    const id = a < b ? a * 65536 + b : b * 65536 + a;
    if (cutCorner.has(id)) return cutCorner.get(id);
    const A = own[a],
      B = own[b],
      t = d[A] / (d[A] - d[B]),
      i = own.length;
    own.push(between(A, B));
    for (let c = 0; c < 2; c++) uv.push(uv[a * 2 + c] + (uv[b * 2 + c] - uv[a * 2 + c]) * t);
    cutCorner.set(id, i);
    return i;
  };
  for (let i = 0; i < mesh.tri.length; i += 3) {
    const t = [mesh.tri[i], mesh.tri[i + 1], mesh.tri[i + 2]],
      ring = [];
    for (let k = 0; k < 3; k++) {
      const a = t[k],
        b = t[(k + 1) % 3],
        A = d[own[a]] > 0,
        B = d[own[b]] > 0;
      if (A) ring.push(a);
      if (A !== B) ring.push(corner(a, b));
    }
    for (let k = 1; k + 1 < ring.length; k++) tri.push(ring[0], ring[k], ring[k + 1]);
  }
  return { points: Float32Array.from(points), tri, own, uv, bone, weight };
}

/** Texturkoordinaten für Muster. `at(punkt)` liefert [u, v], u läuft einmal herum. Über die Naht hinweg wird u weitergezählt. */
export function pattern(mesh, at) {
  const tri = [...mesh.tri],
    own = [...mesh.own],
    uv = [...mesh.uv],
    uv1 = own.flatMap((i) => at(p3(mesh.points, i))),
    copies = new Map();
  for (let i = 0; i < tri.length; i += 3) {
    const u = [0, 1, 2].map((k) => uv1[tri[i + k] * 2]);
    if (Math.max(...u) - Math.min(...u) < 0.5) continue;
    for (let k = 0; k < 3; k++) {
      const c = tri[i + k];
      if (u[k] > 0.5) continue;
      if (!copies.has(c)) {
        copies.set(c, own.length);
        own.push(own[c]);
        uv.push(uv[c * 2], uv[c * 2 + 1]);
        uv1.push(uv1[c * 2] + 1, uv1[c * 2 + 1]);
      }
      tri[i + k] = copies.get(c);
    }
  }
  return { ...mesh, tri, own, uv, uv1 };
}

/** Rand des Netzes als geschlossene Linien von Körperpunkten. */
export function rims({ tri, own }) {
  const next = new Map(),
    has = new Set();
  for (let i = 0; i < tri.length; i += 3)
    for (let k = 0; k < 3; k++) has.add(own[tri[i + k]] * 65536 + own[tri[i + ((k + 1) % 3)]]);
  for (const id of has) {
    const a = Math.floor(id / 65536),
      b = id % 65536;
    if (!has.has(b * 65536 + a)) next.set(a, b);
  }
  const loops = [];
  while (next.size) {
    const [start] = next.keys(),
      loop = [];
    let i = start;
    while (next.has(i)) {
      loop.push(i);
      const j = next.get(i);
      next.delete(i);
      i = j;
    }
    if (loop.length > 5) loops.push(loop);
  }
  return loops;
}

/** Behält nur Punkte, die ein Dreieck benutzt. */
export function compact(mesh) {
  const corner = new Map(),
    point = new Map(),
    out = { points: [], tri: [], own: [], uv: [], bone: [], weight: [] };
  for (const k of ['uv1', 'color']) if (mesh[k]) out[k] = [];
  const copy = (k, i, n) => {
    for (let c = 0; c < n; c++) out[k].push(mesh[k][i * n + c]);
  };
  for (const c of mesh.tri) {
    if (!corner.has(c)) {
      const i = mesh.own[c];
      if (!point.has(i)) {
        point.set(i, point.size);
        copy('points', i, 3);
        copy('bone', i, 4);
        copy('weight', i, 4);
      }
      corner.set(c, corner.size);
      out.own.push(point.get(i));
      copy('uv', c, 2);
      if (mesh.uv1) copy('uv1', c, 2);
      if (mesh.color) copy('color', c, 4);
    }
    out.tri.push(corner.get(c));
  }
  return { ...out, points: Float32Array.from(out.points) };
}

/** Legt mehrere Netze zu einem zusammen. Alle müssen dieselben Felder haben. */
export function join(meshes) {
  const out = { points: [], tri: [], own: [], uv: [], uv1: [], color: [], bone: [], weight: [] };
  for (const m of meshes.map(compact)) {
    const at = out.points.length / 3,
      corner = out.own.length;
    for (const v of m.points) out.points.push(v);
    for (const v of m.tri) out.tri.push(v + corner);
    for (const v of m.own) out.own.push(v + at);
    for (const k of ['uv', 'uv1', 'color', 'bone', 'weight']) for (const v of m[k] ?? []) out[k].push(v);
  }
  if (!out.uv1.length) delete out.uv1;
  if (!out.color.length) delete out.color;
  return { ...out, points: Float32Array.from(out.points) };
}

/** Band entlang eines Rands, z. B. Bündchen, Saum oder Kragen. `profile`: Querschnitt als [nach außen, nach oben], je Punkt der Linie auch als Funktion. */
export function band(mesh, loop, profile, { center } = {}) {
  const points = [],
    tri = [],
    own = [],
    uv = [],
    bone = [],
    weight = [],
    c = center ?? loop.reduce((s, i) => p3(mesh.points, i).map((v, k) => s[k] + v / loop.length), [0, 0, 0]),
    n = loop.length;
  let rows = 0;
  for (let j = 0; j <= n; j++) {
    const i = loop[j % n],
      p = p3(mesh.points, i),
      out = [p[0] - c[0], p[1] - c[1], p[2] - c[2]],
      l = Math.hypot(...out),
      list = typeof profile === 'function' ? profile(p, j / n) : profile;
    rows = list.length;
    list.forEach(([o, y], k) => {
      own.push(points.length / 3);
      points.push(p[0] + (out[0] / l) * o, p[1] + (out[1] / l) * o + y, p[2] + (out[2] / l) * o);
      uv.push(j / n, k / (rows - 1));
      for (let q = 0; q < 4; q++) {
        bone.push(mesh.bone[i * 4 + q]);
        weight.push(mesh.weight[i * 4 + q]);
      }
      if (j < n && k < rows - 1) {
        const a = j * rows + k,
          b = a + rows;
        tri.push(a, b, a + 1, a + 1, b, b + 1);
      }
    });
  }
  return { points: Float32Array.from(points), tri, own, uv, bone, weight };
}

/** Macht aus einem Netz eine Geometrie mit Knochen. */
export function geometryOf(mesh) {
  const small = compact(mesh),
    { points, tri, own, uv, uv1, color, bone, weight } = small,
    n = normalsOf(small),
    count = own.length,
    P = new Float32Array(count * 3),
    N = new Float32Array(count * 3),
    B = new Uint8Array(count * 4),
    W = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) {
    const k = own[i];
    for (let c = 0; c < 3; c++) {
      P[i * 3 + c] = points[k * 3 + c];
      N[i * 3 + c] = n[k * 3 + c];
    }
    // Die Summe muss genau 255 sein, sonst rückt der Punkt aus seiner Lage und zwei Teile klaffen auseinander
    let most = 0,
      rest = 255;
    for (let c = 0; c < 4; c++) {
      B[i * 4 + c] = bone[k * 4 + c];
      W[i * 4 + c] = weight[k * 4 + c];
      rest -= W[i * 4 + c];
      if (W[i * 4 + c] > W[i * 4 + most]) most = c;
    }
    W[i * 4 + most] += rest;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(uv), 2));
  if (uv1) g.setAttribute('uv1', new THREE.BufferAttribute(Float32Array.from(uv1), 2));
  if (color) g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(color), 4));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(B, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true));
  g.setIndex(new THREE.BufferAttribute(Uint16Array.from(tri), 1));
  return g;
}
