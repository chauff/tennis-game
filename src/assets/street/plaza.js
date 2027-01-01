import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { linesGLSL } from '../../world/court.js';
import { createMirror, MIRROR_GLSL } from '../../world/mirror.js';

/**
 * Hof aus großen Steinplatten mit aufgemaltem Tennisplatz, Mittelpunkt im Ursprung. Bei Nässe (`uWet`) stehen Pfützen darauf,
 * die Fassaden spiegeln sich und Tropfen ziehen Ringe. `area`: [Breite, Länge, Mitte z], `slab`: [Breite, Länge] einer Platte,
 * `swept`: [halbe Breite, halbe Länge] einer vom Schnee geräumten Fläche, `band`: Farbe der schmalen Streifen im Pflaster, `rain`: 0..1, wie dicht es tropft.
 */
export function createPlaza(
  shared,
  {
    area = [90, 90, -10],
    stone = '#a89a88',
    band = '#8d6f5e',
    line = '#f2efe6',
    slab = [1.15, 0.72],
    halfWidth,
    puddles = 0.5,
    rain = 1,
    swept = null,
  } = {},
) {
  const mirror = createMirror(),
    c = (v) => ({ value: new THREE.Color(v) });
  const mat = surfaceMaterial(shared, {
    color: stone,
    roughness: 0.9,
    key: `plaza${halfWidth ?? ''}`,
    uniforms: {
      cBand: c(band),
      cLine: c(line),
      uSlab: { value: new THREE.Vector2(...slab) },
      uPuddle: { value: puddles },
      uRain:
        typeof rain === 'function'
          ? {
              get value() {
                return rain();
              },
            }
          : { value: rain },
      uSwept: { value: new THREE.Vector2(...(swept ?? [0, 0])) },
      ...mirror.uniforms,
    },
    pars: `uniform vec3 cBand, cLine; uniform vec2 uSlab, uSwept; uniform float uPuddle, uRain;\n${linesGLSL(halfWidth)} ${MIRROR_GLSL}
      float h21(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
      // Fußspuren im Schnee: linke und rechte Sohlen, immer zwei versetzt nebeneinander, nicht jede Reihe ist begangen
      float tracks(vec2 p, float s){ vec2 q = p / vec2(s * 1.3, s), c = floor(q); q -= c; float on = step(.42, h21(vec2(c.x, floor(c.y / 9.)))), sd = mod(c.y, 2.) * 2. - 1.; vec2 d = (q - vec2(.5 + sd * .11 + (h21(c) - .5) * .1, .5)) * vec2(s * 1.3, s);
        return on * smoothstep(1.15, .75, length(d / vec2(.055, .14))); }
      // Ringe fallender Tropfen: je Kachel einer, Ort und Zeitpunkt wechseln
      float rings(vec2 p, float size, float t){ vec2 q = p / size, id = floor(q); float s = h21(id), k = t * (.8 + .5 * s) + s * 9.; vec2 o = vec2(h21(id + floor(k) * 1.7), h21(id.yx + floor(k) * 2.3)) * .6 + .2; float age = fract(k), d = length(fract(q) - o), r = age * .42;
        return sin(clamp((d - r) * 60., -6.28, 6.28)) * smoothstep(.09, .0, abs(d - r)) * (1. - age); }`,
    surface: /* glsl */ `
      vec2 p = vWPos.xz, w = max(fwidth(p), vec2(.0015)); float px = max(w.x, w.y), nearF = smoothstep(.09, .012, px);
      vec4 big = texture2D(uNoise, p * .035), mid = texture2D(uNoise, p * .19 + .3), fine = texture2D(uNoise, p * 1.6), grain = texture2D(uNoise, p * 6.3);
      float row = floor(p.y / uSlab.y); vec2 b = vec2(p.x / uSlab.x + h21(vec2(row, 3.)), p.y / uSlab.y), bf = fract(b); float id = h21(floor(b)), id2 = h21(floor(b) + 7.);
      vec2 e = min(bf, 1. - bf) * uSlab; float joint = max(1. - smoothstep(.004, .012 + w.x, e.x), 1. - smoothstep(.004, .012 + w.y, e.y)) * nearF;
      col *= .74 + .3 * id + .3 * (big.r - .4) + .22 * (mid.r - .4) + .16 * (fine.r - .5) + .12 * (grain.g - .5); col = mix(col, col * vec3(1.1, .96, .86), step(.6, id2) * .8); col = mix(col, col * vec3(.92, .98, 1.04), step(id2, .25));
      // schmale Streifen aus rötlichen Steinen teilen den Hof in Felder
      vec2 g = abs(fract(p / vec2(9.4, 9.4) + vec2(.5, .27)) - .5) * 9.4; float strip = max(cov(g.x, .17, w.x), cov(g.y, .17, w.y)); col = mix(col, cBand * (.7 + .5 * h21(floor(p * 4.2)) + .2 * (fine.r - .5)), strip * .85);
      col *= 1. - joint * .55; col = mix(col, col * .62, smoothstep(.55, .75, mid.g * .6 + big.b * .45) * .5);
      float ln = courtLines(p, w) * (.96 - .3 * smoothstep(.62, .82, fine.g * .55 + mid.b * .5)) * (1. - joint * .5); col = mix(col, cLine * (.86 + .16 * fine.r), ln);
      // Schnee: rundum festgetreten, mit Spuren. Die geräumte Fläche ist gefegt und feucht, nur in den Fugen und als dünner Hauch liegt noch etwas
      float white = 0., free = 0., steps = 0.; if (uSnow > .01) { free = uSwept.x > 0. ? smoothstep(.45, -.25, max(abs(p.x) - uSwept.x, abs(p.y) - uSwept.y) + (mid.r - .5) * .9) : 0.; float broom = smoothstep(.5, .74, mid.g * .55 + fine.g * .45) * .3, trod = smoothstep(.42, .7, mid.g * .6 + big.g * .4);
        white = uSnow * mix(.95 - .35 * trod, max(joint * .5, broom) * (1. - ln) * .8, free); col *= 1. - .25 * uSnow * free; steps = max(tracks(p + (big.rg - .5) * 7., .62), tracks(p.yx * vec2(1., -1.) + (big.gb - .5) * 9., .7)) * smoothstep(.3, .55, trod + big.b * .5) * (1. - free) * uSnow * smoothstep(.07, .02, px);
        col = mix(col, vec3(.8, .84, .89) * (.82 + .24 * fine.g + .1 * mid.b) * (1. - .1 * trod) * (1. - .2 * steps), white); totalEmissiveRadiance += cLine * ln * free * uSnow * .1; }
      // Wasser: überall ein Film, in Senken Pfützen, in den Fugen läuft es zusammen
      vec4 low = texture2D(uNoise, p * vec2(.03, .021) + .37); float dip = low.r * .7 + big.g * .2 + mid.r * .1 + (id - .5) * .03, pud = uWet * smoothstep(0., .07, dip - mix(.78, .4, uPuddle)), film = uWet * (.8 + .2 * smoothstep(.3, .6, mid.g)) ;
      col *= 1. - .56 * film * (1. - .6 * ln); col = mix(col, col * .62, pud); rough = mix(.88, .34 + .2 * fine.g, film); rough = mix(rough, .05, pud); rough = mix(rough, mix(.9, .42, free * (1. - white)), uSnow);
      float drops = 0.; if (uWet * uRain > .1 && px < .06) drops = (rings(p, .34, uTime * 1.7) + rings(p + 3.7, .52, uTime * 1.35) + rings(p * 1.02 + 8.1, .8, uTime)) * smoothstep(.06, .008, px) * uRain;
      bump = ((fine.r * .002 + grain.r * .0012 + id * .002) * nearF - joint * .006) * (1. - pud) + white * (1. - free) * (fine.g * .02 + mid.g * .05) * nearF + drops * .0022 * (.25 + .75 * pud);
      float icy = uSnow * free * (1. - white) * .3, up = 1. - normalize(cameraPosition - vWPos).y, fr = (.05 + 1.15 * pow(up, 3.)) * mix(.8 * max(film, icy) * (1. - ln * .4), 1., pud);
      vec3 shake = vec3(mid.r - .5, 0., big.g - .5) * .05 + vec3(drops, 0., drops) * .035; totalEmissiveRadiance += mirrored(vWPos + shake, mix(.05 + .05 * fine.g, .004, pud)) * fr; totalEmissiveRadiance += vec3(.5, .55, .6) * max(drops, 0.) * pud * .1;`,
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(area[0], area[1]).rotateX(-Math.PI / 2).translate(0, 0, area[2]),
    mat,
  );
  m.receiveShadow = true;
  return mirror.attach(m);
}
