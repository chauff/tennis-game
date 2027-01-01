import { roomBox } from '../interiors.js';
import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { clad, outline, reveal, sash } from '../street/facade.js';
import { BALUSTER } from '../garden/stone.js';

/** Bausteine für prächtige Fassaden aus Sandstein. Alle bauen in einen `Batch`, x läuft an der Wand entlang, +z zeigt nach vorn. */

const M = { vertexColors: true, vertexPars: 'varying vec2 vM;', vertex: 'vM = uv;', pars: 'varying vec2 vM;' };

/** `ashlar`: glatte große Quader, vom Wetter gestreift. `copper`: altes Kupferdach mit Falzen. `bronze`: dunkle Bronze mit Grünspan. */
export const palaceMaterials = (shared) => ({
  ashlar: surfaceMaterial(shared, {
    ...M,
    roughness: 0.86,
    key: 'palace-ashlar',
    surface: /* glsl */ `
      float row = floor(vM.y / .52); vec2 b = vec2(vM.x / 1.25 + fract(row * .5), vM.y / .52), bf = fract(b), w = fwidth(vM) + .002; float id = fract(sin(dot(floor(b), vec2(12.98, 78.2))) * 43758.5), nearF = smoothstep(.1, .025, max(w.x, w.y));
      float j = max(1. - smoothstep(.004, .014 + w.x, min(bf.x, 1. - bf.x) * 1.25), 1. - smoothstep(.004, .014 + w.y, min(bf.y, 1. - bf.y) * .52)) * nearF;
      vec4 n = texture2D(uNoise, vM * .06 + vWPos.zx * .01), f = texture2D(uNoise, vM * .75), s = texture2D(uNoise, vec2(vM.x * .55, vM.y * .035) + vWPos.xz * .01);
      col *= .9 + .2 * id + .2 * (f.r - .5) + .22 * (n.r - .4); col = mix(col, col * vec3(1.08, .95, .8), fract(id * 37.) * .4);
      col = mix(col, col * vec3(.42, .4, .38), smoothstep(.5, .8, s.r * .5 + n.g * .5) * .5); col *= 1. - .62 * smoothstep(.1, -.7, vWNor.y); col *= 1. - j * .4;
      float damp = uWet * smoothstep(.35, .7, n.b * .5 + s.g * .6); col *= 1. - uWet * .14 - damp * .2; col = mix(col, vec3(.8, .83, .88), uSnow * smoothstep(.45, .75, vWNor.y)); rough = .86 - uWet * .15 - damp * .3; bump = (f.g * .005 + id * .003 - j * .008) * nearF;`,
  }),
  copper: surfaceMaterial(shared, {
    ...M,
    roughness: 0.62,
    key: 'palace-copper',
    surface: /* glsl */ `
      float w = fwidth(vM.x) + .002, q = abs(fract(vM.x / .62) - .5) * .62, rib = (1. - smoothstep(.0, .035 + w, .31 - q)) * smoothstep(.35, .06, w), sheet = fract(sin(dot(floor(vM / vec2(.62, 2.1)), vec2(12.98, 78.2))) * 43758.5);
      vec4 n = texture2D(uNoise, vM * .08), s = texture2D(uNoise, vec2(vM.x * .9, vM.y * .05));
      col *= .78 + .2 * sheet + .3 * (n.r - .3); col = mix(col, vec3(.09, .10, .085), smoothstep(.52, .8, s.r * .6 + n.g * .42) * .55); col = mix(col, col * 1.35 + .03, smoothstep(.55, .75, s.b) * .4); col *= 1. - rib * .3; col *= 1. - uWet * .15; col = mix(col, vec3(.74, .78, .85) * (.9 + .15 * n.g), uSnow * smoothstep(.62, .4, s.r * .5 + n.r * .5 + rib * .06)); rough = .6 - uWet * .22; bump = rib * .02;`,
  }),
  bronze: surfaceMaterial(shared, {
    vertexColors: true,
    roughness: 0.5,
    metalness: 0.35,
    key: 'palace-bronze',
    surface: /* glsl */ `
      vec2 q = vWPos.xy + vWPos.zy * vec2(.7, .2); vec4 n = texture2D(uNoise, q * .5), s = texture2D(uNoise, vec2((vWPos.x + vWPos.z) * 1.4, vWPos.y * .16)); float up = smoothstep(-.3, .8, vWNor.y);
      col = mix(vec3(.022, .03, .025), col * (.8 + .4 * n.b), clamp(smoothstep(.25, .75, s.r * .5 + n.g * .45) * .75 + up * .4, 0., 1.)); col = mix(col, vec3(.8, .83, .88), uSnow * smoothstep(.45, .8, vWNor.y + (n.g - .5) * .3)); rough = mix(.42, .7, n.r) - uWet * .22; bump = n.b * .004;`,
  }),
});

/** Wandfläche mit Öffnungen. `holes`: { x, y, w, h, arch, open }, `open` lässt das Fenster weg und macht die Laibung so tief. `u` wie bei `facade`. */
export function wall(b, w, y0, y1, holes, u, r) {
  const s = clad(
    [
      [0, y0],
      [w, y0],
      [w, y1],
      [0, y1],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  );
  for (const o of holes) s.holes.push(new THREE.Path(outline(o.x, o.y, o.w, o.h, o.arch)));
  b.add(u.wall, new THREE.ShapeGeometry(s), 0, 0, 0, u.color);
  for (const o of holes)
    if (o.open) b.add(u.wall, reveal(outline(o.x, o.y, o.w, o.h, o.arch), o.open), 0, 0, 0, u.reveal ?? u.color);
    else sash(b, o, { ...u, ...o.style }, r);
}

/** Gesims aus drei Leisten, darunter Konsolen im Abstand `every`. `y`: Oberkante. */
export function cornice(b, key, w, y, color, { out = 0.55, every = 0.7 } = {}) {
  const x = w / 2;
  b.box(key, w, 0.14, out, x, y - 0.07, out / 2, color);
  b.box(key, w, 0.12, out * 0.78, x, y - 0.2, out * 0.39, color);
  b.box(key, w, 0.22, out * 0.34, x, y - 0.55, out * 0.17, color);
  if (every)
    for (let i = 0, n = Math.round(w / every); i < n; i++)
      b.box(key, 0.16, 0.2, out * 0.62, (i + 0.5) * (w / n), y - 0.36, out * 0.31, color);
}

/** Rundbogen aus Keilsteinen um eine Öffnung mit Mitte x, Kämpferhöhe y und Radius r. */
export function voussoirs(b, key, x, y, r, color, { n = 11, d = 0.5, out = 0.16 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI,
      key0 = i === (n - 1) / 2,
      R = r + d / 2 + (key0 ? 0.08 : 0);
    b.box(
      key,
      (Math.PI * (r + d / 2)) / n - 0.035,
      d + (key0 ? 0.22 : i % 2 ? 0 : 0.1),
      out * (key0 ? 1.9 : 1),
      x + Math.cos(a) * R,
      y + Math.sin(a) * R,
      out / 2,
      color,
      { rz: a - Math.PI / 2 },
    );
  }
}
/** Pfeiler aus vorstehenden Lagen, `h` hoch, Mitte bei x. */
export function rustic(b, key, x, y, w, h, color, { lay = 0.46, out = 0.16 } = {}) {
  const n = Math.max(1, Math.round(h / lay)),
    s = h / n;
  for (let i = 0; i < n; i++) b.box(key, w - (i % 2) * 0.1, s - 0.05, out, x, y + (i + 0.5) * s, out / 2, color);
}

/** Säule mit Basis und Kapitell, `y` ist unten, `h` die ganze Höhe. */
export function column(b, key, x, y, z, h, r, color) {
  b.box(key, r * 2.9, 0.22, r * 2.9, x, y + 0.11, z, color);
  b.add(key, new THREE.CylinderGeometry(r * 1.12, r * 1.3, 0.2, 18), x, y + 0.32, z, color);
  b.add(key, new THREE.CylinderGeometry(r * 0.84, r, h - 1.05, 18), x, y + 0.42 + (h - 1.05) / 2, z, color);
  b.add(key, new THREE.CylinderGeometry(r * 1.35, r * 0.86, 0.38, 14), x, y + h - 0.44, z, color);
  b.box(key, r * 2.9, 0.25, r * 2.9, x, y + h - 0.125, z, color);
}

/** Flacher Dreiecksgiebel über einem Fenster, `y` ist die Unterkante. */
export function pediment(b, key, x, y, w, color, h = w * 0.24) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  b.add(key, new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false }), x, y, 0, color);
  b.box(key, w + 0.2, 0.12, 0.34, x, y - 0.03, 0.15, color);
  const l = Math.hypot(w / 2 + 0.1, h),
    a = Math.atan2(h, w / 2);
  for (const q of [-1, 1]) b.box(key, l, 0.11, 0.34, x + (q * w) / 4, y + h / 2 + 0.05, 0.15, color, { rz: -q * a });
}

/** Reihe von Balustern von x0 bis x1 mit Fuß und Handlauf. */
export function balusters(b, key, x0, x1, y, z, color, every = 0.28) {
  const L = x1 - x0,
    n = Math.max(1, Math.floor(L / every));
  b.box(key, L, 0.12, 0.3, (x0 + x1) / 2, y + 0.06, z, color);
  b.box(key, L, 0.13, 0.32, (x0 + x1) / 2, y + 0.8, z, color);
  for (let i = 0; i < n; i++) b.add(key, BALUSTER, x0 + ((i + 0.5) * L) / n, y + 0.1, z, color);
}

/** Kleine Standfigur auf Gesims oder Giebel, `s`: Größe in Metern, `raise`: hebt den Arm. */
export function figurine(b, key, x, y, z, s, color, raise = 0) {
  const k = s / 1.8;
  b.add(key, new THREE.CylinderGeometry(0.13 * k, 0.27 * k, 1.0 * k, 9), x, y + 0.5 * k, z, color);
  b.add(key, new THREE.CapsuleGeometry(0.16 * k, 0.3 * k, 4, 9), x, y + 1.18 * k, z, color);
  b.add(key, new THREE.SphereGeometry(0.115 * k, 10, 8), x, y + 1.66 * k, z, color);
  for (const q of [-1, 1]) {
    const up = q === raise;
    b.add(
      key,
      new THREE.CapsuleGeometry(0.055 * k, 0.5 * k, 3, 7),
      x + q * (up ? 0.3 : 0.23) * k,
      y + (up ? 1.6 : 1.05) * k,
      z + 0.05 * k,
      color,
      { rz: up ? -q * 0.6 : q * 0.28 },
    );
  }
}
/** Obelisk mit Kugel, wie er auf Renaissancegiebeln steht. */
export function pinnacle(b, key, x, y, z, h, color, tip = key, tipColor = color) {
  const w = h * 0.2;
  b.box(key, w * 1.3, h * 0.16, w * 1.3, x, y + h * 0.08, z, color);
  b.add(key, new THREE.CylinderGeometry(w * 0.16, w * 0.66, h * 0.66, 4), x, y + h * 0.49, z, color, {
    ry: Math.PI / 4,
  });
  b.add(tip, new THREE.SphereGeometry(w * 0.32, 9, 7), x, y + h * 0.87, z, tipColor);
  b.add(tip, new THREE.ConeGeometry(w * 0.1, h * 0.18, 6), x, y + h * 0.98, z, tipColor);
}

/** Geschweifter Ziergiebel mit Fenster, Obelisken und einer Figur aus Kupfer auf der Spitze. Mitte bei x, Fuß bei y. */
export function gable(b, key, x, y, { w = 3.8, h = 6, z = 0.1, color, trim = color, copper, frame }, r) {
  const p = [
      [0.5, 0],
      [0.5, 0.3],
      [0.44, 0.33],
      [0.36, 0.38],
      [0.31, 0.47],
      [0.3, 0.6],
      [0.24, 0.63],
      [0.18, 0.68],
      [0.15, 0.77],
      [0.15, 0.86],
      [0, 0.97],
    ],
    pts = [
      ...p,
      ...p
        .slice(0, -1)
        .reverse()
        .map(([a, c]) => [-a, c]),
    ].map(([a, c]) => new THREE.Vector2(a * w, c * h)),
    d = 0.7;
  b.add(key, new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: d, bevelEnabled: false }), x, y, z - d, color);
  const ledge = (at, k, t = 0.16) => b.box(key, w * k + 0.3, t, d + 0.3, x, y + at * h, z - d / 2, trim);
  ledge(0.02, 1);
  ledge(0.31, 1);
  ledge(0.61, 0.6);
  ledge(0.865, 0.3, 0.12);
  const keep = b.at.clone();
  b.at.multiply(new THREE.Matrix4().makeTranslation(x, y, z + 0.02));
  const style = { wall: key, color, trim, trimMat: key, trimWidth: 0.14, frame };
  // Fenster sitzen als Rahmen mit dunklem Glas vor der Fläche
  for (const [cx, cy, ww, hh] of [
    [-w * 0.2, 0.07, w * 0.19, 0.19],
    [w * 0.2, 0.07, w * 0.19, 0.19],
    [0, 0.37, w * 0.2, 0.19],
  ]) {
    roomBox(b, 'glass', ww, hh * h, 0.04, cx, (cy + hh / 2) * h, 0);
    b.box('wood', 0.05, hh * h, 0.06, cx, (cy + hh / 2) * h, 0.01, style.frame ?? '#d9cfb8');
    for (const s of [-1, 1])
      b.box(key, 0.14, hh * h + 0.2, 0.16, cx + s * (ww / 2 + 0.07), (cy + hh / 2) * h, 0.03, trim);
    b.box(key, ww + 0.5, 0.13, 0.26, cx, (cy + hh) * h + 0.1, 0.06, trim);
  }
  for (const s of [-1, 0, 1]) b.box(key, 0.2, h * 0.28, 0.2, s * w * 0.43 * (s ? 1 : 0), h * 0.165, 0.02, trim);
  b.at.copy(keep);
  for (const s of [-1, 1]) {
    pinnacle(b, key, x + s * w * 0.45, y + h * 0.32, z - d / 2, h * 0.27, trim, 'copper', copper);
    pinnacle(b, key, x + s * w * 0.25, y + h * 0.62, z - d / 2, h * 0.24, trim, 'copper', copper);
  }
  figurine(b, 'copper', x, y + h * 0.95, z - d / 2, h * 0.27, copper, r() < 0.5 ? 1 : -1);
}

const lathe = (list, seg = 8) =>
  new THREE.LatheGeometry(
    list.map(([x, y]) => new THREE.Vector2(x, y)),
    seg,
  );
/** Geschwungener Turmhelm aus Kupfer mit Laterne, Radius unten 1, Höhe 10. */
const HELM = lathe([
  [1.12, 0],
  [1.12, 0.12],
  [0.98, 0.5],
  [0.66, 1.1],
  [0.52, 1.6],
  [0.56, 1.7],
  [0.46, 1.85],
  [0.42, 2.7],
  [0.56, 2.8],
  [0.42, 3.2],
  [0.24, 4],
  [0.27, 4.15],
  [0.16, 4.6],
  [0.06, 7.8],
  [0.12, 8],
  [0.02, 8.4],
  [0.005, 10],
]);
/** Turmhelm auf einem Turm mit Radius `r`, `h` hoch. */
export function helm(b, x, y, z, r, h, color) {
  b.add('copper', HELM.clone().scale(r, h / 10, r), x, y, z, color, { ry: Math.PI / 8 });
}

/** Steiles Dach hinter der Traufe: Länge w, Höhe `rise`, Tiefe `run`. */
export function pitched(b, key, w, y, rise, run, color) {
  const L = Math.hypot(rise, run),
    g = new THREE.PlaneGeometry(w, L),
    t = g.attributes.uv;
  for (let i = 0; i < 4; i++) t.setXY(i, t.getX(i) * w, t.getY(i) * L);
  b.add(key, g, w / 2, y + rise / 2, -run / 2, color, { rx: -Math.atan2(run, rise) });
  b.box(key, w, 0.16, 0.3, w / 2, y + rise, -run, color);
}
