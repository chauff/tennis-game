import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { linesGLSL, COURT, netHeight } from '../../world/court.js';
import { RIPPLE_GLSL } from './ripple.js';
import { Batch } from '../street/batch.js';

/** GLSL `pearl(v, n)`: Farbe von Perlmutt, die mit dem Blickwinkel von Rosa über Grün nach Blau wandert. */
export const PEARL_GLSL = /* glsl */ `
  vec3 pearl(float a){ return .5 + .5 * cos(6.2831 * (vec3(.0, .33, .62) + a)); }`;

/**
 * Tennisplatz als Mosaik eines versunkenen Palasts: innen Glasstein in Blaugrün, außen das schwarz-weiße Sechseckmuster von Baiae, dazu Goldbänder und leuchtende Linien.
 * Oberkante bei y = 0, darunter zwei Marmorstufen. `halfX`, `halfZ`: halbe Maße.
 */
export function createPearlCourt(
  shared,
  { halfX = 7.4, halfZ = 17, inner = '#0d6f86', deep = '#0a3f6b', scale = '#e4ece6', gold = '#d9a648', line = '#f4fffb', marble = '#d9d2c4', glow = 0.55, ripples } = {}, // prettier-ignore
) {
  const group = new THREE.Group(),
    top = new THREE.Mesh(
      new THREE.PlaneGeometry(halfX * 2, halfZ * 2).rotateX(-Math.PI / 2),
      surfaceMaterial(shared, {
        color: scale,
        roughness: 0.35,
        key: `pearl-court${halfX}${halfZ}${glow}${!!ripples}`,
        uniforms: {
          uInner: { value: new THREE.Color(inner) },
          uDeep: { value: new THREE.Color(deep) },
          uGold: { value: new THREE.Color(gold) },
          uLine: { value: new THREE.Color(line) },
          ...ripples?.uniforms,
        },
        pars: `uniform vec3 uInner, uDeep, uGold, uLine; ${ripples ? RIPPLE_GLSL : ''} ${linesGLSL()} ${PEARL_GLSL}
          float hash(vec2 c){ return fract(sin(dot(c, vec2(12.98, 78.2))) * 43758.5); }
          // Sechseckmuster: xy Mitte des Felds, z Abstand vom Rand (0.5 = Mitte)
          vec3 hexes(vec2 p){ vec2 s = vec2(1., 1.7320508), a = mod(p, s) - s * .5, b = mod(p - s * .5, s) - s * .5, g = dot(a, a) < dot(b, b) ? a : b, h = abs(g); return vec3(p - g, .5 - max(h.x, dot(h, vec2(.5, .8660254)))); }`,
        surface: /* glsl */ `
          vec2 p = vWPos.xz, w = fwidth(p) + .0015, a = abs(p); vec3 V = normalize(cameraPosition - vWPos); float view = 1. - max(V.y, 0.);
          vec4 n = texture2D(uNoise, p * .07), f = texture2D(uNoise, p * .8), g = texture2D(uNoise, p * 3.7);
          float inside = cov(p.x, 4.115, w.x) * cov(p.y, 11.885, w.y), far = smoothstep(.05, .012, max(w.x, w.y));
          // Innen: kleine Glassteine, von Feld zu Feld anders blau, mit einer großen Welle im Muster
          vec2 q = p / .115 + (n.rg - .5) * 1.2, c = floor(q), k = abs(fract(q) - .5); float id = hash(c), joint = smoothstep(.38, .47, max(k.x, k.y)) * far;
          float wave = .5 + .5 * sin(p.y * 1.1 + sin(p.x * .9) * 1.3 + n.b * 4.); vec3 tile = mix(uDeep, uInner, clamp(wave * .75 + (id - .5) * .7 * far + .15, 0., 1.)); tile *= .8 + .5 * id * far; tile += pearl(id * .4 + view * .8) * .05 * far;
          tile = mix(tile, uGold * .8, step(.982, id) * far); tile *= 1. - joint * .5;
          // Außen: schwarz-weißes Mosaik mit Sechsecken und Sternblüten wie in den Villen von Baiae, die hellen Steine schimmern wie Perlmutt
          vec2 u = p / .062 + (f.rg - .5) * .9, uc = floor(u), ub = abs(fract(u) - .5); float ui = hash(uc), fine = smoothstep(.05, .014, max(w.x, w.y)), gap = smoothstep(.36, .48, max(ub.x, ub.y)) * fine;
          vec2 at_ = mix(p, (uc + .5) * .062, fine * .85); vec3 hx = hexes(at_ / 1.12); vec2 o = at_ / 1.12 - hx.xy; float ang = atan(o.y, o.x), rad = length(o), e = .012 + w.x * .5;
          float ink = 1. - smoothstep(.028, .028 + e, hx.z); ink = max(ink, smoothstep(.075, .075 + e, hx.z) * (1. - smoothstep(.115, .115 + e, hx.z)));
          float petal = .3 * pow(abs(cos(ang * 3.)), .7); ink = max(ink, (1. - smoothstep(petal - e, petal, rad)) * smoothstep(.05, .05 + e, rad)); ink *= .95;
          vec3 white = col * (.72 + .3 * ui) * (.85 + .3 * n.r); white = mix(white, white * (.45 + pearl(ui * .25 + view * 1.1 + n.g * .8)), .34); vec3 shell = mix(white, vec3(.022, .035, .05) * (.6 + ui), ink) * (1. - gap * .45);
          // Laufender Hund: Wellenband rund um das Feld
          float ex = a.x - 4.62, ey = a.y - 12.4, rim = max(ex, ey), run = ex > ey ? p.y : p.x; float q0 = fract(run / .52) - .5, q1 = (rim - .27) / .2;
          float curl = step(q1, .62 * sin((q0 + .5) * 3.1416) - .1 + .5 * q0) ; if (rim > .0 && rim < .5) shell = mix(white, mix(uDeep * .8, uInner, ui), rim < .07 ? 1. : curl) * (1. - gap * .45);
          col = mix(shell, tile, inside);
          // Goldbänder: um das Feld und am Rand der Terrasse
          float band = max(max(cov(rim, .035, w.x), cov(rim - .5, .035, w.x)), cov(max(a.x - ${(halfX - 0.28).toFixed(2)}, a.y - ${(halfZ - 0.28).toFixed(2)}), .07, w.x)); band = max(band, cov(max(a.x - ${(halfX - 0.62).toFixed(2)}, a.y - ${(halfZ - 0.62).toFixed(2)}), .025, w.x));
          col = mix(col, uGold, band); rough = mix(mix(.38, .2, inside) + .25 * f.g, .28, band);
          // Hier und da liegt etwas Sand
          float sand = smoothstep(.56, .7, n.r * .6 + f.r * .4 + smoothstep(${(halfX - 1.6).toFixed(1)}, ${halfX.toFixed(1)}, a.x) * .16 + smoothstep(${(halfZ - 3).toFixed(1)}, ${halfZ.toFixed(1)}, a.y) * .16) * (1. - inside * .85); col = mix(col, vec3(.78, .72, .56) * (.8 + .35 * g.r), sand * .8); rough = mix(rough, .95, sand);
          float L = courtLinesWide(p, w, .012); col = mix(col, uLine, L); rough = mix(rough, .5, L);
          float beat = .8 + .2 * sin(uTime * 1.3 - length(p) * .35);
          totalEmissiveRadiance += uLine * vec3(.62, 1., .94) * L * ${glow.toFixed(2)} * beat + uInner * inside * (.10 + .16 * step(.93, id) * far * (.5 + .5 * sin(uTime * 1.7 + id * 400.)));
          ${ripples ? 'vec3 wave_ = ripple(p); totalEmissiveRadiance += wave_ * mix(.12 + .5 * (1. - ink), .28 + .9 * id * id, inside) * (1. - sand * .6); totalEmissiveRadiance += wave_ * L * .6;' : ''}
          bump = (id * .004 - joint * .004) * inside * far - (1. - inside) * gap * .003;`,
      }),
    );
  top.receiveShadow = true;

  const b = new Batch();
  for (const [out, y0, y1] of [
    [0, -0.24, -0.002],
    [0.42, -0.48, -0.24],
    [0.84, -1.1, -0.48],
  ]) {
    const x = halfX + out,
      z = halfZ + out,
      h = y1 - y0;
    for (const s of [-1, 1]) {
      b.box('marble', 0.5, h, z * 2, s * (x - 0.25), (y0 + y1) / 2 - (out ? 0 : 0.002), 0, marble);
      b.box('marble', x * 2, h, 0.5, 0, (y0 + y1) / 2 - (out ? 0 : 0.002), s * (z - 0.25), marble);
    }
  }
  group.add(top, b.build({ marble: sunkenStone(shared) }));
  return group;
}

/** Marmor, der lange unter Wasser lag: ausgewaschen, oben Algen und Sand, dazu Lichtflecken, wo der Strahler nicht mehr hinreicht. */
export const sunkenStone = (shared, { growth = 0.5, painted = true, rough = 1 } = {}) =>
  surfaceMaterial(shared, {
    vertexColors: painted,
    roughness: 0.9,
    key: `sunken${growth}${painted}${rough}`,
    surface: /* glsl */ `
      vec3 an = abs(vWNor); vec2 q = an.y > .7 ? vWPos.xz : (an.x > an.z ? vWPos.zy : vWPos.xy);
      vec4 n = texture2D(uNoise, q * .09), f = texture2D(uNoise, q * .7), g = texture2D(uNoise, q * 3.3);
      col *= .55 + .5 * n.r + .35 * f.g; col *= 1. - .35 * smoothstep(.55, .7, f.b * .6 + g.b * .4);
      float moss = smoothstep(.5, .72, n.g * .55 + f.r * .35 + max(vWNor.y, 0.) * .22) * ${growth.toFixed(2)}; col = mix(col, vec3(.10, .26, .16) * (.6 + g.r), moss);
      col = mix(col, vec3(.55, .26, .42), smoothstep(.62, .72, n.b * .5 + f.a * .5) * ${(growth * 0.6).toFixed(2)});
      bump = (f.g * .02 + g.g * .008) * ${rough.toFixed(2)};`,
  });

/** Pfosten aus Gold mit einer leuchtenden Perle obenauf, passend zum Netz aus `createNet`. */
export function createPearlPosts({ gold = '#d9a648', glow = '#fff1dc' } = {}) {
  const b = new Batch(),
    y = netHeight(COURT.postX);
  for (const s of [-1, 1]) {
    const x = s * COURT.postX;
    b.add('gold', new THREE.CylinderGeometry(0.05, 0.065, y, 18), x, y / 2, 0);
    for (const [h, r] of [[0.03, 0.16], [0.1, 0.11], [y * 0.55, 0.075], [y + 0.01, 0.1]]) b.add('gold', new THREE.TorusGeometry(r - 0.02, 0.026, 8, 22).rotateX(Math.PI / 2), x, h, 0); // prettier-ignore
    // drei Muschelrippen halten die Perle
    for (let i = 0; i < 5; i++) b.add('gold', new THREE.ConeGeometry(0.022, 0.16, 6), x + Math.sin(i * 1.2566) * 0.085, y + 0.07, Math.cos(i * 1.2566) * 0.085, '#ffffff', { rz: -Math.sin(i * 1.2566) * 0.4, rx: Math.cos(i * 1.2566) * 0.4 }); // prettier-ignore
    b.add('pearl', new THREE.SphereGeometry(0.095, 22, 16), x, y + 0.13, 0);
  }
  return b.build({
    gold: new THREE.MeshStandardMaterial({ color: gold, roughness: 0.28, metalness: 0.85 }),
    pearl: new THREE.MeshStandardMaterial({
      color: '#fff6ec',
      roughness: 0.15,
      emissive: glow,
      emissiveIntensity: 0.9,
    }),
  });
}
