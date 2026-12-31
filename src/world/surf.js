import * as THREE from 'three';
import { surfaceMaterial } from '../core/materials.js';

/**
 * Brandung: Wellen laufen auf den Strand zu, brechen und laufen im Sand aus. Liegt als dünne Schicht über `createWater`.
 * shore(x, z): Abstand zur Wasserlinie in Metern, im Wasser positiv. Wo zwei Ufer oder zwei Meere zusammenlaufen, laufen auch die Wellen ineinander.
 * meet: 0..1, wie stark es dort schäumt.
 * lee: 0..1, wie viel ruhiger die Seite 1 ist, weil sie hinter dem Land im Windschatten liegt.
 * floor(x, z): Höhe des Bodens, area: [xMin, xMax, zMin, zMax], side(x, z): 0..1 mischt die Farben `tint[0]` und `tint[1]`.
 */
export function createSurf(
  shared,
  {
    meet = 0,
    lee = 0,
    shore,
    floor,
    side = () => 0,
    area,
    y,
    step = 1,
    height = 0.4,
    tint = ['#2f6f78', '#4a97a0'],
    foam = '#f4f7f5',
  },
) {
  const [x0, x1, z0, z1] = area,
    nx = Math.round((x1 - x0) / step),
    nz = Math.round((z1 - z0) / step),
    pos = [],
    data = [],
    ix = [],
    id = new Int32Array((nx + 1) * (nz + 1)).fill(-1),
    ds = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) ds.push(shore(x0 + i * step, z0 + j * step));
  const use = (i, j) => {
    const k = j * (nx + 1) + i;
    if (id[k] < 0) {
      const x = x0 + i * step,
        z = z0 + j * step;
      id[k] = pos.length / 3;
      pos.push(x, y, z);
      data.push(ds[k], floor(x, z), side(x, z));
    }
    return id[k];
  };
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * (nx + 1) + i,
        lo = Math.min(ds[k], ds[k + 1], ds[k + nx + 1], ds[k + nx + 2]),
        hi = Math.max(ds[k], ds[k + 1], ds[k + nx + 1], ds[k + nx + 2]);
      if (hi < -5 || lo > 46) continue;
      const a = use(i, j),
        b = use(i + 1, j),
        c = use(i, j + 1),
        d = use(i + 1, j + 1);
      ix.push(a, c, b, b, c, d);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  geo.setAttribute('aShore', new THREE.Float32BufferAttribute(data, 3));
  geo.setIndex(ix);
  const c = (v) => ({ value: new THREE.Color(v) });
  // Welle an Abstand d: x = Kamm 0..1, y = Zeit seit dem Kamm 0..1, z = wie weit sie schon bricht
  const WAVE = /* glsl */ `
    vec3 wave(float d, vec2 p, vec2 n){ float q = (d * .105 + n.x * .9 + uTime * .17 + sin(p.y * .02 + uTime * .05) * .3); float f = fract(q); float crest = smoothstep(.0, .12, f) * smoothstep(.62, .12, f); return vec3(crest, f, smoothstep(26., 12., d + n.y * 9.)); }
    float swash(float d, vec2 n){ return d + 1.3 + 1.5 * sin(uTime * .55 + n.x * 9.) + (n.y - .5) * 2.2; }`;
  const mat = surfaceMaterial(shared, {
    transparent: true,
    depthWrite: false,
    roughness: 0.12,
    key: 'surf',
    uniforms: { uMeet: { value: meet }, uLee: { value: lee }, cA: c(tint[0]), cB: c(tint[1]), cFoam: c(foam) },
    vertexPars: `attribute vec3 aShore; uniform float uLee; varying vec3 vS; uniform sampler2D uNoise; ${WAVE}`,
    vertex: /* glsl */ `vS = aShore; { vec2 n = texture2D(uNoise, position.xz * .009).rg; vec3 w = wave(aShore.x, position.xz, n); transformed.y += .03 + w.x * ${height.toFixed(2)} * (1. - .55 * uLee * aShore.z) * smoothstep(36., 11., aShore.x) * smoothstep(-.5, 4., aShore.x); transformed.y = max(transformed.y, aShore.y + .025); }`,
    pars: `uniform vec3 cA, cB, cFoam; uniform float uMeet, uLee; varying vec3 vS; ${WAVE}`,
    surface: /* glsl */ `
      vec2 p = vWPos.xz; float d = vS.x; vec2 n = texture2D(uNoise, p * .009).rg; vec3 w = wave(d, p, n); float near = smoothstep(36., 11., d) * smoothstep(-.5, 4., d);
      vec4 a = texture2D(uNoise, p * .11 + vec2(uTime * .012, 0.)), b = texture2D(uNoise, p * .42 - vec2(0., uTime * .02));
      col = mix(cA, cB, vS.z); col = mix(col, col * 1.25 + vec3(.10, .10, .06), smoothstep(14., 1., d)); col += w.x * near * vec3(.04, .10, .09);
      float lace = smoothstep(.5, .72, a.a * .55 + b.a * .5), solid = smoothstep(.35, .6, b.r * .6 + a.g * .5);
      float white = w.z * (1. - .5 * uLee * vS.z) * near * (smoothstep(.05, .13, w.y) * smoothstep(.34, .13, w.y) * (.6 + .7 * solid) + smoothstep(.12, .2, w.y) * smoothstep(1., .25, w.y) * lace * 1.1);
      float edge = swash(d, n); white = max(white, smoothstep(.0, .12, edge) * smoothstep(1.1, .15, edge) * (.35 + .65 * solid)); white = max(white, smoothstep(5., .5, d) * lace * .5 * step(0., edge));
      // wo sich die Wellen kreuzen, wird es weiß
      float meet = smoothstep(9.5 + n.x * 5., 6.5, d) * smoothstep(${(y - 0.15).toFixed(2)}, ${(y - 0.4).toFixed(2)}, vS.y) * uMeet * smoothstep(-175., -110., p.y); vec2 mp = p * .19 + vec2(sin(p.y * .5 + uTime) * .05, uTime * .05); float boil = smoothstep(.42, .66, texture2D(uNoise, mp).g * .6 + texture2D(uNoise, mp * 2.7 - uTime * .06).r * .45); white = max(white, meet * (.18 + .95 * boil));
      white = clamp(white, 0., 1.); col = mix(col, cFoam * (.8 + .25 * b.b), white); rough = mix(.1, .9, white);
      diffuseColor.a = max(white * .96, smoothstep(44., 14., d) * mix(.62, .78, smoothstep(.0, 7., d)) * smoothstep(-.02, .1, edge)); bump = (w.x * .3 * near + (a.r + b.g * .3) * .12) * smoothstep(120., 20., length(vViewPosition));`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}
