import * as THREE from 'three';
import { quality } from '../core/quality.js';
import { surfaceMaterial } from '../core/materials.js';
import { fbm, ridged, rng, clamp, smoothstep, lerp } from '../core/noise.js';
import { linesGLSL, COURT } from '../world/court.js';

/**
 * Gneis: dünn geschichtet, mit dunklen Fugen, hellen Quarzadern, Flechten und Rostfahnen.
 * `lines`: mit aufgemaltem Platz, `waterY`: darunter und knapp darüber ist er nass, `facet`: wie kantig er bricht (0..1).
 */
export const gneiss = (
  shared,
  { color = '#8d8a84', warm = '#a8875f', line = '#ffffff', lines = false, waterY = -0.5, facet = 0.55 } = {},
) =>
  surfaceMaterial(shared, {
    color,
    roughness: 0.85,
    facet,
    key: `gneiss${lines ? COURT.halfWidth : ''}`,
    uniforms: {
      cWarm: { value: new THREE.Color(warm) },
      cLine: { value: new THREE.Color(line) },
      uWaterY: { value: waterY },
    },
    pars: `uniform vec3 cWarm, cLine; uniform float uWaterY; ${linesGLSL(COURT.halfWidth)}`,
    surface: /* glsl */ `
    vec3 p = vWPos, an = abs(vWNor); bool flat_ = an.y > .62; vec2 q = flat_ ? p.xz : (an.x > an.z ? p.zy : p.xy);
    float px = max(fwidth(q.x), fwidth(q.y)) + .0005, near = smoothstep(.1, .012, px), midF = smoothstep(.35, .05, px);
    vec4 big = texture2D(uNoise, q * .031), mid = texture2D(uNoise, q * .19 + .3), f = texture2D(uNoise, q * 1.1), g = texture2D(uNoise, q * 5.7);
    // Schichten: an Wänden fast waagerecht, auf Flächen schräg und leicht gefaltet
    float s = flat_ ? p.x * .5 + p.z * .2 + (big.r - .5) * 2.6 + (mid.g - .5) * .5 : p.y + q.x * .12 + (big.r - .5) * 1.5 + (mid.g - .5) * .3, run = flat_ ? p.z * .5 - p.x * .2 : q.x;
    vec4 wide = texture2D(uNoise, vec2(run * .012, s * .16)), band = texture2D(uNoise, vec2(run * .03 + .4, s * .62)), fine = texture2D(uNoise, vec2(run * .07, s * 2.4 + .2));
    float tone = .34 + .52 * wide.r + .5 * (band.g - .42) + .42 * (fine.r - .45) * midF + .3 * (g.g - .5) * near + .16 * (f.r - .5); col *= max(tone, .08) * 1.35;
    // Glimmerlagen und Klüfte dunkel, Quarz hell
    float seam = smoothstep(.60, .69, band.b * .55 + fine.g * .45) * midF; col *= 1. - seam * .62;
    float vein = (1. - smoothstep(.0, .012 + px * .05, abs(texture2D(uNoise, vec2(run * .02 + .7, s * .23)).b - .53))) * smoothstep(.45, .6, mid.a); col = mix(col, vec3(.62, .62, .6), vein * .5 * midF);
    float joint = (1. - smoothstep(.0, .016 + px * .12, abs(texture2D(uNoise, q * vec2(.085, .05) + .13).g - .5))) * smoothstep(.42, .56, big.b); joint = max(joint, (1. - smoothstep(.0, .02 + px * .1, abs(mid.r - .5))) * smoothstep(.52, .66, f.a) * .28); col *= 1. - joint * ${lines ? '.24' : '.46'};
    // Rostfahnen laufen an Wänden herunter, Flechten als helle und dunkle Tupfer
    float rust = flat_ ? smoothstep(.56, .74, big.g * .65 + mid.b * .35) * .5 : smoothstep(.5, .7, texture2D(uNoise, vec2(q.x * .16, q.y * .018)).r * .6 + big.g * .4); col = mix(col, cWarm * (.35 + .75 * tone), rust * .55);
    float lich = smoothstep(.60, .66, f.g * .55 + g.b * .25 + mid.g * .2) * (1. - smoothstep(.0, .6, uWaterY + .9 - p.y)); col = mix(col, vec3(.40, .42, .37) * (.6 + .6 * g.r), lich * ${lines ? '.12' : '.4'}); col *= 1. - smoothstep(.62, .67, f.b * .6 + g.a * .4) * .4;
    float moss = smoothstep(.5, .64, mid.r * .5 + f.b * .3 + big.b * .25) * smoothstep(.3, .8, vWNor.y) * smoothstep(1.2, 2.6, p.y - uWaterY); col = mix(col, vec3(.045, .065, .018) * (.6 + 1.2 * g.r), moss * ${lines ? '0.' : '.85'});
    // Nasser, dunkler Saum mit Algen am Wasser
    float wet = max(smoothstep(.62, .08, p.y - uWaterY + (mid.g - .5) * .5 + (f.r - .5) * .2), uWet), algae = smoothstep(.3, .0, p.y - uWaterY + (f.g - .5) * .25); col *= 1. - wet * .55; col = mix(col, vec3(.02, .028, .014), algae * .6); rough = mix(.85 + .15 * f.g, .42, wet);
    // Feines Relief nur, solange es größer als ein Bildpunkt ist, sonst glitzert der Fels
    float crisp = smoothstep(.05, .01, px); bump = ((-joint * ${lines ? '.016' : '.03'} - seam * .012 + fine.r * .02 + f.g * .014) * crisp + band.g * .05 * (.35 + .65 * crisp) + g.r * ${lines ? '.0015' : '.004'} * near * crisp) * midF;
    ${
      lines
        ? `// Platz: abgelaufen und eben, Pfützen nur daneben
    float off = max(abs(p.x) - 4.5, abs(p.z) - 12.4), field = smoothstep(.6, -.2, off); bump *= mix(1., .3, field); col *= mix(1., .92 + .16 * f.r, field);
    float pud = smoothstep(.63, .675, big.b * .8 + mid.r * .2) * smoothstep(.1, .7, off) * step(-.04, p.y); float rim = smoothstep(.58, .67, big.b * .8 + mid.r * .2) * smoothstep(.0, .5, off); col *= 1. - rim * .45; col = mix(col, vec3(.012, .02, .024), pud * .7); rough = mix(rough, .03, pud); rough = mix(rough, .45, rim * (1. - pud)); bump *= 1. - pud; totalEmissiveRadiance += vec3(.012, .026, .05) * pud * (.7 + .6 * texture2D(uNoise, p.xz * .3 + uTime * .01).r);
    vec2 w = max(fwidth(p.xz), vec2(.002)); float L = courtLinesWide(p.xz + (f.rg - .5) * .012, w, .012) * (1. - smoothstep(.56, .68, f.r * .5 + g.b * .3 + fine.g * .2) * .65) * smoothstep(-.03, -.005, p.y); col = mix(col, cLine * (.8 + .2 * g.r), L * .92); rough = mix(rough, .8, L); totalEmissiveRadiance += cLine * L * .05;`
        : ''
    }
    col = mix(col, vec3(.8, .84, .89), uSnow * smoothstep(.4, .7, vWNor.y));`,
  });

const hash = (a, b = 0, c = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Zufallswert je Block einer Schicht: `t` quer zur Schicht, `run` entlang. Jede Schicht ist anders dick vorgeschoben und in Blöcke gebrochen. */
const blocks = (t, run, thick, long, seed) => {
  const i = Math.floor(t / thick),
    f = t / thick - i,
    len = long * (0.6 + 0.8 * hash(i, seed)),
    u = run / len + hash(i, seed, 3) * 9,
    j = Math.floor(u),
    e = u - j,
    here = hash(i, j, seed),
    next = hash(i + 1, Math.floor(run / (long * (0.6 + 0.8 * hash(i + 1, seed))) + hash(i + 1, seed, 3) * 9), seed);
  return lerp(lerp(here, hash(i, j + 1, seed), smoothstep(0.93, 1, e)), next, smoothstep(0.8, 1, f));
};

/**
 * Flache Felsplatte im Wasser. Der Rand bricht in Schichten stufenweise ab. `inside(x, z)` ist positiv auf der Platte (Meter zum Rand).
 * `waist`: So viele Meter ist sie neben dem Platz schmaler als an den Enden, dort reicht das Wasser näher heran.
 */
export function createSlab(mat, { x = 7, z = 16.4, waist = 0, seed = 3 } = {}) {
  const inside = (px, pz) => {
    const n = 1.2 * fbm(px * 0.13 + seed, pz * 0.13, 3) + 0.35 * fbm(px * 0.6, pz * 0.6 + seed, 2),
      cut = blocks(px * 0.86 + pz * 0.5 + 40, pz * 0.86 - px * 0.5 + 60, 2.3, 3.4, seed) - 0.5,
      dx = x - waist * smoothstep(13.5, 9.5, Math.abs(pz)) + 0.9 - Math.abs(px),
      dz = z + 0.9 - Math.abs(pz),
      d = dx < 1.6 && dz < 1.6 ? 1.6 - Math.hypot(1.6 - dx, 1.6 - dz) : Math.min(dx, dz);
    return d + n * 1.2 + cut * 1.5;
  };
  const W = x + 5,
    L = z + 5,
    g = new THREE.PlaneGeometry(W * 2, L * 2, Math.round(150 * quality.grid), Math.round(250 * quality.grid)).rotateX(
      -Math.PI / 2,
    ),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i),
      Z = p.getZ(i),
      d = inside(X, Z);
    let y = 0;
    // Fünf Stufen, jede unregelmäßig weit draußen
    for (let k = 0; k < 6; k++) {
      const edge = 0.62 - k * 0.52 - 0.5 * (hash(k, 4) - 0.5) + 0.7 * fbm(X * 0.4 + k * 7, Z * 0.4, 2);
      y -= (0.16 + 0.24 * hash(k, seed)) * smoothstep(edge, edge - 0.16, d);
    }
    if (d < -2.4) y -= (-2.4 - d) * 0.8;
    // Neben dem Platz ist der Fels nicht ganz eben
    const off = Math.max(Math.abs(X) - 5, Math.abs(Z) - 12.8);
    if (d > 0.3 && off > 0) y += Math.min(0.06, off * 0.1) * (fbm(X * 0.5, Z * 0.5, 2) - 0.25);
    p.setY(i, y);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  return { mesh: m, inside };
}

/**
 * Geschichtete Felswand entlang z. `foot(z)`: x am Wasser, `side` -1 = links, `top(z)`: Höhe.
 * Unten hat das Wasser sie glatt geschliffen (bis `worn` Meter), darüber bricht sie in Schichten und Blöcken; `roof` hängt oben über.
 */
export function createRockWall(
  mat,
  { z: [z0, z1], foot, top, side = -1, base = -3, depth = 14, seed = 5, worn = 2.4, roof = 0, slope = 0.3 },
) {
  const nu = Math.round((z1 - z0) * 4 * quality.grid),
    nv = Math.round(130 * quality.grid),
    pos = [],
    ix = [];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const z = lerp(z0, z1, i / nu),
        v = j / nv,
        H = top(z),
        wall = Math.min(1, v / 0.78),
        over = Math.max(0, v - 0.78) / 0.22,
        y = base + (H - base) * wall + over * (0.6 + 1.6 * fbm(z * 0.09, 3 + seed, 2)),
        t = y + z * 0.12 + 1.1 * fbm(z * 0.05, y * 0.08 + seed, 3) + 60,
        rough = smoothstep(worn - 0.7, worn + 0.7, y + 1.6 * (fbm(z * 0.12, seed, 2) - 0.2));
      const lean =
        Math.max(0, y) * slope * (1 - 0.5 * rough) +
        1.5 * fbm(z * 0.07, y * 0.1, 3, 256, seed) -
        // glatte Bäuche unten
        0.7 * (1 - rough) * Math.sin(clamp((y + 0.6) / (worn + 1)) * Math.PI) * (0.5 + fbm(z * 0.15, 5, 2)) -
        rough *
          (1.25 * (blocks(t, z + 90, 1.25, 5, seed) - 0.5) +
            0.62 * (blocks(t, z + 90, 0.47, 2.6, seed + 2) - 0.5) +
            0.26 * (blocks(t, z + 90, 0.21, 1.3, seed + 4) - 0.5)) -
        0.1 * ridged(z * 0.6, y * 0.9, 3, seed) +
        roof * (smoothstep(H - 3.6, H - 2.6, y) * 1.5 - smoothstep(H - 1.9, H - 1.3, y) * 2.3) +
        over * depth * 0.8;
      pos.push(foot(z) + side * (lean + 0.4), y, z + 0.25 * fbm(z * 0.4, y * 0.5, 2));
      if (i < nu && j < nv) {
        const a = i * (nv + 1) + j,
          b = a + nv + 1;
        if (side < 0) ix.push(a, a + 1, b, b, a + 1, b + 1);
        else ix.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  // Vorderste Punkte der oberen Kante, zum Bepflanzen
  const lip = Array.from({ length: nu + 1 }, (_, i) => {
    let best = null;
    for (let j = Math.round(nv * 0.68); j <= Math.round(nv * 0.79); j++) {
      const k = (i * (nv + 1) + j) * 3;
      if (!best || side * pos[k] <= side * best[0]) best = [pos[k], pos[k + 1], pos[k + 2]];
    }
    return best;
  });
  /** `edge(u)`: Punkt [x, y, z] auf der oberen Kante, u von 0 bis 1. */
  return { mesh, edge: (u) => lip[Math.min(nu, Math.floor(u * (nu + 1)))] };
}

/** Felsbrocken: von zufälligen Flächen gekappt, die Kanten vom Fluss abgeschliffen. `places`: [x, y, z, Größe, Streckung?]. */
export function createBoulders(mat, places, seed = 4) {
  const r = rng(seed),
    kinds = 5,
    group = new THREE.Group(),
    lists = Array.from({ length: kinds }, () => []);
  places.forEach((p, i) => lists[i % kinds].push(p));
  lists.forEach((list, k) => {
    if (!list.length) return;
    const g = new THREE.IcosahedronGeometry(1, Math.round(13 * quality.grid)),
      p = g.attributes.position,
      v = new THREE.Vector3(),
      cuts = Array.from({ length: 15 }, (_, i) => {
        const y = 1 - (2 * (i + 0.5)) / 15,
          a = i * 2.4 + hash(k, i) * 1.4,
          q = Math.sqrt(1 - y * y);
        return [new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), 0.66 + 0.36 * hash(i, k, 7)];
      });
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      // weiches Minimum über alle Schnittflächen
      let sum = 0;
      for (const [n, d] of cuts) {
        const c = n.dot(v);
        if (c > 0.05) sum += (c / d) ** 16;
      }
      const R = sum ** (-1 / 16),
        x = v.x * R,
        y = v.y * R,
        z = v.z * R,
        n =
          0.1 * (fbm(x * 2 + k * 9 + 20, y * 2 + z * 1.6 + 20, 3) - 0.2) -
          0.07 * (blocks(y * 1.2 + x * 0.3 + 9, z + x * 0.4 + 9, 0.17, 0.8, k) - 0.5) -
          0.05 * ridged(x * 2.6 + y + 20, z * 2.6 + k * 5 + 20, 2, k);
      p.setXYZ(i, x * (1 + n), y * (1 + n) * 0.74, z * (1 + n));
    }
    g.computeVertexNormals();
    smooth(g);
    const m = new THREE.InstancedMesh(g, mat, list.length),
      o = new THREE.Object3D();
    list.forEach(([x, y, z, s, l = 1], i) => {
      o.position.set(x, y, z);
      o.rotation.set((r() - 0.5) * 0.6, r() * 6.28, (r() - 0.5) * 0.5);
      o.scale.set(s * l, s, s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
  });
  return group;
}
/** Mittelt die Normalen gleicher Punkte, damit der Stein rund wirkt. */
function smooth(g) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    map = new Map(),
    key = (i) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
  for (let i = 0; i < p.count; i++) {
    const k = key(i),
      e = map.get(k) ?? new THREE.Vector3();
    e.x += n.getX(i);
    e.y += n.getY(i);
    e.z += n.getZ(i);
    map.set(k, e);
  }
  for (let i = 0; i < p.count; i++) {
    const e = map.get(key(i));
    const l = e.length();
    n.setXYZ(i, e.x / l, e.y / l, e.z / l);
  }
}
