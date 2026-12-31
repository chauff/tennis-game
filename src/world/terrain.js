import * as THREE from 'three';
import { surfaceMaterial } from '../core/materials.js';
import { quality } from '../core/quality.js';
import { clamp } from '../core/noise.js';

/**
 * Gelände aus einer Höhenfunktion. Das Gitter ist in der Mitte (`cx`, `cz`) feiner als am Rand.
 * `cliffs`: für senkrechte Felswände, Muster ziehen sich dort nicht in die Länge und Grün wächst nur auf den Absätzen.
 * `relief`: wie stark Buckel und Kronen schattieren, weniger bei steilen Hängen im Streiflicht.
 * `material` ersetzt die Wiesen durch einen anderen Belag, zum Beispiel Schnee.
 * `palette` bestimmt die Farben: grass, dry, heather, rock, forest.
 */
export function createTerrain(
  shared,
  {
    height,
    sizeX,
    minZ,
    maxZ,
    cx = 0,
    cz = 0,
    nx = 320,
    nz = 400,
    palette,
    forestLine = 1e9,
    waterY = -1e9,
    cliffs = false,
    relief = cliffs ? 0.3 : 1,
    material = null,
  },
) {
  nx = Math.round(nx * quality.grid);
  nz = Math.round(nz * quality.grid);
  const warp = (t) => Math.sign(t) * (0.1 * Math.abs(t) + 0.9 * Math.abs(t) ** 2.4);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3),
    idx = [];
  const spanMax = Math.max(maxZ - cz, cz - minZ);
  let k = 0;
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = cx + warp((i / nx) * 2 - 1) * sizeX;
      const z = clamp(cz + warp(((j / nz) * (maxZ - minZ) + (minZ - cz)) / spanMax) * spanMax, minZ, maxZ);
      pos[k++] = x;
      pos[k++] = height(x, z);
      pos[k++] = z;
      if (i < nx && j < nz) {
        const a = j * (nx + 1) + i,
          b = a + nx + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  if (material) return new THREE.Mesh(geo, material);
  const c = (v) => ({ value: new THREE.Color(v) }),
    /** Rauschen auf dem Boden, an Felswänden senkrecht aufgetragen, damit es sich nicht in Streifen zieht. */
    rock = (scale) =>
      cliffs
        ? `mix(texture2D(uNoise, q * ${scale}), texture2D(uNoise, vec2(vWPos.z + vWPos.x * .27, vWPos.y) * ${scale}), upright)`
        : `texture2D(uNoise, q * ${scale})`;
  const mat = surfaceMaterial(shared, {
    roughness: 1,
    key: `terrain${cliffs ? '-cliffs' : ''}${relief}`,
    uniforms: {
      cGrass: c(palette.grass),
      cDry: c(palette.dry),
      cHeath: c(palette.heather),
      cRock: c(palette.rock),
      cForest: c(palette.forest),
      uForest: { value: forestLine },
      uWater: { value: waterY },
    },
    pars: 'uniform vec3 cGrass, cDry, cHeath, cRock, cForest; uniform float uForest, uWater;',
    surface: /* glsl */ `
      vec2 q = vWPos.xz${cliffs ? '' : ' + vWPos.y * vec2(.7, .25)'}; float slope = 1. - vWNor.y, upright = smoothstep(.22, .42, slope), far = smoothstep(1800., 250., length(vViewPosition));
      vec4 a = ${rock('.0021')}, b = ${rock('.017')}, c = ${rock('.13')};
      col = mix(cGrass, cDry, smoothstep(.42, .62, a.g * .6 + b.r * .4));
      col = mix(col, cHeath, smoothstep(.47, .6, a.r * .55 + b.g * .45) * smoothstep(20., 110., vWPos.y));
      float woods = smoothstep(.0, .12, a.r * .5 + a.g * .35 + b.r * .25 - .42 - vWPos.y / uForest * .32) * smoothstep(1., 6., vWPos.y - uWater);
      ${cliffs ? 'woods *= smoothstep(.72, .5, slope + (c.g - .5) * .5);' : ''}
      vec4 tr = ${rock('.061')}; float crown = b.b * .3 + c.r * .35 + tr.g * .35;
      col = mix(col, cForest * (.22 + 2.1 * crown * crown) * mix(vec3(1.), vec3(1.25, 1.1, .7), smoothstep(.45, .65, tr.b)), woods);
      col = mix(col, cRock * (.6 + .8 * c.r), smoothstep(.34, .5, slope + (b.g - .5) * .35) * (1. - woods * .8));
      ${cliffs ? 'float wall = smoothstep(.45, .7, slope); vec4 st = texture2D(uNoise, vec2((vWPos.x + vWPos.z) * .011, vWPos.y * .0016)), ly = texture2D(uNoise, vec2((vWPos.x + vWPos.z) * .003, vWPos.y * .03)); col = mix(col, cRock * vec3(.62, .6, .6), smoothstep(.5, .68, st.r) * wall * .8 * (1. - woods)); col = mix(col, cRock * vec3(1.22, 1.12, .95), smoothstep(.52, .66, ly.g) * wall * .7 * (1. - woods)); col *= 1. - .35 * smoothstep(.56, .62, c.b) * wall; vec4 v1 = texture2D(uNoise, vec2((vWPos.x + vWPos.z) * .0042, vWPos.y * .0085 + .3)); float veg = smoothstep(.0, .09, v1.r * .55 + v1.b * .2 + b.g * .3 + c.b * .16 - .62 + (1. - slope) * .12); col = mix(col, mix(cForest, cGrass, c.r * .8) * (.25 + 1. * c.g), veg * .92);' : ''}
      col = mix(cRock * (.45 + .5 * c.g), col, smoothstep(.5, 2.2, vWPos.y - uWater + (c.r - .5) * 1.5));
      // Nahe Wiesen: Halme, trockene Büschel und Flecken, damit das Grün nicht glatt wirkt
      vec4 e = ${rock('.62')}, e2 = texture2D(uNoise, q * vec2(2.3, 1.7)); float lawn = far * (1. - woods) * smoothstep(${cliffs ? '.34, .2' : '.5, .3'}, slope); col *= mix(1., .5 + .62 * e.r + .5 * e2.g, lawn * .85); col = mix(col, col * vec3(1.32, 1.08, .72), smoothstep(.48, .66, e.g * .6 + c.b * .4) * lawn * .8); bump += e.r * .22 * lawn * far;
      col *= .72 + .56 * c.g; col = mix(col, vec3(.78, .82, .87), uSnow * smoothstep(.45, .7, vWNor.y + (c.r - .5) * .3) * (1. - woods * .55));
      rough = 1.; bump = (c.r * .5 + b.r * 1.8 + woods * (crown * 5.)) * far * ${relief.toFixed(2)};`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = false;
  return mesh;
}
