import { roomAtlas, ROOM_GLSL } from '../interiors.js';
import * as THREE from 'three';
import { rng } from '../../core/noise.js';
import { quality } from '../../core/quality.js';
import { surfaceMaterial } from '../../core/materials.js';

/** Woraus ein Teil ist. Ein einziges Material zeichnet alle, damit tausend Häuser wenig kosten. */
export const PART = { wall: 0, zinc: 1, slate: 2, pot: 3, plaster: 4, frame: 5, glass: 6, iron: 7 };
const P = PART;

/** Sammelt Flächen: Ecken gegen den Uhrzeigersinn, `uv` in Metern, damit Fenster und Falze überall gleich groß sind. */
export class Faces {
  constructor() {
    this.p = [];
    this.u = [];
    this.k = [];
  }
  quad(part, a, b, c, d, ua = [0, 0], ub = [1, 0], uc = [1, 1], ud = [0, 1]) {
    this.p.push(...a, ...b, ...c, ...a, ...c, ...d);
    this.u.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud);
    this.k.push(part, part, part, part, part, part);
  }
  /** Quader um (x, y, z), `skip` lässt Seiten weg (z. B. 'b' für unten). */
  box(part, w, h, d, x, y, z, { skip = 'b', top = part, turn = 0 } = {}) {
    const c = Math.cos(turn),
      s = Math.sin(turn),
      v = (i, j, k) => [x + (i * w * c + k * d * s) / 2, y + (j * h) / 2, z + (-i * w * s + k * d * c) / 2],
      side = (l, i0, k0, i1, k1) => this.quad(part, v(i0, -1, k0), v(i1, -1, k1), v(i1, 1, k1), v(i0, 1, k0), [0, 0], [l, 0], [l, h], [0, h]); // prettier-ignore
    side(w, -1, 1, 1, 1);
    side(d, 1, 1, 1, -1);
    side(w, 1, -1, -1, -1);
    side(d, -1, -1, -1, 1);
    if (!skip.includes('t'))
      this.quad(top, v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), [0, 0], [w, 0], [w, d], [0, d]);
    if (!skip.includes('b')) this.quad(part, v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1));
  }
  /** Kegelstumpf ohne Boden, zum Beispiel ein Schornsteintopf. */
  tube(part, r0, r1, h, x, y, z, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        b = ((i + 1) / n) * Math.PI * 2,
        q = (t, r, Y) => [x + Math.sin(t) * r, y + Y, z + Math.cos(t) * r];
      this.quad(part, q(a, r0, 0), q(b, r0, 0), q(b, r1, h), q(a, r1, h));
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('part', new THREE.Float32BufferAttribute(this.k, 1));
    g.computeVertexNormals();
    return g;
  }
}

/** Reihe von Schornsteintöpfen auf einer Brandmauer, längs z. */
export function chimney(f, x, y, z, long, r, { fine = 1, high = 1.5 } = {}) {
  f.box(P.plaster, 0.62, high, long, x, y + high / 2, z);
  f.box(P.plaster, 0.78, 0.14, long + 0.14, x, y + high + 0.05, z);
  const n = Math.max(2, Math.round(long / 0.46));
  if (!fine) return f.box(P.pot, 0.24, 0.8, long - 0.2, x, y + high + 0.5, z);
  for (let i = 0; i < n; i++) {
    const h = 0.55 + r() * 0.5,
      Z = z + ((i + 0.5) / n - 0.5) * (long - 0.1);
    f.tube(r() < 0.12 ? P.iron : P.pot, 0.16, 0.115, h, x, y + high + 0.1, Z, fine > 1 ? 12 : fine < 1 ? 4 : 6);
  }
}

/** Ein Pariser Haus: Fassaden nach vorn und hinten, Mansarddach mit Gauben, Brandmauern mit Schornsteinen. Traufe bei y = 0. `fine`: 2 nah, 1 mittel, 0 weit weg. */
function house(kind, fine) {
  const near = fine === 2,
    f = new Faces(),
    r = rng(40 + kind * 13),
    w = [13.6, 12, 15.2, 13][kind],
    d = 11.6,
    H = 19.5,
    steep = kind === 2 ? P.zinc : kind === 1 ? P.zinc : P.slate,
    up = [3, 2.7, 1.5, 3.1][kind],
    inn = [1.15, 1.3, 2.6, 1][kind],
    ridge = up + [1.25, 1.5, 1.5, 0.9][kind],
    X = w / 2,
    Z = d / 2;
  for (const s of [1, -1]) {
    const v = (x, y, z) => [x * s, y, z * s];
    f.quad(P.wall, v(-X, -H, Z), v(X, -H, Z), v(X, 0, Z), v(-X, 0, Z), [0, -H], [w, -H], [w, 0], [0, 0]);
    // Gesims
    if (fine) {
      f.quad(P.plaster, v(-X, -0.15, Z + 0.35), v(X, -0.15, Z + 0.35), v(X, 0.12, Z + 0.35), v(-X, 0.12, Z + 0.35), [0, 0], [w, 0], [w, 0.3], [0, 0.3]); // prettier-ignore
      f.quad(P.zinc, v(-X, 0.12, Z + 0.35), v(X, 0.12, Z + 0.35), v(X, 0.12, Z - 0.1), v(-X, 0.12, Z - 0.1), [0, 0], [w, 0], [w, 0.5], [0, 0.5]); // prettier-ignore
    }
    const l = Math.hypot(up, inn),
      l2 = Math.hypot(ridge - up, Z - inn);
    f.quad(steep, v(-X, 0.1, Z), v(X, 0.1, Z), v(X, up, Z - inn), v(-X, up, Z - inn), [0, 0], [w, 0], [w, l], [0, l]);
    f.quad(P.zinc, v(-X, up, Z - inn + 0.12), v(X, up, Z - inn + 0.12), v(X, ridge, 0), v(-X, ridge, 0), [0, 0], [w, 0], [w, l2], [0, l2]); // prettier-ignore
    // Gauben
    const n = Math.round(w / 2.8);
    if (fine && kind !== 2)
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * w,
          D = inn + 0.35,
          z = Z - 0.12 - D / 2;
        if (near) {
          f.box(P.frame, 1.36, 1.95, D, x * s, 1.32, z * s, { skip: 'bt', turn: s < 0 ? Math.PI : 0 });
          f.box(P.zinc, 1.62, 0.12, D + 0.2, x * s, 2.35, z * s, { skip: 'b', turn: s < 0 ? Math.PI : 0 });
          f.quad(P.glass, v(x - 0.5, 0.52, Z - 0.1), v(x + 0.5, 0.52, Z - 0.1), v(x + 0.5, 2.1, Z - 0.1), v(x - 0.5, 2.1, Z - 0.1), [i, 0], [i + 1, 0], [i + 1, 1.6], [i, 1.6]); // prettier-ignore
        } else {
          f.quad(P.glass, v(x - 0.62, 0.5, Z - 0.1), v(x + 0.62, 0.5, Z - 0.1), v(x + 0.62, 2.2, Z - 0.3), v(x - 0.62, 2.2, Z - 0.3), [i, 0], [i + 1, 0], [i + 1, 1.6], [i, 1.6]); // prettier-ignore
        }
      }
    // Dachfenster
    if (near)
      for (let i = 0; i < 2; i++) {
        const x = (r() - 0.5) * (w - 4),
          t = 0.3 + 0.35 * r(),
          at = (dx, k) => v(x + dx, up + (ridge - up) * k + 0.1, (Z - inn) * (1 - k));
        f.quad(P.glass, at(-0.45, t), at(0.45, t), at(0.45, t + 0.22), at(-0.45, t + 0.22), [9 + i, 0], [10 + i, 0], [10 + i, 1.6], [9 + i, 1.6]); // prettier-ignore
      }
  }
  // Brandmauern: ragen über das Dach und tragen die Schornsteine
  for (const s of [-1, 1]) {
    const x = s * (X - 0.02),
      line = [
        [Z, -H],
        [Z, 0.5],
        [Z - inn, up + 0.42],
        [0, ridge + 0.42],
        [-Z + inn, up + 0.42],
        [-Z, 0.5],
        [-Z, -H],
      ],
      face = (q, flip) => {
        for (let i = 0; i < line.length - 1; i++) {
          const [z0, y0] = line[i],
            [z1, y1] = line[i + 1],
            a = [q, -H, z0],
            b = [q, -H, z1],
            c = [q, y1, z1],
            e = [q, y0, z0];
          if (z0 === z1) continue;
          flip ? f.quad(P.plaster, b, a, e, c, [z1, -H], [z0, -H], [z0, y0], [z1, y1]) : f.quad(P.plaster, a, b, c, e, [z0, -H], [z1, -H], [z1, y1], [z0, y0]); // prettier-ignore
        }
      };
    face(x + 0.17, false);
    face(x - 0.17, true);
    for (let i = 1; i < line.length - 2; i++) {
      const [z0, y0] = line[i],
        [z1, y1] = line[i + 1];
      f.quad(P.zinc, [x - 0.24, y0 + 0.03, z0], [x + 0.24, y0 + 0.03, z0], [x + 0.24, y1 + 0.03, z1], [x - 0.24, y1 + 0.03, z1], [0.1, 0], [0.5, 0], [0.5, 3], [0.1, 3]); // prettier-ignore
    }
    if (s > 0 || kind % 2)
      for (const z of kind === 2 ? [0] : [-2.2, 2.3])
        chimney(f, x, up + (ridge - up) * 0.6, z + (r() - 0.5), 2 + r() * 1.6, r, { fine: near ? 1 : fine / 2, high: 1.3 + r() * 0.8 }); // prettier-ignore
  }
  return f.build();
}

/** Zeichnet alle Teile: Kalkstein mit Fenstern, Zinkblech mit Falzen, Schiefer, Tontöpfe. `lit`: Anteil erleuchteter Fenster, `glow`: wie hell. */
export function houseMaterial(shared, { lit = 0.06, glow = 0, instanced = true } = {}) {
  const mat = surfaceMaterial(shared, {
      color: '#ffffff',
      roughness: 0.8,
      side: THREE.DoubleSide,
      key: `pariser-haus${instanced}`,
      uniforms: { uRooms: { value: roomAtlas(shared) }, uLit: { value: lit }, uGlow: { value: glow } },
      vertexPars: `attribute float part; ${instanced ? 'attribute float seed;' : ''} varying float vPart, vSeed; varying vec2 vM;`,
      vertex: `vPart = part; vSeed = ${instanced ? 'seed' : '.37'}; vM = uv;`,
      pars: /* glsl */ `${ROOM_GLSL}
uniform float uLit, uGlow; varying float vPart, vSeed; varying vec2 vM; vec3 lamp;
        float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
        float bar(float d, float w, float e){ return smoothstep(w + e, w - e, abs(d)); }`,
      surface: /* glsl */ `
        lamp = vec3(0.); float k = floor(vPart + .5); vec2 e = max(fwidth(vM), vec2(.004)); vec2 w3 = vec2(vWPos.x + vWPos.z, vWPos.y);
        vec4 n = texture2D(uNoise, w3 * .045 + vSeed), f = texture2D(uNoise, w3 * .37);
        if (k < .5) {
          // Fassade: fünf Geschosse, hohe Fenster mit Läden, Balkone im zweiten und obersten
          vec3 stone = mix(vec3(.62, .53, .41), vec3(.74, .67, .56), fract(vSeed * 7.3)); stone *= .72 + .4 * n.r + .16 * f.g; stone *= 1. - .22 * smoothstep(-3., 0., vM.y) - .3 * smoothstep(-12., -20., vM.y);
          float fl = -vM.y / 3.25, row = floor(fl), y = (1. - fract(fl)) * 3.25, bay = 2.72, col0 = floor(vM.x / bay), x = (fract(vM.x / bay) - .5) * bay; float far = smoothstep(.5, 1.6, e.x + e.y);
          float win = bar(x, .56, e.x) * bar(y - 1.5, 1.08, e.y), shut = bar(abs(x) - .86, .27, e.x) * bar(y - 1.5, 1.08, e.y) * step(.45, fract(vSeed * 3.1));
          float rim = bar(x, .74, e.x) * bar(y - 1.55, 1.3, e.y); col = stone; col *= 1. + .16 * (rim - win) * (1. - far); col = mix(col, vec3(.55, .56, .54), shut * .8);
          float id=h1(vec2(col0,row)+floor(vSeed*1137.) + step(0.,vWNor.z)*29.), on=step(1.-uLit,id);
          float frame=clamp(bar(x,.029,e.x)+bar(y-2.,.032,e.y),0.,1.)*(1.-far);
          col=mix(col,mix(vec3(.016,.023,.033),vec3(.52,.48,.42),frame),win);
          if(win>0.) lamp=interior(vec2(x/1.12+.5,(y-.42)/2.16),id,.52,vec2(0.,8.),on,uGlow*.46,max(e.x/1.12,e.y/2.16))*win*(1.-frame);
          float rail = (step(.5, row) * step(row, 1.5) + step(3.5, row)) * bar(y - .52, .5, e.y); float grid = bar(fract(vM.x / .14) - .5, .14, e.x / .14); float mask=rail*mix(max(grid,bar(y-1.,.04,e.y)),.42,smoothstep(.03,.12,e.x)); col=mix(col,vec3(.03,.032,.035),mask);lamp*=1.-mask;
          col *= 1. - .5 * bar(y - .02, .06, e.y); rough = mix(.92, .25, win);
        } else if (k < 1.5) {
          // Zinkblech: Bahnen mit Stehfalz, Quernähte, Regenspuren
          float lane = vM.x / .62, id = h1(vec2(floor(lane), floor(vM.y / 2.1 + h1(vec2(floor(lane), 3.)))) + floor(vSeed * 57.)); float far = smoothstep(.12, .5, e.x); float seam = bar(fract(lane) - .5, .035, e.x / .62) * (1. - far);
          col = mix(vec3(.34, .34, .335), vec3(.46, .455, .44), fract(vSeed * 5.7)); col *= .74 + .26 * id * (1. - far * .5) + .34 * (n.r - .35) + .22 * (f.g - .5);
          vec4 run = texture2D(uNoise, vec2(vM.x * .9 + vSeed * 9., vM.y * .05)); col = mix(col, vec3(.55, .57, .57), smoothstep(.55, .75, run.r) * .35); col = mix(col, vec3(.21, .2, .19), smoothstep(.56, .74, run.g) * .4);
          col *= vec3(.93, .985, 1.07) * (1. + .3 * seam); bump = seam * .03 * (1. - smoothstep(.008, .02, e.x)); rough = mix(.5, .16, uWet) + .2 * f.r;
        } else if (k < 2.5) {
          // Schiefer
          vec2 q = vM / vec2(.24, .17); float r0 = floor(q.y); q.x += .5 * mod(r0, 2.); float id = h1(vec2(floor(q.x), r0) + vSeed); vec2 t = fract(q); float far = smoothstep(.05, .2, max(e.x, e.y));
          col = vec3(.125, .14, .165) * (.75 + mix(.5 * id, .25, far) + .5 * (n.r - .3)); col *= 1. - .5 * (1. - far) * max(smoothstep(.12, .0, t.y), smoothstep(.08, .0, min(t.x, 1. - t.x))); bump = (1. - t.y) * .012 * (1. - smoothstep(.01, .04, max(e.x, e.y))); rough = mix(.55, .2, uWet);
        } else if (k < 3.5) { col = mix(vec3(.6, .235, .11), vec3(.7, .36, .2), f.r) * (.7 + .5 * n.g); col *= mix(.45, 1., smoothstep(0., .25, vM.y)) * mix(1., .45, smoothstep(.75, 1., vM.y)); rough = .9;
        } else if (k < 4.5) {
          // Brandmauer: alter Putz, fleckig, unten schaut Ziegel durch
          col = mix(vec3(.6, .53, .43), vec3(.68, .63, .55), n.g) * (.62 + .4 * n.r + .3 * f.g); vec2 q = w3 / vec2(.24, .078); q.x += .5 * mod(floor(q.y), 2.); vec2 t = fract(q); float br = smoothstep(.7, .82, texture2D(uNoise, w3 * .021 + vSeed * 3.).b + .16 * (f.r - .5)) * .5; vec3 brick = vec3(.42, .19, .115) * (.7 + .5 * h1(floor(q))) * (1. - .35 * max(smoothstep(.14, .0, t.y), smoothstep(.06, .0, t.x))); col = mix(col, brick, br); col *= 1. - .2 * smoothstep(.45, .85, texture2D(uNoise, vec2(w3.x * .33, w3.y * .05)).g); col = mix(col, col * vec3(.62, .6, .6), smoothstep(.5, .7, n.r) * .5); rough = .95;
        } else if (k < 5.5) { col = vec3(.62, .6, .55) * (.75 + .35 * f.r); rough = .8;
        } else if (k < 6.5) {
          float id=h1(vec2(floor(vM.x)+step(0.,vWNor.z)*37.,floor(vSeed*1137.))), x=fract(vM.x)-.5;
          float frame=max(bar(x,.031,e.x),bar(abs(x)-.47,.045,e.x));
          col=mix(vec3(.018,.026,.037),vec3(.6,.58,.54),frame);
          lamp=interior(vec2(x+.5,vM.y/1.6),id,.65,vec2(31.,1.),step(1.-uLit,id),uGlow*.46,max(e.x,e.y/1.6))*(1.-frame);
          rough=.32;
        } else { col = vec3(.035, .04, .042); rough = .5; }
        col *= 1. - uWet * .3 * step(.5, k);
        // Schnee bleibt auf allem liegen, was nicht zu steil ist, und rutscht von den Kanten
        if (uSnow > 0.) { float up = smoothstep(.42, .8, vWNor.y + .22 * (f.r - .5) + .12 * (n.g - .5)) * step(k, 5.5) * step(.5, k) * uSnow; col = mix(col, vec3(.94, .96, 1.) * (.9 + .16 * n.r), up); rough = mix(rough, .85, up); bump *= 1. - up; }`,
    }),
    compile = mat.onBeforeCompile;
  mat.roomAtlas = roomAtlas(shared);
  mat.name = 'Paris/Fenster';
  // Sonst zeichnet die flache Sonne Streifen auf die Dächer
  mat.shadowSide = THREE.BackSide;
  mat.onBeforeCompile = (s) => {
    compile(s);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance += lamp;\n#include <emissivemap_fragment>',
    );
  };
  return mat;
}

/**
 * Dächermeer: Häuserzeilen mit Höfen und Straßen bis zum Horizont. `free(x, z)`: hier darf ein Haus stehen, `lift(x, z)`: Höhe des Geländes,
 * `extra`: einzelne Häuser { x, z, turn, y, kind }. Nahe Häuser haben Gauben aus Körpern, ferne sind einfacher.
 */
export function createRoofscape(
  shared,
  { free = () => true, lift = () => 0, extra = [], reach = 1500, lit, glow } = {},
) {
  const r = rng(77),
    spots = [...extra],
    bend = (x, z) => [x + 26 * Math.sin(z * 0.0061 + 1) + 14 * Math.sin(z * 0.017 + x * 0.004), z + 30 * Math.sin(x * 0.0067) + 10 * Math.sin(x * 0.019 + z * 0.006)]; // prettier-ignore
  let line = 0;
  for (let z = 210; z > -reach; z -= line++ % 2 ? 23 : 17.5) {
    const half = 150 + Math.max(0, 40 - z) * 0.86;
    let i = 0;
    for (let x = -half - r() * 12; x < half; x += 13.4) {
      if (i++ % 7 === 6) {
        x += 9;
        continue;
      }
      const [X, Z] = bend(x, z),
        [A, B] = bend(x + 2, z),
        far = Math.hypot(X, Z);
      if (!free(X, Z) || (far > 500 && r() < quality.scatter * -0.25 + 0.25)) continue;
      spots.push({
        x: X,
        z: Z,
        turn: -Math.atan2(B - Z, A - X),
        y: -4.6 - r() * 2.6 + lift(X, Z) + (r() < 0.07 ? 3 : 0),
        kind: (r() * 4) | 0,
      });
    }
  }
  const object = new THREE.Group(),
    mat = houseMaterial(shared, { lit, glow }),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    size = new THREE.Vector3(),
    at = new THREE.Vector3();
  // Je weiter weg, desto einfacher
  const near = quality.grid < 1 ? 60 : 130,
    level = (s) => (Math.hypot(s.x, s.z) < near ? 2 : Math.hypot(s.x, s.z) < near * 3 ? 1 : 0);
  for (const fine of [2, 1, 0])
    for (let kind = 0; kind < 4; kind++) {
      const list = spots.filter((s) => s.kind === kind && level(s) === fine);
      if (!list.length) continue;
      const geo = house(kind, fine),
        mesh = new THREE.InstancedMesh(geo, mat, list.length),
        seed = new Float32Array(list.length);
      list.forEach((s, i) => {
        seed[i] = r();
        mesh.setMatrixAt(i, m.compose(at.set(s.x, s.y, s.z), q.setFromAxisAngle(up, s.turn), size.set(s.wide ?? 1.03, 1, 1))); // prettier-ignore
      });
      geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 1));
      mesh.castShadow = fine === 2;
      mesh.receiveShadow = fine === 2;
      mesh.frustumCulled = false;
      object.add(mesh);
    }
  return { object, spots, material: mat };
}
