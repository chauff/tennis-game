import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { balustrade, FAR_BALUSTER } from '../garden/stone.js';
import { lampPost } from '../bridge/railing.js';

/** Fläche zwischen zwei Kurven `x0(z)` und `x1(z)` in Höhe y, von `from` bis `to` (z, nach hinten kleiner). */
export function bankGeometry(x0, x1, y, from, to, step = 2.5) {
  const n = Math.ceil((from - to) / step),
    p = [],
    ix = [];
  for (let i = 0; i <= n; i++) {
    const z = from + ((to - from) * i) / n;
    p.push(x0(z), y, z, x1(z), y, z);
    if (i < n) {
      const k = i * 2;
      ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** Punkte entlang der Kurve `x(z)` mit etwa gleichem Abstand. */
export function along(x, from, to, every) {
  const list = [[x(from), from]];
  let [px, pz] = list[0];
  for (let z = from; z > to; z -= 0.1)
    if (Math.hypot(x(z) - px, z - pz) >= every) {
      [px, pz] = [x(z), z];
      list.push([px, pz]);
    }
  return list;
}

/** Kaimauer unter der Kante `x(z)`, `out`: Richtung zum Wasser (1 oder -1). Oben liegt ein Deckstein. */
export function quayWall(b, points, y, depth, out, { cap = '#cdbb98', wall = '#b39b78', w = 0.7 } = {}) {
  for (let i = 0; i + 1 < points.length; i++) {
    const [x0, z0] = points[i],
      [x1, z1] = points[i + 1],
      L = Math.hypot(x1 - x0, z1 - z0),
      ry = Math.atan2(-(z1 - z0), x1 - x0),
      // Quer zur Kante, weg vom Wasser
      nx = (-out * -(z1 - z0)) / L,
      nz = (-out * (x1 - x0)) / L,
      mx = (x0 + x1) / 2,
      mz = (z0 + z1) / 2;
    b.box('stone', L + 0.05, 0.2, w + 0.12, mx + nx * (w / 2 - 0.06), y - 0.1, mz + nz * (w / 2 - 0.06), cap, { ry });
    b.box('stone', L + 0.05, depth, w, mx + (nx * w) / 2, y - 0.2 - depth / 2, mz + (nz * w) / 2, wall, { ry });
    b.box('stone', L + 0.05, 0.16, w + 0.08, mx + nx * (w / 2 - 0.04), y - 0.62, mz + nz * (w / 2 - 0.04), wall, {
      ry,
    });
  }
}

/** Balustrade entlang einer Kurve, mit Kugeln auf den Pfeilern und großen Eisenlaternen auf jedem `lamps`-ten. Liefert die Stellen der Lichter. */
export function quayBalustrade(b, flowers, points, y, { lamps = 4, first = 1, height = 5.6, iron = '#16181b' } = {}) {
  const lights = [];
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i];
    if (points[i + 1])
      balustrade(b, flowers, points[i], points[i + 1], {
        y,
        every: 99,
        urns: 0,
        baluster: z < -30 ? FAR_BALUSTER : undefined,
      });
    if (i % lamps === first) {
      b.box('stone', 0.95, 1.2, 0.95, x, y + 0.6, z);
      b.box('stone', 1.08, 0.14, 1.08, x, y + 1.24, z);
      lights.push(lampPost(b, x, y + 1.3, z, { h: height - 1.3, color: iron, size: 1.55 }));
    } else {
      b.add('stone', new THREE.CylinderGeometry(0.08, 0.2, 0.16, 12), x, y + 1.14, z);
      b.add('stone', new THREE.SphereGeometry(0.19, 14, 10), x, y + 1.36, z);
      b.add('stone', new THREE.ConeGeometry(0.06, 0.16, 8), x, y + 1.59, z);
    }
  }
  return lights;
}

/** Muster aus hellen und rötlichen Steinen: Rauten in Bahnen, dazu breite Strahlen und Ringe um `center`, die man auch aus der Ferne sieht. */
export const plazaPaving = (shared, { pale = '#e9d6b4', red = '#c79a72', size = 0.8, center = [22, -40] } = {}) =>
  surfaceMaterial(shared, {
    color: pale,
    roughness: 0.85,
    key: `plaza-paving${size}`,
    uniforms: { uRed: { value: new THREE.Color(red) } },
    pars: 'uniform vec3 uRed;',
    surface: /* glsl */ `
      vec2 q = vWPos.xz / ${size.toFixed(2)}, w = fwidth(q) + .002; vec4 n = texture2D(uNoise, vWPos.xz * .021), f = texture2D(uNoise, vWPos.xz * .7);
      // Zickzack aus Dreiecken, das in der Ferne in einen Mittelton übergeht
      float zig = abs(fract(q.x + q.y * .5) - .5) * 2., d = fract(q.y) - zig, aa = 1.4 * (w.x + w.y), tri = clamp(d / aa + .5, 0., 1.) * clamp((fract(q.y)) / aa, 0., 1.), far = smoothstep(.9, .25, max(w.x, w.y));
      float lane = smoothstep(.455, .465, abs(fract(q.x / 12.) - .5)); vec2 cell = floor(vec2(q.x + q.y * .5, q.y)); float one = fract(sin(dot(cell, vec2(41.3, 17.7))) * 4375.5), joint = cov(fract(q.y) , .03, w.y) * far; tri = mix(.42, tri, far);
      col = mix(col, uRed, tri * .62); col = mix(col, uRed * 1.05, lane * .6 * far);
      vec2 o = vWPos.xz - vec2(${center.map((v) => v.toFixed(1)).join(', ')}); float R = length(o), W = max(fwidth(R), .01), ray = cov((fract(atan(o.y, o.x) * 3.8197) - .5) * R * .2618, .55, max(W, fwidth(vWPos.x))), ring = max(cov((fract(R / 14.) - .5) * 14., .7, W), cov((fract(R / 14. + .12) - .5) * 14., .16, W)), big = max(ray * step(28., R), ring); col = mix(col, uRed * vec3(.82, .74, .7), big * .55); col *= .8 + .3 * n.r + .22 * (f.g - .4) * far + .13 * (one - .5) * far; col *= 1. - .3 * joint; col = mix(col, col * vec3(.8, .77, .74), smoothstep(.52, .7, n.g * .6 + f.b * .4) * .5); col *= 1. - uWet * .35; rough = .85 - uWet * .5;`,
  });

/** Kurz gemähter Rasen im Park, aus der Ferne: Flecken aus frischem und trockenem Gras. */
export const parkLawn = (shared, { color = '#5f7a38', dry = '#8f8a4c' } = {}) =>
  surfaceMaterial(shared, {
    color,
    roughness: 1,
    key: 'park-lawn',
    uniforms: { uDry: { value: new THREE.Color(dry) } },
    pars: 'uniform vec3 uDry;',
    surface: /* glsl */ `
      vec4 n = texture2D(uNoise, vWPos.xz * .017), m = texture2D(uNoise, vWPos.xz * .13), f = texture2D(uNoise, vWPos.xz * .9); col = mix(col, uDry, smoothstep(.45, .7, n.r * .6 + m.g * .4) * .5); col *= .74 + .3 * m.b + .24 * f.g;`,
  });

/** Großer grauer Platz mit Ringen aus dunkleren Steinen um `center`. */
export const ringPaving = (shared, { color = '#a9a49a', dark = '#7f7b74', center = [70, -30] } = {}) =>
  surfaceMaterial(shared, {
    color,
    roughness: 0.9,
    key: `ring-paving${center}`,
    uniforms: { uDark: { value: new THREE.Color(dark) } },
    pars: 'uniform vec3 uDark;',
    surface: /* glsl */ `
      vec2 p = vWPos.xz - vec2(${center.map((v) => v.toFixed(1)).join(', ')}); float r = length(p), w = fwidth(r) + .01; vec4 n = texture2D(uNoise, vWPos.xz * .018), f = texture2D(uNoise, vWPos.xz * .6);
      float band = cov(fract(r / 9.) - .5, .16, w / 9.), dots = step(.5, fract(atan(p.y, p.x) * r / 9.)) * smoothstep(1.2, .3, w); col = mix(col, uDark, band * (.35 + .4 * dots) * smoothstep(60., 40., r)); col *= .84 + .26 * n.r + .1 * (f.g - .4); col *= 1. - uWet * .4; rough = .9 - uWet * .6;`,
  });

/**
 * Gewölbte Steinbrücke quer über den Kanal, von x0 nach x1 bei z, mit bemalten Balustern. Der Scheitel liegt `rise` über dem Ufer `y`.
 * Baut in einen `Batch` mit `stone` und `tile` (glasierte Keramik).
 */
export function canalBridge(b, { x0, x1, z, y, water, rise = 2.1, w = 6 }) {
  const L = x1 - x0,
    N = 18,
    deck = (t) => y + rise * (1 - (2 * t - 1) ** 2) ** 1.0,
    s = new THREE.Shape();
  s.moveTo(-2, water - 1);
  s.lineTo(-2, deck(0));
  for (let i = 0; i <= N; i++) s.lineTo((L * i) / N, deck(i / N));
  s.lineTo(L + 2, deck(1));
  s.lineTo(L + 2, water - 1);
  // Öffnung als flacher Bogen
  const a = L * 0.1,
    span = L * 0.8,
    h = deck(0.5) - 0.85 - water;
  s.lineTo(L - a, water - 1);
  for (let i = 0; i <= N; i++) {
    const c = Math.cos((i / N) * Math.PI);
    s.lineTo(L / 2 + (span / 2) * c, water + h * Math.sqrt(1 - c * c));
  }
  s.lineTo(a, water - 1);
  s.closePath();
  b.add('stone', new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }), x0, 0, z - w, '#c9a57e');
  for (let i = 0; i < N; i++) {
    const c0 = (i + 0.5) / N,
      ang = Math.PI * c0,
      X = x0 + L / 2 + (span / 2 + 0.22) * Math.cos(ang),
      Y = water + (h + 0.22) * Math.sin(ang);
    b.box('stone', ((Math.PI * span) / 2 / N) * 0.98, 0.5, 0.2, X, Y, z + 0.1, i % 2 ? '#e2cda6' : '#b98a64', {
      rz: Math.atan2(h * Math.cos(ang), (-span / 2) * Math.sin(ang)) + Math.PI,
    });
  }
  for (const Z of [z - 0.2, z - w + 0.2]) {
    for (let i = 0; i < N; i++) {
      const t0 = i / N,
        t1 = (i + 1) / N,
        X0 = x0 + L * t0,
        X1 = x0 + L * t1,
        rz = Math.atan2(deck(t1) - deck(t0), X1 - X0),
        l = Math.hypot(X1 - X0, deck(t1) - deck(t0)),
        mid = (deck(t0) + deck(t1)) / 2;
      b.box('stone', l, 0.18, 0.42, (X0 + X1) / 2, mid + 0.09, Z, '#dcc7a2', { rz });
      b.box('stone', l, 0.16, 0.44, (X0 + X1) / 2, mid + 1.0, Z, '#e6d3b0', { rz });
      for (let k = 0; k < 3; k++) {
        const t = t0 + ((t1 - t0) * (k + 0.5)) / 3;
        b.add('tile', FAR_BALUSTER, x0 + L * t, deck(t) + 0.2, Z, k % 2 ? '#f2ecdc' : '#2f62b0', { s: 1.15 });
      }
    }
    for (const X of [x0 - 0.3, x1 + 0.3]) {
      b.box('stone', 1, 1.7, 1, X, y + 0.85, Z, '#d8bf98');
      b.add('stone', new THREE.SphereGeometry(0.34, 14, 10), X, y + 2, Z, '#e6d3b0');
    }
  }
}
