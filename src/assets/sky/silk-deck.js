import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { linesGLSL } from '../../world/court.js';
import { rng } from '../../core/noise.js';
import { wickerTexture } from './balloon.js';

/** Halbe Maße des Decks. */
export const DECK = { x: 6.2, z: 15.4 };
const std = (color, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

/** Ein Sandsack: Ursprung an der Öse oben, hängt nach unten. */
export function sandbagGeometry(r = 0.2, h = 0.52) {
  const at =
    [[0.02, 0], [0.05, 0.01], [0.035, -0.04], [0.06, -0.08], [r * 0.7, -0.15], [r * 0.97, -0.3], [r, -h * 0.75], [r * 0.8, -h - 0.02], [0, -h - 0.04]] // prettier-ignore
      .reverse()
      .map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(at).getPoints(22), 22),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i)),
      k = 1 + 0.045 * Math.sin(a * 7 + p.getY(i) * 9) * Math.min(1, -p.getY(i) * 6);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}
export const burlap = (shared, color = '#b08d57') =>
  surfaceMaterial(shared, {
    color,
    roughness: 0.96,
    key: 'burlap',
    surface:
      'vec4 n = texture2D(uNoise, vWPos.xy * 1.3 + vWPos.z); col *= .72 + .5 * n.r; vec2 w = vec2(vWPos.x + vWPos.z, vWPos.y) * 210.; float px = fwidth(w.y); col *= 1. - .22 * smoothstep(2., .5, px) * (.5 + .5 * sin(w.x) * sin(w.y));',
  });

/**
 * Schwebender Platz: Ballonseide, straff über einen Korb aus Weidengeflecht gespannt, mit eingenähten Linien.
 * `cloth`, `seam`, `lines`: Farben, `posts`: Stellen der Messingstützen, an denen die Seile hängen.
 */
export function createSilkDeck(
  shared,
  {
    cloth = '#14606b',
    other = '#0f4f5c',
    seam = '#d9a84a',
    lines = '#f7f1e1',
    leather = '#6b3a20',
    cane = '#b07c43',
  } = {},
) {
  const g = new THREE.Group(),
    { x: X, z: Z } = DECK,
    put = (geo, m, x = 0, y = 0, z = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
      return o;
    },
    c = (v) => ({ value: new THREE.Color(v) });
  const silk = new THREE.Mesh(
    new THREE.PlaneGeometry(X * 2, Z * 2).rotateX(-Math.PI / 2),
    surfaceMaterial(shared, {
      color: cloth,
      roughness: 0.6,
      key: 'silk-deck',
      uniforms: { cOther: c(other), cSeam: c(seam), cLine: c(lines), cEdge: c(leather) },
      pars: `uniform vec3 cOther, cSeam, cLine, cEdge; ${linesGLSL()}`,
      surface: /* glsl */ `
        vec2 p = vWPos.xz, w = fwidth(p) * .75 + .002; vec4 n = texture2D(uNoise, p * .06), f = texture2D(uNoise, p * vec2(.9, .22)), t = texture2D(uNoise, p * 2.1);
        // Bahnen aus Seide, 1,55 m breit, dazwischen doppelt genähte Kanten
        float W = 1.55, u = p.x / W + .5, lane = floor(u), e = (abs(fract(u) - .5) - .5) * -W, cross = abs(fract(p.y / 5.2 + .5) - .5) * 5.2;
        col = mix(col, cOther, step(.5, fract(lane * .5))); col *= .9 + .16 * n.r + .1 * (f.r - .5);
        float seamBand = smoothstep(.055, .035, e); col *= 1. - seamBand * .22;
        float dash = step(.38, fract(p.y * 22.)), near = smoothstep(.03, .008, w.x);
        col = mix(col, cSeam, (cov(e - .042, .005, w.x) * dash + cov(cross - .03, .005, w.y) * step(.38, fract(p.x * 22.))) * mix(.35, .85, near));
        // Schatten in kleinen Zugfalten an den Nähten
        float pull = sin(p.y * 9. + f.g * 6.) * exp(-e * 6.) * .5 + (f.r - .5); rough = .52 + .2 * t.r;
        float L = courtLines(p, w); vec3 ink = cLine * (.9 + .12 * t.g); col = mix(col, ink, L);
        float out1 = courtLinesWide(p, w, .016) - courtLinesWide(p, w, .008); col = mix(col, cSeam, clamp(out1, 0., 1.) * dash * .6 * near);
        vec2 edge = vec2(${X.toFixed(2)}, ${Z.toFixed(2)}) - abs(p); float rim = min(edge.x, edge.y); col = mix(col, cEdge * (.7 + .5 * t.r), smoothstep(.17, .15, rim)); col = mix(col, cSeam, cov(rim - .2, .006, max(w.x, w.y)) * .8);
        col *= .8 + .2 * smoothstep(.0, .5, rim);
        bump = pull * .0022 * near + L * .004 + seamBand * .003;`,
    }),
  );
  silk.receiveShadow = true;
  g.add(silk);

  // Korbrand: rundes Leder oben, Geflecht außen
  const weave = new THREE.MeshStandardMaterial({ map: wickerTexture(cane), roughness: 0.85 }),
    hide = std(leather, 0.55),
    wall = (len, x, z, turn) => {
      const geo = new THREE.PlaneGeometry(len, 1.5),
        t = geo.attributes.uv;
      for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * len * 1.6, t.getY(i) * 2.4);
      for (const side of [0, Math.PI]) {
        const o = put(geo, weave, x, -0.55, z);
        o.rotation.y = turn + side;
        o.translateZ(0.1);
      }
      const roll = put(new THREE.CapsuleGeometry(0.13, len, 6, 12).rotateZ(Math.PI / 2), hide, x, 0.17, z);
      roll.rotation.y = turn;
    };
  wall(2 * X + 0.2, 0, -Z - 0.1, Math.PI);
  wall(2 * X + 0.2, 0, Z + 0.1, 0);
  wall(2 * Z + 0.2, -X - 0.1, 0, -Math.PI / 2);
  wall(2 * Z + 0.2, X + 0.1, 0, Math.PI / 2);
  // Schnüre um das Leder
  const lash = [],
    m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion();
  for (let i = -Math.floor(Z / 0.55); i <= Z / 0.55; i++)
    for (const s of [-1, 1]) lash.push([s * (X + 0.1), i * 0.55, 0]);
  for (let i = -Math.floor(X / 0.55); i <= X / 0.55; i++) for (const s of [-1, 1]) lash.push([i * 0.55, s * (Z + 0.1), Math.PI / 2]); // prettier-ignore
  const ties = new THREE.InstancedMesh(new THREE.TorusGeometry(0.14, 0.014, 5, 14), std('#e6cf9a', 0.9), lash.length);
  lash.forEach(([x, z, t], i) => ties.setMatrixAt(i, m4.compose(new THREE.Vector3(x, 0.17, z), q.setFromEuler(new THREE.Euler(0, t, 0)), new THREE.Vector3(1, 1, 1)))); // prettier-ignore
  g.add(ties);

  // Sandsäcke außen am Rand
  const r = rng(8),
    bags = new THREE.InstancedMesh(sandbagGeometry(0.21, 0.56), burlap(shared), 44);
  for (let i = 0; i < 44; i++) {
    const s = i % 2 ? 1 : -1,
      z = -14.6 + (i >> 1) * 1.39;
    m4.compose(new THREE.Vector3(s * (X + 0.38), 0.02, z), q.setFromEuler(new THREE.Euler(0, r() * 6, (r() - 0.5) * 0.12)), new THREE.Vector3(1, 1, 1).multiplyScalar(0.85 + r() * 0.35)); // prettier-ignore
    bags.setMatrixAt(i, m4);
  }
  bags.castShadow = true;
  g.add(bags);
  return g;
}
