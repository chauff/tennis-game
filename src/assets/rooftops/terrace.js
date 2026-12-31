import * as THREE from 'three';
import { canvasTexture, surfaceMaterial } from '../../core/materials.js';
import { quality } from '../../core/quality.js';
import { linesGLSL } from '../../world/court.js';

/**
 * Dachterrasse mit Tennisplatz: sechseckige Tonfliesen, wie sie in Pariser Wohnungen liegen, darum Zinkblech.
 * `half`: halbe Maße [x, z] der Terrasse, `tiles`: halbe Maße der Fliesen, `clay`, `border`, `line`: Farben.
 */
export function createTerrace(shared, { half, tiles, clay = '#b0563a', border = '#7a4636', line = '#f7efe0' }) {
  const mat = surfaceMaterial(shared, {
      color: '#ffffff',
      roughness: 0.8,
      key: 'dachterrasse',
      uniforms: { cClay: { value: new THREE.Color(clay) }, cEdge: { value: new THREE.Color(border) }, cLine: { value: new THREE.Color(line) } }, // prettier-ignore
      pars: /* glsl */ `${linesGLSL()} uniform vec3 cClay, cEdge, cLine;
        vec4 hexa(vec2 p){ vec2 s = vec2(1., 1.7320508), a = mod(p, s) - s * .5, b = mod(p - s * .5, s) - s * .5, g = dot(a, a) < dot(b, b) ? a : b; vec2 q = abs(g); return vec4(p - g, .5 - max(q.x, dot(q, s * .5)), 0.); }`,
      surface: /* glsl */ `
        vec2 p = vWPos.xz, w = max(fwidth(p), vec2(.003)); float px = max(w.x, w.y); vec4 n = texture2D(uNoise, p * .07), f = texture2D(uNoise, p * .6), g = texture2D(uNoise, p * 3.1);
        vec2 ed = abs(p) - vec2(${tiles[0].toFixed(2)}, ${tiles[1].toFixed(2)}); float out1 = smoothstep(-px, px, max(ed.x, ed.y));
        const float S = .19; vec4 hx = hexa(p.yx / S); float id = fract(sin(dot(floor(hx.xy * 2. + .5), vec2(12.98, 78.2))) * 43758.5), far = smoothstep(.03, .1, px), joint = 1. - smoothstep(.012, .035 + px / S * .7, hx.z);
        vec3 tile = mix(cClay, cEdge, smoothstep(-.02, .02, max(abs(p.x) - 4.62, abs(p.y) - 12.5)) * .8); tile *= .82 + mix(.42 * id, .2, far) + .3 * (n.r - .35) + .2 * (f.g - .5); tile = mix(tile, tile * vec3(1.16, .92, .78), step(.8, fract(id * 7.7)) * (1. - far));
        tile = mix(tile, tile * .62, smoothstep(.56, .72, n.g + .25 * (f.r - .5)) * .5); tile = mix(tile, vec3(.3, .2, .15), joint * mix(.5, .22, far));
        float line = courtLines(p, w) * (1. - .28 * smoothstep(.48, .66, f.b + .3 * (g.r - .5))); tile = mix(tile, cLine, line);
        float lane = p.y / .66, seam = (smoothstep(.045 + w.y, .02, abs(fract(lane) - .5) * .66)) * (1. - smoothstep(.1, .4, px)); vec3 zinc = vec3(.39, .39, .385) * (.8 + .2 * fract(sin(floor(lane) * 91.7) * 437.5) + .35 * (n.r - .35) + .2 * (f.g - .5)); zinc = mix(zinc, vec3(.22, .21, .2), smoothstep(.55, .72, texture2D(uNoise, vec2(p.x * .06, p.y * .8)).g) * .45); zinc *= 1. + .25 * seam;
        col = mix(tile, zinc, out1); float puddle = smoothstep(.5, .62, n.b * .7 + f.r * .3) * uWet; col *= 1. - .42 * uWet; rough = mix(mix(.72, .5, out1), .3, uWet * .7); rough = mix(rough, .04, puddle);
        // Schnee auf dem Zink und an den Rändern des Platzes, gespielt wird auf gefegten Fliesen
        float drift = uSnow * smoothstep(-.9, .5, max(ed.x, ed.y) + 1.1 * (n.r - .42) + .5 * (f.g - .5)); drift *= .93; col = mix(col, vec3(.8, .85, .93) * (.9 + .14 * f.r), drift * (1. - .75 * line * (1. - out1))); rough = mix(rough, .88, drift);
        bump = mix(-joint * .006 * (1. - far) + g.r * .002, seam * .03 * (1. - smoothstep(.008, .03, px)), out1) * (1. - puddle);`,
    }),
    deck = new THREE.Mesh(new THREE.BoxGeometry(half[0] * 2, 0.5, half[1] * 2), mat);
  deck.position.y = -0.25;
  deck.receiveShadow = true;
  return deck;
}

/** Gusseisernes Geländer mit Ranken. `path`: Punkte [x, z], `y`: Fuß. */
export function createIronwork(path, { y = 0.32, height = 0.86, color = '#101614' } = {}) {
  const map = canvasTexture(512, 256, (g, r, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = g.fillStyle = '#fff';
    const line = (list, t) => {
        g.lineWidth = t;
        g.beginPath();
        list.forEach(([x, Y], i) => (i ? g.lineTo(x, Y) : g.moveTo(x, Y)));
        g.stroke();
      },
      curl = (x, Y, R, a, s) => {
        g.lineWidth = 8;
        g.beginPath();
        for (let i = 0; i <= 40; i++) {
          const t = i / 40,
            q = a + s * t * 7.4,
            l = R * (1 - t * 0.86);
          g.lineTo(x + Math.cos(q) * l, Y + Math.sin(q) * l);
        }
        g.stroke();
      };
    g.fillRect(0, 0, w, 20);
    g.fillRect(0, 44, w, 9);
    g.fillRect(0, h - 20, w, 12);
    for (const x of [0, w / 2, w]) line([[x, 0], [x, h]], 13); // prettier-ignore
    for (const x of [w / 4, (3 * w) / 4]) {
      line([[x, 50], [x, h - 14]], 8); // prettier-ignore
      for (const s of [-1, 1]) {
        curl(x + s * 58, 100, 44, s > 0 ? 3.1 : 0, s);
        curl(x + s * 58, 190, 40, s > 0 ? 3.1 : 0, -s);
      }
      g.beginPath();
      g.arc(x, 146, 17, 0, 7);
      g.fill();
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = quality.anisotropy;
  const pos = [],
    uv = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [a, b] = [path[i], path[i + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) / (height * 2);
    for (const [k, t] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ]) {
      // prettier-ignore
      const q = k ? b : a;
      pos.push(q[0], y + t * height, q[1]);
      uv.push(k * Math.max(1, Math.round(l)), t);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ color, alphaMap: null, map, alphaTest: 0.35, alphaToCoverage: quality.msaa, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.4 }), // prettier-ignore
  );
  m.castShadow = true;
  return m;
}

/** Drehkörper aus [Radius, Höhe]. */
const lathe = (list, n = 24) => new THREE.LatheGeometry(list.map(([x, y]) => new THREE.Vector2(x, y)), n); // prettier-ignore

/** Sacré-Cœur: weiße Kuppeln auf dem Hügel. Fuß bei y = 0, etwa 80 Meter hoch. */
export function createWhiteBasilica({ glow = 0 } = {}) {
  const g = new THREE.Group(),
    m = new THREE.MeshStandardMaterial({ color: '#e9e3d6', roughness: 0.85, emissive: '#ffcf94', emissiveIntensity: glow }), // prettier-ignore
    add = (geo, x, y, z) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.frustumCulled = false;
      g.add(o);
    },
    dome = (R, H, x, y, z) => {
      add(new THREE.CylinderGeometry(R, R * 1.04, H * 0.6, 20), x, y + H * 0.3, z);
      add(lathe([[R * 1.06, 0], [R * 1.03, H * 0.25], [R * 0.86, H * 0.62], [R * 0.52, H * 0.98], [R * 0.2, H * 1.2], [R * 0.17, H * 1.42], [0.01, H * 1.6]]), x, y + H * 0.6, z); // prettier-ignore
    };
  add(new THREE.BoxGeometry(50, 24, 70), 0, 12, 0);
  add(new THREE.BoxGeometry(34, 30, 40), 0, 15, 20);
  dome(9.5, 25, 0, 28, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) dome(4.6, 13, x * 17, 24, z * 18);
  add(new THREE.BoxGeometry(11, 62, 11), 0, 31, -40);
  add(new THREE.ConeGeometry(7, 14, 4).rotateY(0.785), 0, 69, -40);
  return g;
}
/** Invalidendom: goldene Kuppel über hellem Stein. */
export function createGoldenDome({ glow = 0 } = {}) {
  const g = new THREE.Group(),
    stone = new THREE.MeshStandardMaterial({ color: '#cfc2a6', roughness: 0.9, emissive: '#ffbe78', emissiveIntensity: glow * 0.7 }), // prettier-ignore
    gold = new THREE.MeshStandardMaterial({ color: '#d9a53a', roughness: 0.32, metalness: 0.7, emissive: '#ffa63a', emissiveIntensity: glow }), // prettier-ignore
    add = (geo, m, y) => {
      const o = new THREE.Mesh(geo, m);
      o.position.y = y;
      o.frustumCulled = false;
      g.add(o);
    };
  add(new THREE.BoxGeometry(56, 34, 56), stone, 17);
  add(new THREE.CylinderGeometry(15, 16, 26, 24), stone, 46);
  add(lathe([[14.5, 0], [14, 7], [11, 15], [6, 21], [3.4, 23.5]]), gold, 59); // prettier-ignore
  add(new THREE.CylinderGeometry(3, 3.4, 9, 12), stone, 86);
  add(new THREE.ConeGeometry(2.6, 17, 10), gold, 98);
  return g;
}
