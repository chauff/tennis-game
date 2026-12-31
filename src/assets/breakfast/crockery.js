import * as THREE from 'three';
import { canvasTexture, surfaceMaterial } from '../../core/materials.js';

const lathe = (pts, n = 72) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(pts.length * 9), n); // prettier-ignore
const put = (g, geo, m, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = !m.transparent;
  o.receiveShadow = true;
  g.add(o);
  return o;
};

/** Glasiertes Porzellan, `band`: farbiger Streifen in der Höhe [von, bis] (Weltmeter), dazu eine Goldlinie. */
const porcelain = (shared, { color = '#f7f4ee', band = '#17463a', at = [99, 100] } = {}) =>
  surfaceMaterial(shared, {
    color,
    roughness: 0.12,
    side: THREE.DoubleSide,
    envMapIntensity: 1.1,
    key: 'porzellan',
    uniforms: { cBand: { value: new THREE.Color(band) }, uBand: { value: new THREE.Vector2(...at) } },
    pars: 'uniform vec3 cBand; uniform vec2 uBand;',
    surface: 'float y = vWPos.y, w = fwidth(y) + .001, on = clamp((y - uBand.x) / w, 0., 1.) * clamp((uBand.y - y) / w, 0., 1.), rim = cov(y - uBand.y - .1, .05, w) + cov(y - uBand.x + .1, .05, w); col = mix(col, cBand, on); col = mix(col, vec3(.62, .4, .12), clamp(rim, 0., 1.)); rough = .1 + .08 * texture2D(uNoise, vWPos.xz * .2).r;', // prettier-ignore
  });
const silver = () => new THREE.MeshStandardMaterial({ color: '#d9dce0', roughness: 0.16, metalness: 0.96 });

/** Kaffeelöffel, liegt der Länge nach auf z, `size`: Länge. */
export function createSpoon(size = 7.5) {
  const g = new THREE.Group(),
    k = size / 7.5,
    m = silver(),
    bowl = new THREE.SphereGeometry(1, 32, 18, 0, 6.2832, 1.5, 1.6416).scale(0.82 * k, 0.4 * k, 1.25 * k);
  m.side = THREE.DoubleSide;
  put(g, bowl, m, 0, 0.42 * k, 2.6 * k);
  const s = new THREE.Shape([[-0.12, 1.5], [0.12, 1.5], [0.15, -1.5], [0.34, -3.4], [0.2, -3.85], [-0.2, -3.85], [-0.34, -3.4], [-0.15, -1.5]].map(([x, y]) => new THREE.Vector2(x * k, -y * k))); // prettier-ignore
  put(g, new THREE.ExtrudeGeometry(s, { depth: 0.1 * k, bevelSize: 0.03 * k, bevelThickness: 0.03 * k, bevelSegments: 3 }).rotateX(Math.PI / 2 + 0.05), m, 0, 0.44 * k, 0); // prettier-ignore
  return g;
}

/** Streichmesser, liegt der Länge nach auf z. */
export function createKnife(size = 17) {
  const g = new THREE.Group(),
    k = size / 17,
    s = new THREE.Shape();
  s.moveTo(-0.42 * k, 8 * k);
  s.bezierCurveTo(-0.6 * k, 4 * k, -0.42 * k, 1.5 * k, -0.4 * k, 0.6 * k);
  s.lineTo(0.42 * k, 0.6 * k);
  s.bezierCurveTo(0.62 * k, 2 * k, 1.05 * k, 7.4 * k, 0.55 * k, 8.4 * k);
  s.bezierCurveTo(0.2 * k, 8.8 * k, -0.25 * k, 8.6 * k, -0.42 * k, 8 * k);
  put(g, new THREE.ExtrudeGeometry(s, { depth: 0.06 * k, bevelSize: 0.05 * k, bevelThickness: 0.04 * k, bevelSegments: 3 }).rotateX(-Math.PI / 2), silver(), 0, 0.12 * k, 0); // prettier-ignore
  put(g, new THREE.CapsuleGeometry(0.42 * k, 7 * k, 8, 22).rotateX(Math.PI / 2).scale(1, 0.62, 1), new THREE.MeshStandardMaterial({ color: '#a3201f', roughness: 0.28 }), 0, 0.28 * k, 4.2 * k); // prettier-ignore
  put(
    g,
    new THREE.CylinderGeometry(0.44 * k, 0.44 * k, 0.4 * k, 22).rotateX(Math.PI / 2).scale(1, 0.62, 1),
    silver(),
    0,
    0.28 * k,
    0.25 * k,
  );
  return g;
}

/** Teller, Radius `r`. */
export function createPlate(shared, r = 7.5) {
  const g = new THREE.Group();
  put(g, lathe([[0, 0.28], [r * 0.6, 0.28], [r * 0.7, 0.4], [r * 0.94, 0.95], [r, 1.06], [r * 0.99, 0.94], [r * 0.7, 0.18], [r * 0.6, 0.02], [0, 0.02]]), porcelain(shared, { at: [0.84, 0.97] })); // prettier-ignore
  return g;
}

/** Tasse Kaffee auf Untertasse, mit Löffel. Radius der Tasse etwa `r`. `steam`: Stelle über dem Kaffee. */
export function createCoffeeCup(shared, r = 3) {
  const g = new THREE.Group(),
    k = r / 3,
    white = porcelain(shared, { at: [3.9 * k, 4.75 * k] }),
    S = (p) => p.map(([x, y]) => [x * k, y * k]);
  put(g, lathe(S([[0, 0.3], [1.6, 0.3], [1.9, 0.42], [2.8, 0.5], [4.6, 0.95], [5.3, 1.2], [5.25, 1.06], [4.2, 0.62], [2.4, 0.16], [1.9, 0.02], [0, 0.02]])), white); // prettier-ignore
  put(g, lathe(S([[0, 0.7], [1.2, 0.7], [1.3, 0.42], [1.55, 0.45], [1.75, 0.95], [2.35, 1.9], [2.8, 3.2], [3.0, 5.0], [3.04, 5.16], [2.93, 5.2], [2.84, 5.02], [2.62, 3.3], [2.15, 2.0], [1.2, 1.2], [0, 1.1]])), white); // prettier-ignore
  const handle = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[2.75, 4.5], [3.7, 4.75], [4.5, 4.1], [4.45, 3.0], [3.6, 2.1], [2.35, 1.95]].map(([x, y]) => new THREE.Vector3(x * k, y * k, 0))), 48, 0.27 * k, 14).scale(1, 1, 1.5); // prettier-ignore
  put(g, handle, white);
  const coffee = surfaceMaterial(shared, {
    color: '#2a1206',
    roughness: 0.16,
    key: 'crema',
    vertexPars: 'varying vec2 vC;',
    vertex: 'vC = position.xz;',
    pars: 'varying vec2 vC;',
    surface: `float d = length(vC) / ${(2.85 * k).toFixed(2)}, a = atan(vC.y, vC.x) + uTime * .03; vec2 q = vec2(cos(a + d * 3.), sin(a + d * 3.)) * d; vec4 n = texture2D(uNoise, q * .22), f = texture2D(uNoise, q * 1.1);
      float foam = smoothstep(.42, .58, n.r + .3 * (f.g - .5) + .22 * smoothstep(.75, 1., d)); col = mix(col, vec3(.55, .28, .1), foam * .85); col = mix(col, vec3(.72, .45, .2), smoothstep(.62, .7, f.r * .7 + n.g * .4) * foam * .6); rough = mix(.1, .55, foam); bump = foam * .02;`,
  });
  put(g, new THREE.CircleGeometry(2.86 * k, 60).rotateX(-Math.PI / 2), coffee, 0, 4.5 * k, 0);
  const spoon = createSpoon(7 * k);
  spoon.position.set(-1.6 * k, 0.72 * k, 3.5 * k);
  spoon.rotation.set(0.0, 1.35, -0.06);
  g.add(spoon);
  return { object: g, steam: 4.7 * k };
}

const glass = (o = {}) =>
  new THREE.MeshPhysicalMaterial({ color: '#0c1014', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.14, side: THREE.DoubleSide, envMapIntensity: 2, specularIntensity: 1, clearcoat: 1, depthWrite: false, ...o }); // prettier-ignore

/** Durchscheinende Flüssigkeit oder Marmelade: leuchtet, wo die Sonne von hinten hineinfällt. */
const liquid = (shared, color, deep, { grain = 0, sun } = {}) =>
  surfaceMaterial(shared, {
    color,
    roughness: 0.1,
    key: `saft${grain}`,
    uniforms: { cDeep: { value: new THREE.Color(deep) }, uBackSun: { value: sun ?? new THREE.Vector3(0, 1, 0) } },
    pars: 'uniform vec3 cDeep, uBackSun;',
    surface: `vec3 v = normalize(cameraPosition - vWPos); float thin = 1. - abs(dot(v, normalize(vWNor))), back = clamp(.5 - .5 * dot(vWNor, uBackSun), 0., 1.); vec4 n = texture2D(uNoise, vec2(vWPos.x + vWPos.z, vWPos.y) * .35), f = texture2D(uNoise, vec2(vWPos.x - vWPos.z, vWPos.y) * .9);
      col = mix(cDeep, col, clamp(.25 + thin * .5 + back * .5, 0., 1.)); ${grain ? 'col = mix(col, cDeep * .7, smoothstep(.5, .66, n.r) * .7); col = mix(col, col * 1.6 + .02, smoothstep(.6, .7, f.g) * .5); bump = n.r * .1;' : 'col *= .94 + .12 * n.r;'}`,
  });

/** Marmeladenglas mit kariertem Deckchen und Schild. */
export function createJamJar(shared, { r = 2.6, h = 6, sun } = {}) {
  const g = new THREE.Group();
  put(g, lathe([[0, 0.25], [r * 0.86, 0.25], [r * 0.93, 0.6], [r * 0.93, h * 0.78], [r * 0.8, h * 0.84], [0, h * 0.84]]), liquid(shared, '#e01a22', '#4a0309', { grain: 1, sun })); // prettier-ignore
  const shellGlass = put(g, lathe([[0, 0.02], [r * 0.9, 0.02], [r, 0.4], [r, h * 0.8], [r * 0.86, h * 0.92], [r * 0.86, h]]), glass({ opacity: 0.2 })); // prettier-ignore
  shellGlass.renderOrder = 2;
  const check = canvasTexture(256, 256, (c, q, w) => {
    c.fillStyle = '#fbf5ea';
    c.fillRect(0, 0, w, w);
    c.fillStyle = 'rgba(190,24,34,.55)';
    for (let i = 0; i < 4; i++) {
      c.fillRect(i * 64, 0, 32, w);
      c.fillRect(0, i * 64, w, 32);
    }
  });
  check.wrapS = check.wrapT = THREE.RepeatWrapping;
  check.repeat.set(9, 2.4);
  const cloth = new THREE.MeshStandardMaterial({ map: check, roughness: 0.95, side: THREE.DoubleSide }),
    lid = check.clone();
  lid.repeat.set(3, 3);
  const skirt = new THREE.CylinderGeometry(r * 0.93, r * 1.28, 1.15, 90, 6, true),
    p = skirt.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      d = 0.5 - p.getY(i) / 1.15,
      w = 1 + d * 0.09 * Math.sin(a * 19 + Math.sin(a * 3));
    p.setXYZ(i, p.getX(i) * w, p.getY(i) + d * 0.12 * Math.sin(a * 4), p.getZ(i) * w);
  }
  skirt.computeVertexNormals();
  put(g, skirt, cloth, 0, h * 0.98, 0);
  put(g, new THREE.SphereGeometry(r * 0.94, 48, 10, 0, 6.2832, 0, 1.5708).scale(1, 0.13, 1), new THREE.MeshStandardMaterial({ map: lid, roughness: 0.95 }), 0, h * 0.98 + 0.55, 0); // prettier-ignore
  put(g, new THREE.TorusGeometry(r * 0.94, 0.09, 8, 60).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#b5122a', roughness: 0.6 }), 0, h * 0.98 + 0.42, 0); // prettier-ignore
  const label = canvasTexture(512, 320, (c, q, w, H) => {
    c.fillStyle = '#fbf4e2';
    c.fillRect(0, 0, w, H);
    c.strokeStyle = '#8e1420';
    c.lineWidth = 9;
    c.strokeRect(18, 18, w - 36, H - 36);
    c.lineWidth = 2;
    c.strokeRect(32, 32, w - 64, H - 64);
    c.fillStyle = '#5a1018';
    c.textAlign = 'center';
    c.font = 'italic 700 74px Georgia, serif';
    c.fillText('Confiture', w / 2, 128);
    c.font = '700 40px Georgia, serif';
    c.fillText('DE FRAISES', w / 2, 190);
    c.font = 'italic 32px Georgia, serif';
    c.fillText('Grand-mère', w / 2, 248);
  });
  const arc = 1.5;
  put(g, new THREE.CylinderGeometry(r * 1.012, r * 1.012, r * 1.05, 30, 1, true, -arc / 2, arc), new THREE.MeshStandardMaterial({ map: label, roughness: 0.85 }), 0, h * 0.43, 0); // prettier-ignore
  return g;
}

/** Glas Orangensaft mit Orangenscheibe am Rand. */
export function createJuice(shared, { r = 2.7, h = 9.5, sun } = {}) {
  const g = new THREE.Group();
  put(
    g,
    lathe([
      [0, 0.7],
      [r * 0.72, 0.7],
      [r * 0.78, 1],
      [r * 0.92, h * 0.78],
      [0, h * 0.78],
    ]),
    liquid(shared, '#ff9d17', '#c94e02', { sun }),
  );
  put(g, lathe([[0, 0.04], [r * 0.74, 0.04], [r * 0.8, 0.5], [r, h], [r * 0.965, h], [r * 0.77, 0.75], [0, 0.6]]), glass()).renderOrder = 2; // prettier-ignore
  const face = canvasTexture(256, 256, (c) => {
      c.fillStyle = '#e8860f';
      c.beginPath();
      c.arc(128, 128, 126, 0, 7);
      c.fill();
      c.fillStyle = '#fff0cf';
      c.beginPath();
      c.arc(128, 128, 114, 0, 7);
      c.fill();
      for (let i = 0; i < 10; i++) {
        c.fillStyle = i % 2 ? '#f79a1c' : '#fba62f';
        c.beginPath();
        c.moveTo(128, 128);
        c.arc(128, 128, 104, i * 0.6283 + 0.05, (i + 1) * 0.6283 - 0.05);
        c.fill();
      }
    }),
    rind = new THREE.MeshStandardMaterial({ color: '#e8860f', roughness: 0.6 }),
    pulp = new THREE.MeshStandardMaterial({ map: face, roughness: 0.35 });
  const slice = put(g, new THREE.CylinderGeometry(1.7, 1.7, 0.34, 44), [rind, pulp, pulp], -r * 0.9, h + 0.3, 0.6);
  slice.rotation.set(Math.PI / 2, 0, 0.25);
  return g;
}

/** Glas Rotwein auf Stiel. */
export function createWineGlass(shared, { r = 3.1, h = 14, sun } = {}) {
  const g = new THREE.Group(),
    base = h * 0.45;
  put(g, lathe([[0, base + 0.55], [r * 0.55, base + 0.95], [r * 0.88, base + 2.1], [r * 0.94, base + 3.1], [0, base + 3.1]]), liquid(shared, '#4a0412', '#140105', { sun })); // prettier-ignore
  put(g, lathe([[0, 0.05], [r * 0.86, 0.06], [r * 0.84, 0.16], [0.4, 0.42], [0.2, 1.2], [0.19, base - 0.6], [0.32, base], [r * 0.62, base + 0.75], [r * 0.97, base + 2.4], [r * 0.95, h * 0.82], [r * 0.76, h]]), glass({ opacity: 0.2 })).renderOrder = 2; // prettier-ignore
  return g;
}
