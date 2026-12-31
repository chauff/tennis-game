import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { clamp, fbm, rng, smoothstep } from '../../core/noise.js';

const TAU = Math.PI * 2;

/** Gitter aus `f(u, v)` mit u, v in 0..1, rundherum geschlossen in v. `f` liefert [x, y, z, w], `w` wird zum Attribut `bake`. */
function shell(nu, nv, f) {
  const pos = [],
    bake = [],
    ix = [];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const [x, y, z, w = 0] = f(i / nu, j / nv);
      pos.push(x, y, z);
      bake.push(w);
    }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const k = i * (nv + 1) + j; ix.push(k, k + 1, k + nv + 1, k + 1, k + nv + 2, k + nv + 1); } // prettier-ignore
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('bake', new THREE.Float32BufferAttribute(bake, 1));
  g.setIndex(ix);
  g.computeVertexNormals();
  // Naht in v schließen
  const n = g.attributes.normal;
  for (let i = 0; i <= nu; i++) {
    const a = i * (nv + 1),
      b = a + nv,
      s = [n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)],
      l = Math.hypot(...s) || 1;
    for (const k of [a, b]) n.setXYZ(k, s[0] / l, s[1] / l, s[2] / l);
  }
  return g;
}

/** Goldbraunes Croissant, `size`: Spannweite in Metern, liegt auf y = 0, die Spitzen zeigen nach +z. */
export function createCroissant(shared, size = 11) {
  const TURNS = 5.4,
    k = size / 7.4,
    geo = shell(220, 72, (u, v) => {
      const t = u * 2 - 1,
        a = v * TAU,
        // Lagen wickeln sich schräg um das Hörnchen, jede liegt mit einer Kante auf der nächsten
        lay = (Math.abs(t) * TURNS + 0.55 + 0.1 * Math.sin(a * 2) * Math.min(1, Math.abs(t) * 6)) % 1,
        edge = lay ** 1.6,
        thick = 1.42 * (1 - Math.abs(t) ** 1.9) + 0.2,
        end = Math.sqrt(clamp((1 - Math.abs(t)) * 26)),
        bumps = fbm(t * 4 + 9, Math.cos(a) * 1.3 + 4, 3, 256, 7) * 0.16,
        r = thick * end * (0.95 + 0.13 * edge + bumps),
        turn = t * 1.5,
        R = 3.0,
        out = Math.cos(a) * r,
        up = Math.sin(a) * r * 0.86,
        cx = Math.sin(turn) * (R + out),
        cz = R - Math.cos(turn) * (R + out);
      return [cx * k, Math.max(0, up + thick * 0.72) * k, (cz - 1) * k, edge + (up < -thick * 0.4 ? 0.4 : 0)];
    }),
    mesh = new THREE.Mesh(
      geo,
      surfaceMaterial(shared, {
        color: '#ffffff',
        roughness: 0.42,
        key: 'croissant',
        vertexPars: 'attribute float bake; varying float vBake;',
        vertex: 'vBake = bake;',
        pars: 'varying float vBake;',
        surface: /* glsl */ `
          vec2 q = vWPos.xz * .22 + vWPos.y * .13; vec4 n = texture2D(uNoise, q), f = texture2D(uNoise, q * 4.3), g = texture2D(uNoise, vec2(vWPos.x * .9 + vWPos.z * .5, vWPos.y * 2.6));
          float b = clamp(vBake * 1.05 + (n.r - .45) * .7 + (f.g - .5) * .35 + (vWNor.y - .3) * .28, 0., 1.);
          vec3 pale = vec3(.76, .43, .13), gold = vec3(.5, .19, .03), dark = vec3(.21, .062, .012);
          col = mix(pale, gold, smoothstep(.05, .5, b)); col = mix(col, dark, smoothstep(.55, 1.05, b));
          col *= .84 + .3 * g.r; col = mix(col, vec3(.9, .68, .36), smoothstep(.62, .74, g.g + .12 * f.r) * .45 * (1. - b));
          rough = .3 + .35 * f.r + .2 * (1. - b); bump = f.g * .02 + g.r * .012;`,
      }),
    );
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Macaron: zwei Schalen mit krausem Füßchen und Creme dazwischen. Radius `r`, steht auf y = 0. Liefert { object, height }. */
export function createMacaron(shared, { color = '#e5899c', cream = '#fbe9d8', r = 2 } = {}) {
  const object = new THREE.Group(),
    half = (flip) =>
      shell(40, 90, (u, v) => {
        const a = v * TAU,
          foot = smoothstep(0.24, 0.02, u),
          frill =
            foot *
            (0.045 * Math.sin(a * 61 + u * 40) +
              0.05 * Math.sin(a * 37 + 1) +
              0.05 * (fbm(a * 5, u * 9, 2, 256, 3) - 0.4)),
          q = u < 0.24 ? 1 + 0.035 * foot : Math.max(0, Math.cos((((u - 0.24) / 0.76) * Math.PI) / 2)) ** 0.52,
          h = u < 0.24 ? u * 0.62 : 0.15 + 0.46 * Math.sin((((u - 0.24) / 0.76) * Math.PI) / 2),
          R = r * (q + frill);
        return [Math.cos(a) * R, (flip ? -1 : 1) * h * r * 0.92, Math.sin(a) * R * (flip ? 1 : -1), foot];
      }),
    mat = surfaceMaterial(shared, {
      color,
      roughness: 0.55,
      key: 'macaron',
      vertexPars: 'attribute float bake; varying float vBake;',
      vertex: 'vBake = bake;',
      pars: 'varying float vBake;',
      surface: 'vec4 n = texture2D(uNoise, vWPos.xz * .3 + vWPos.y * .2), f = texture2D(uNoise, vWPos.xz * 1.9 + vWPos.y); col *= .93 + .13 * n.r; col = mix(col, col * vec3(1.12, 1.05, .92) + .05, vBake); col *= 1. - .1 * smoothstep(.6, .75, f.g); rough = mix(.38 + .2 * f.r, .95, vBake); bump = mix(f.r * .008, f.g * .08, vBake);', // prettier-ignore
    }),
    put = (geo, m, y) => {
      const o = new THREE.Mesh(geo, m);
      o.position.y = y;
      o.castShadow = o.receiveShadow = true;
      object.add(o);
    },
    low = 0.61 * r * 0.92,
    gap = 0.17 * r;
  put(half(true), mat, low);
  put(new THREE.TorusGeometry(r * 0.86, gap * 0.62, 10, 60).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: cream, roughness: 0.5 }), low + gap / 2); // prettier-ignore
  put(half(false), mat, low + gap);
  return { object, height: low * 2 + gap };
}

/** Erdbeere mit Nüsschen und Kelch, Länge `size`, liegt auf der Seite. */
export function createStrawberry(shared, size = 3.4) {
  const object = new THREE.Group(),
    k = size / 2.6,
    fruit = new THREE.Mesh(
      shell(60, 48, (u, v) => {
        const a = v * TAU,
          t = u * Math.PI,
          r = 0.98 * Math.sin(t) ** 0.78 * (1 - 0.42 * u ** 1.6) * (1 + 0.04 * Math.sin(a * 5));
        return [Math.cos(a) * r * k, Math.sin(a) * r * k, (u * 2.5 - 1.2) * k, u];
      }),
      surfaceMaterial(shared, {
        color: '#c30f18',
        roughness: 0.28,
        key: 'erdbeere',
        vertexPars: 'attribute float bake; varying float vBake; varying vec3 vL;',
        vertex: 'vBake = bake; vL = position;',
        pars: 'varying float vBake; varying vec3 vL;',
        surface: `float a = atan(vL.y, vL.x) / 6.2832; vec2 q = vec2(a * 13., vBake * 11.); q.x += .5 * mod(floor(q.y), 2.); vec2 c = fract(q) - .5; float d = length(c * vec2(1.6, .9)), seed = smoothstep(.2, .14, d), pit = smoothstep(.42, .16, d);
          vec4 n = texture2D(uNoise, q * .1); col *= .8 + .4 * n.r; col = mix(col, vec3(.92, .55, .38), smoothstep(.13, .0, vBake)); col = mix(col, vec3(.87, .56, .12), seed); rough = mix(.24 + .15 * n.g, .5, seed); bump = seed * .05 - pit * .07;`,
      }),
    ),
    green = new THREE.MeshStandardMaterial({ color: '#4c7a22', roughness: 0.7, side: THREE.DoubleSide });
  fruit.castShadow = fruit.receiveShadow = true;
  object.add(fruit);
  const leaf = new THREE.Shape([[0, 0], [0.16, 0.25], [0.13, 0.6], [0, 0.95], [-0.13, 0.6], [-0.16, 0.25]].map((p) => new THREE.Vector2(p[0] * k, p[1] * k))); // prettier-ignore
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group(),
      m = new THREE.Mesh(new THREE.ShapeGeometry(leaf, 5), green);
    m.rotation.x = 0.5 - (i % 3) * 0.28;
    m.castShadow = true;
    g.add(m);
    g.rotation.z = (i / 9) * TAU;
    g.position.z = -1.14 * k;
    object.add(g);
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * k, 0.07 * k, 0.9 * k, 10).rotateX(1.3), green);
  stem.position.set(0, 0.12 * k, -1.55 * k);
  object.add(stem);
  fruit.geometry.computeBoundingBox();
  const g = new THREE.Group();
  object.rotation.x = 0.13;
  object.position.y = 0.86 * k;
  g.add(object);
  return g;
}

/** Heidelbeeren mit Reif und Krönchen, `spots`: [x, z, r]. Ohne `crown` und in anderer Farbe sind es Trauben. */
export function createBlueberries(shared, spots, { color = '#26305c', bloom = '.36, .44, .66', crown = 1 } = {}) {
  const ball = new THREE.SphereGeometry(1, 34, 24),
    p = ball.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const d = Math.hypot(p.getX(i), p.getZ(i)),
      a = Math.atan2(p.getZ(i), p.getX(i));
    if (p.getY(i) > 0) p.setY(i, p.getY(i) * (crown ? 0.9 : 1.15) - crown * 0.2 * smoothstep(0.3, 0.12, d) + crown * 0.05 * smoothstep(0.2, 0.32, d) * smoothstep(0.5, 0.36, d) * (1 + Math.sin(a * 5))); // prettier-ignore
  }
  ball.computeVertexNormals();
  const m = new THREE.InstancedMesh(ball, surfaceMaterial(shared, { color, roughness: 0.55, key: `beere${bloom}`, surface: `vec4 n = texture2D(uNoise, vWNor.xy * .35 + vWNor.z * .2 + vWPos.x * .1); col = mix(col, vec3(${bloom}), smoothstep(.35, .65, n.r) * .55 * smoothstep(-.6, .6, vWNor.y)); rough = .45 + .4 * n.g;` }), spots.length), // prettier-ignore
    o = new THREE.Object3D(),
    r = rng(5);
  spots.forEach(([x, z, s], i) => {
    o.position.set(x, s * 0.9, z);
    o.rotation.set((r() - 0.5) * 1.5, r() * 6, (r() - 0.5) * 1.5);
    o.scale.setScalar(s);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Würfelzucker, `spots`: [x, y, z, Drehung], Kante 1,5 m. */
export function createSugar(shared, spots, size = 1.5) {
  const g = new THREE.BoxGeometry(size, size * 0.84, size, 10, 10, 10),
    p = g.attributes.position,
    h = size / 2;
  // runde, bröselige Kanten
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i),
      q = v.clone();
    q.clamp(
      new THREE.Vector3(-h + 0.12, -h * 0.84 + 0.12, -h + 0.12),
      new THREE.Vector3(h - 0.12, h * 0.84 - 0.12, h - 0.12),
    );
    v.sub(q);
    if (v.lengthSq() > 0) v.normalize().multiplyScalar(0.12);
    v.add(q);
    const k = 1 + 0.012 * Math.sin(v.x * 31 + v.y * 17) * Math.sin(v.z * 29 + v.y * 23);
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  g.computeVertexNormals();
  const m = new THREE.InstancedMesh(g, surfaceMaterial(shared, { color: '#f6f1e8', roughness: 0.75, key: 'zucker', surface: 'vec3 an = abs(vWNor); vec2 q = an.y > .6 ? vWPos.xz : an.x > .6 ? vWPos.zy : vWPos.xy; vec4 n = texture2D(uNoise, q * 1.3), f = texture2D(uNoise, q * 4.7); col *= .82 + .16 * n.r + .16 * f.g; bump = (f.g + f.r * .6) * .02; rough = .55 + .4 * f.r;', glint: 3 }), spots.length), // prettier-ignore
    o = new THREE.Object3D();
  spots.forEach(([x, y, z, t = 0], i) => {
    o.position.set(x, y + size * 0.42, z);
    o.rotation.set(0, t, 0);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Krümel, verstreut um Stellen [x, z, Radius, Anzahl]. */
export function createCrumbs(spots, color = '#c98b46') {
  const crumb = new THREE.IcosahedronGeometry(1, 4),
    q = crumb.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)],
      k = 0.62 + 0.75 * fbm(x * 1.7 + 5, y * 1.7 + z * 1.3 + 5, 3, 64, 3);
    q.setXYZ(i, x * k, y * k, z * k);
  }
  crumb.computeVertexNormals();
  const r = rng(9),
    list = spots.flatMap(([x, z, R, n]) => Array.from({ length: n }, () => {
      const a = r() * TAU,
        d = R * Math.sqrt(r());
      return [x + Math.cos(a) * d, z + Math.sin(a) * d, 0.06 + r() ** 3 * 0.26];
    })), // prettier-ignore
    m = new THREE.InstancedMesh(crumb, new THREE.MeshStandardMaterial({ color, roughness: 0.95 }), list.length), // prettier-ignore
    o = new THREE.Object3D(),
    c = new THREE.Color();
  list.forEach(([x, z, s], i) => {
    o.position.set(x, s * 0.5, z);
    o.rotation.set(r() * 6, r() * 6, r() * 6);
    o.scale.set(s, s * (0.4 + r() * 0.5), s * (0.6 + r() * 0.6));
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.setHSL(0.08, 0.2, 0.6 + 0.4 * r()));
  });
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Camembert mit fehlendem Stück, Radius `r`. */
export function createCheese(shared, r = 5.2, h = 2.6) {
  const g = new THREE.Group(),
    open = 0.75,
    rind = surfaceMaterial(shared, { color: '#f4efe2', roughness: 0.9, key: 'rinde', surface: 'vec3 an = abs(vWNor); vec2 q = an.y > .6 ? vWPos.xz : vec2(vWPos.x + vWPos.z, vWPos.y); vec4 n = texture2D(uNoise, q * .16), f = texture2D(uNoise, q * .9); col = mix(col, vec3(.72, .5, .28), smoothstep(.55, .75, n.r) * .55); col *= .86 + .22 * f.g; bump = f.g * .02 + n.r * .05;' }), // prettier-ignore
    cream = surfaceMaterial(shared, { color: '#f6dc98', roughness: 0.32, key: 'kaesecreme', surface: 'vec4 n = texture2D(uNoise, vec2(vWPos.x + vWPos.z, vWPos.y) * .4); col *= .9 + .2 * n.r; bump = n.g * .04;' }), // prettier-ignore
    shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.absarc(0, 0, r, open, TAU, false);
  shape.lineTo(0, 0);
  const wheel = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: h - 0.5, bevelSize: 0.25, bevelThickness: 0.25, bevelSegments: 4, curveSegments: 60 }).rotateX(-Math.PI / 2).translate(0, 0.25, 0), rind); // prettier-ignore
  wheel.castShadow = wheel.receiveShadow = true;
  g.add(wheel);
  // Schnittflächen, unten läuft er ein wenig aus
  for (const [a, s] of [
    [open, 1],
    [0, -1],
  ]) {
    const cut = new THREE.Mesh(new THREE.BoxGeometry(r - 0.3, h - 0.55, 0.3, 24, 10, 1), cream),
      p = cut.geometry.attributes.position;
    for (let i = 0; i < p.count; i++)
      p.setZ(
        i,
        p.getZ(i) + 0.5 * smoothstep(0.2, -1, p.getY(i)) * (0.6 + 0.4 * Math.sin(p.getX(i) * 2.2)) * (s > 0 ? 1 : -1),
      );
    cut.geometry.computeVertexNormals();
    cut.geometry.translate(r / 2 + 0.1, h / 2, 0);
    cut.rotation.y = a;
    cut.position.set(Math.sin(a) * s * 0.18, 0, Math.cos(a) * s * 0.18);
    cut.castShadow = cut.receiveShadow = true;
    g.add(cut);
  }
  return g;
}
