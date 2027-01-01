import * as THREE from 'three';
import { createThemedNet } from '../../assets/nets.js';
import { surfaceMaterial } from '../../core/materials.js';
import { LINES_GLSL } from '../../world/court.js';
import { rng } from '../../core/noise.js';

/** Schwimmender Platz: verwitterte Holzmodule auf Schwimmern. Farben und Zustand stehen in `look`. */
export const DECK = { halfX: 6.4, halfZ: 16, modX: 3.2, modZ: 3.2 };

export function createPontoon(shared, look) {
  const g = new THREE.Group(),
    { halfX: X, halfZ: Z } = DECK,
    r = rng(12);
  const add = (geo, mat, x, y, z, parent = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const deck = surfaceMaterial(shared, {
    roughness: 0.85,
    key: 'deck',
    uniforms: {
      cWood: { value: new THREE.Color(look.wood) },
      cPaint: { value: new THREE.Color(look.paint) },
      cEdge: { value: new THREE.Color(look.edgePaint) },
      cLine: { value: new THREE.Color(look.lines) },
      uWear: { value: look.wear },
      uMod: { value: new THREE.Vector2(DECK.modX, DECK.modZ) },
    },
    pars: `uniform vec3 cWood, cPaint, cEdge, cLine; uniform float uWear; uniform vec2 uMod;\n${LINES_GLSL}
      float h1(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }`,
    surface: /* glsl */ `
      vec2 p = vWPos.xz, w = max(fwidth(p), vec2(.002)); float near = smoothstep(.055, .012, max(w.y, w.x * .4));
      vec2 mc = floor(p / uMod); float pw = uMod.y / 22.;
      float pl = floor(p.y / pw); float id = h1(vec2(pl, mc.x)), id2 = h1(vec2(mc.x + 9., mc.y));
      float dg = abs(fract(p.y / pw + .5) - .5) * pw; float gap = cov(dg, .0055, w.y) * near;
      vec2 ds = abs(fract(p / uMod + .5) - .5) * uMod; float seam = max(cov(ds.x, .014, w.x), cov(ds.y, .014, w.y));
      vec4 gr = texture2D(uNoise, vec2(p.x * .22 + id * 7., p.y * 2.6 + id * 3.)), big = texture2D(uNoise, p * .055), mid = texture2D(uNoise, p * .31), fine = texture2D(uNoise, p * vec2(.9, 3.1) + id);
      vec3 wood = cWood * (.55 + .5 * id * .6 + .7 * gr.r * gr.r + .15 * fine.b) * (.9 + .2 * id2);
      // Die Fasern biegen sich pro Brett um einen eigenen Ast. Feine Ringe in der Ferne ausblenden.
      vec2 knot = vec2((fract(p.x / uMod.x) - .16 - .68 * id) * uMod.x, (fract(p.y / pw) - .5) * pw);
      float rings = length(knot * vec2(.37, 1.)) + gr.b * .012;
      float grain = sin(255. * rings + 3. * gr.r) * (1. - smoothstep(.005, .025, w.y));
      wood *= 1. + (.1 * grain - .26 * (1. - smoothstep(.003,.027,rings))) * (1. - smoothstep(.04,.18,rings));
      wood = mix(wood, wood * vec3(.62, .66, .5), smoothstep(.55, .75, big.g) * .6);
      float inCourt = cov(p.x, 4.145, w.x) * cov(p.y, 11.93, w.y);
      vec3 paint = mix(cEdge, cPaint, inCourt) * (.78 + .3 * big.r + .16 * id + .12 * fine.r);
      float flake = big.r * .34 + mid.r * .3 + gr.g * .22 + fine.g * .14 + (id - .5) * .12;
      float worn = smoothstep(.0, .05, flake - mix(.72, .47, uWear)) ;
      worn = max(worn, (1. - smoothstep(.004, .02, dg)) * near * .7);
      worn = max(worn, smoothstep(2.6, .3, length((p - vec2(0., sign(p.y) * 11.6)) * vec2(.55, 1.4))) * smoothstep(.4, .6, mid.g + gr.r * .2) * .8);
      worn = max(worn, smoothstep(.5, .0, min(6.4 - abs(p.x), 16. - abs(p.y))) * smoothstep(.35, .6, mid.r + .1));
      col = mix(paint, wood, clamp(worn, 0., 1.));
      float line = courtLines(p, w) * (1. - smoothstep(.0, .07, flake - .61) * .45);
      col = mix(col, cLine * (.85 + .2 * fine.r), line * .93);
      col = mix(col, vec3(.012, .012, .01), max(gap * .56, seam * .59) * (1. - line * .65));
      vec2 nail = abs(vec2(ds.x - .12, fract(p.y / pw) * pw - pw * .5)); col = mix(col, vec3(.09, .045, .025), (1. - smoothstep(.006, .012, length(nail))) * near);
      float dark = smoothstep(.5, .72, texture2D(uNoise, p * .11 + .3).r + (1. - smoothstep(0., 1.3, 6.4 - abs(p.x))) * .13); float wet = clamp(dark * .55 + uWet, 0., 1.);
      col *= 1. - wet * .42; float pud = smoothstep(.56, .66, big.r + mid.r * .12) * uWet;
      // Die griffige Spielfläche bleibt auch nach dem Schauer matt. Am Rand spiegeln sich Himmel und Licht.
      rough = mix(mix(.74, .91, worn), .19, wet * .72); rough = mix(rough, .06, pud);
      rough = mix(rough, max(rough, .87 - .20 * uWet), max(inCourt, line));
      col = mix(col, vec3(.8, .84, .89), uSnow * smoothstep(.38, .62, mid.r * .5 + big.g * .5) * .8);
      bump = ((gr.r * .0035 + fine.b * .001) * (1. - pud) - gap * .006 - seam * .005 + id * .002) * near;`,
  });
  const top = add(new THREE.PlaneGeometry(X * 2, Z * 2).rotateX(-Math.PI / 2), deck, 0, 0, 0);
  top.castShadow = false;

  const beam = surfaceMaterial(shared, {
    color: look.wood,
    roughness: 0.9,
    key: 'beam',
    surface:
      'vec4 n = texture2D(uNoise, vec2(vWPos.x * .3 + vWPos.z * .3, vWPos.y * 3.)); col *= .35 + .9 * n.r; col *= mix(.3, 1., smoothstep(-.42, -.12, vWPos.y)); bump = n.r * .01; rough = .8;',
  });
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(X * 2 + 0.16, 0.26, 0.09), beam, 0, -0.115, s * (Z + 0.035));
    add(new THREE.BoxGeometry(0.09, 0.26, Z * 2 + 0.16), beam, s * (X + 0.035), -0.115, 0);
  }
  // Schwimmer unter den Modulen
  const floats = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.33, 0.33, 2.7, 18).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: look.floats, roughness: 0.45 }),
    2 * 10 + 8,
  );
  const m4 = new THREE.Matrix4(),
    rot = new THREE.Matrix4().makeRotationY(Math.PI / 2);
  let n = 0;
  for (const s of [-1, 1])
    for (let i = 0; i < 10; i++) floats.setMatrixAt(n++, m4.makeTranslation(s * (X - 0.4), -0.5, -Z + 1.6 + i * 3.2));
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      floats.setMatrixAt(n++, m4.makeTranslation(-X + 1.6 + i * 3.2, -0.5, s * (Z - 0.4)).multiply(rot));
  g.add(floats);

  // Poller, Taue, Reifen, Rettungsringe
  const iron = surfaceMaterial(shared, {
    color: '#2e2c2a',
    roughness: 0.55,
    metalness: 0.5,
    key: 'iron',
    surface:
      'vec4 n = texture2D(uNoise, vWPos.xy + vWPos.zx); col = mix(col, vec3(.21,.075,.03), smoothstep(.42,.58,n.r)); rough = mix(.45,.9,n.r);',
  });
  const rope = surfaceMaterial(shared, {
    color: '#a08a62',
    roughness: 1,
    key: 'rope',
    surface: 'col *= .6 + .5 * step(.5, fract((vWPos.x + vWPos.y + vWPos.z) * 26.));',
  });
  const rubber = new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.92 });
  for (const s of [-1, 1]) {
    for (const z of [-14.6, -5, 5, 14.6]) {
      const b = new THREE.Group();
      b.position.set(s * (X - 0.28), 0, z);
      g.add(b);
      add(new THREE.CylinderGeometry(0.075, 0.09, 0.3, 14), iron, 0, 0.15, 0, b);
      add(new THREE.SphereGeometry(0.11, 14, 8).scale(1, 0.55, 1), iron, 0, 0.31, 0, b);
      for (let i = 0; i < 3; i++)
        add(new THREE.TorusGeometry(0.105, 0.021, 6, 18).rotateX(Math.PI / 2), rope, 0, 0.07 + i * 0.04, 0, b);
      const drop = new THREE.CatmullRomCurve3(
        [
          [0, 0.12, 0],
          [s * 0.3, 0.04, 0.1],
          [s * 0.42, -0.4, 0.25],
          [s * 0.7, -1, 0.5],
        ].map((v) => new THREE.Vector3(...v)),
      );
      add(new THREE.TubeGeometry(drop, 14, 0.02, 6), rope, 0, 0, 0, b);
    }
    for (let i = 0; i < 6; i++)
      add(
        new THREE.TorusGeometry(0.25, 0.1, 10, 24).rotateY(Math.PI / 2),
        rubber,
        s * (X + 0.16),
        -0.3 - r() * 0.06,
        -13.2 + i * 5.2 + r() * 0.6,
      );
  }
  const white = new THREE.MeshStandardMaterial({ color: '#d9d4c7', roughness: 0.7 }),
    red = new THREE.MeshStandardMaterial({ color: '#b5351f', roughness: 0.7 });
  const ring = new THREE.Group();
  add(new THREE.TorusGeometry(0.3, 0.075, 12, 32), white, 0, 0, 0, ring);
  for (let i = 0; i < 4; i++) {
    const q = add(new THREE.TorusGeometry(0.3, 0.078, 12, 8, 0.45), red, 0, 0, 0, ring);
    q.rotation.z = (i * Math.PI) / 2 + 0.55;
  }

  // Laternenpfosten an den Ecken, nachts leuchten sie
  const poles = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 0, 1]) {
      const p = new THREE.Group();
      p.position.set(sx * (X - 0.22), 0, sz * (Z - 0.5));
      g.add(p);
      if (sz === 0) p.position.x = sx * (X - 0.16);
      add(new THREE.CylinderGeometry(0.05, 0.065, 3.3, 12), beam, 0, 1.65, 0, p);
      const arm = add(
        new THREE.CylinderGeometry(0.018, 0.018, 0.5, 8).rotateZ(Math.PI / 2),
        iron,
        -sx * 0.22,
        3.2,
        0,
        p,
      );
      arm.castShadow = false;
      const lamp = new THREE.Group();
      lamp.position.set(-sx * 0.42, 2.92, 0);
      p.add(lamp);
      add(new THREE.CylinderGeometry(0.03, 0.12, 0.1, 10), iron, 0, 0.17, 0, lamp);
      add(new THREE.CylinderGeometry(0.1, 0.1, 0.035, 10), iron, 0, -0.14, 0, lamp);
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.085, 0.25, 12),
        new THREE.MeshStandardMaterial({
          color: '#d9d2b8',
          roughness: 0.2,
          emissive: '#ffb45a',
          emissiveIntensity: 0,
          transparent: true,
          opacity: 0.85,
        }),
      );
      lamp.add(glass);
      if (sz === -1 && sx === 1) {
        const c = ring.clone();
        c.position.set(0, 1.25, 0.1);
        p.add(c);
      }
      poles.push({ x: p.position.x - sx * 0.42, y: 2.9, z: p.position.z, glass, lamp });
    }
  // Seilkiste und aufgeschossenes Tau
  for (let i = 0; i < 5; i++)
    add(
      new THREE.TorusGeometry(0.34 - i * 0.045, 0.03, 6, 28).rotateX(Math.PI / 2),
      rope,
      -X + 0.8,
      0.03 + (i % 2) * 0.035,
      -13.4,
    );
  add(new THREE.BoxGeometry(0.8, 0.42, 0.5), beam, X - 0.85, 0.21, -14.3).rotation.y = 0.12;

  g.add(createThemedNet(shared, 'tau'));
  return { group: g, poles };
}
