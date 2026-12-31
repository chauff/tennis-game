import * as THREE from 'three';
import { surfaceMaterial } from '../core/materials.js';
import { LINES_GLSL } from '../world/court.js';

/** Gemähter Rasenplatz mit Mähstreifen und abgespielten Grundlinien. `frost` 0..1: Reif und hereingewehter Schnee am Rand, bei 0 geht der Rasen dort in hohes Gras der Farbe `wild` über. `laid`: { value } 0..1, wie viel Schnee liegen geblieben ist, darf wachsen. */
export function createLawnCourt(
  shared,
  {
    halfX = 6.6,
    halfZ = 16.2,
    grass = '#3f7a2e',
    light = '#5c9a3c',
    worn = '#8a8248',
    line = '#f7f6ee',
    wild = '#40642a',
    frost = 0,
    laid = { value: 0 },
  } = {},
) {
  const c = (v) => ({ value: new THREE.Color(v) }),
    m = new THREE.Mesh(
      new THREE.PlaneGeometry(halfX * 2 + 1.6, halfZ * 2 + 1.6).rotateX(-Math.PI / 2),
      surfaceMaterial(shared, {
        color: grass,
        roughness: 0.95,
        key: 'lawn',
        uniforms: {
          cLight: c(light),
          cWorn: c(worn),
          cLine: c(line),
          cWild: c(wild),
          uFrost: { value: frost },
          uLaid: laid,
          uHalf: { value: new THREE.Vector2(halfX, halfZ) },
        },
        pars: `uniform vec3 cLight, cWorn, cLine, cWild; uniform float uFrost, uLaid; uniform vec2 uHalf; ${LINES_GLSL}`,
        surface: /* glsl */ `
      vec2 p = vWPos.xz, w = fwidth(p) + .002; float nearF = smoothstep(.1, .015, max(w.x, w.y));
      vec4 n = texture2D(uNoise, p * .06), f = texture2D(uNoise, p * .8), g = texture2D(uNoise, p * vec2(5.5, 3.1)), h = texture2D(uNoise, p * vec2(11., 4.3) + .3);
      // Mähstreifen: der Halm liegt abwechselnd zur Kamera hin und von ihr weg
      float s = fract(p.x / 2.743 + .25), stripe = smoothstep(.0, .02, s) * smoothstep(.52, .5, s);
      col = mix(col, cLight, stripe * .62 + .2 * (n.r - .3) + .14 * (f.g - .5));
      col *= mix(1., .62 + .42 * g.r + .38 * h.g, nearF * .9) * (.9 + .25 * f.b);
      float base = smoothstep(1.5, .1, abs(abs(p.y) - 12.1)) * smoothstep(3.6, 1.2, abs(p.x)); col = mix(col, cWorn * (.7 + .5 * g.g), smoothstep(.36, .75, base * .75 + (f.r - .5) * .5 + (n.g - .5) * .3) * .75);
      float L = courtLines(p, w); col = mix(col, cLine * (.88 + .16 * g.r), L * (.95 - .22 * smoothstep(.55, .75, f.r)));
      // Ohne Schnee franst der gemähte Rasen aus und geht in die Wiese über
      float edge = min(uHalf.x - abs(p.x), uHalf.y - abs(p.y)), uncut = (1. - uFrost) * smoothstep(.62, .3, edge + (f.r - .5) * 1.7 + (n.g - .5) * 1.2);
      col = mix(col, cWild * (.5 + .55 * g.r + .5 * h.g) * (.8 + .4 * f.b), uncut * .92);
      // Reif auf den Halmspitzen, am Rand hereingewehter Schnee
      float rime = smoothstep(.5, .72, h.r * .5 + f.g * .4 + n.b * .25) * .12, drift = smoothstep(1.15, .05, edge + (f.r - .5) * 1.3 + (n.g - .5) * .8);
      float white = clamp(max(rime, drift), 0., 1.) * uFrost * (1. - L * .5); col = mix(col, vec3(.72, .79, .88), white * .92);
      // liegen gebliebener Schnee: erst Flecken zwischen den Halmen, dann eine dünne Decke. Neben den Linien bleibt ein grüner Saum, damit man sie erkennt
      float seam = courtLinesWide(p, vec2(.16), .07 + .12 * (f.r - .4)), pile = f.g * .3 + n.r * .34 + n.g * .16 + h.r * .13 + f.b * .12, lay = uLaid <= 0. ? 0. : smoothstep(.0, .09, pile - mix(.8, .3, uLaid) - seam * .3) * (1. - L);
      col = mix(col, vec3(.7, .77, .87) * (.86 + .22 * g.g), lay * (.84 + .1 * f.r)); 
      col = mix(col, vec3(.78, .83, .9), uSnow * (1. - uFrost) * smoothstep(.36, .6, n.r) * .85); col *= 1. - uWet * .3;
      rough = .95 - uWet * .35; bump = (g.r * .006 + h.g * .004) * nearF * (1. - L * .4) + drift * uFrost * f.r * .02 + lay * (.012 + f.r * .01);`,
      }),
    );
  m.receiveShadow = true;
  m.position.y = 0.002;
  return m;
}
