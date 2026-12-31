import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';
import { rng, smoothstep, lerp } from '../../core/noise.js';
import { quality } from '../../core/quality.js';

const GORES = 24;
/** Umriss der Hülle vom Mund bis zur Krone: [Radius, Höhe] bei einem größten Radius von 1. */
const OUTLINE = [[0.2, -1.42], [0.27, -1.3], [0.42, -1.05], [0.64, -0.72], [0.85, -0.38], [0.97, -0.08], [1, 0.16], [0.95, 0.42], [0.82, 0.64], [0.6, 0.81], [0.32, 0.91], [0.1, 0.94], [0, 0.945]]; // prettier-ignore

/** Pralle Hülle aus Stoffbahnen, die sich zwischen den Nähten wölben. */
function envelope(detail = 1) {
  const curve = new THREE.CatmullRomCurve3(OUTLINE.map(([r, y]) => new THREE.Vector3(r, y, 0))),
    rows = Math.round(26 * detail),
    per = detail > 0.7 ? 6 : 3,
    cols = GORES * per,
    pos = [],
    uv = [],
    ix = [];
  for (let j = 0; j <= rows; j++) {
    const p = curve.getPointAt(j / rows);
    for (let i = 0; i <= cols; i++) {
      const a = (i / cols) * Math.PI * 2,
        bulge = 1 + 0.035 * (Math.abs(Math.sin((a * GORES) / 2)) - 0.6) * smoothstep(0.1, 0.5, p.x);
      pos.push(Math.sin(a) * p.x * bulge, p.y, Math.cos(a) * p.x * bulge);
      uv.push(i / cols, j / rows);
      if (i < cols && j < rows) {
        const k = j * (cols + 1) + i;
        ix.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** Muster der Hülle: (Bahn 0..23, Höhe 0..1) → Nummer der Farbe. */
const PATTERNS = {
  streifen: (g) => g % 3,
  baender: (g, v) => (v < 0.2 ? 0 : v > 0.82 ? 0 : Math.floor(v * 9) % 3),
  zacken: (g, v) => Math.floor((v * 7 + (g % 4 < 2 ? g % 2 : 1 - (g % 2)) * 0.5 + (g % 4 > 1 ? 0.5 : 0)) % 3),
  spirale: (g, v) => Math.floor((v * 12 + g / 2) % 4) % 3,
  karo: (g, v) => (v > 0.3 && v < 0.72 ? ((g >> 1) + Math.floor(v * 14)) % 2 : 2),
  krone: (g, v) => (v > 0.74 ? 1 : v > 0.7 ? 2 : v < 0.24 ? 1 : v < 0.28 ? 2 : 0),
};
export const cloths = new Map();
function silk(pattern, colors) {
  const key = pattern + colors.join();
  const map = canvasTexture(768, 512, (c, r, w, h) => {
    const cw = w / GORES,
      rows = 32,
      rh = h / rows;
    for (let g = 0; g < GORES; g++)
      for (let j = 0; j < rows; j++) {
        c.fillStyle = colors[PATTERNS[pattern](g, (j + 0.5) / rows) % colors.length];
        c.fillRect(g * cw, h - (j + 1) * rh, cw + 1, rh + 1);
        // jede Stoffbahn ein wenig anders ausgeblichen
        c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r() * 0.07})` : `rgba(0,0,0,${r() * 0.07})`;
        c.fillRect(g * cw, h - (j + 1) * rh, cw + 1, rh + 1);
      }
    c.fillStyle = 'rgba(20,10,0,.38)';
    for (let g = 0; g < GORES; g++) c.fillRect(g * cw - 1, 0, 2, h);
    c.fillStyle = 'rgba(20,10,0,.16)';
    for (let j = 0; j < rows; j += 2) c.fillRect(0, j * rh, w, 1.4);
    // Ruß am Mund
    const soot = c.createLinearGradient(0, h, 0, h * 0.93);
    soot.addColorStop(0, 'rgba(20,14,10,.6)');
    soot.addColorStop(1, 'rgba(20,14,10,0)');
    c.fillStyle = soot;
    c.fillRect(0, h * 0.93, w, h * 0.07);
  });
  return { key, map };
}

/** Geflecht für Körbe, eine Kachel sind 40 cm. */
export function wickerTexture(tint = '#a8763f') {
  const base = new THREE.Color(tint),
    t = canvasTexture(256, 256, (c, r, w, h) => {
      c.fillStyle = `#${base.clone().multiplyScalar(0.28).getHexString()}`;
      c.fillRect(0, 0, w, h);
      const n = 8,
        s = w / n;
      for (let j = 0; j < n * 2; j++)
        for (let i = 0; i < n; i++) {
          if ((i + j) % 2) continue;
          const x = i * s,
            y = (j * s) / 2,
            l = 0.75 + r() * 0.5,
            g = c.createLinearGradient(0, y, 0, y + s / 2);
          for (const [k, q] of [
            [0, 0.5],
            [0.35, 1.25],
            [1, 0.45],
          ])
            g.addColorStop(
              k,
              `#${base
                .clone()
                .multiplyScalar(l * q)
                .getHexString()}`,
            );
          c.fillStyle = g;
          c.beginPath();
          c.ellipse(x + s / 2, y + s / 4, s * 0.98, s * 0.235, 0, 0, 7);
          c.fill();
        }
    });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Brennerflamme: zwei weiche, zur Kamera gedrehte Zungen. `power` 0..1. */
export function createFlame(size = 1) {
  const u = { uP: { value: 0 }, uT: { value: 0 } },
    m = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1 * size, 3.4 * size).translate(0, 1.7 * size, 0),
      new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        side: THREE.DoubleSide,
        vertexShader:
          'uniform float uP; varying vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix * vec4(0., 0., 0., 1.); vec3 rt = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); w.xyz += rt * position.x + vec3(0., position.y * (.45 + .55 * uP), 0.); gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform float uP, uT; varying vec2 vU;
          void main(){ float x = (vU.x - .5) * 2. + sin(vU.y * 9. - uT * 21.) * .1 * vU.y, w = .5 * sin(3.1416 * pow(vU.y, .55)) + .04, d = abs(x) / w;
            float core = smoothstep(1., 0., d); vec3 c = mix(vec3(.2, .4, 1.), mix(vec3(1., .42, .08), vec3(1., .85, .5), core), smoothstep(.02, .22, vU.y));
            gl_FragColor = vec4(c * core * (1. - vU.y * .75) * uP * 2.6, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
  m.frustumCulled = false;
  m.renderOrder = 4;
  return {
    mesh: m,
    set(power, time) {
      u.uP.value = power;
      u.uT.value = time;
      m.visible = power > 0.01;
    },
  };
}

/**
 * Heißluftballon, Ursprung am Boden des Korbs. `r`: Radius der Hülle in Metern, `pattern`: siehe `PATTERNS`, `colors`: drei Farben,
 * `basket: false`: nur Hülle, Brenner und Seile, wenn er etwas anderes trägt. `glow`: so stark leuchtet der Stoff von selbst (Tageslicht, das durchscheint).
 * `heat`: 0..1 Flamme, sie wärmt auch das Leuchten der Hülle.
 */
export function createBalloon({
  r = 8,
  pattern = 'streifen',
  colors,
  basket = true,
  glow = 0.12,
  fire = 0.35,
  detail = 1,
  drop = 3.4,
}) {
  const g = new THREE.Group(),
    { map } = silk(pattern, colors),
    skin = new THREE.MeshStandardMaterial({
      map,
      emissiveMap: map,
      emissive: '#ffd9a8',
      emissiveIntensity: glow,
      roughness: 0.55,
      side: THREE.DoubleSide,
    }),
    hull = new THREE.Mesh(envelope(detail), skin),
    base = drop + 1.42 * r;
  // Unten am Brenner ist der Stoff am hellsten
  skin.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = position.y;'); // prettier-ignore
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= mix(1.7, .62, smoothstep(-1.3, .7, vUp));'); // prettier-ignore
  };
  hull.scale.setScalar(r);
  hull.position.y = base;
  hull.castShadow = r < 10;
  g.add(hull);
  const steel = new THREE.MeshStandardMaterial({ color: '#c3c7c9', roughness: 0.3, metalness: 0.8 }),
    rope = new THREE.MeshStandardMaterial({ color: '#4a3a28', roughness: 0.9 }),
    put = (geo, m, x, y, z) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      g.add(o);
      return o;
    };
  const mouth = drop,
    k = 0.62,
    lines = [];
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2 + 0.39,
      from = new THREE.Vector3(Math.sign(Math.sin(t)) * k, basket ? 1.15 : drop - 1.6, Math.sign(Math.cos(t)) * k),
      to = new THREE.Vector3(Math.sin(t) * 0.2 * r, mouth, Math.cos(t) * 0.2 * r);
    lines.push(new THREE.TubeGeometry(new THREE.LineCurve3(from, to), 1, 0.022, 4));
  }
  for (const l of lines) put(l, rope, 0, 0, 0);
  const burner = basket ? 2.05 : drop - 1.3;
  for (const x of [-0.22, 0.22]) put(new THREE.CylinderGeometry(0.14, 0.11, 0.34, 14), steel, x, burner, 0);
  put(new THREE.TorusGeometry(k, 0.03, 6, 4).rotateX(Math.PI / 2).rotateY(Math.PI / 4), steel, 0, burner - 0.18, 0);
  const flame = createFlame(1.15);
  flame.mesh.position.y = burner + 0.1;
  g.add(flame.mesh);
  if (basket) {
    const cane = new THREE.MeshStandardMaterial({ map: wickerTexture(), roughness: 0.85 }),
      hide = new THREE.MeshStandardMaterial({ color: '#4a2a18', roughness: 0.6 });
    cane.map.repeat.set(3, 2);
    put(new THREE.BoxGeometry(1.5, 1.05, 1.3), cane, 0, 0.55, 0).castShadow = true;
    put(new THREE.BoxGeometry(1.62, 0.12, 1.42), hide, 0, 1.1, 0);
    put(new THREE.BoxGeometry(1.56, 0.1, 1.36), hide, 0, 0.06, 0);
    // zwei, die herausschauen
    const r2 = rng(Math.round(r * 91));
    for (const x of [-0.34, 0.32]) {
      const coat = new THREE.MeshStandardMaterial({ color: ['#a3322c', '#2f4f78', '#c8a34a', '#3f6a5a'][(r2() * 4) | 0], roughness: 0.9 }); // prettier-ignore
      put(new THREE.CapsuleGeometry(0.17, 0.4, 4, 10), coat, x, 1.32, (r2() - 0.5) * 0.4);
      put(new THREE.SphereGeometry(0.115, 12, 10), new THREE.MeshStandardMaterial({ color: '#d9a684', roughness: 0.7 }), x, 1.82, 0); // prettier-ignore
      put(new THREE.SphereGeometry(0.125, 12, 8, 0, 6.3, 0, 1.6), new THREE.MeshStandardMaterial({ color: '#3a2618', roughness: 0.9 }), x, 1.85, 0.01); // prettier-ignore
    }
  }
  return {
    object: g,
    flame,
    /** `heat` 0..1. */
    burn(heat, time) {
      flame.set(heat, time);
      skin.emissiveIntensity = glow + fire * heat;
    },
  };
}

/** Atem eines Brenners: alle paar Sekunden ein Stoß. Liefert `heat(time)`. */
export function breath(seed, every = 9, long = 2.2) {
  const at = seed * every;
  return (time) => {
    const t = (time + at) % every;
    return smoothstep(0, 0.15, t) * smoothstep(long, long - 0.5, t) * (0.85 + 0.15 * Math.sin(time * 31));
  };
}

/** Was der Ort nicht festlegt, sehen Ballons so aus. */
const COLORS = [
  ['#c4302b', '#f3ecd9', '#e6a42c'],
  ['#1f5f8b', '#f2e8cf', '#d9562b'],
  ['#e2a62a', '#8c2432', '#f6efdc'],
  ['#2f7a63', '#f0e2b8', '#d9742c'],
  ['#6a3f7c', '#e9b64a', '#f1e6d6'],
  ['#d3602b', '#24405f', '#f3e4c2'],
  ['#e9dfc8', '#b3303a', '#2c5a74'],
];

/**
 * Viele Ballons, die in der Ferne aufsteigen, sinken und treiben. `spots`: [x, y, z, Radius], `drift`: Meter, die sie hin und her treiben,
 * `glow`, `fire`: wie stark sie leuchten, siehe `createBalloon`.
 */
export function createBalloonFleet({ spots, drift = 14, glow, fire, colors = COLORS }) {
  const object = new THREE.Group(),
    names = Object.keys(PATTERNS),
    all = spots.map(([x, y, z, r = 8], i) => {
      const far = Math.hypot(x, z),
        b = createBalloon({ r, pattern: names[(i * 5 + 1) % names.length], colors: colors[i % colors.length], glow, fire, detail: far < 160 && quality.clouds > 1 ? 0.8 : 0.5 }); // prettier-ignore
      object.add(b.object);
      return { b, x, y, z, heat: breath(((i * 0.37) % 1) + 0.05, 8 + (i % 4) * 2.3), turn: i * 1.7 };
    });
  return {
    object,
    all,
    update(dt, time) {
      for (const [i, o] of all.entries()) {
        const w = 0.021 + (i % 5) * 0.004;
        o.b.object.position.set(
          o.x + Math.sin(time * w + i) * drift,
          o.y + Math.sin(time * w * 2.1 + i * 2.3) * drift * 0.28,
          o.z + Math.cos(time * w * 0.8 + i) * drift * 0.6,
        );
        o.b.object.rotation.set(0, o.turn + time * 0.02 * lerp(-1, 1, (i % 3) / 2), Math.sin(time * 0.3 + i) * 0.012);
        o.b.burn(o.heat(time), time);
      }
    },
  };
}
