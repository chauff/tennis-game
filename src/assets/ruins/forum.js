import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { rng } from '../../core/noise.js';
import { worn } from './walls.js';

/**
 * Gelände vor einem antiken Bau: links festgetretene Erde, rechts Rasen, quer dahinter eine Straße.
 * `edge`: Abstand der beiden Flächen von der Mitte, `road`: [Anfang, Ende] der Straße in z.
 */
export function createForumGround(
  shared,
  { size = [620, 460], z = -170, edge = 9, road = [-104, -84], dirt = '#a8794c', grass = '#5f7f24', paved = '#8d8478' },
) {
  const c = (v) => ({ value: new THREE.Color(v) }),
    m = new THREE.Mesh(
      new THREE.PlaneGeometry(...size).rotateX(-Math.PI / 2),
      surfaceMaterial(shared, {
        roughness: 1,
        key: 'forum',
        uniforms: {
          cDirt: c(dirt),
          cGrass: c(grass),
          cPaved: c(paved),
          uEdge: { value: edge },
          uRoad: { value: new THREE.Vector2(...road) },
        },
        pars: 'uniform vec3 cDirt, cGrass, cPaved; uniform float uEdge; uniform vec2 uRoad;',
        surface: /* glsl */ `
      vec2 p = vWPos.xz; float ww = max(fwidth(p.x), fwidth(p.y)), nearF = smoothstep(.12, .015, ww);
      vec4 big = texture2D(uNoise, p * .013), mid = texture2D(uNoise, p * .09), fine = texture2D(uNoise, p * .7), grit = texture2D(uNoise, p * 4.7), blade = texture2D(uNoise, p * vec2(9., 5.));
      // Erde: hell getretene Spuren, dunklere feuchte Flecken, Kiesel
      vec3 d = cDirt * (.7 + .34 * mid.r + .3 * fine.g); d = mix(d, cDirt * vec3(1.25, 1.2, 1.1), smoothstep(.5, .75, big.g * .5 + mid.b * .5) * .5); d = mix(d, vec3(.5, .45, .38) * (.6 + .8 * grit.g), step(.66, grit.r) * nearF * .3); d *= .88 + .2 * grit.b;
      // Dazwischen Inseln aus vertrocknetem Gras
      d = mix(d, vec3(.36, .33, .12) * (.55 + .7 * fine.r + .3 * blade.g), smoothstep(.5, .64, mid.r * .5 + big.b * .3 + fine.b * .2) * .7);
      // Rasen: kurz und unregelmäßig, vom Sommer angetrocknet, mit Trampelpfaden und kahlen Stellen
      vec3 g = cGrass * (.5 + .6 * mid.r + .5 * fine.r); g = mix(g, vec3(.42, .33, .13) * (.6 + .7 * fine.g), smoothstep(.4, .68, mid.g * .55 + big.b * .45) * .75); g = mix(g, cGrass * vec3(.55, .75, .5), smoothstep(.52, .7, big.r * .5 + mid.b * .5) * .6); g *= mix(1., .4 + .62 * blade.r + .62 * blade.g, nearF);
      float trail = smoothstep(1.1, .2, abs(p.x - 19. - .22 * (p.y + 30.) + 7. * (big.g - .5)) + (fine.r - .5) * 1.2), bare = max(smoothstep(.56, .66, mid.b * .55 + fine.b * .3 + big.r * .15), trail); g = mix(g, d * .82, bare * .85);
      float right = step(0., p.x); col = mix(d, g, right);
      // Die Straße vor dem Bau: ausgefranste Ränder und Staub, sonst liegt sie als Lineal im Bild. Dahinter wechseln Pflaster, Erde und Gras
      float fray = (big.r - .5) * 9. + (mid.g - .5) * 5., road = smoothstep(-.6, 1.6, p.y - uRoad.x + fray) * smoothstep(-.6, 1.6, uRoad.y - p.y + fray), far = step(p.y, uRoad.x);
      vec3 a = cPaved * (.72 + .3 * mid.r + .2 * fine.g); col = mix(col, a * .72, road * (.55 + .3 * big.b));
      float lawn = smoothstep(.44, .56, big.g * .6 + mid.r * .4 + .02 * abs(p.x - 27.) / 10. - .04), square = smoothstep(120., 90., length(p - vec2(27., -247.))); col = mix(col, mix(mix(d * .95, g * .8, lawn), a * .8, square), far * (1. - road));
      col = mix(col, vec3(.8, .83, .88), uSnow * smoothstep(.36, .6, mid.r * .5 + fine.g * .5) * .88); col = mix(col, vec3(dot(col, vec3(.4))), uWet * .3) * (1. - uWet * .45); rough = 1. - uWet * .45 * (1. - right * .9) * (1. - road) - road * .2 * uWet; col *= 1. - uWet * (.35 * right * (1. - road) + .5 * road);
      bump = (grit.r * .012 * (1. - right) + (blade.r + blade.g) * .012 * right + fine.r * .02) * nearF;`,
      }),
    );
  m.receiveShadow = true;
  m.position.set(0, -0.03, z);
  return m;
}

/** Reihe behauener Randsteine von [x, z] nach [x, z]. */
export function kerbLine(b, [x0, z0], [x1, z1], { long = 1.5, w = 0.42, h = 0.26, tones, seed = 1 } = {}) {
  const r = rng(seed),
    len = Math.hypot(x1 - x0, z1 - z0),
    n = Math.max(1, Math.round(len / long)),
    ry = Math.atan2(-(z1 - z0), x1 - x0);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    b.add(
      'kerb',
      worn(len / n - 0.03, h + r() * 0.05, w, r, 0.05),
      x0 + (x1 - x0) * t,
      h / 2 - 0.05 - r() * 0.04,
      z0 + (z1 - z0) * t,
      tones[(r() * tones.length) | 0],
      { ry: ry + (r() - 0.5) * 0.03 },
    );
  }
}

/** Niedriger Zaun: dünne Eisenpfosten, dazwischen hängt ein Seil durch. `points`: Pfosten [x, z]. */
export function createRopeFence(points, { h = 0.95, sag = 0.2, color = '#2c2723' } = {}) {
  const g = new THREE.Group(),
    mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.4 }),
    posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.028, h, 7), mat, points.length),
    rope = [];
  points.forEach(([x, z], i) => {
    posts.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, h / 2, z));
    if (!i) return;
    const [u, v] = points[i - 1];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      rope.push(new THREE.Vector3(u + (x - u) * t, h - 0.06 - sag * 4 * t * (1 - t), v + (z - v) * t));
    }
  });
  posts.castShadow = true;
  posts.frustumCulled = false;
  const line = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rope, false, 'catmullrom', 0), rope.length * 2, 0.016, 5),
    mat,
  );
  line.castShadow = true;
  g.add(posts, line);
  return g;
}
