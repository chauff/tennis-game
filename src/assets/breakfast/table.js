import * as THREE from 'three';
import { canvasTexture, surfaceMaterial } from '../../core/materials.js';
import { noiseTexture, rng } from '../../core/noise.js';
import { LINES_GLSL } from '../../world/court.js';

/** Runder Bistrotisch: polierter Marmor mit Messingrand. In der Platte spiegelt sich die unscharfe Straße. */
export function createBistroTable(shared, { radius = 30, center = [0, -4], view, wet = 0, color = '#ece7df' } = {}) {
  const g = new THREE.Group(),
    marble = surfaceMaterial(shared, {
      color,
      roughness: 0.2,
      key: `bistromarmor${wet ? '-nass' : ''}`,
      uniforms: { uView: { value: view.map }, uSpan: { value: view.span }, uShine: { value: view.shine } },
      pars: 'uniform sampler2D uView; uniform vec4 uSpan; uniform float uShine;',
      surface: /* glsl */ `
        vec2 p = vWPos.xz; vec4 n = texture2D(uNoise, p * .011), m = texture2D(uNoise, p * .045 + n.rg * .35), f = texture2D(uNoise, p * .19 + n.gb * .2);
        float v = abs(n.r + (m.r - .5) * .34 - .47), fine = abs(m.g + (f.r - .5) * .5 - .5);
        col *= .93 + .12 * m.b; col = mix(col, vec3(.36, .36, .4), smoothstep(.06, .0, v) * .7); col = mix(col, vec3(.6, .53, .44), smoothstep(.022, .0, fine) * smoothstep(.35, .6, n.g) * .5);
        ${wet ? 'float film = smoothstep(.44, .56, n.b * .6 + m.g * .5); col *= 1. - .3 * film; rough = mix(.24 + .1 * f.g, .04, film);' : 'rough = .16 + .1 * f.g;'}
        vec3 ray = reflect(normalize(vWPos - cameraPosition), normalize(vec3((f.r - .5) * .05, 1., (m.r - .5) * .05)));
        vec2 at = vec2(atan(ray.x, -ray.z), ray.y / max(.05, length(ray.xz))); at = (vec2(degrees(at.x), degrees(atan(at.y))) - uSpan.xy) / uSpan.zw;
        float fres = .05 + .75 * pow(1. - abs(normalize(cameraPosition - vWPos).y), 3.);
        totalEmissiveRadiance += textureLod(uView, clamp(at, .01, .99), 0.).rgb * uShine * fres${wet ? ' * (1. + film)' : ''};`,
    }),
    put = (geo, m, y) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(center[0], y, center[1]);
      o.receiveShadow = true;
      g.add(o);
      return o;
    };
  put(new THREE.CylinderGeometry(radius, radius, 1.1, 128), marble, -0.56);
  const brass = new THREE.MeshStandardMaterial({ color: '#c89a4a', roughness: 0.22, metalness: 0.95 });
  put(new THREE.TorusGeometry(radius + 0.1, 0.72, 14, 160).rotateX(Math.PI / 2), brass, -0.66);
  return g;
}

/** Platzdeckchen aus Leinen mit gesticktem Tennisfeld, Kante mit Fransen. `half`: halbe Breite und Länge. */
export function createPlacemat(
  shared,
  { half = [7.1, 15.6], color = '#24406c', trim = '#f3efe4', line = '#fbf7ec' } = {},
) {
  const g = new THREE.Group(),
    [X, Z] = half,
    H = 0.12,
    linen = surfaceMaterial(shared, {
      color,
      roughness: 0.95,
      key: 'platzdeckchen',
      uniforms: { cTrim: { value: new THREE.Color(trim) }, cLine: { value: new THREE.Color(line) } },
      pars: `uniform vec3 cTrim, cLine; ${LINES_GLSL}`,
      surface: /* glsl */ `
        vec2 p = vWPos.xz, w = max(fwidth(p), vec2(.002)); vec4 n = texture2D(uNoise, p * .05), f = texture2D(uNoise, p * vec2(.7, .05)), k = texture2D(uNoise, p * vec2(.05, .7));
        // Leinwandbindung: Faden über Faden, aus der Ferne nur noch unregelmäßige Streifen
        vec2 t = p / .055, c = floor(t), q = fract(t) - .5; float over = mod(c.x + c.y, 2.), near = smoothstep(.05, .012, w.y), hill = over > .5 ? cos(q.x * 3.1) * (.75 + .25 * cos(q.y * 6.2)) : cos(q.y * 3.1) * (.75 + .25 * cos(q.x * 6.2));
        float slub = mix(f.r, k.r, over * near + .5 * (1. - near));
        col *= .78 + .34 * slub + .2 * (n.r - .5); col *= mix(1., .62 + .48 * hill, near); bump = hill * .008 * near + n.g * .02;
        // Rand mit Hohlsaum und zwei Streifen
        vec2 e = vec2(${X.toFixed(2)}, ${Z.toFixed(2)}) - abs(p); float d = min(e.x, e.y); col = mix(col, cTrim * (.8 + .3 * slub), cov(d - .62, .13, max(w.x, w.y)) + cov(d - .95, .035, max(w.x, w.y)));
        // Die Linien sind gestickt: Plattstich schräg über die Naht
        float L = courtLinesWide(p, w, .012), st = sin((p.x * .6 + p.y) * 70.), sn = smoothstep(.09, .03, max(w.x, w.y)); col = mix(col, cLine * (.9 + .1 * f.g) * mix(1., .84 + .2 * st, sn), L); rough = mix(.95, .62, L); bump += L * (.02 + .006 * st * sn);
        totalEmissiveRadiance += cLine * L * .03;`,
    });
  const m = new THREE.Mesh(new THREE.BoxGeometry(X * 2, H, Z * 2).translate(0, -H / 2, 0), linen);
  m.receiveShadow = m.castShadow = true;
  g.add(m);
  // Fransen an den Stirnseiten
  const r = rng(7),
    n = 190,
    thread = new THREE.CylinderGeometry(0.02, 0.012, 1, 5).translate(0, -0.5, 0).rotateX(Math.PI / 2),
    fringe = new THREE.InstancedMesh(thread, new THREE.MeshStandardMaterial({ color: trim, roughness: 1 }), n * 2),
    o = new THREE.Object3D();
  for (let i = 0; i < n * 2; i++) {
    const s = i < n ? 1 : -1;
    o.position.set(-X + (((i % n) + 0.5) / n) * X * 2, -0.075, s * (Z - 0.02));
    o.rotation.set(0.03 * s, (s > 0 ? Math.PI : 0) + (r() - 0.5) * 0.5, 0);
    o.scale.set(1, 1, 0.55 + r() * 0.2);
    o.updateMatrix();
    fringe.setMatrixAt(i, o.matrix);
  }
  fringe.castShadow = true;
  g.add(fringe);
  return { object: g, height: H };
}

/** Gefaltete Zeitung, liegt flach. `size`: [Breite, Länge]. */
export function createNewspaper(size = [15, 20], seed = 3) {
  const g = new THREE.Group(),
    map = canvasTexture(
      1024,
      1365,
      (c, r, w, h) => {
        c.fillStyle = '#efe9da';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#1b1915';
        c.textAlign = 'center';
        c.font = '700 124px "Times New Roman", serif';
        c.fillText('La Miette', w / 2, 128);
        c.fillRect(40, 160, w - 80, 5);
        c.font = '26px Georgia, serif';
        c.fillText('LE QUOTIDIEN DU PETIT DÉJEUNER   ·   1 €', w / 2, 200);
        c.fillRect(40, 218, w - 80, 2);
        c.font = '700 82px Georgia, serif';
        c.fillText('Jeu, set et croissant !', w / 2, 316);
        // Bild: ein Schläger und ein Croissant
        c.fillStyle = '#b9b2a2';
        c.fillRect(48, 356, 560, 380);
        c.strokeStyle = '#3b372f';
        c.lineWidth = 15;
        c.beginPath();
        c.ellipse(220, 510, 82, 108, -0.5, 0, 7);
        c.moveTo(272, 604);
        c.lineTo(330, 700);
        c.stroke();
        c.lineWidth = 3;
        for (let i = -3; i < 4; i++) {
          c.beginPath();
          c.moveTo(220 + i * 22 - 46, 510 - 78 + Math.abs(i) * 14);
          c.lineTo(220 + i * 22 + 46, 510 + 78 - Math.abs(i) * 14);
          c.stroke();
        }
        c.lineWidth = 62;
        c.lineCap = 'round';
        c.beginPath();
        c.arc(450, 620, 86, Math.PI * 1.08, Math.PI * 1.92);
        c.stroke();
        c.fillStyle = '#4b463c';
        const text = (x, y, W, H) => {
          for (let q = y; q < y + H; q += 17)
            c.fillRect(x, q, W * (r() < 0.12 ? 0.5 + r() * 0.4 : 0.95 + r() * 0.05), 7);
        };
        text(640, 360, 336, 380);
        for (let i = 0; i < 4; i++) text(48 + i * 236, 780, 210, h - 830);
      },
      seed,
    ),
    paper = new THREE.MeshStandardMaterial({ color: '#e6dfcd', roughness: 0.95 }),
    print = new THREE.MeshStandardMaterial({ map, roughness: 0.92 });
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(size[0] - (i % 2) * 0.16, 0.1, size[1] - i * 0.09), i === 3 ? [paper, paper, print, paper, paper, paper] : paper); // prettier-ignore
    m.position.set((i % 2) * 0.07, 0.05 + i * 0.105, i * 0.03);
    m.rotation.y = i * 0.004;
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

/** Weiche Kontaktschatten unter großen Dingen, `spots`: [x, z, Radius, Stärke, Streckung]. */
export function createContact(spots) {
  const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    m = new THREE.InstancedMesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        vertexShader: 'varying vec2 vU; varying float vK; void main(){ vU = uv * 2. - 1.; vK = instanceColor.r; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', // prettier-ignore
        fragmentShader: 'varying vec2 vU; varying float vK; void main(){ float d = length(vU); gl_FragColor = vec4(.05, .04, .06, vK * pow(max(0., 1. - d), 1.4)); }', // prettier-ignore
      }),
      spots.length,
    ),
    o = new THREE.Object3D(),
    c = new THREE.Color();
  spots.forEach(([x, z, r, k = 0.6, long = 1], i) => {
    o.position.set(x, 0.012, z);
    o.scale.set(r, 1, r * long);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.setRGB(k, k, k));
  });
  m.renderOrder = 1;
  return m;
}

/** Dünne Dampffahne über einer heißen Tasse, dreht sich zur Kamera. */
export function createWisp({ width = 5, height = 9, strength = 0.35, color = '#ffffff' } = {}) {
  const u = { uNoise: { value: noiseTexture() }, uTime: { value: 0 }, cCol: { value: new THREE.Color(color) } },
    object = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
      new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 vU; void main(){ vU = uv; vec4 c = modelViewMatrix * vec4(0., position.y * ${height.toFixed(1)}, 0., 1.); c.x += position.x * ${width.toFixed(1)}; gl_Position = projectionMatrix * c; }`,
        fragmentShader: `uniform sampler2D uNoise; uniform float uTime; uniform vec3 cCol; varying vec2 vU;
          void main(){ float y = vU.y, t = uTime; float sway = (texture2D(uNoise, vec2(.13, y * .22 - t * .045)).r - .5) * 1.1 * y; float x = (vU.x - .5) * 2. + sway;
            float a = texture2D(uNoise, vec2(x * .22 + .3, y * .26 - t * .06)).g, b = texture2D(uNoise, vec2(x * .5 - t * .01, y * .5 - t * .11)).r;
            float curl = smoothstep(.16, .0, abs(a - .5 + (b - .5) * .35)); float k = curl * smoothstep(.75 + .25 * y, .1, abs(x)) * smoothstep(0., .12, y) * smoothstep(1., .35, y);
            gl_FragColor = vec4(cCol, k * ${strength.toFixed(2)}); }`,
      }),
    );
  object.renderOrder = 4;
  object.frustumCulled = false;
  return { object, update: (dt) => (u.uTime.value += dt) };
}

/** Dicke Tischkerze in einem Glas, `flame`: Stelle der Flamme. */
export function createTableCandle({ r = 1.5, h = 6 } = {}) {
  const g = new THREE.Group(),
    wax = new THREE.MeshStandardMaterial({ color: '#f1e2c2', roughness: 0.5, emissive: '#ff8a2c', emissiveIntensity: 0.55 }), // prettier-ignore
    add = (geo, m, y) => {
      const o = new THREE.Mesh(geo, m);
      o.position.y = y;
      o.castShadow = !m.transparent;
      g.add(o);
      return o;
    };
  add(new THREE.LatheGeometry([[0, 0], [r, 0], [r * 1.02, h * 0.5], [r, h * 0.96], [r * 0.9, h], [r * 0.5, h * 0.95], [0, h * 0.93]].map((p) => new THREE.Vector2(...p)), 40), wax, 0.3); // prettier-ignore
  add(new THREE.CylinderGeometry(0.06, 0.07, 0.7, 8), new THREE.MeshStandardMaterial({ color: '#1a1310' }), h * 0.93 + 0.55); // prettier-ignore
  add(new THREE.LatheGeometry([[0, 0.05], [r * 1.5, 0.05], [r * 1.62, 0.4], [r * 1.7, h * 0.62], [r * 1.66, h * 0.66]].map((p) => new THREE.Vector2(...p)), 48), new THREE.MeshPhysicalMaterial({ color: '#0c1014', roughness: 0.05, transparent: true, opacity: 0.18, side: THREE.DoubleSide, envMapIntensity: 2, depthWrite: false }), 0).renderOrder = 2; // prettier-ignore
  return { object: g, flame: h * 0.93 + 0.9 };
}

/** Regentropfen, die noch auf der Platte stehen. `free(x, z)`: hier darf einer liegen. */
export function createDrops({ radius, z: Z, count = 520, free }) {
  const r = rng(21),
    spots = [];
  while (spots.length < count) {
    const a = r() * Math.PI * 2,
      d = Math.sqrt(r()) * (radius - 1),
      x = Math.cos(a) * d,
      z = Z + Math.sin(a) * d;
    if (z < 16 && free(x, z)) spots.push([x, z, 0.07 + r() ** 4 * 0.5]);
  }
  const m = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 18, 9, 0, 6.2832, 0, 1.5708).scale(1, 0.46, 1),
      new THREE.MeshPhysicalMaterial({ color: '#c9d2e6', roughness: 0.02, transparent: true, opacity: 0.3, envMapIntensity: 2.6, clearcoat: 1, clearcoatRoughness: 0.02 }), // prettier-ignore
      count,
    ),
    o = new THREE.Object3D();
  spots.forEach(([x, z, s], i) => {
    o.position.set(x, 0, z);
    o.rotation.y = r() * 6;
    o.scale.set(s, s, s * (0.8 + r() * 0.4));
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.renderOrder = 2;
  return m;
}
