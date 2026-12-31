import * as THREE from 'three';
import { Batch } from './street/batch.js';
import { ball, drapery, head, limb } from './bridge/statue.js';

const lathe = (list, seg = 48) =>
  new THREE.LatheGeometry(
    list.map(([x, y]) => new THREE.Vector2(x, y)),
    seg,
  );

/** Sitzende Figur auf dem Beckenrand, Blick nach +z. `k`: Größe, `arm`: welcher Arm ein Gefäß hochhält. */
function sitter(b, color, arm, r) {
  const lean = (r() - 0.5) * 0.12,
    at = (x, y, z) => [x + lean * y, y, z];
  limb(b, at(0, 0.18, 0), at(0, 0.62, -0.03), 0.17, 0.2, color);
  limb(b, at(0, 0.62, -0.03), at(0, 0.8, 0), 0.08, 0.07, color);
  head(b, lean, 0.95, 0.02, 0.95, color, { beard: r() < 0.5 });
  for (const s of [-1, 1]) {
    const knee = 0.05 + r() * 0.14;
    limb(b, at(s * 0.1, 0.14, 0.05), at(s * 0.17, 0.2 + knee, 0.45), 0.12, 0.09, color);
    limb(b, at(s * 0.17, 0.2 + knee, 0.45), at(s * 0.15, -0.28, 0.42), 0.085, 0.05, color);
    if (s === arm) {
      limb(b, at(s * 0.2, 0.64, 0), at(s * 0.42, 0.72, 0.16), 0.07, 0.055, color);
      limb(b, at(s * 0.42, 0.72, 0.16), at(s * 0.4, 1.02, 0.3), 0.055, 0.04, color);
      b.add(
        'statue',
        lathe(
          [
            [0.02, 0],
            [0.12, 0.08],
            [0.14, 0.2],
            [0.07, 0.3],
            [0.1, 0.36],
          ],
          12,
        ),
        s * 0.4,
        1,
        0.32,
        color,
        {
          rx: 1,
        },
      );
    } else {
      limb(b, at(s * 0.2, 0.64, 0), at(s * 0.32, 0.4, 0.08), 0.07, 0.055, color);
      limb(b, at(s * 0.32, 0.4, 0.08), at(s * 0.2, 0.3, 0.34), 0.055, 0.04, color);
    }
  }
  // Tuch über den Knien
  for (let i = 0; i < 6; i++)
    limb(b, [-0.22 + i * 0.09, 0.27, 0.3], [-0.2 + i * 0.08, -0.12, 0.44], 0.05, 0.035, color);
}

/** Stehende Göttin im langen Gewand mit erhobener Schale, etwa 2,3 m hoch. */
function goddess(b, y, color) {
  b.add(
    'statue',
    drapery(
      [
        [0, 0, 0.02, 0.36, 0.32, 0.12],
        [0.5, 0.02, 0.02, 0.27, 0.24, 0.12],
        [1.05, 0.03, 0.01, 0.24, 0.19, 0.08],
        [1.35, 0, 0, 0.17, 0.13, 0.04],
        [1.62, 0, 0.02, 0.21, 0.15, 0.03],
        [1.82, 0, 0, 0.19, 0.11, 0.02],
        [1.92, 0, 0, 0.07, 0.07, 0],
      ],
      { folds: 9 },
    ),
    0,
    y,
    0,
    color,
  );
  limb(b, [0, y + 1.86, 0], [0, y + 2.02, 0.01], 0.06, 0.055, color);
  head(b, 0, y + 2.15, 0.02, 1.0, color);
  limb(b, [-0.2, y + 1.78, 0], [-0.36, y + 1.95, 0.12], 0.07, 0.055, color);
  limb(b, [-0.36, y + 1.95, 0.12], [-0.34, y + 2.34, 0.2], 0.055, 0.04, color);
  b.add(
    'statue',
    lathe(
      [
        [0.02, 0],
        [0.16, 0.05],
        [0.2, 0.12],
        [0.17, 0.12],
        [0.02, 0.05],
      ],
      16,
    ),
    -0.34,
    y + 2.36,
    0.2,
    color,
  );
  limb(b, [0.2, y + 1.78, 0], [0.33, y + 1.42, 0.06], 0.07, 0.055, color);
  limb(b, [0.33, y + 1.42, 0.06], [0.22, y + 1.24, 0.28], 0.055, 0.04, color);
  // Schlange, die sich am Arm entlangwindet
  let last = [0.4, y + 0.1, 0.1];
  for (let i = 1; i <= 12; i++) {
    const q = [0.34 + Math.sin(i * 1.3) * 0.08, y + 0.1 + i * 0.12, 0.12 + Math.cos(i * 1.3) * 0.09];
    limb(b, last, q, 0.035, 0.033, color);
    last = q;
  }
}

/** Band aus Wasser entlang einer Wurfbahn, `w` breit. */
function stream(out, from, dir, speed, drop, w) {
  const n = 12,
    g = 9.81,
    T = (dir[1] * speed + Math.sqrt((dir[1] * speed) ** 2 + 2 * g * drop)) / g,
    side = [dir[2], 0, -dir[0]];
  for (let i = 0; i < n; i++)
    for (const [a, b, c] of [
      [0, 1, 2],
      [2, 1, 3],
    ])
      for (const k of [a, b, c]) {
        const t = ((i + (k >> 1)) / n) * T,
          s = ((k & 1) - 0.5) * w * (0.6 + (t / T) * 1.3);
        out.p.push(
          from[0] + dir[0] * speed * t + side[0] * s,
          from[1] + dir[1] * speed * t - (g * t * t) / 2,
          from[2] + dir[2] * speed * t + side[2] * s,
        );
        out.u.push(k & 1, t, out.n);
      }
  out.n++;
}

/**
 * Brunnen mit Figuren: runde Stufe, dunkles Becken, `figures` sitzende Figuren aus Bronze, Schale und oben eine stehende Göttin.
 * Höhe etwa 6 m, Radius der Stufe 3,9 m. `frozen`: abgestellt, auf den Becken liegt Eis. `materials` braucht `stone` und `statue`. Liefert { object, update, radius }.
 */
export function createFountain(
  materials,
  r,
  { stone = '#4d4340', step = '#8a7a6e', bronze = '#4f8a76', figures = 8, frozen = false } = {},
) {
  const g = new THREE.Group(),
    b = new Batch(),
    ring = (list, color, key = 'stone') => b.add(key, lathe(list, 64), 0, 0, 0, color),
    BASIN = 2.35;
  ring(
    [
      [0, 0.32],
      [3.5, 0.32],
      [3.78, 0.3],
      [3.86, 0.2],
      [3.8, 0.12],
      [3.9, 0.1],
      [3.9, 0],
    ].reverse(),
    step,
  );
  ring(
    [
      [BASIN + 0.12, 0.3],
      [BASIN + 0.12, 0.46],
      [BASIN - 0.02, 0.52],
      [BASIN - 0.08, 0.98],
      [BASIN + 0.1, 1.06],
      [BASIN + 0.12, 1.2],
      [BASIN - 0.28, 1.2],
      [BASIN - 0.3, 0.7],
    ],
    stone,
  );
  // Schaft, Schale und Sockel der Göttin
  ring(
    [
      [0.95, 0.6],
      [0.95, 1.25],
      [0.62, 1.4],
      [0.42, 1.75],
      [0.5, 2.05],
      [0.34, 2.3],
      [0.5, 2.5],
    ],
    stone,
  );
  ring(
    [
      [0.4, 2.42],
      [0.95, 2.52],
      [1.42, 2.74],
      [1.62, 2.98],
      [1.7, 3.0],
      [1.7, 3.08],
      [1.56, 3.08],
      [1.3, 2.9],
      [0.3, 2.84],
    ],
    bronze,
    'statue',
  );
  ring(
    [
      [0.5, 2.85],
      [0.42, 3.05],
      [0.3, 3.15],
      [0.34, 3.5],
      [0.4, 3.56],
      [0.4, 3.66],
      [0, 3.66],
    ],
    bronze,
    'statue',
  );
  goddess(b, 3.66, bronze);
  const jets = { p: [], u: [], n: 0 };
  for (let i = 0; i < figures; i++) {
    const a = (i / figures) * Math.PI * 2 + 0.2,
      s = Math.sin(a),
      c = Math.cos(a);
    b.at = new THREE.Matrix4().makeRotationY(a).setPosition(s * (BASIN - 0.02), 1.2, c * (BASIN - 0.02));
    sitter(b, bronze, i % 2 ? 1 : -1, r);
    b.at = new THREE.Matrix4();
    // Löwenköpfe zwischen den Figuren speien nach außen, aus der Schale rinnt es rundherum
    const m = a + Math.PI / figures;
    ball(b, Math.sin(m) * (BASIN + 0.02), 0.82, Math.cos(m) * (BASIN + 0.02), 0.14, 0.14, 0.14, bronze);
    stream(
      jets,
      [Math.sin(m) * (BASIN + 0.14), 0.8, Math.cos(m) * (BASIN + 0.14)],
      [Math.sin(m), 0, Math.cos(m)],
      1.5,
      0.47,
      0.05,
    );
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    stream(
      jets,
      [Math.sin(a) * 1.7, 3.04, Math.cos(a) * 1.7],
      [Math.sin(a), 0.05, Math.cos(a)],
      0.35,
      2.0,
      0.07 + r() * 0.07,
    );
  }
  g.add(b.build(materials));

  const geo = new THREE.BufferGeometry(),
    uniforms = { uTime: { value: 0 } };
  geo.setAttribute('position', new THREE.Float32BufferAttribute(jets.p, 3));
  geo.setAttribute('flow', new THREE.Float32BufferAttribute(jets.u, 3));
  const water = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `attribute vec3 flow; varying vec3 vF; void main(){ vF = flow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float uTime; varying vec3 vF;
        float h(float n){ return fract(sin(n * 12.98) * 43758.5); }
        float n1(float x){ float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.), f * f * (3. - 2. * f)); }
        void main(){ float t = (vF.y - uTime) * 26. + vF.z * 17.3, e = 1. - abs(vF.x * 2. - 1.); float a = smoothstep(0., .6, e + n1(t + vF.x * 5.) * .7 - .35) * (.28 + .5 * n1(t * 1.7 + 3.));
          gl_FragColor = vec4(vec3(.52, .58, .62), a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  const pool = (radius, y) => {
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 48).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial(
        frozen ? { color: '#b9cbd8', roughness: 0.5 } : { color: '#22302c', roughness: 0.12, metalness: 0.1 },
      ),
    );
    m.position.y = y;
    return m;
  };
  water.visible = !frozen;
  g.add(water, pool(BASIN - 0.25, 1.04), pool(1.5, 3.02));
  return { object: g, radius: 3.95, update: (dt) => void (uniforms.uTime.value += dt) };
}
