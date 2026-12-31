import * as THREE from 'three';
import { clamp, lerp, rng, smoothstep } from '../../core/noise.js';

const UP = new THREE.Vector3(0, 1, 0);

/** Sammelt Dreiecke mit Verschattung (`ao`, 1 = frei) als Attribut. */
class Shape {
  p = [];
  n = [];
  uv = [];
  ao = [];
  ix = [];
  vertex(p, n, u, v, ao) {
    this.p.push(p.x, p.y, p.z);
    this.n.push(n.x, n.y, n.z);
    this.uv.push(u, v);
    this.ao.push(ao);
    return this.ao.length - 1;
  }
  build() {
    const g = new THREE.BufferGeometry();
    for (const [name, list, size] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['uv', this.uv, 2],
      ['ao', this.ao, 1],
    ])
      g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    g.setIndex(this.ix);
    return g;
  }
}

/** Ast entlang einer Kurve, der sich verjüngt. */
function limb(shape, curve, r0, r1, sides, steps, shade) {
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    at = new THREE.Vector3(),
    n = new THREE.Vector3();
  let last = null;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      dir = curve.getTangent(t);
    curve.getPoint(t, at);
    a.crossVectors(dir, Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP).normalize();
    b.crossVectors(dir, a);
    const r = lerp(r0, r1, t),
      ring = [];
    for (let k = 0; k <= sides; k++) {
      const q = (k / sides) * Math.PI * 2;
      n.copy(a).multiplyScalar(Math.cos(q)).addScaledVector(b, Math.sin(q));
      ring.push(shape.vertex(at.clone().addScaledVector(n, r), n, k / sides, t, shade(at)));
    }
    if (last)
      for (let k = 0; k < sides; k++) shape.ix.push(last[k], last[k + 1], ring[k], last[k + 1], ring[k + 1], ring[k]);
    last = ring;
  }
}

/**
 * Lässt einen Laubbaum der Höhe 1 wachsen: Stamm, Äste zu jedem Laubpolster, Büschel auf den Polstern.
 * Liefert { wood, leaves, blossom }. `detail` 0..1 nimmt Büschel weg und macht die übrigen größer.
 */
export function growTree({ crown, lobes, cards, size, droop = 0, trunk, blossom, twigs = 0 }, seed = 1, detail = 1) {
  const r = rng(seed),
    [count, small, big] = lobes,
    { wild = 1, dense = 1 } = crown,
    list = [],
    // Kein Baum ist rund: Beulen, die mit der Höhe wandern
    bulge = [r() * 6.3, r() * 6.3, r() * 6.3],
    axis = new THREE.Vector3((r() - 0.5) * (trunk.lean ?? 0.02), 0, (r() - 0.5) * (trunk.lean ?? 0.02));
  // Säulen wachsen als Spirale um den Trieb, unten bauchig, oben spitz
  if (crown.spire)
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1),
        girth = crown.x * Math.min(1, 0.45 + 2.4 * t) * (1 - t ** 2.2) ** 0.8,
        rad = Math.max(small * 0.35, girth * (0.62 + 0.12 * r())),
        a = i * 2.4 + r() * 0.5;
      list.push({
        c: new THREE.Vector3(Math.cos(a) * (girth - rad * 0.7), crown.y + (t * 2 - 1) * (crown.h - rad * 0.6), Math.sin(a) * (girth - rad * 0.7)), // prettier-ignore
        rad,
      });
    }
  // Polster füllen die Hülle: neue liegen möglichst weit weg von den vorhandenen
  for (let i = list.length; i < count; i++) {
    let best = null,
      far = -1;
    for (let k = 0; k < 9; k++) {
      const a = r() * 6.283,
        v = r() * 2 - 1,
        q = Math.cbrt(0.25 + 0.75 * r()),
        t = v * q,
        // spitze Kronen laufen nach oben zu
        wide =
          Math.sqrt(Math.max(0, q * q - t * t)) *
          (1 - crown.top * 0.5 * (t * 0.5 + 0.5)) *
          (0.86 + wild * (0.16 * Math.sin(2 * a + bulge[0] + 2.6 * t) + 0.14 * Math.sin(3 * a + bulge[1] - 4 * t))),
        rad = lerp(small, big, r()) * (1 - 0.3 * Math.max(0, t)),
        c = new THREE.Vector3(Math.cos(a) * wide * (crown.x - rad * 0.6), crown.y + t * (crown.h - rad * 0.7) * (0.93 + 0.09 * Math.sin(a + bulge[2])), Math.sin(a) * wide * (crown.x - rad * 0.6)), // prettier-ignore
        gap = list.reduce((m, o) => Math.min(m, o.c.distanceTo(c)), 9);
      if (gap > far) ((far = gap), (best = { c, rad }));
    }
    list.push(best);
  }
  const middle = new THREE.Vector3(0, crown.y - crown.h * 0.15, 0),
    v = new THREE.Vector3(),
    /** Wie tief `p` im Laub steckt. */
    shade = (p) => {
      let deep = 0,
        above = 0;
      for (const { c, rad } of list) {
        const d = v.subVectors(p, c).length() / rad;
        deep += smoothstep(1.15, 0.35, d);
        if (c.y > p.y) above += smoothstep(1.4, 0.2, Math.hypot(v.x, v.z) / rad) * 0.5;
      }
      return clamp(1.05 - dense * (deep * 0.26 + Math.min(above, 2.2) * 0.17), 0.16, 1);
    };

  const wood = new Shape(),
    stems = trunk.stems ?? 1,
    forks = [];
  for (let s = 0; s < stems; s++) {
    const a = (s / stems) * 6.283 + r(),
      out = stems > 1 ? 0.03 + (trunk.lean ?? 0) * (0.5 + r()) : 0,
      foot = new THREE.Vector3(Math.cos(a) * 0.012 * (stems - 1), -0.03, Math.sin(a) * 0.012 * (stems - 1)),
      top = new THREE.Vector3(Math.cos(a) * out, Math.max(trunk.fork, 0.3), Math.sin(a) * out).add(axis),
      mid = foot.clone().lerp(top, 0.5).add(new THREE.Vector3((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.03)); // prettier-ignore
    limb(wood, new THREE.QuadraticBezierCurve3(foot, mid, top), trunk.r * 1.25, trunk.r * 0.8, 9, 6, () => 0.9);
    forks.push(top);
  }
  for (const { c, rad } of list) {
    const from = forks.reduce((m, f) => (f.distanceTo(c) < m.distanceTo(c) ? f : m)),
      up = Math.max(0, c.y - from.y),
      // Der Mitteltrieb steigt weiter, Äste zweigen von ihm ab
      base = new THREE.Vector3(from.x, from.y + up * (0.15 + 0.4 * r()), from.z),
      bend = base.clone().lerp(c, 0.45);
    bend.y += (c.y < base.y ? 0.5 : -0.06) * base.distanceTo(c) * 0.3;
    const thick = trunk.r * (0.16 + 1.1 * rad);
    limb(wood, new THREE.LineCurve3(from, base), trunk.r * 0.72, trunk.r * 0.3, 6, 1, shade);
    limb(wood, new THREE.QuadraticBezierCurve3(base, bend, c), thick * 1.5, thick * 0.45, 5, 5, shade);
    for (let k = 0; k < 3; k++) {
      const tip = new THREE.Vector3(r() - 0.5, r() - 0.35, r() - 0.5)
        .normalize()
        .multiplyScalar(rad * 0.9)
        .add(c);
      limb(wood, new THREE.LineCurve3(c, tip), thick * 0.4, thick * 0.12, 4, 1, shade);
    }
    // Kahle Bäume: jeder Ast löst sich in feine Zweige auf, die nach oben und außen streben
    for (let k = 0; k < twigs; k++) {
      const root = base.clone().lerp(c, 0.55 + 0.45 * r()),
        dir = new THREE.Vector3(r() - 0.5, r() * 0.9 - 0.15, r() - 0.5).normalize().addScaledVector(c.clone().sub(middle).normalize(), 0.7).normalize(), // prettier-ignore
        tip = root.clone().addScaledVector(dir, rad * (0.9 + 0.9 * r())),
        knee = root
          .clone()
          .lerp(tip, 0.5)
          .add(new THREE.Vector3((r() - 0.5) * 0.02, 0.012, (r() - 0.5) * 0.02));
      limb(wood, new THREE.QuadraticBezierCurve3(root, knee, tip), 0.0024, 0.0008, 3, 3, () => 0.95);
      for (let j = 0; j < 3; j++) {
        const from = root.clone().lerp(tip, 0.35 + 0.2 * j),
          to = from.clone().addScaledVector(dir, rad * 0.4).add(new THREE.Vector3(r() - 0.5, r() * 0.6 - 0.1, r() - 0.5).multiplyScalar(rad * 0.9)); // prettier-ignore
        limb(wood, new THREE.LineCurve3(from, to), 0.0013, 0.0005, 3, 1, () => 0.95);
      }
    }
  }

  const leaves = new Shape(),
    flowers = blossom && new Shape(),
    n = new THREE.Vector3(),
    out = new THREE.Vector3(),
    side = new THREE.Vector3(),
    up = new THREE.Vector3(),
    face = new THREE.Vector3(),
    at = new THREE.Vector3(),
    grown = 1 / Math.sqrt(detail);
  for (const { c, rad } of list)
    for (let i = 0; i < cards * detail; i++) {
      const y = 1 - 1.72 * r() ** 0.85,
        a = r() * 6.283,
        q = Math.sqrt(Math.max(0, 1 - y * y));
      out.set(Math.cos(a) * q, y, Math.sin(a) * q);
      const d = rad * (0.62 + 0.46 * Math.sqrt(r()));
      at.copy(c).addScaledVector(out, d);
      const ao = shade(at) * (0.7 + 0.3 * (y * 0.5 + 0.5));
      // Im Innern verschwindet das meiste, dort sparen wir
      if (ao < 0.3 && r() < 0.6) continue;
      // Büschel wachsen nach außen und zeigen dem Licht die Fläche
      up.copy(out).addScaledVector(UP, 0.35 - droop * 1.6);
      up.x += (r() - 0.5) * 0.9;
      up.y += (r() - 0.5) * 0.9;
      up.z += (r() - 0.5) * 0.9;
      up.normalize();
      face.set(r() - 0.5, r() * 0.7, r() - 0.5).addScaledVector(out, 0.5);
      side.crossVectors(up, face).normalize();
      n.subVectors(at, middle).normalize().multiplyScalar(0.55).addScaledVector(out, 0.75).addScaledVector(UP, 0.18);
      n.x += (r() - 0.5) * 0.35;
      n.z += (r() - 0.5) * 0.35;
      n.normalize();
      const s = size * (0.8 + r() * 0.5) * grown,
        t = blossom && y > -0.3 && r() < blossom.share ? flowers : leaves,
        k = [
          [-0.5, -0.2, 0, 0],
          [0.5, -0.2, 1, 0],
          [0.5, 0.8, 1, 1],
          [-0.5, 0.8, 0, 1],
        ].map(([X, Y, U, V]) => t.vertex(v.copy(at).addScaledVector(side, X * s).addScaledVector(up, Y * s), n, U, V, ao)); // prettier-ignore
      t.ix.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    }
  return { wood: wood.build(), leaves: leaves.build(), blossom: flowers?.build() };
}
