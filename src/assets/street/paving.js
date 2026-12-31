import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { COURT, linesGLSL } from '../../world/court.js';

/**
 * Kopfsteinpflaster mit aufgemaltem Tennisplatz. Hinter `bend.z` biegt das Pflaster mit der Straße ab.
 * wear 0..1: wie abgefahren die Farbe ist, `yellow`: gelbe Doppellinie am Bordstein, `cube`: Größe eines Steins in Metern,
 * `swept`: [halbe Breite, halbe Länge] einer vom Schnee geräumten Fläche,
 * `area`: [Breite, Länge, Mitte in z], wenn das Pflaster nicht bis zum Horizont reichen soll.
 */
export function createCobbles(
  shared,
  {
    size = 190,
    area = [size, size, -30],
    stone = '#77716c',
    line = '#efece2',
    wear = 0.4,
    bend = { z: -16, radius: 45 },
    kerb = 6.3,
    yellow = true,
    cube = [0.235, 0.135],
    swept = null,
  } = {},
) {
  const mat = surfaceMaterial(shared, {
    roughness: 0.7,
    key: `cobbles${COURT.halfWidth}${yellow}${cube}`,
    uniforms: {
      cStone: { value: new THREE.Color(stone) },
      cLine: { value: new THREE.Color(line) },
      uWear: { value: wear },
      uBend: { value: new THREE.Vector2(bend.z, bend.radius) },
      uKerb: { value: kerb },
      uSwept: { value: new THREE.Vector2(...(swept ?? [0, 0])) },
    },
    pars: `uniform vec3 cStone, cLine; uniform float uWear, uKerb; uniform vec2 uBend, uSwept;\n${linesGLSL(COURT.halfWidth)}`,
    surface: /* glsl */ `
      vec2 p = vWPos.xz, w = max(fwidth(p), vec2(.002)), q = p; if (p.y < uBend.x) { vec2 d = vec2(p.x + uBend.y, uBend.x - p.y); q = vec2(length(d) - uBend.y, uBend.x - atan(d.y, d.x) * uBend.y); }
      vec4 big = texture2D(uNoise, p * .045), mid = texture2D(uNoise, p * .27), fine = texture2D(uNoise, p * 1.7);
      vec2 g = q + (mid.rg - .5) * .07; float row = floor(g.y / ${cube[1].toFixed(3)}); vec2 b = vec2(g.x / ${cube[0].toFixed(3)} + fract(row * .5 + .11 * sin(row * 7.)), g.y / ${cube[1].toFixed(3)}), bf = fract(b) - .5; float id = fract(sin(dot(floor(b), vec2(12.98, 78.23))) * 43758.5), id2 = fract(id * 91.7);
      float nearF = smoothstep(.16, .03, w.y); vec2 e = (.5 - abs(bf)) * vec2(${cube[0].toFixed(3)}, ${cube[1].toFixed(3)}); float edge = min(e.x, e.y), joint = 1. - smoothstep(.004, .02 + w.y * .4, edge), dome = smoothstep(0., .05, edge);
      vec3 c = cStone * (.62 + .55 * id) * (.8 + .4 * big.r); c = mix(c, c * vec3(1.16, .98, .82), id2 * .6); c = mix(c, c * vec3(.86, .95, 1.1), step(.8, id2) * .7); c *= .9 + .2 * fine.r; vec3 gap = cStone * .22;
      c = mix(c, gap, joint * mix(.55, .9, nearF)); c *= 1. - .35 * smoothstep(.55, .75, big.g); c *= 1. - .3 * smoothstep(uKerb - .9, uKerb, abs(q.x));
      float flake = mid.r * .45 + fine.g * .3 + big.r * .25 + (id - .5) * .18, keep = (1. - smoothstep(0., .1, flake - mix(.72, .46, uWear)) * .8) * (1. - joint * .6 * nearF);
      float yel = ${yellow ? '1.' : '0.'} * (cov(abs(q.x) - uKerb + .3, .045, w.x) + cov(abs(q.x) - uKerb + .5, .045, w.x)) * (1. - smoothstep(.0, .12, flake - .5) * .85) * (1. - joint * .6); c = mix(c, vec3(.62, .42, .06), clamp(yel, 0., 1.) * .75);
      float ln = max(courtLines(p, w), courtLines(p, w * 1.3)); c = mix(c, cLine * (.82 + .2 * fine.r), ln * keep);
      float damp = smoothstep(.56, .7, texture2D(uNoise, p * .08 + .37).r) * .5, wet = clamp(damp + uWet, 0., 1.); c *= 1. - wet * .4 * (1. - .8 * ln * keep); col = c; rough = mix(.62 + .2 * fine.b - .12 * id, .16, wet * .75); rough = mix(rough, .75, ln * .6); float pud = smoothstep(.56, .66, big.r + mid.r * .12) * uWet; rough = mix(rough, .04, pud);
      // Nasse Kuppen sind kleiner als ein Bildpunkt: Statt einzelner Funken gibt es dann einen breiten, ruhigen Schimmer
      rough = max(rough, (1. - pud) * uWet * mix(.26, .5, smoothstep(.006, .03, w.y)));
      // Geräumte Fläche: Der Schnee ist zur Seite geschoben, nur in den Fugen und als dünner Hauch liegt noch etwas
      float free = uSwept.x > 0. ? smoothstep(.45, -.25, max(abs(p.x) - uSwept.x, abs(p.y) - uSwept.y) + (mid.r - .5) * .9) : 0., left_ = max(joint * .5 * nearF, smoothstep(.5, .74, mid.g * .55 + fine.g * .45) * .4) * (1. - ln) * .8;
      float white = uSnow * mix(uSwept.x > 0. ? .92 : smoothstep(.38, .62, mid.r * .5 + big.g * .5) * .8, left_, free); dome *= 1. - white * (1. - free) * .8; rough = mix(rough, .95, white); col *= 1. - .22 * uSnow * free;
      col = mix(col, vec3(.8, .84, .89) * (.9 + .16 * fine.g), white); totalEmissiveRadiance += cLine * ln * keep * (free * uSnow * .1 + uWet * .07); bump = (dome * .013 + fine.b * .002 + id * .004) * nearF * (1. - pud) * (1. - .45 * uWet);`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(area[0], area[1]).rotateX(-Math.PI / 2), mat);
  m.receiveShadow = true;
  m.position.z = area[2];
  return m;
}
