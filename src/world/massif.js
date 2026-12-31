import * as THREE from 'three';
import { surfaceMaterial } from '../core/materials.js';
import { quality } from '../core/quality.js';
import { erode } from '../core/erode.js';
import { clamp, fbm, lerp, ridged, smoothstep } from '../core/noise.js';

const skylineTop = (s) => Math.max(...s.map((p) => p[1]));

/** Weiche Linie durch Punkte [x, y] mit aufsteigendem x. */
const outline = (keys) => (x) => {
  let i = 0;
  while (i < keys.length - 2 && x > keys[i + 1][0]) i++;
  const [a, b] = [keys[i], keys[i + 1]];
  return lerp(a[1], b[1], smoothstep(a[0], b[0], x));
};

/**
 * Felsiges Hochgebirge in der Ferne, verschneit, steile Wände bleiben Fels. Die Form gräbt fließendes Wasser hinein (`core/erode.js`).
 * `meadow`: { color, forest, line } für den Sommer: unten Almwiesen und Wald bis zur Höhe `line`, Schnee nur noch in Rinnen und auf dem Grat.
 * `skyline`: Umriss des Grats als Punkte [x, Höhe] in Metern, `z`: Lage des Grats, `depth`: wie weit der Fuß nach vorn reicht, `base`: Höhe des Fußes.
 * `strata`: 0..1, wie deutlich sich der Fels in waagrechte Bänke stuft.
 * `haze`: { color, low, all } Dunst, der unten im Tal am dichtesten steht (0..1).
 */
export function createMassif(
  shared,
  { skyline, z, depth = 1100, base = 0, rock = '#7d7f88', snow = '#e9eff8', meadow = null, haze = {}, strata = 0.55, nx = 760, nz = 230 }, // prettier-ignore
) {
  nx = Math.round(nx * quality.grid);
  nz = Math.round(nz * quality.grid);
  const top = outline(skyline),
    x0 = skyline[0][0],
    x1 = skyline.at(-1)[0],
    cell = (x1 - x0) / nx,
    wide = nx + 1,
    field = new Float32Array(wide * (nz + 1)),
    pos = [],
    ix = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const t = j / nz,
        x = lerp(x0, x1, i / nx),
        Z = t * depth,
        // Pfeiler laufen schräg vom Grat herunter, zwischen ihnen liegen Kare
        warp = fbm(x * 0.0011, Z * 0.0013, 3, 256, 4) * 420,
        spur = ridged((x + warp + Z * 0.35) * 0.00165, (Z + warp) * 0.0011, 5, 5),
        crest = ridged(x * 0.0043, 3.3, 5, 8) - 0.62,
        H = top(x) * (1 + 0.2 * crest),
        fall = 0.72 * (1 - t) ** 1.7 + 0.28 * (1 - t) ** 0.8,
        cut = smoothstep(0, 0.3, t) * (1 - 0.55 * t);
      field[j * wide + i] =
        (H * fall * (1 + (spur - 0.55) * 1.15 * cut) + fbm(x * 0.006, Z * 0.006, 5, 256, 21) * 70 * (0.25 + cut)) /
        cell;
    }
  erode(field, wide, nz + 1, { seed: 5 });
  // Kalk bricht in Bänken: Wandstufen wechseln mit Absätzen, auf denen Schnee und Schutt liegen bleiben
  const step = 64 / cell;
  for (let k = 0; k < field.length; k++) {
    const x = (k % wide) * cell,
      t = Math.floor(k / wide) / nz,
      drift = 1.6 * fbm(x * 0.0016, t * 2.2, 3, 256, 9) + x * 0.0006,
      q = field[k] / step + drift,
      f = q - Math.floor(q),
      bench = (Math.floor(q) + smoothstep(0.3, 0.8, f) - drift) * step;
    field[k] = lerp(field[k], bench, strata * smoothstep(0, 1.5, field[k] / step) * smoothstep(1, 0.8, t));
  }
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const t = j / nz,
        k = j * wide + i;
      pos.push(lerp(x0, x1, i / nx), base + field[k] * cell * clamp(1 - smoothstep(0.92, 1, t) * 0.4), z + t * depth);
      if (i < nx && j < nz) ix.push(k, k + wide, k + 1, k + wide, k + wide + 1, k + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  return new THREE.Mesh(
    geo,
    surfaceMaterial(shared, {
      color: snow,
      roughness: 1,
      key: `massif${meadow ? '-sommer' : ''}`,
      uniforms: {
        cRock: { value: new THREE.Color(rock) },
        cMeadow: { value: new THREE.Color(meadow?.color) },
        cForest: { value: new THREE.Color(meadow?.forest) },
        uLine: { value: meadow?.line ?? 0 },
        cHaze: { value: new THREE.Color(haze.color ?? '#b9cde2') },
        uHaze: { value: new THREE.Vector4(base, skylineTop(skyline), haze.low ?? 0, haze.all ?? 0) },
      },
      pars: 'uniform vec3 cRock, cMeadow, cForest; uniform float uLine; uniform vec3 cHaze; uniform vec4 uHaze;',
      surface: /* glsl */ `
      vec2 q = vWPos.xz * .0016; vec4 n = texture2D(uNoise, q), f = texture2D(uNoise, vWPos.xz * .0045), g = texture2D(uNoise, vec2(vWPos.x * .0075, vWPos.y * .0026)), l = texture2D(uNoise, vec2(vWPos.x * .0008, vWPos.y * .0062 + n.r * .25));
      // Fels nur, wo es steil ist, in Bändern und Rinnen, dazwischen liegt Schnee
      float steep = 1. - vWNor.y, wall = smoothstep(.27, .5, steep + (f.r - .5) * .22 + (g.g - .5) * .3 + (l.r - .5) * .34);
      // Bänke im Kalk: dunkle Fugen und helle Kanten laufen quer durch jede Wand
      float bed = fract(vWPos.y / 31. + n.r * 1.7 + vWPos.x * .0004), seam = smoothstep(.0, .12, bed) * smoothstep(1., .72, bed);
      vec3 stone = cRock * (.55 + .5 * g.r + .45 * l.g) * (.62 + .5 * seam); stone = mix(stone, stone * vec3(1.16, 1., .82), smoothstep(.45, .65, n.b)); col *= .92 + .12 * n.g; ${
        meadow
          ? // Im Sommer bleibt Schnee nur in schattigen Rinnen weit oben liegen, darunter Fels, Geröll, Matten und Wald
            `float high = smoothstep(uLine * 1.1, uLine * 2.2, vWPos.y), left_ = smoothstep(.62, .78, f.a * .7 + g.g * .5) * high * (1. - wall);
      vec3 scree = cRock * (.92 + .3 * n.g); vec3 low = mix(cMeadow * (.75 + .5 * n.r), cForest * (.6 + .6 * f.r), smoothstep(.42, .56, n.g * .6 + f.g * .5 + .16 - vWPos.y / uLine * .22));
      float green = smoothstep(.12, -.12, vWPos.y / uLine - 1. + (n.r - .5) * .9 + wall * .55); col = mix(mix(mix(scree, stone, wall * .86), low, green), vec3(.86, .9, .95), left_ * .9);`
          : 'col = mix(col, stone, wall * .86);'
      }
      // Rinnen und Risse nur als Schattierung, eine Reliefkarte flimmert auf diese Entfernung
      col *= 1. - .42 * smoothstep(.55, .95, f.a) * (.35 + wall) - .2 * smoothstep(.45, .75, g.g) * wall; rough = 1.;
      float veil = clamp(uHaze.w + uHaze.z * smoothstep(.62, .0, (vWPos.y - uHaze.x) / (uHaze.y - uHaze.x) + (n.g - .5) * .25), 0., 1.); totalEmissiveRadiance += cHaze * veil; col *= 1. - veil;`,
    }),
  );
}
