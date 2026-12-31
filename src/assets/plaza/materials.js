import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';

const M = { vertexColors: true, vertexPars: 'varying vec2 vM;', vertex: 'vM = uv;', pars: 'varying vec2 vM;' };

/**
 * Materialien für andalusische Prachtbauten, `vM` sind Meter auf der Wand.
 * `brick` Ziegel, `clay` Zierteile aus Terrakotta, `marble` weiße Säulen, `tiles` Dachziegel, `azulejo` bemalte Kacheln,
 * `gallery` tiefe Schatten hinter den Bögen. `night` 0..1: warmes Licht von unten an den Mauern und in den Bögen.
 */
export function plazaMaterials(shared, { night = 0 } = {}) {
  // Strahler am Fuß der Mauern: unten hell, nach oben schwächer, auf jedem Gesims ein neuer Schein
  const lit = night
    ? `totalEmissiveRadiance += col * vec3(1., .62, .3) * ${(1.5 * night).toFixed(2)} * (.16 + .84 * exp(-fract(vWPos.y / 13.) * 2.2)) * exp(-max(vWPos.y - 12., 0.) * .02);`
    : '';
  const weather = /* glsl */ `vec4 n = texture2D(uNoise, vM * .045 + vWPos.zx * .011), f = texture2D(uNoise, vM * .33), s = texture2D(uNoise, vec2((vM.x + vWPos.x * .3) * .5, vM.y * .03));
    col *= .86 + .3 * (n.r - .35) + .2 * (f.g - .5); col = mix(col, col * vec3(.6, .52, .47), smoothstep(.52, .8, s.r * .6 + n.g * .42) * .5); col *= 1. - .5 * smoothstep(.1, -.7, vWNor.y); col *= 1. - uWet * .25; rough -= uWet * .3;`;
  return {
    brick: surfaceMaterial(shared, {
      ...M,
      roughness: 0.92,
      key: `plaza-brick${night}`,
      surface: /* glsl */ `
        float w = max(fwidth(vM.x), fwidth(vM.y)) + .001, near = smoothstep(.07, .02, w), row = floor(vM.y / .075); vec2 q = vec2(vM.x / .27 + fract(row * .5), vM.y / .075), e = min(fract(q), 1. - fract(q)) * vec2(.27, .075); float id = fract(sin(dot(floor(q), vec2(12.98, 78.2))) * 43758.5), j = (1. - smoothstep(.003, .009, min(e.x, e.y))) * near;
        ${weather}
        // Bänder aus hellerem und dunklerem Ziegel geben der Wand auch aus der Ferne Zeichnung
        float band = smoothstep(.42, .5, abs(fract(vM.y / 1.5) - .5)) * smoothstep(.6, .15, w); col *= mix(1., .82 + .36 * id, near); col = mix(col, col * vec3(1.1, 1.02, .9), band * .5); col = mix(col, vec3(.62, .5, .38), j * .5); bump = -j * .004 + band * .01; ${lit}`,
    }),
    clay: surfaceMaterial(shared, {
      ...M,
      roughness: 0.85,
      key: `plaza-clay${night}`,
      surface: `${weather} ${lit}`,
    }),
    marble: surfaceMaterial(shared, {
      vertexColors: true,
      roughness: 0.5,
      key: `plaza-marble${night}`,
      surface: `vec4 n = texture2D(uNoise, vWPos.xy * .4 + vWPos.zz * .3); col *= .86 + .22 * n.r; col *= 1. - .4 * smoothstep(.1, -.7, vWNor.y); ${lit}`,
    }),
    tiles: surfaceMaterial(shared, {
      ...M,
      side: THREE.DoubleSide,
      roughness: 0.8,
      key: 'plaza-tiles',
      surface: /* glsl */ `
        // Mönch und Nonne: senkrechte Rippen, dazwischen Reihen, einzelne Ziegel heller oder dunkler
        float px = fwidth(vM.x) + .001, k = floor(vM.x / .34), rib = sin(vM.x / .34 * 6.2832), nearR = smoothstep(.3, .08, px); float id = fract(sin(dot(floor(vec2(vM.x / .34, vM.y / .45 + k * .3)), vec2(12.98, 78.2))) * 43758.5); vec4 n = texture2D(uNoise, vM * .06), s = texture2D(uNoise, vec2(vM.x * .5, vM.y * .05));
        // Grobe Bahnen, die man auch aus der Ferne noch sieht
        float lane = smoothstep(.36, .5, abs(fract(vM.x / 1.7) - .5)) * smoothstep(1.2, .3, px);
        col *= .72 + .5 * n.r + .3 * (id - .5) * smoothstep(.5, .1, px); col = mix(col, col * vec3(.62, .58, .52), smoothstep(.5, .75, s.r * .6 + n.g * .4) * .6); col *= 1. + .32 * rib * nearR - lane * .22; col *= 1. - uWet * .3; rough = .8 - uWet * .35; bump = rib * .03 * nearR;`,
    }),
    azulejo: surfaceMaterial(shared, {
      ...M,
      roughness: 0.5,
      key: 'plaza-azulejo',
      surface: /* glsl */ `
        // Kacheln von 45 cm mit Stern und Ranke in Blau, Gelb und Weiß
        vec2 q = vM / .45, c = fract(q) - .5; float w = max(fwidth(q.x), fwidth(q.y)) + .001, far = smoothstep(.9, .25, w), r = length(c), a = atan(c.y, c.x); float star = smoothstep(.06, -.02, r - .22 - .1 * cos(a * 4.)), rim = smoothstep(.44, .47, max(abs(c.x), abs(c.y))), core = smoothstep(.1, .06, r);
        vec3 t = mix(col, vec3(.82, .78, .66), star); t = mix(t, vec3(.75, .46, .08), core); t = mix(t, vec3(.7, .68, .6), rim); col = mix(mix(col, vec3(.55, .52, .46), .35), t, far);`,
    }),
    gallery: surfaceMaterial(shared, {
      vertexColors: true,
      vertexPars: 'varying vec2 vM;',
      vertex: 'vM = uv;',
      pars: 'varying vec2 vM;',
      roughness: 1,
      key: `plaza-gallery${night}`,
      surface: `col *= .5 + .5 * smoothstep(6., 0., vM.y); ${night ? `totalEmissiveRadiance += vec3(1., .55, .2) * ${(0.42 * night).toFixed(2)} * (.35 + .65 * exp(-abs(vM.y - 1.5) * .7));` : 'totalEmissiveRadiance += col * .12;'}`,
    }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.7 }),
  };
}
