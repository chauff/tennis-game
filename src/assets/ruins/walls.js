import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { rng, fbm } from '../../core/noise.js';

/** `vM` sind Meter auf der Wandfläche. */
const M = { vertexColors: true, vertexPars: 'varying vec2 vM;', vertex: 'vM = uv;' };
const GLSL = /* glsl */ `varying vec2 vM;
  float h1(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
  /** Flache römische Ziegel. */
  vec4 bricks(vec2 m, float w){
    float row = floor(m.y / .062); vec2 q = vec2(m.x / .29 + fract(row * .5 + .13 * sin(row * 5.)), m.y / .062), bf = fract(q); float k = h1(floor(q)), k2 = fract(k * 57.), near = smoothstep(.05, .012, w); vec2 e = min(bf, 1. - bf) * vec2(.29, .062);
    float st = smoothstep(.004, .011, min(e.x, e.y)); vec4 f = texture2D(uNoise, m * 1.1), g = texture2D(uNoise, m * 4.3); vec3 c = mix(vec3(.66, .22, .07), vec3(.7, .34, .13), k); c = mix(c, vec3(.33, .12, .07), step(.82, k2)); c = mix(c, vec3(.56, .43, .24), step(k2, .14)); c *= (.72 + .3 * f.r + .22 * g.g) * .62;
    vec3 mortar = vec3(.25, .21, .165) * (.75 + .4 * f.g); return vec4(mix(mix(c, mortar, .28), mix(mortar, c, st), near), st * .012 * near + g.r * .004);
  }
  /** Travertin: große helle Blöcke, vom Wetter streifig geworden, mit den Löchern, aus denen im Mittelalter das Eisen geholt wurde. */
  vec4 travertine(vec2 m, float w){
    float row = floor(m.y / .82); vec2 q = vec2(m.x / 1.7 + fract(row * .43), m.y / .82), bf = fract(q), e = min(bf, 1. - bf) * vec2(1.7, .82); float k = h1(floor(q)), near = smoothstep(.3, .05, w);
    vec4 a = texture2D(uNoise, m * .021 + vWPos.xz * .004), f = texture2D(uNoise, m * .11), g = texture2D(uNoise, m * .55), s = texture2D(uNoise, vec2(m.x * .16, m.y * .013));
    vec3 c = mix(vec3(.55, .42, .27), vec3(.74, .62, .44), f.r * .7 + k * .35); c = mix(c, vec3(.56, .33, .17), smoothstep(.48, .66, a.b * .6 + f.g * .4) * .55); c *= mix(.92, .78, near) + mix(.12, .4, near) * g.r;
    c = mix(c, vec3(.2, .165, .13), smoothstep(.5, .72, s.g * .72 + f.b * .3) * .55); c *= 1. - mix(.16, .55, near) * smoothstep(.66, .74, g.g * .6 + g.b * .42);
    float st = smoothstep(.01, .05, min(e.x, e.y)); return vec4(c * mix(1., .55 + .45 * st, near), st * .03 * near + g.r * .02); }`;

/** Putzreste, Schmutz und Nässe über dem Mauerwerk `B`. `left` 0..1: wie viel Putz noch da ist. */
const finish = (left, plaster, fill) => /* glsl */ `
  vec4 n = texture2D(uNoise, vM * .1 + vWPos.zx * .017), nn = texture2D(uNoise, vM * .37), s = texture2D(uNoise, vec2(vM.x * .6, vM.y * .04)); float pl = smoothstep(.0, .025, n.r * .62 + nn.g * .38 + ${left.toFixed(2)} - .82), rim = smoothstep(.0, .05, n.r * .62 + nn.g * .38 + ${left.toFixed(2)} - .8) * (1. - pl);
  vec3 P = ${plaster}; P *= .78 + .3 * nn.r + .12 * texture2D(uNoise, vM * 2.3).g; col *= mix(B.rgb * 1.5, P, pl) * (1. - rim * .35); bump = mix(B.a, .03 + nn.b * .006, pl) * smoothstep(.16, .03, w);
  col = mix(col, col * vec3(.3, .29, .28), smoothstep(.46, .76, n.g * .78 + s.g * .24) * .7); col = mix(col, vec3(.17, .19, .07), smoothstep(.56, .72, nn.b) * smoothstep(.8, .1, vM.y) * .5); col *= .72 + .28 * smoothstep(0., .5, vM.y);
  col = mix(col, vec3(.8, .83, .88), uSnow * smoothstep(.5, .8, vWNor.y)); col *= 1. - uWet * .3; rough = .95 - uWet * .3; totalEmissiveRadiance += col * ${fill} * (.35 + 1.1 * max(dot(vWNor, vec3(-.57, .3, .76)), 0.) - .25 * min(vWNor.y, 0.));`;

/**
 * Materialien für Ruinen: `brick` Ziegel, `travertine` helle Quader, dazu behauener Stein, dunkle und von innen beleuchtete Räume.
 * `fill`: warmes Licht, das vom hellen Boden auf Mauern im Gegenlicht zurückfällt, als GLSL-Farbe. Es kommt leicht von links, damit Säulen und Gesimse plastisch bleiben.
 */
export function ruinMaterials(shared, { fill = 'vec3(0.)' } = {}) {
  const wall = (key, base, left, plaster) =>
    surfaceMaterial(shared, {
      ...M,
      side: THREE.DoubleSide,
      roughness: 0.95,
      key: `ruin-${key}${fill}`,
      pars: GLSL,
      surface: `float w = max(fwidth(vM.x), fwidth(vM.y)) + .001; vec4 B = ${base}(vM, w); ${finish(left, plaster, fill)}`,
    });
  /** Blick durch einen großen Bogen in den Umgang: Rückwand, darin ein zweiter, dunkler Bogen, manchmal fällt dahinter Licht herein. */
  const vault = (key, lit) =>
    surfaceMaterial(shared, {
      ...M,
      roughness: 1,
      key: `ruin-${key}`,
      pars: 'varying vec2 vM;',
      surface: /* glsl */ `
        vec2 m = vM; vec4 n = texture2D(uNoise, m * .13 + vWPos.xz * .01), g = texture2D(uNoise, m * .6); float id = fract(sin(floor(vWPos.x * .13) * 12.9) * 4375.5);
        // der zweite Bogen sitzt etwas versetzt, je nachdem wie schräg man hineinschaut
        vec3 V = normalize(vWPos - cameraPosition); vec3 T = normalize(cross(vec3(0., 1., 0.), vWNor)); float shift = clamp(dot(V, T) / max(-dot(V, vWNor), .3), -1.2, 1.2) * -1.1;
        vec2 q = vec2(m.x - shift, m.y + .5); float hole = max(abs(q.x) - 1.15, q.y > .9 ? length(q - vec2(0., .9)) - 1.15 : -9.), w = fwidth(m.x) + .02, in_ = smoothstep(w, -w, hole), rim = smoothstep(.32, .26, abs(hole - .1));
        float up = smoothstep(-4.2, 3.6, m.y), joint = smoothstep(.06, .0, abs(fract(m.y / .8) - .5) * .8 - .36);
        vec3 stone = vec3(.25, .125, .06) * (.45 + .7 * n.r + .35 * g.g) * (1.05 - .8 * up) * (1. + .3 * rim) * (.75 + .25 * joint), deep = mix(vec3(.022, .015, .011), vec3(.34, .2, .1), step(.74, id) * smoothstep(.5, -2.5, q.y) * .8);
        vec3 day = mix(stone, deep, in_), night = vec3(1., .46, .13) * mix((1.15 - .75 * up) * (.45 + .7 * n.r), .22 + .5 * smoothstep(1., -4., q.y), in_);
        totalEmissiveRadiance += mix(day, night, ${lit}); col = vec3(.02, .014, .01); rough = 1.;`,
    });
  return {
    brick: wall('brick', 'bricks', 0.2, 'vec3(.42, .3, .19)'),
    travertine: wall('travertine', 'travertine', 0, 'vec3(.5, .4, .28)'),
    kerb: surfaceMaterial(shared, {
      ...M,
      roughness: 0.85,
      key: 'ruin-kerb',
      surface: /* glsl */ `vec3 an = abs(vWNor); vec2 q = an.y > .6 ? vWPos.xz : an.x > an.z ? vWPos.zy : vWPos.xy; vec4 n = texture2D(uNoise, q * .5), f = texture2D(uNoise, q * 2.3), g = texture2D(uNoise, q * 7.); col *= .62 + .5 * n.r + .3 * (f.g - .3) + .16 * g.r; col = mix(col, vec3(.2, .22, .09), smoothstep(.55, .72, n.b) * .45); col = mix(col, vec3(.8,.83,.88), uSnow * smoothstep(.4, .7, vWNor.y)); col *= (1. - uWet * .35) * (.6 + .4 * smoothstep(.0, .16, vWPos.y)); bump = f.g * .02 + g.g * .004 + n.g * .05; rough = .85 - uWet * .4;`,
    }),
    // Blick in einen dunklen Raum: unten fällt noch Licht hinein, oben verliert es sich
    dark: surfaceMaterial(shared, {
      ...M,
      roughness: 1,
      key: 'ruin-dark',
      pars: 'varying vec2 vM;',
      surface:
        'vec4 n = texture2D(uNoise, vM * .6), g = texture2D(uNoise, vM * 2.2); float up = smoothstep(-1.5, .7, vM.y), side = smoothstep(.75, .0, abs(vM.x)); totalEmissiveRadiance += vec3(.085, .066, .045) * (1. - up) * (.5 + .5 * side) * (.4 + .9 * n.r + .4 * g.g) * (1. - .8 * uSnow * 0.); col = vec3(.012, .009, .007); rough = 1.;',
    }),
    vault: vault('vault', '0.'),
    vaultLit: vault('vault-lit', '1.'),
    // Nachts von innen angestrahlter Bogen
    lit: surfaceMaterial(shared, {
      ...M,
      roughness: 1,
      key: 'ruin-lit',
      pars: 'varying vec2 vM;',
      surface:
        'vec4 n = texture2D(uNoise, vM * .2); totalEmissiveRadiance += vec3(1., .46, .13) * (.35 + .9 * smoothstep(4., -4., vM.y)) * (.6 + .6 * n.r); col = vec3(.05, .03, .02); rough = 1.;',
    }),
  };
}

/** Texturkoordinaten in Metern für gezogene Formen: Auch auf Laibungen und Mauerköpfen liegen die Ziegel waagerecht. */
export const wallUV = {
  generateTopUV: (_, v, a, b, c) => [a, b, c].map((i) => new THREE.Vector2(v[i * 3], v[i * 3 + 1])),
  generateSideWallUV(_, v, ...ids) {
    const p = ids.map((i) => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]]),
      flat = Math.abs(p[0][0] - p[1][0]) > Math.abs(p[0][1] - p[1][1]);
    return p.map(([x, y, z]) => (flat ? new THREE.Vector2(x, z) : new THREE.Vector2(z, y)));
  },
};

/** Rechteckige oder oben runde Öffnung als Loch in einer Wand. */
function hole({ x, y = 0, w, h, arch }) {
  const p = new THREE.Path(),
    a = x - w / 2,
    b = x + w / 2;
  p.moveTo(a, y);
  p.lineTo(a, y + h - (arch ? w / 2 : 0));
  if (arch) p.absarc(x, y + h - w / 2, w / 2, Math.PI, 0, true);
  else p.lineTo(b, y + h);
  p.lineTo(b, y);
  p.closePath();
  return p;
}

/**
 * Ruinenmauer in lokalen Koordinaten: x von 0 bis `w`, Vorderseite bei z = 0 mit Blick nach +z, dahinter `depth` dick.
 * `grain`: so fein ist die Oberkante gestuft. `ruin`: wie viele Meter die Oberkante höchstens weggebrochen ist. `openings`: { x, y, w, h, arch, dark, deep }; Türen beginnen bei y = 0.
 */
export function ruinWall(
  b,
  { w, h, depth = 0.55, kind = 'brick', ruin = 0.9, openings = [], color = '#ffffff', seed = 1, grain = 0.3 },
) {
  const r = rng(seed * 97 + 5),
    n = Math.max(2, Math.round(w / grain)),
    s = new THREE.Shape(),
    step = kind === 'brick' ? 0.12 : 0.05,
    tops = Array.from(
      { length: n + 1 },
      (_, i) =>
        Math.round(
          (h - ruin * Math.min(1, Math.max(0, 0.9 * fbm(i * 0.19 + seed * 3.7, seed, 3) + 0.45 + (r() - 0.5) * 0.18))) /
            step,
        ) * step,
    );
  // Über Türen und Fenstern bleibt die Mauer stehen
  for (const o of openings)
    for (let i = 0; i <= n; i++)
      if (Math.abs((i * w) / n - o.x) < o.w / 2 + 0.5) tops[i] = Math.max(tops[i], (o.y ?? 0) + o.h + 0.45);
  s.moveTo(0, 0);
  let x = 0;
  const doors = openings.filter((o) => !(o.y > 0)).sort((p, q) => p.x - q.x);
  for (const o of doors) {
    const a = o.x - o.w / 2,
      e = o.x + o.w / 2;
    s.lineTo(a, 0);
    if (o.arch) {
      s.lineTo(a, o.h - o.w / 2);
      s.absarc(o.x, o.h - o.w / 2, o.w / 2, Math.PI, 0, true);
    } else {
      s.lineTo(a, o.h);
      s.lineTo(e, o.h);
    }
    s.lineTo(e, 0);
  }
  s.lineTo(w, 0);
  for (let i = n; i >= 0; i--) {
    x = (i * w) / n;
    s.lineTo(x, tops[i]);
    if (i && Math.abs(tops[i - 1] - tops[i]) > 0.04) s.lineTo(x - (w / n) * (0.25 + r() * 0.4), tops[i]);
  }
  for (const o of openings) if (o.y > 0) s.holes.push(hole(o));
  b.add(
    kind,
    new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10, UVGenerator: wallUV }),
    0,
    0,
    -depth,
    color,
  );
  for (const o of openings) {
    const y = o.y ?? 0;
    if (o.arch) {
      const ring = new THREE.Shape(),
        c = o.h - o.w / 2 + y,
        R = o.w / 2;
      ring.absarc(o.x, c, R + 0.32, 0, Math.PI, false);
      ring.absarc(o.x, c, R, Math.PI, 0, true);
      b.add(
        'brick',
        new THREE.ExtrudeGeometry(ring, { depth: depth + 0.06, bevelEnabled: false, curveSegments: 12 }),
        0,
        0,
        -depth - 0.03,
        '#ffffff',
      );
    }
    if (o.dark) b.box('dark', o.w + 0.1, o.h + 0.1, 0.02, o.x, y + o.h / 2, -depth * 0.8 - (o.deep ?? 0.02) * 0.2);
  }
}

/** Rund gelaufener Steinblock. */
export function worn(w, h, d, r, soft = 0.09) {
  const g = new THREE.BoxGeometry(w, h, d, 4, 3, 6),
    p = g.attributes.position,
    v = new THREE.Vector3(),
    q = new THREE.Vector3(),
    a = [r() * 9, r() * 9];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    q.set(
      Math.max(-w / 2 + soft, Math.min(w / 2 - soft, v.x)),
      Math.max(-h / 2 + soft, Math.min(h / 2 - soft, v.y)),
      Math.max(-d / 2 + soft, Math.min(d / 2 - soft, v.z)),
    );
    const o = v.clone().sub(q);
    if (o.length() > 1e-5) v.copy(q).add(o.setLength(soft));
    const k =
      (Math.sin(v.x * 5 + a[0]) * Math.cos(v.z * 4 + a[1]) +
        0.7 * Math.sin(v.x * 13 + v.z * 9 + a[1]) * Math.cos(v.y * 11 + a[0])) *
      0.024;
    p.setXYZ(i, v.x + k, v.y + k, v.z + k);
  }
  g.computeVertexNormals();
  return g;
}

/** Stück einer kannelierten Säule, stehend, mit abgeschlagenem Rand. */
export function column(radius, length, r, flutes = 18) {
  const seg = flutes * 4,
    rows = Math.max(3, Math.round(length / 0.45)),
    g = new THREE.CylinderGeometry(radius, radius, length, seg, rows),
    p = g.attributes.position,
    a = r() * 9;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      l = Math.hypot(x, z);
    if (l < radius * 0.5) continue;
    const t = Math.atan2(z, x),
      groove = 0.055 * (0.5 + 0.5 * Math.cos(t * flutes)),
      rim = Math.max(0, Math.abs(y) / (length / 2) - 0.82) * 0.5,
      chip = 0.05 * Math.sin(t * 3 + a) * Math.sin(y * 2.3 + a) + rim * (0.5 + 0.5 * Math.sin(t * 5 + a + y));
    const k = 1 - groove - Math.max(0, chip);
    p.setXYZ(i, x * k, y - Math.sign(y) * rim * 0.4 * (0.5 + 0.5 * Math.sin(t * 2 + a)), z * k);
  }
  g.computeVertexNormals();
  return g;
}
