import * as THREE from 'three';
import { surfaceMaterial } from '../core/materials.js';
import { linesGLSL } from '../world/court.js';
import { createMirror, MIRROR_GLSL } from '../world/mirror.js';
import { Batch } from './street/batch.js';

/**
 * Tennisplatz aus Glas, der über dem Wasser schwebt: Glasplatten mit Messingfugen, innen satiniert, außen klar, darunter ein schlankes Stahlgerüst.
 * Oberkante bei y = 0. `halfX`, `halfZ`: halbe Maße, `panel`: Größe der Platten, `depth`: so tief reichen die Stützen ins Wasser.
 *   glass / clear: Farbe innen und außen, trim: Metall von Rand und Fugen, night 0..1: Lichtband unter dem Rand
 * Durch das Glas sieht man, was darunter ist, und bei guter Grafik spiegelt es die Umgebung und die Spieler.
 */
export function createGlassCourt(
  shared,
  {
    halfX = 7.4,
    halfZ = 16.6,
    panel = [2.0575, 1.98],
    depth = 3,
    glass = '#2f9fa6',
    clear = '#9fd8d2',
    line = '#ffffff',
    trim = '#d3a85a',
    steel = '#557f72',
    glow = '#7fe6ff',
    night = 0,
  } = {},
) {
  const group = new THREE.Group(),
    mirror = createMirror(),
    top = new THREE.Mesh(
      new THREE.PlaneGeometry(halfX * 2, halfZ * 2).rotateX(-Math.PI / 2),
      surfaceMaterial(shared, {
        color: glass,
        transparent: true,
        roughness: 0.06,
        key: `glass-court${night}`,
        uniforms: {
          uLine: { value: new THREE.Color(line) },
          uClear: { value: new THREE.Color(clear) },
          uTrim: { value: new THREE.Color(trim) },
          uGlow: { value: new THREE.Color(glow) },
          ...mirror.uniforms,
        },
        pars: `uniform vec3 uLine, uClear, uTrim, uGlow; ${linesGLSL()} ${MIRROR_GLSL}`,
        surface: /* glsl */ `
          vec2 p = vWPos.xz, w = fwidth(p) + .0015, q = p / vec2(${panel.map((v) => v.toFixed(4)).join(', ')}), c = floor(q), b = (abs(fract(q) - .5) - .5) * -vec2(${panel.map((v) => v.toFixed(4)).join(', ')}); float id = fract(sin(dot(c, vec2(12.98, 78.2))) * 43758.5);
          float inside = cov(p.x, 4.115, w.x) * cov(p.y, 11.885, w.y);
          // Dünne Messingfuge, daneben die helle Schnittkante des Glases
          float joint = max(cov(b.x, .014, w.x), cov(b.y, .014, w.y)), edge = max(cov(b.x - .02, .012, w.x), cov(b.y - .02, .012, w.y));
          vec4 n = texture2D(uNoise, p * .21), f = texture2D(uNoise, p * 1.9);
          vec3 V = normalize(cameraPosition - vWPos); float fr = pow(1. - max(V.y, 0.), 4.);
          col = mix(uClear * (.8 + .2 * id), col * (.9 + .16 * id), inside); col *= .94 + .12 * n.r;
          float a = mix(.2, .56, inside) + .04 * (id - .5); a = mix(a, .93, fr * .55); a = min(a + edge * .22, 1.); col = mix(col, vec3(.72, .95, .9), edge * .5);
          rough = mix(.05, .16 + .06 * f.g, inside);
          vec3 R = mirrored(vWPos, mix(.006, .02, inside)) * (.06 + .85 * fr);
          float L = courtLinesWide(p, w, .012); col = mix(col, uLine, L); a = mix(a, 1., L); rough = mix(rough, .4, L);
          col = mix(col, uTrim * .7, joint * (1. - L) * .7); a = mix(a, 1., joint * .5);
          totalEmissiveRadiance += R * (1. - L * .7) / max(a, .2) + ${night.toFixed(2)} * (uLine * L * .5 + uGlow * (edge * .35 + inside * .05));
          diffuseColor.a = a;`,
      }),
    );
  mirror.attach(top);
  top.receiveShadow = true;
  top.renderOrder = 1;

  // Rand aus Glas und Messing, darunter Träger und Stützen
  const b = new Batch(),
    x = halfX,
    z = halfZ;
  for (const s of [-1, 1]) {
    b.box('edge', 0.05, 0.16, z * 2, s * (x + 0.03), -0.09, 0, '#5fc4b8');
    b.box('edge', x * 2 + 0.1, 0.16, 0.05, 0, -0.09, s * (z + 0.03), '#5fc4b8');
    b.box('trim', 0.1, 0.05, z * 2 + 0.2, s * (x + 0.05), 0, 0, trim);
    b.box('trim', x * 2 + 0.2, 0.05, 0.1, 0, 0, s * (z + 0.05), trim);
    b.box('trim', 0.09, 0.05, z * 2 + 0.2, s * (x + 0.05), -0.2, 0, trim);
    b.box('trim', x * 2 + 0.2, 0.05, 0.09, 0, -0.2, s * (z + 0.05), trim);
    if (night) {
      b.box('glow', 0.03, 0.05, z * 2, s * (x + 0.02), -0.25, 0);
      b.box('glow', x * 2, 0.05, 0.03, 0, -0.25, s * (z + 0.02));
    }
  }
  const nx = 2,
    nz = 4;
  for (let i = -nx; i <= nx; i++) {
    const X = (i / nx) * (x - 0.35);
    b.box('steel', 0.07, 0.16, z * 2, X, -0.42, 0, steel);
    for (let k = -nz; k <= nz; k++)
      b.add(
        'steel',
        new THREE.CylinderGeometry(0.07, 0.07, depth, 10),
        X,
        -0.2 - depth / 2,
        (k / nz) * (z - 0.5),
        steel,
      );
  }
  for (let k = -nz; k <= nz; k++) b.box('steel', x * 2, 0.1, 0.06, 0, -0.42, (k / nz) * (z - 0.5), steel);
  group.add(
    top,
    b.build({
      edge: new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.08,
        emissive: glow,
        emissiveIntensity: 0.12 + night,
      }),
      trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.9 }),
      steel: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.6 }),
      glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(glow).multiplyScalar(2.2) }),
    }),
  );
  return group;
}
