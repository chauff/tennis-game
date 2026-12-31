import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { rng } from '../../core/noise.js';

/** Telegrafenmasten mit durchhängenden Drähten entlang der Strecke. `length` muss ein Vielfaches von `gap` sein. */
export function createTelegraph(shared, { x, y, length, gap = 45, floor = () => y }) {
  const g = new THREE.Group(),
    n = Math.round(length / gap),
    wood = surfaceMaterial(shared, { color: '#5e4937', roughness: 0.9, key: 'telegraf', surface: 'vec4 n = texture2D(uNoise, vec2(vWPos.x * 3., vWPos.y * .3)); col *= .65 + .6 * n.r;' }), // prettier-ignore
    glass = new THREE.MeshStandardMaterial({ color: '#dfe7e4', roughness: 0.2 }),
    pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.15, 8.4, 9).translate(0, 4.2, 0), wood, n),
    arm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 0.11, 0.11), wood, n * 2),
    knob = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.06, 0.16, 8), glass, n * 6),
    m = new THREE.Matrix4(),
    wire = [];
  for (let i = 0; i < n; i++) {
    const z = i * gap + 11,
      f = Math.min(y, floor(x, z));
    pole.setMatrixAt(i, m.makeScale(1, (y + 8.4 - f) / 8.4, 1).setPosition(x, f, z));
    for (const [j, h] of [7.9, 7.25].entries()) {
      arm.setMatrixAt(i * 2 + j, m.makeTranslation(x, y + h, z));
      for (const [k, s] of [-0.85, -0.45, 0.85].entries()) {
        knob.setMatrixAt(i * 6 + j * 3 + k, m.makeTranslation(x + s, y + h + 0.13, z));
        for (let q = 0; q < 10; q++)
          for (const t of [q / 10, (q + 1) / 10]) wire.push(x + s, y + h + 0.18 - 4 * 0.75 * t * (1 - t), z + t * gap);
      }
    }
  }
  const w = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)),
    new THREE.LineBasicMaterial({ color: '#1c1a1a', transparent: true, opacity: 0.55 }),
  );
  for (const o of [pole, arm]) o.castShadow = true;
  for (const o of [pole, arm, knob, w]) o.frustumCulled = false;
  g.add(pole, arm, knob, w);
  return g;
}

/** Halbe Ellipse als Tunnelquerschnitt: `w` halbe Breite, `h` Scheitelhöhe über `y`, senkrecht bis `foot`. */
const arch = (w, h, y, foot, n = 36) => {
  const p = [[w, y]];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI;
    p.push([Math.cos(a) * w, y + foot + Math.sin(a) * (h - foot)]);
  }
  p.push([-w, y]);
  return p;
};

const MASONRY = /* glsl */ `vec3 an = abs(vWNor); vec2 q = an.z > .6 ? vWPos.xy : vec2(vWPos.z, atan(vWPos.y - 2., abs(vWPos.x)) * 16.); vec4 n = texture2D(uNoise, q * .07), f = texture2D(uNoise, q * .6);
  float lay = .7, row = floor(q.y / lay); vec2 b = vec2(q.x / 1.5 + .5 * mod(row, 2.), q.y / lay), t = fract(b); float id = fract(sin(dot(floor(b), vec2(12.98, 78.2))) * 43758.5), px = max(fwidth(q.x), fwidth(q.y));
  float joint = 1. - smoothstep(.02, .07 + px, min(min(t.x, 1. - t.x) * 1.5, min(t.y, 1. - t.y) * lay)); joint *= smoothstep(.5, .08, px);
  col *= .62 + .35 * id + .4 * (n.r - .3) + .2 * (f.g - .5); col *= 1. - joint * .55; col *= 1. - .5 * smoothstep(.5, .7, n.g); bump = (f.g * .02 - joint * .03) * smoothstep(.2, .04, px);`;

/**
 * Tunnel: gemauerte Röhre von z = `from` bis `to` mit Portal am Ende `to` und Laternen an den Wänden. `w`, `h`: halbe Breite und Höhe innen.
 * Liefert `object` und `lamps` (Stellen der Laternen).
 */
export function createTunnel(shared, { from, to, w = 17, h = 25, y = -1.8 }) {
  const g = new THREE.Group(),
    stone = (color) =>
      surfaceMaterial(shared, { color, roughness: 0.95, side: THREE.DoubleSide, key: 'tunnel', surface: MASONRY }),
    line = arch(w, h, y, 5),
    pos = [],
    nor = [],
    ix = [],
    rows = Math.round((to - from) / 6);
  for (let j = 0; j <= rows; j++)
    for (const [i, [px, py]] of line.entries()) {
      pos.push(px, py, from + ((to - from) * j) / rows);
      const a = line[Math.max(0, i - 1)],
        c = line[Math.min(line.length - 1, i + 1)],
        l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      nor.push(-(a[1] - c[1]) / -l, (c[0] - a[0]) / l, 0);
    }
  const N = line.length;
  for (let j = 0; j < rows; j++) for (let i = 0; i < N - 1; i++) { const k = j * N + i; ix.push(k, k + 1, k + N, k + 1, k + N + 1, k + N); } // prettier-ignore
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(ix);
  // Drinnen ist es dunkel, nur um die Laternen und nahe am Portal liegt Licht auf der Wand
  const lining = stone('#6d5a4b'),
    compile = lining.onBeforeCompile,
    first = from + 7;
  lining.onBeforeCompile = (s) => {
    compile(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIn = position;'); // prettier-ignore
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn;').replace(
      '#include <opaque_fragment>',
      `{ float k = min(abs(vIn.z - ${from.toFixed(1)}), abs(vIn.z - ${to.toFixed(1)})); float z = (fract((vIn.z - ${first.toFixed(1)}) / 15. + .5) - .5) * 15., d2 = z * z + pow(vIn.y - ${(y + 8.2).toFixed(1)}, 2.);
        outgoingLight *= .1 + .9 * exp(-k / 9.); outgoingLight += diffuseColor.rgb * vec3(1., .62, .3) * (1.5 * exp(-d2 / 14.) + .5 * exp(-d2 / 70.)) * smoothstep(0., 4., k); }
      #include <opaque_fragment>`,
    );
  };
  lining.customProgramCacheKey = () => 'tunnel-innen';
  g.add(new THREE.Mesh(geo, lining));

  // Portal: Mauer mit Bogen, Keilsteinen, Gesims und zwei Pfeilern
  const wall = new THREE.Shape([[-w - 7, y - 3], [w + 7, y - 3], [w + 7, y + h + 3.4], [w + 2, y + h + 5.4], [-w - 2, y + h + 5.4], [-w - 7, y + h + 3.4]].map((p) => new THREE.Vector2(...p))); // prettier-ignore
  wall.holes.push(new THREE.Path(arch(w, h, y - 3, 8).map((p) => new THREE.Vector2(...p))));
  const front = new THREE.Mesh(new THREE.ExtrudeGeometry(wall, { depth: 1.6, bevelEnabled: false, curveSegments: 4 }), stone('#b3a48c')); // prettier-ignore
  front.position.z = to - 1;
  g.add(front);
  const ringShape = new THREE.Shape(arch(w + 1.7, h + 1.7, y, 5).map((p) => new THREE.Vector2(...p)));
  ringShape.holes.push(new THREE.Path(arch(w, h, y, 5).map((p) => new THREE.Vector2(...p))));
  const vault = new THREE.Mesh(
    new THREE.ExtrudeGeometry(ringShape, { depth: 0.6, bevelEnabled: false }),
    stone('#c9baa0'),
  );
  vault.position.z = to + 0.4;
  g.add(vault);
  for (const [bx, by, bw, bh] of [
    [0, y + h + 5.7, 2 * w + 5.4, 0.8],
    [-w - 5.2, y + 12, 3.2, 31],
    [w + 5.2, y + 12, 3.2, 31],
    [0, y + h + 1.2, 2.4, 3.6],
  ]) {
    // prettier-ignore
    const o = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 2.4), front.material);
    o.position.set(bx, by, to + 0.2);
    g.add(o);
  }

  // Laternen
  const lamps = [];
  for (let z = from + 7; z < to - 4; z += 15) for (const s of [-1, 1]) lamps.push([s * (w - 0.9), y + 8.2, z]);
  const bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffe0a8', emissive: '#ffb65a', emissiveIntensity: 7, fog: false }), lamps.length), // prettier-ignore
    m = new THREE.Matrix4();
  lamps.forEach((p, i) => bulb.setMatrixAt(i, m.makeTranslation(...p)));
  bulb.frustumCulled = false;
  g.add(bulb);
  g.traverse((o) => (o.frustumCulled = false));
  return { object: g, lamps };
}

/** Schafherde: weiße Wollknäuel auf der Wiese. `spots`: [x, z], `floor(x, z)`: Boden. */
export function createFlock(shared, spots, floor) {
  const wool = surfaceMaterial(shared, { color: '#e6ddca', roughness: 1, key: 'schafe', surface: 'vec4 n = texture2D(uNoise, vWPos.xz * .8 + vWPos.y); col *= .68 + .5 * n.r;' }), // prettier-ignore
    dark = new THREE.MeshStandardMaterial({ color: '#3a302a', roughness: 0.95 }),
    g = new THREE.Group(),
    body = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.5, 12, 9).scale(0.72, 0.74, 1.12).translate(0, 0.78, 0),
      wool,
      spots.length,
    ),
    head = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.17, 9, 7).scale(0.8, 1, 1.5).translate(0, 0.62, 0.72),
      dark,
      spots.length,
    ),
    legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.55, 0.7).translate(0, 0.24, 0), dark, spots.length),
    m = new THREE.Matrix4(),
    r = rng(4);
  spots.forEach(([x, z], i) => {
    m.makeRotationY(r() * 6.3).scale(new THREE.Vector3(1, 1, 1).multiplyScalar(0.8 + r() * 0.3));
    m.setPosition(x, floor(x, z), z);
    for (const o of [body, head, legs]) o.setMatrixAt(i, m);
  });
  for (const o of [body, head, legs]) {
    o.frustumCulled = false;
    g.add(o);
  }
  return g;
}
