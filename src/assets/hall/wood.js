import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { LINES_GLSL } from '../../world/court.js';
import { createMirror, MIRROR_GLSL } from '../../world/mirror.js';

const M = { vertexColors: true, vertexPars: 'varying vec2 vM;', vertex: 'vM = uv;', pars: 'varying vec2 vM;' };

/**
 * Materialien für Konzertsäle: `panel` furnierte Wandtafeln, `ceiling` Deckentafeln, `edge` helle Kanten, `pipe` Orgelpfeifen, `dark` Schatten.
 * `glow` 0..1: wie stark die Saalbeleuchtung das Holz von selbst zum Leuchten bringt; `warm(z)` steht im Shader als `lamp`: hinten an der Bühne am hellsten.
 */
export function hallMaterials(shared, { glow = 1, stage = -16, band = [-23, 4] } = {}) {
  const grain = (
    w,
    h,
  ) => /* glsl */ `vec2 q = vM / vec2(${w.toFixed(2)}, ${h.toFixed(2)}), bf = fract(q); float k = fract(sin(dot(floor(q), vec2(12.98, 78.2))) * 43758.5), px = max(fwidth(vM.x), fwidth(vM.y)) + .001, near = smoothstep(.08, .015, px);
    vec4 n = texture2D(uNoise, vec2(vM.x * 1.7 + k * 5., vM.y * .11 + k * 3.)), f = texture2D(uNoise, vec2(vM.x * 9., vM.y * .4)); vec2 e = min(bf, 1. - bf) * vec2(${w.toFixed(2)}, ${h.toFixed(2)}); float joint = 1. - smoothstep(.008, .02 + px, min(e.x, e.y));
    col *= .74 + .2 * k + .34 * (n.r - .3) + .16 * (f.g - .5) * near; col *= 1. - joint * .6; bump = (-joint * .012 + n.g * .001) * near; rough = .42 + .2 * n.b;`;
  const lamp = (gain) =>
    `float lampv = ${gain.toFixed(2)} * exp(-pow((vWPos.z - ${stage.toFixed(1)}) / 34., 2.)); totalEmissiveRadiance += col * vec3(1., .79, .5) * lampv * ${glow.toFixed(2)};`;
  return {
    panel: surfaceMaterial(shared, {
      ...M,
      roughness: 0.45,
      key: 'hall-panel',
      surface: `${grain(1.25, 2.6)} ${lamp(0.62)} float up = .55 + .45 * sin(vWPos.y * 1.1 + 1.); totalEmissiveRadiance *= up;`,
    }),
    ceiling: surfaceMaterial(shared, {
      ...M,
      side: THREE.DoubleSide,
      roughness: 0.5,
      key: 'hall-ceiling',
      uniforms: { uBand: { value: new THREE.Vector2(...band) } },
      pars: `${M.pars} uniform vec2 uBand;`,
      surface: `${grain(4.6, 4)} ${lamp(0.62)} totalEmissiveRadiance *= .55 + .75 * smoothstep(.55, .0, abs(fract((vWPos.z - uBand.x) / uBand.y) - .16)); totalEmissiveRadiance += col * vec3(.8, .34, .16) * .05 * ${glow.toFixed(2)};`,
    }),
    edge: surfaceMaterial(shared, {
      ...M,
      roughness: 0.4,
      key: 'hall-edge',
      surface: `vec4 n = texture2D(uNoise, vec2(vM.x * .3, vM.y * 2.)); col *= .8 + .4 * n.r; ${lamp(0.5)}`,
    }),
    lacquer: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.1 }),
    cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    pipe: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.28,
      metalness: 0.75,
      emissive: '#5a3a14',
      emissiveIntensity: 0.35 * glow,
    }),
    dark: new THREE.MeshBasicMaterial({ color: '#140a06' }),
  };
}

/** Lackierter Bühnenboden aus schmalen Holzdielen mit aufgeklebtem Tennisplatz. Spiegelt den Saal, `gloss`: wie stark. */
export function createStageFloor(
  shared,
  { x = 9.6, z = [-17, 15.6], wood = '#d9b27a', line = '#7c1420', gloss = 1 } = {},
) {
  const mirror = createMirror(),
    m = new THREE.Mesh(
      new THREE.PlaneGeometry(x * 2, z[1] - z[0]).rotateX(-Math.PI / 2),
      surfaceMaterial(shared, {
        color: wood,
        roughness: 0.35,
        key: `stage-floor-${gloss}`,
        uniforms: { uLine: { value: new THREE.Color(line) }, ...mirror.uniforms },
        pars: `uniform vec3 uLine; ${LINES_GLSL} ${MIRROR_GLSL}`,
        surface: /* glsl */ `
      vec2 p = vWPos.xz, w = fwidth(p) + .002; float row = floor(p.x / .12); vec2 q = vec2(p.x / .12, p.y / 2.1 + fract(row * .618)), bf = fract(q); float k = fract(sin(dot(vec2(row, floor(q.y)), vec2(12.98, 78.2))) * 43758.5), near = smoothstep(.06, .01, w.x);
      vec4 n = texture2D(uNoise, vec2(p.x * 2.6 + k * 7., p.y * .16 + k * 3.)), f = texture2D(uNoise, p * .11), g = texture2D(uNoise, vec2(p.x * 11., p.y * .7)); vec2 e = min(bf, 1. - bf) * vec2(.12, 2.1); float joint = (1. - smoothstep(.001, .004 + w.x, e.x)) + (1. - smoothstep(.001, .004 + w.y, e.y));
      col *= mix(.97, .86 + .22 * k, .15 + .85 * near) + .22 * (n.r - .4) + .12 * (g.g - .5) * near; col = mix(col, col * vec3(1.05, .93, .8), f.r * .5); col *= 1. - min(joint, 1.) * .4 * near;
      float L = courtLinesWide(p, w, .018); col = mix(col, uLine * (.9 + .2 * g.r), L * .96); rough = mix(.34 + .07 * f.g + .08 * n.b, .5, L); bump = -min(joint, 1.) * .0015 * near;
      float fr = ${gloss.toFixed(2)} * (.16 + 1.5 * pow(1. - normalize(cameraPosition - vWPos).y, 2.6)); totalEmissiveRadiance += mirrored(vWPos + vec3(k - .5, 0., 0.) * .05, .012 + .012 * f.g) * fr * (1. - L * .7) * (.85 + .3 * f.g);`,
      }),
    );
  mirror.attach(m);
  m.receiveShadow = true;
  m.position.z = (z[0] + z[1]) / 2;
  return m;
}
