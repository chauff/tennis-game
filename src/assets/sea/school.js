import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { surfaceMaterial } from '../../core/materials.js';
import { rng } from '../../core/noise.js';

/** Schlanker Fisch von 1 m Länge, Kopf bei -z. uv.y: 0 Maul bis 1 Schwanz, uv.x: 0 Bauch bis 1 Rücken. */
function fishGeometry(high = 0.42, long = 1) {
  const rings = 11,
    seg = 10,
    p = [],
    t = [],
    ix = [],
    H = [0.02, 0.4, 0.72, 0.95, 1, 0.94, 0.8, 0.58, 0.36, 0.2, 0.14];
  for (let i = 0; i < rings; i++) {
    const v = i / (rings - 1),
      h = (H[i] * high) / 2;
    for (let k = 0; k <= seg; k++) {
      const a = (k / seg) * 6.2832;
      p.push(Math.sin(a) * h * 0.42, Math.cos(a) * h, (v * 0.8 - 0.5) * long);
      t.push(0.5 + 0.5 * Math.cos(a), v * 0.82);
      if (i && k) {
        const n = i * (seg + 1) + k;
        ix.push(n - 1, n, n - seg - 1, n - 1, n - seg - 1, n - seg - 2);
      }
    }
  }
  const fin = (...pts) => {
    const n = p.length / 3;
    for (const [y, z, u, v] of pts) {
      p.push(0, y, z);
      t.push(u, v);
    }
    for (let i = 2; i < pts.length; i++) ix.push(n, n + i - 1, n + i);
  };
  fin(
    [0, 0.27 * long, 0.5, 0.82],
    [high * 0.62, 0.5 * long, 1, 1],
    [0, 0.4 * long, 0.5, 0.93],
    [-high * 0.62, 0.5 * long, 0, 1],
  );
  fin(
    [high * 0.44, -0.16 * long, 1.4, 0.35],
    [high * 0.86, 0.06 * long, 1.6, 0.5],
    [high * 0.24, 0.16 * long, 1.2, 0.65],
  );
  fin(
    [-high * 0.44, -0.05 * long, -0.4, 0.45],
    [-high * 0.74, 0.12 * long, -0.6, 0.55],
    [-high * 0.2, 0.18 * long, -0.2, 0.68],
  );
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** Dicke des Körpers an der Stelle v (0 Maul, 1 Schwanzwurzel), Anteil der größten Höhe. */
const PROFILE = new THREE.SplineCurve(
    [[0, 0.03], [0.02, 0.17], [0.09, 0.42], [0.2, 0.74], [0.34, 0.97], [0.46, 1], [0.6, 0.88], [0.76, 0.58], [0.9, 0.3], [1, 0.25]].map((q) => new THREE.Vector2(...q)), // prettier-ignore
  ).getPoints(120),
  girth = (v) => {
    const i = Math.max(
        1,
        PROFILE.findIndex((q) => q.x >= Math.min(1, Math.max(0, v)) - 1e-6),
      ),
      [a, b] = [PROFILE[i - 1], PROFILE[i]];
    return Math.max(0.02, a.y + (b.y - a.y) * Math.min(1, Math.max(0, (v - a.x) / Math.max(1e-6, b.x - a.x))));
  };

/** Derselbe Fisch für die Nähe: runder, mit wehenden Flossen. `veil`: Länge der Schleierflossen, 1 ist ein normaler Schwanz. Gleiche uv wie oben, Flossen liegen außerhalb von 0..1. */
function closeFishGeometry(high = 0.42, veil = 1) {
  const p = [],
    t = [],
    ix = [],
    sheet = (nu, nv, f) => {
      const n = p.length / 3;
      for (let i = 0; i <= nu; i++)
        for (let k = 0; k <= nv; k++) {
          const [x, y, z, a, b] = f(i / nu, k / nv);
          p.push(x, y, z);
          t.push(a, b);
          if (i && k) {
            const c = n + i * (nv + 1) + k;
            ix.push(c - 1, c, c - nv - 1, c - 1, c - nv - 1, c - nv - 2);
          }
        }
    },
    back = (z) => (girth((z + 0.5) / 0.8) * high) / 2;
  sheet(30, 24, (v, k) => {
    const a = k * 6.2832,
      h = (girth(v) * high) / 2;
    return [Math.sin(a) * h * 0.44, Math.cos(a) * h, v * 0.8 - 0.5, 0.5 + 0.5 * Math.cos(a), v * 0.82];
  });
  sheet(12, 16, (u, k) => {
    const v = k * 2 - 1;
    return [0, v * high * (0.12 + 0.62 * u ** 0.8 * veil ** 0.5), 0.28 + u * 0.25 * veil * (0.62 + 0.38 * Math.abs(v) ** 1.4), k, 0.85 + u * 0.16 * veil]; // prettier-ignore
  });
  for (const [s, from, to, tall] of [
    [1, -0.24, 0.24, 0.5],
    [-1, -0.02, 0.24, 0.42],
  ])
    sheet(16, 6, (u, v) => {
      const z = from + (to - from) * u;
      return [0, s * (back(z) * 0.94 + v * high * tall * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.12)) * (0.7 + 0.3 * veil)), z + v * 0.12 * veil, s > 0 ? 1.12 + v * 0.4 : -0.12 - v * 0.4, z + 0.5]; // prettier-ignore
    });
  for (const s of [-1, 1])
    sheet(6, 4, (u, v) => [s * (back(-0.2) * 0.4 + u * 0.13), -high * 0.08 - u * 0.09 - v * 0.07 * u, -0.2 + u * 0.15 + v * 0.04, 1.2 + u * 0.3, 0.3 + v * 0.08]); // prettier-ignore
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

const at = new THREE.Vector3(),
  dir = new THREE.Vector3(),
  side = new THREE.Vector3(),
  up = new THREE.Vector3(),
  m = new THREE.Matrix4();

/**
 * Ein Schwarm: `mesh` und `swim(curve, along, t)`, das ihn an die Stelle `along` (Meter) der Bahn setzt. Auf offenen Bahnen ist unsichtbar, wer noch nicht da oder schon weg ist.
 * `close` nimmt die feinen Fische mit Schuppen für die Nähe, `veil` macht Schleierflossen daraus. Der Rest steht bei `createFishSchools`.
 */
export function createSchool(
  shared,
  {
    count = 60,
    size = 0.35,
    color = '#8fd6ff',
    back = '#1f5f9a',
    stripe = '#ffd24a',
    high = 0.36,
    spread = [1.4, 1, 3],
    glow = 0.3,
    close = false,
    veil = 1,
  },
  r = rng(5),
) {
  // prettier-ignore
  const mesh = new THREE.InstancedMesh(
    close ? closeFishGeometry(high, veil) : fishGeometry(high),
    surfaceMaterial(shared, {
      color,
      roughness: close ? 0.24 : 0.32,
      metalness: 0.05,
      side: THREE.DoubleSide,
      key: `school${close}`,
      uniforms: { uBack: { value: new THREE.Color(back) }, uStripe: { value: new THREE.Color(stripe) }, uGlow: { value: glow }, uWag: { value: 7 / Math.sqrt(size * 2) } },
      vertexPars: 'varying vec2 vT; uniform float uWag;',
      vertex: `vT = uv; { float k = fract(dot(instanceMatrix[3].xz, vec2(${close ? '0., 0.' : '.013, .021'})) + float(gl_InstanceID) * .618); transformed.x += sin(uTime * uWag + k * 40. - uv.y * 4.6) * .1 * uv.y * uv.y; ${close ? 'if (uv.x > 1.) transformed.x += sin(uTime * 5. - uv.y * 14.) * .05 * (uv.x - 1.1);' : ''} }`,
      pars: 'varying vec2 vT; uniform vec3 uBack, uStripe; uniform float uGlow;',
      surface: /* glsl */ `
        vec3 belly = col; bool fin = vT.x > 1.05 || vT.x < -.05 || vT.y > .84; col = mix(col, uBack, smoothstep(.55, .95, vT.x)); col = mix(col, uStripe, smoothstep(.09, .05, abs(vT.x - .58)) * ${close ? 'smoothstep(.2, .3, vT.y)' : 'step(.12, vT.y)'});
        ${
          close
            ? `// Schuppen in versetzten Reihen, jede schimmert ein wenig anders
        vec2 q = vec2(vT.y * 44., vT.x * 15.); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - vec2(.15, .5); float arc = length(f * vec2(1., 1.1)), body = smoothstep(.17, .34, vT.y), edge = smoothstep(.42, .62, arc) * body;
        vec3 V = normalize(cameraPosition - vWPos); float view = 1. - abs(dot(V, normalize(vWNor))); vec3 sheen = .5 + .5 * cos(6.2831 * (vec3(.0, .33, .62) + view * .9 + vT.y * .8 + vT.x * .4));
        if (!fin) { col *= 1. - .32 * edge; col += sheen * (.10 + .16 * view) * body * (1. - edge); bump = (1. - edge) * .0025; // Kiemendeckel und Maul
          float gill = vT.y - .165 - .085 * sin(vT.x * 3.1416); col *= 1. - .45 * smoothstep(.012, .0, abs(gill)); col *= .9 + .1 * smoothstep(-.05, .05, gill); bump += smoothstep(.015, -.01, gill) * .004;
          col *= 1. - .7 * smoothstep(.022, .008, abs(vT.x - .36 - vT.y * 1.2)) * smoothstep(.05, .035, vT.y); }`
            : ''
        }
        if (fin) { col = mix(uStripe, belly, .35); ${close ? 'float ray = .5 + .5 * sin(vT.y > .84 ? vT.x * 88. : vT.y * 190.); col = mix(uStripe, uBack, smoothstep(.9, 1.35, vT.y) * .55) * (.62 + .45 * ray) + sheen * .12;' : ''} }
        ${
          close
            ? `vec2 look = (vT - vec2(.66, .115)) * vec2(.62, 1.5); float eye = length(look), px = fwidth(eye);
        if (!fin) { col = mix(col, uBack * .35, smoothstep(.062, .054, eye)); col = mix(col, vec3(1., .82, .38) * (.7 + .5 * smoothstep(.028, .05, eye)), smoothstep(.05 + px, .05, eye)); col = mix(col, vec3(.008), smoothstep(.031 + px, .031, eye)); col = mix(col, vec3(1.), smoothstep(.012, .007, length(look - vec2(.013, -.01)))); rough = mix(rough, .06, step(eye, .05)); }`
            : `float eye = length((vT - vec2(.68, .13)) * vec2(1., 1.5));
        if (!fin) { col = mix(col, vec3(1.), smoothstep(.1, .08, eye)); col = mix(col, vec3(.01), smoothstep(.065, .045, eye)); }`
        }
        totalEmissiveRadiance += col * uGlow;`,
    }),
    count,
  );
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  const fish = Array.from({ length: count }, () => ({ a: (r() + r() - 1) * spread[2], x: (r() + r() - 1) * spread[0], y: (r() + r() - 1) * spread[1], k: r() * 30, s: 0.8 + r() * 0.4 })); // prettier-ignore
  return {
    mesh,
    swim(curve, along, t) {
      const length = curve.getLength(),
        wide = 1 + 0.3 * Math.sin(t * 0.45 + length),
        turn = (u) => (curve.closed ? ((u % 1) + 1) % 1 : Math.min(1, Math.max(0, u)));
      fish.forEach((f, i) => {
        const u = (along + f.a + 0.25 * Math.sin(t * 0.5 + f.k)) / length,
          gone = !curve.closed && (u < 0 || u > 0.985),
          s = gone ? 0 : size * f.s;
        curve.getPoint(turn(u), at);
        curve
          .getPoint(turn(u + 0.012), dir)
          .sub(at)
          .normalize();
        side.set(-dir.z, 0, dir.x).normalize();
        up.crossVectors(side, dir);
        at.addScaledVector(side, f.x * wide + 0.12 * Math.sin(t * 0.9 + f.k) * Math.min(1, spread[0])).addScaledVector(up, f.y * wide + 0.08 * Math.sin(t * 1.1 + f.k * 2)); // prettier-ignore
        m.makeBasis(side.multiplyScalar(s), up.multiplyScalar(s), dir.multiplyScalar(-s)).setPosition(at);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/**
 * Fischschwärme, die auf geschlossenen Bahnen ziehen und dabei wie eine Wolke atmen.
 * `schools`: { path: [[x, y, z], ...], count, size, color, back, stripe, high (Höhe zur Länge), speed (Meter je Sekunde), spread: [Breite, Höhe, Länge], glow }.
 */
export function createFishSchools({ schools }, { shared }) {
  const group = new THREE.Group(),
    r = rng(17),
    swarms = schools.map(({ path, speed = 1.6, count = 60, ...look }, i) => {
      const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), true), // prettier-ignore
        school = createSchool(shared, { ...look, count: Math.max(6, Math.round(count * (0.4 + 0.6 * quality.scatter))) }, r); // prettier-ignore
      group.add(school.mesh);
      return { curve, school, speed, length: curve.getLength(), at: i * 0.31 * curve.getLength() };
    });
  return {
    object: group,
    update(dt, t) {
      for (const w of swarms) {
        w.at += w.speed * dt * (0.85 + 0.35 * Math.sin(t * 0.3 + w.length));
        w.school.swim(w.curve, w.at, t);
      }
    },
  };
}
