import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceMaterial } from '../../core/materials.js';
import { RIPPLE_GLSL } from './ripple.js';
import { quality } from '../../core/quality.js';
import { fbm, rng } from '../../core/noise.js';
import { V } from '../animal.js';

/** Setzt u, v aller Punkte: u = freie Kennzahl, v = 0 am Fuß bis 1 an der Spitze. Spitzen leuchten und wiegen sich. */
function mark(g, v, u = 0) {
  const p = g.attributes.position,
    t = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    t[i * 2] = typeof u === 'function' ? u(p, i) : u;
    t[i * 2 + 1] = typeof v === 'function' ? v(p, i) : v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(t, 2));
  return g.index ? g.toNonIndexed() : g;
}
const UP = V(0, 1, 0);
/** Ast von a nach b mit den Dicken r0, r1. */
function twig(a, b, r0, r1, v0, v1, seg = 6) {
  const l = a.distanceTo(b),
    g = new THREE.CylinderGeometry(r1, r0, l, seg, 1, true);
  const m = mark(g, (p, i) => v0 + (v1 - v0) * (p.getY(i) / l + 0.5));
  m.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()));
  return m.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** Geweihkoralle, die sich nach oben verzweigt. `flat`: nur in einer Ebene, wie ein Fächer. */
function branching(seed, { levels = 4, flat = 0, spread = 0.62, thick = 0.075, len = 0.36, kids = 2 } = {}) {
  const r = rng(seed),
    out = [],
    grow = (a, dir, n, l, th, h) => {
      const b = a.clone().addScaledVector(dir, l),
        h1 = h + (1 - h) * (n ? 0.32 : 1);
      out.push(twig(a, b, th, th * 0.74, h, h1));
      if (!n) {
        const tip = mark(new THREE.SphereGeometry(th * 0.95, 5, 4), 1);
        out.push(tip.translate(b.x, b.y, b.z));
        return;
      }
      const m = kids + (r() < 0.35 ? 1 : 0);
      for (let i = 0; i < m; i++) {
        const side = (i / (m - 1 || 1) - 0.5) * 2 * spread + (r() - 0.5) * 0.4,
          d = dir.clone();
        d.applyAxisAngle(V(0, 0, 1), side);
        if (!flat) d.applyAxisAngle(UP, r() * 6.28);
        d.y += 0.24;
        d.z *= 1 - flat;
        grow(b, d.normalize(), n - 1, l * (0.72 + r() * 0.24), th * 0.74, h1);
      }
    };
  for (let i = 0; i < (flat ? 1 : 3); i++) grow(V(0, -0.1, 0), V((r() - 0.5) * 0.9, 1, flat ? 0 : (r() - 0.5) * 0.9).normalize(), levels, len, thick, 0); // prettier-ignore
  return mergeGeometries(out);
}
/** Hirnkoralle: Halbkugel mit gewundenen Furchen. */
function brain(seed) {
  const g = new THREE.SphereGeometry(0.55, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = V().fromBufferAttribute(p, i),
      w = Math.sin(v.x * 17 + 3 * Math.sin(v.z * 9 + seed)) * Math.sin(v.z * 15 + 3 * Math.sin(v.y * 11 + seed * 2));
    v.multiplyScalar(1 + 0.05 * w + 0.12 * fbm(v.x * 2 + seed, v.z * 2, 2));
    p.setXYZ(i, v.x, v.y * 0.8, v.z);
  }
  g.computeVertexNormals();
  const n = g.attributes.position;
  return mark(g, (q, i) => 0.25 + 0.5 * Math.max(0, n.getY(i)));
}
/** Schwammröhren, oben offen und innen hell. */
function tubes(seed) {
  const r = rng(seed),
    out = [];
  for (let i = 0; i < 7; i++) {
    const h = 0.45 + r() * 0.75,
      R = 0.09 + r() * 0.05,
      a = r() * 6.28,
      d = r() * 0.28,
      g = new THREE.LatheGeometry([[R * 0.7, 0], [R * 0.85, h * 0.5], [R * 1.1, h * 0.94], [R * 1.02, h], [R * 0.75, h * 0.97], [R * 0.6, h * 0.6]].map(([x, y]) => new THREE.Vector2(x, y)), 14); // prettier-ignore
    const m = mark(g, (p, k) => (Math.hypot(p.getX(k), p.getZ(k)) < R * 0.8 && p.getY(k) > h * 0.55 ? 1 : 0.55 * (p.getY(k) / h) ** 2)); // prettier-ignore
    out.push(m.rotateZ((r() - 0.5) * 0.5).rotateX((r() - 0.5) * 0.5).translate(Math.cos(a) * d, -0.08, Math.sin(a) * d)); // prettier-ignore
  }
  return mergeGeometries(out);
}
/** Tischkoralle: Etagen aus gewellten Tellern. */
function table(seed) {
  const r = rng(seed),
    out = [twig(V(0, -0.1, 0), V(0, 0.7, 0), 0.16, 0.09, 0, 0.3, 10)];
  for (let k = 0; k < 3; k++) {
    const R = 0.85 - k * 0.2,
      g = new THREE.CylinderGeometry(R, R * 0.55, 0.07, 28, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)),
        q = Math.hypot(p.getX(i), p.getZ(i)) / R,
        f = 1 + 0.1 * Math.sin(a * 5 + seed + k) * q + 0.05 * Math.sin(a * 13);
      p.setXYZ(i, p.getX(i) * f, p.getY(i) + q * q * 0.13 + 0.04 * Math.sin(a * 7 + k) * q, p.getZ(i) * f);
    }
    g.computeVertexNormals();
    out.push(mark(g, (q, i) => 0.15 + 0.85 * (Math.hypot(q.getX(i), q.getZ(i)) / R) ** 4).translate((r() - 0.5) * 0.4, 0.3 + k * 0.24, (r() - 0.5) * 0.4)); // prettier-ignore
  }
  return mergeGeometries(out);
}
/** Seeanemone: Kranz aus weichen Fangarmen mit hellen Spitzen. */
function anemone(seed) {
  const r = rng(seed),
    out = [mark(new THREE.CylinderGeometry(0.2, 0.26, 0.3, 18).translate(0, 0.08, 0), 0.05)];
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996,
      q = Math.sqrt(i / 46),
      lean = q * 1.05,
      l = 0.3 + r() * 0.14,
      from = V(Math.cos(a) * q * 0.19, 0.22, Math.sin(a) * q * 0.19),
      mid = V(Math.cos(a) * Math.sin(lean) * 0.55, Math.cos(lean) * 0.6, Math.sin(a) * Math.sin(lean) * 0.55).multiplyScalar(l).add(from), // prettier-ignore
      end = mid.clone().add(V(Math.cos(a) * 0.1 * q, l * 0.52, Math.sin(a) * 0.1 * q));
    out.push(twig(from, mid, 0.028, 0.024, 0.1, 0.5, 5), twig(mid, end, 0.024, 0.016, 0.5, 0.95, 5));
    out.push(mark(new THREE.SphereGeometry(0.026, 5, 4), 1).translate(end.x, end.y, end.z));
  }
  return mergeGeometries(out);
}
/** Büschel langer Bänder, das sich in der Strömung wiegt. */
function grassTuft(seed, blades = 7) {
  const r = rng(seed),
    out = [];
  for (let i = 0; i < blades; i++) {
    const h = 0.6 + r() * 0.75,
      g = new THREE.PlaneGeometry(0.045, h, 1, 5).translate(0, h / 2, 0),
      p = g.attributes.position,
      bow = (r() - 0.5) * 0.5;
    for (let k = 0; k < p.count; k++) {
      const v = p.getY(k) / h;
      p.setX(k, p.getX(k) * (1 - 0.75 * v * v) + bow * v * v);
    }
    out.push(mark(g, (q, k) => q.getY(k) / h, r()).rotateY(r() * 6.28).translate((r() - 0.5) * 0.35, -0.05, (r() - 0.5) * 0.35)); // prettier-ignore
  }
  const g = mergeGeometries(out);
  g.computeVertexNormals();
  return g;
}

/** Baupläne: Geometrien, wie stark sie sich wiegen und wie hell die Spitzen leuchten. */
const KINDS = {
  geweih: { make: [1, 2, 3].map((s) => () => branching(s)), sway: 0, glow: 1 },
  faecher: { make: [4, 5].map((s) => () => branching(s, { levels: 5, flat: 1, spread: 0.5, thick: 0.045, len: 0.42 })), sway: 0.16, glow: 0.7 }, // prettier-ignore
  hirn: { make: [1, 2].map((s) => () => brain(s)), sway: 0, glow: 0.35 },
  roehren: { make: [6, 7].map((s) => () => tubes(s)), sway: 0.02, glow: 1.1 },
  tisch: { make: [8, 9].map((s) => () => table(s)), sway: 0, glow: 0.6 },
  anemone: { make: [10].map((s) => () => anemone(s)), sway: 0.3, glow: 1.2 },
  gras: { make: [11, 12, 13].map((s) => () => grassTuft(s)), sway: 0.45, glow: 0.06 },
};

const material = (shared, name, { sway, glow }, night, ripples) =>
  surfaceMaterial(shared, {
    roughness: 0.75,
    side: name === 'gras' || name === 'roehren' ? THREE.DoubleSide : THREE.FrontSide,
    key: `reef-${name}-${night}-${!!ripples}`,
    uniforms: { ...ripples?.uniforms },
    vertexPars: 'varying vec2 vT; varying float vI;',
    vertex: /* glsl */ `vT = uv; vI = 0.;
      #ifdef USE_INSTANCING
        vec3 base_ = instanceMatrix[3].xyz; vI = fract(dot(base_, vec3(1.7, .3, 2.3)));
        float k_ = uv.y * uv.y * ${sway.toFixed(2)}, w_ = uTime * 1.1 + base_.x * .5 + base_.z * .35; transformed.xz += k_ * vec2(sin(w_ + uv.x * 3.) + .4 * sin(w_ * 2.3), .7 * cos(w_ * .8 + uv.x * 5.));
      #endif`,
    pars: `varying vec2 vT; varying float vI; ${ripples ? RIPPLE_GLSL : ''}`,
    surface: /* glsl */ `
      vec4 f = texture2D(uNoise, vWPos.xz * .9 + vWPos.y * .7), g = texture2D(uNoise, vWPos.xy * 3.1 + vWPos.z); vec3 pure = col;
      // Polypen: feine helle Punkte, dazu Flecken und dunkler, veralgter Fuß
      vec4 k = texture2D(uNoise, vWPos.xy * 7.3 + vWPos.zz * 5.1); float dots = smoothstep(.55, .75, k.r) * smoothstep(.03, .008, fwidth(vWPos.x) + fwidth(vWPos.y));
      ${name === 'hirn' ? 'float maze = abs(fract((f.g * 1.6 + g.r * .55 + vWPos.y * .8) * 5.) - .5) * 2.; col *= .45 + .75 * smoothstep(.15, .6, maze); bump = smoothstep(.1, .7, maze) * .03;' : ''}
      col *= (.3 + .62 * vT.y) * (.5 + .55 * f.r + .5 * g.g); col = mix(col, col * vec3(.5, .62, .45), smoothstep(.45, .0, vT.y) * smoothstep(.4, .6, g.b)); col += pure * dots * .22; col = mix(col, vec3(1., .96, .88), smoothstep(.75, 1., vT.y) * ${name === 'gras' ? '0.' : '.35'});
      float tip = vT.y * vT.y, beat = .7 + .3 * sin(uTime * .9 + vI * 40.);
      totalEmissiveRadiance += pure * (tip * beat + .08) * ${(glow * night).toFixed(2)}; ${ripples ? 'totalEmissiveRadiance += (pure + .25) * ripple(vWPos.xz) * (.25 + 2.2 * vT.y);' : ''} bump += g.r * .007 + k.g * .003; rough = .82;`,
  });

/**
 * Korallenriff und Seegraswiesen. `height(x, z)` ist der Meeresgrund, `patches`: { kind, colors, at: [x, z], r, count, size: [min, max] }.
 * Alles je Sorte in einem Netz. `glow`: wie stark die Spitzen leuchten. `avoid(x, z)`: dort wächst nichts. `ripples`: Zauberwellen aus `ripple.js`, in denen es aufleuchtet.
 */
export function createReef(shared, { patches, height, glow = 0.6, avoid = () => false, ripples }) {
  const object = new THREE.Group(),
    r = rng(77),
    plots = {};
  for (const { kind, colors, at, r: R, count, size = [0.8, 1.4] } of patches)
    for (let i = 0; i < Math.round(count * (kind === 'gras' ? quality.scatter : 0.35 + 0.65 * quality.scatter)); i++) {
      const a = r() * 6.283,
        q = Math.sqrt(r()) * R,
        x = at[0] + Math.cos(a) * q,
        z = at[1] + Math.sin(a) * q * (at[2] ?? 1);
      if (avoid(x, z)) continue;
      const v = Math.floor(r() * KINDS[kind].make.length);
      (plots[`${kind}/${v}`] ??= []).push({ x, z, s: size[0] + r() * (size[1] - size[0]), turn: r() * 6.28, color: colors[Math.floor(r() * colors.length)], tint: 0.82 + r() * 0.3 }); // prettier-ignore
    }
  const o = new THREE.Object3D(),
    c = new THREE.Color(),
    materials = {};
  for (const [key, list] of Object.entries(plots)) {
    const [kind, v] = key.split('/'),
      m = new THREE.InstancedMesh(KINDS[kind].make[v](), (materials[kind] ??= material(shared, kind, KINDS[kind], glow, ripples)), list.length); // prettier-ignore
    list.forEach((p, i) => {
      const y = height(p.x, p.z),
        // Am Hang so tief gesetzt, dass der Fuß überall im Boden steckt
        low = Math.min(...[0, 1, 2, 3].map((k) => height(p.x + [0.4, -0.4, 0, 0][k], p.z + [0, 0, 0.4, -0.4][k])));
      o.position.set(p.x, Math.max(low, y - 0.5) - 0.06, p.z);
      o.rotation.set((height(p.x, p.z + 0.4) - y) * 0.7, kind === 'faecher' ? (p.turn - 3.14) * 0.25 : p.turn, -(height(p.x + 0.4, p.z) - y) * 0.7); // prettier-ignore
      o.scale.setScalar(p.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(p.color).multiplyScalar(p.tint));
    });
    m.castShadow = kind !== 'gras';
    m.receiveShadow = true;
    m.frustumCulled = false;
    object.add(m);
  }
  return { object };
}
