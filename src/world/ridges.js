import * as THREE from 'three';
import { surfaceMaterial } from '../core/materials.js';
import { fbm, lerp, ridged } from '../core/noise.js';

/**
 * Bergketten am Horizont, hintereinander gestaffelt und nach hinten blauer. Billiger als `createMassif`, dafür ohne Einzelheiten.
 * `layers`: { z, width, base, height, rough, color, seed, snow, dip }: `height`: Kammhöhe, `rough`: 0 sanft bis 1 schroff,
 *   `snow`: Höhe der Schneegrenze, `dip`: so weit sinkt der Kamm in der Mitte (0..1), `haze`: 0..1 wie viel Luft davor liegt.
 */
export function createRidges(shared, a, layers) {
  const g = new THREE.Group();
  for (const {
    z,
    width = -z * 3,
    base = -40,
    height,
    rough = 0.5,
    color,
    seed = 1,
    snow = 1e6,
    dip = 0,
    haze = 0.5,
    trees = 0,
  } of layers) {
    const nx = 260,
      ny = 22,
      pos = [],
      ix = [];
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const u = i / nx - 0.5,
          x = u * width,
          s = (x / height) * 0.42 + seed * 13.7,
          soft = 0.55 + 0.75 * (fbm(s, seed * 3.1, 4, 256, seed) - 0.28),
          crag = ridged(s * 1.2, seed * 2.2, 5, seed + 5),
          top = height * lerp(soft, 0.3 + crag * 0.95, rough) * (1 - dip * Math.exp(-((u * 5) ** 2))),
          t = j / ny,
          spur = (ridged(s * 2.1 + t * 0.3, t * 1.6 + seed, 4, seed + 9) - 0.5) * height * 0.34 * Math.sin(t * Math.PI);
        pos.push(x, base + (top - base) * t ** 0.8 + spur * 0.5, z - t * height * 1.5 + spur);
      }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; ix.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); } // prettier-ignore
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(ix);
    geo.computeVertexNormals();
    const mat = surfaceMaterial(shared, {
        color,
        roughness: 1,
        fog: false,
        key: `ridge${trees}`,
        uniforms: {
          uAir: { value: a.horizon.clone() },
          uHaze: { value: haze },
          uLow: { value: new THREE.Vector3(base, height, snow) },
        },
        pars: 'uniform vec3 uAir, uLow; uniform float uHaze;',
        surface: /* glsl */ `float big = 1. / uLow.y; vec4 n = texture2D(uNoise, vWPos.xy * big * .9), f = texture2D(uNoise, vWPos.xy * big * 5.);
          col *= .6 + .5 * n.r + .35 * f.g; ${trees ? 'col = mix(col, vec3(.42, .22, .05), smoothstep(.45, .6, n.g + .2 * (f.r - .5)) * .6); col *= .55 + .9 * texture2D(uNoise, vWPos.xy * big * 19.).r;' : ''}
          col = mix(col, vec3(.86, .9, .96), smoothstep(-.08, .12, (vWPos.y - uLow.z) * big + (f.r - .5) * .5) * smoothstep(.1, .5, vWNor.y + .25));`,
      }),
      compile = mat.onBeforeCompile;
    mat.onBeforeCompile = (s) => {
      compile(s);
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight = mix(outgoingLight, uAir, clamp(uHaze + (1. - uHaze) * smoothstep(.5, .0, (vWPos.y - uLow.x) / uLow.y), 0., 1.));\n#include <opaque_fragment>',
      );
    };
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    g.add(m);
  }
  return g;
}
