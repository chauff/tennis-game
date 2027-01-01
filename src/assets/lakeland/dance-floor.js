import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { LINES_GLSL } from '../../world/court.js';
import { Batch } from '../street/batch.js';

/**
 * Tanzboden unter freiem Himmel: lange, blank getanzte Kieferndielen, der Platz ist mit Farbe daraufgemalt, an vielen Stellen ist sie durchgetanzt.
 *   half: [x, z] halbe Maße, court, edge: Farben auf und neben dem Spielfeld, wood: Holz, wear 0..1: wie abgenutzt, drop: so hoch liegt er über der Wiese
 */
export function createDanceFloor(
  shared,
  { half: [X, Z], court = '#2f5f8f', edge = '#264d74', wood = '#b98550', lines = '#fbf6ea', wear = 0.5, drop = 0.4 },
) {
  const c = (v) => ({ value: new THREE.Color(v) }),
    group = new THREE.Group(),
    boards = surfaceMaterial(shared, {
      roughness: 0.5,
      key: 'tanzboden',
      uniforms: { cCourt: c(court), cEdge: c(edge), cWood: c(wood), cLine: c(lines), uWear: { value: wear } },
      pars: /* glsl */ `uniform vec3 cCourt, cEdge, cWood, cLine; uniform float uWear; ${LINES_GLSL}
        float h1(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }`,
      surface: /* glsl */ `
        vec2 p = vWPos.xz, w = max(fwidth(p), vec2(.002)); const float B = .145; float lane = floor(p.x / B), id = h1(vec2(lane, 3.)); float along = p.y / 4.2 + id * 7.; vec2 board = vec2(lane, floor(along)); float tone = h1(board);
        float near = smoothstep(.07, .015, w.x), gapX = cov((fract(p.x / B + .5) - .5) * B, .0032, w.x), gapY = cov((fract(along + .5) - .5) * 4.2, .003, w.y);
        vec4 big = texture2D(uNoise, p * .047), mid = texture2D(uNoise, p * .27), grain = texture2D(uNoise, vec2(p.x * 3.4 + tone * 9., p.y * .16 + tone * 5.)), fine = texture2D(uNoise, vec2(p.x * 7., p.y * .9 + tone));
        vec3 wood = cWood * (.66 + .42 * tone + .5 * (grain.r - .3) + .16 * (fine.g - .5)); wood = mix(wood, wood * vec3(1.12, .93, .74), smoothstep(.5, .8, grain.g) * .5);
        vec2 kn = vec2(p.x - (lane + .3 + .4 * h1(board + 5.)) * B, (fract(along) - h1(board + 2.)) * 4.2); wood *= 1. - .55 * near * smoothstep(.028, .012, length(kn * vec2(1., .6))) * step(.45, h1(board + 9.));
        float inside = cov(p.x, 4.145, w.x) * cov(p.y, 11.93, w.y), area = cov(p.x, 6.1, w.x) * cov(p.y, 14.6, w.y);
        vec3 paint = mix(cEdge, cCourt, inside) * (.82 + .2 * big.r + .12 * tone + .16 * (grain.b - .4));
        // Durchgetanzt: hinter den Grundlinien, in der Mitte und längs der Maserung
        float worn = .5 * big.g + .3 * mid.r + .3 * grain.r + .1 * tone; float trod = smoothstep(2.4, .2, length((p - vec2(0., sign(p.y) * 11.8)) * vec2(.5, 1.3))) * .16 + smoothstep(5.2, 6.1, abs(p.x)) * .07;
        float bare = smoothstep(.0, .07, worn + trod - mix(.86, .62, uWear)); bare = max(bare, near * .5 * smoothstep(.012, .0, abs(fract(p.x / B + .5) - .5) * B)); bare = max(bare, 1. - area);
        col = mix(paint, wood, bare); float line = courtLines(p, w); col = mix(col, cLine * (.86 + .16 * fine.r), line * (1. - .7 * smoothstep(.0, .07, worn + trod - .8)));
        float gap = max(gapX, gapY) * mix(.35, .85, near); col *= 1. - gap; float wet = uWet * smoothstep(.2, .7, .5 + big.r * .6 - mid.g * .3); col *= 1. - .4 * wet;
        rough = mix(mix(.55, .42, bare) + .23 * grain.r, .1, wet);
        rough = mix(rough, max(rough, .81 - wet * .22), max(inside, line)); bump = (grain.r * .0012 - gapX * .004 + tone * .0012) * smoothstep(.014, .004, max(w.x, w.y * .4));`,
    }),
    top = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, Z * 2).rotateX(-Math.PI / 2), boards);
  top.receiveShadow = true;
  const b = new Batch();
  for (const s of [-1, 1]) {
    b.box('w', X * 2 + 0.12, 0.2, 0.07, 0, -0.1, s * (Z + 0.03), '#a8783f');
    b.box('w', 0.07, 0.2, Z * 2 + 0.12, s * (X + 0.03), -0.1, 0, '#a8783f');
    for (let z = -Z + 0.4; z <= Z; z += 2.5) b.box('w', 0.24, drop + 0.3, 0.24, s * (X - 0.2), -drop / 2 - 0.25, z, '#6b5a48'); // prettier-ignore
  }
  group.add(top, b.build({ w: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }) }));
  return group;
}

/** Weißes Holzgeländer mit Kreuzen. `lines`: Züge aus [x, z], y = 0 ist der Boden. */
export function createRailing(lines, { tall = 0.95, gap = 1.9, color = '#f1ede2' } = {}) {
  const b = new Batch();
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      const [x0, z0] = line[i - 1],
        [x1, z1] = line[i],
        long = Math.hypot(x1 - x0, z1 - z0),
        n = Math.max(1, Math.round(long / gap)),
        step = long / n,
        at = new THREE.Matrix4().makeRotationY(Math.atan2(-(z1 - z0), x1 - x0)).setPosition(x0, 0, z0);
      b.at = at;
      b.box('w', long, 0.05, 0.11, long / 2, tall, 0, color);
      b.box('w', long, 0.05, 0.05, long / 2, 0.14, 0, color);
      for (let k = 0; k <= n; k++) {
        b.box('w', 0.08, tall, 0.08, k * step, tall / 2, 0, color);
        if (k === n) continue;
        const h = tall - 0.2,
          a = Math.atan2(h, step - 0.1);
        for (const s of [-1, 1]) b.box('w', Math.hypot(h, step - 0.1), 0.04, 0.03, (k + 0.5) * step, 0.14 + h / 2, s * 0.012, color, { rz: s * a }); // prettier-ignore
      }
    }
  return b.build({ w: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }) });
}
