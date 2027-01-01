import { roomBox, roomMaterial } from '../interiors.js';
import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { rng } from '../../core/noise.js';
import { Batch } from '../street/batch.js';

/**
 * Modernes Ferienhaus im Norden: hohes Giebelhaus mit verglaster Front, daneben ein flacher Anbau aus Glas und Holz, davor eine Terrasse.
 * Innen eingerichtet und warm beleuchtet. Die Front zeigt nach +z, der Nullpunkt liegt vorn in der Mitte des Giebels.
 * w: Breite des Giebels, d: Tiefe, eave: Traufhöhe, ridge: Firsthöhe, wing: Breite des Anbaus. Liefert auch die Öffnung des Kaminrohrs für den Rauch und die Höhen zum Gehen.
 */
export function createGlassHouse(
  shared,
  { w = 8.8, d = 13, eave = 3.7, ridge = 7.9, wing = 9.6, clad = '#2d2926', warm = '#a87848', lit = 1 } = {},
) {
  const b = new Batch(),
    H = w / 2,
    T = 0.32,
    F = 0.36,
    G = -1.15,
    WH = 3.15,
    snow = '#dfe6ee',
    steel = '#17181a',
    slope = (ridge - eave) / H,
    r = rng(4);
  const gable = (o, y0 = F) => {
    const k = o * Math.hypot(1, slope),
      s = new THREE.Shape();
    s.moveTo(-H - o, y0);
    s.lineTo(H + o, y0);
    s.lineTo(H + o, eave + k - o * slope);
    s.lineTo(0, ridge + k);
    s.lineTo(-H - o, eave + k - o * slope);
    s.closePath();
    return s;
  };
  const ring = (o, i, y0) => {
    const s = gable(o, y0);
    s.holes.push(new THREE.Path(gable(i, F + 0.001).getPoints()));
    return s;
  };
  const extrude = (s, len, opt = {}) => new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, ...opt });

  // Hülle: dunkles Holz außen, helles Holz innen und unter dem Vordach
  b.add('clad', extrude(ring(0, -T + 0.05, 0), d), 0, 0, -d, clad);
  b.add('inner', extrude(ring(-T + 0.05, -T), d - 0.08), 0, 0, -d + 0.02, warm);
  b.add('inner', new THREE.ShapeGeometry(gable(-T)), 0, 0, -d + 0.3, '#b08a5e');
  // Schnee auf dem Dach, mit runden Kanten
  const roof = new THREE.Shape(),
    e = 0.34,
    th = 0.36;
  roof.moveTo(-H - e, eave - e * slope + 0.1);
  roof.lineTo(0, ridge + 0.1);
  roof.lineTo(H + e, eave - e * slope + 0.1);
  roof.lineTo(H + e - 0.04, eave - e * slope + 0.1 + th);
  roof.quadraticCurveTo(0.5, ridge + th - 0.1, 0, ridge + th + 0.1);
  roof.quadraticCurveTo(-0.5, ridge + th - 0.1, -H - e + 0.04, eave - e * slope + 0.1 + th);
  roof.closePath();
  b.add(
    'snow',
    extrude(roof, d + 0.05, {
      bevelEnabled: true,
      bevelSize: 0.12,
      bevelThickness: 0.14,
      bevelSegments: 4,
      curveSegments: 10,
    }),
    0,
    0.02,
    -d - 0.02,
    snow,
  );

  // Glasfront mit schlanken Profilen
  const line = (x) => eave - T * slope * 0 + (H - Math.abs(x)) * slope - T * Math.hypot(1, slope);
  b.add('glass', new THREE.ShapeGeometry(gable(-T)), 0, 0, G, '#ffffff');
  for (const x of [-H + T + 0.05, -2.45, -0.85, 0.85, 2.45, H - T - 0.05]) {
    const h = line(x) - F;
    b.box('steel', 0.09, h, 0.16, x, F + h / 2, G, steel);
  }
  b.box('steel', w - T * 2, 0.13, 0.17, 0, 3.05, G, steel);
  b.box('steel', w - T * 2, 0.1, 0.18, 0, F + 0.05, G, steel);
  for (const s of [-1, 1])
    b.box(
      'steel',
      Math.hypot(H - T, (H - T) * slope),
      0.11,
      0.17,
      (s * (H - T)) / 2,
      (line(0) + line(H - T)) / 2 - 0.04,
      G,
      steel,
      { rz: -s * Math.atan(slope) },
    );
  b.box('steel', 0.03, 0.9, 0.06, -0.62, 1.4, G + 0.12, '#c9ccd0');

  // Einrichtung: Boden, Galerie mit Glasgeländer, Kamin, Sofa, Regal, Leuchten
  b.box('inner', w - T * 2, 0.06, d - 0.4, 0, F + 0.02, -d / 2 - 0.1, '#9a7450');
  b.box('inner', w - T * 2, 0.26, 5.6, 0, 3.05, -d + 3.1, '#c3a27a');
  b.box('glass', w - T * 2, 0.95, 0.03, 0, 3.7, -d + 5.85, '#ffffff');
  b.box('steel', w - T * 2, 0.05, 0.06, 0, 4.2, -d + 5.85, steel);
  b.box('inner', 2.6, 0.45, 2, -1.7, 3.45, -d + 2, '#d8d2c6');
  b.box('inner', 2.8, 1.1, 0.14, -1.7, 3.8, -d + 0.9, '#6d4c34');
  b.box('inner', 0.5, 0.18, 0.4, -1.1, 3.8, -d + 1.3, '#b8543c');
  b.box('inner', 1.6, 1.1, 0.05, 1.7, 4.6, -d + 0.36, '#3e5a66');
  const fx = 2.05,
    fz = -4.1;
  b.add('steel', new THREE.CylinderGeometry(0.11, 0.11, ridge + 0.9 - 2, 14), fx, (ridge + 0.9 + 2) / 2, fz, steel);
  b.add('steel', new THREE.CylinderGeometry(0.12, 0.62, 0.55, 24), fx, 2.05, fz, steel);
  b.add('steel', new THREE.CylinderGeometry(0.62, 0.5, 0.28, 24), fx, 1.05, fz, steel);
  // Geschlossener Ofen. Keine Feuergeometrie hinter der Glasfront.
  b.add('steel', new THREE.CylinderGeometry(0.56, 0.56, 0.63, 24), fx, 1.485, fz, '#303336');
  b.box('steel', 0.51, 0.35, 0.08, fx, 1.47, fz + 0.53, '#191e24');
  b.box('steel', 0.26, 0.025, 0.05, fx, 1.59, fz + 0.59, '#b69d6f');
  for (let i = 0; i < 3; i++)
    b.box('inner', 0.34, 0.04, 0.22, -1.7, F + 0.475 + 0.04 * i, -2.8, ['#49676c', '#bd8866', '#ded2b7'][i]);
  b.add('inner', new THREE.CylinderGeometry(0.072, 0.059, 0.14, 14), -1.05, F + 0.525, -2.8, '#a8c6ba');
  b.add('steel', new THREE.CylinderGeometry(0.19, 0.19, 0.14, 14), fx, ridge + 0.95, fz, steel);
  b.box('inner', 2.9, 0.42, 1, -1.5, F + 0.3, -4.2, '#8f9499');
  b.box('inner', 2.9, 0.5, 0.28, -1.5, F + 0.72, -4.6, '#7f858b');
  for (const s of [-1, 1]) b.box('inner', 0.26, 0.62, 1, -1.5 + s * 1.45, F + 0.38, -4.2, '#7f858b');
  b.box('inner', 0.5, 0.36, 0.16, -2.3, F + 0.75, -4.38, '#c6782f');
  b.box('inner', 0.5, 0.36, 0.16, -0.8, F + 0.75, -4.38, '#ece4d4');
  b.box('inner', 3.8, 0.03, 2.6, -1.2, F + 0.07, -3.4, '#d9cdb8');
  b.box('inner', 1.2, 0.07, 0.7, -1.4, F + 0.42, -2.8, '#5b3e28');
  for (const s of [-1, 1]) b.box('inner', 0.07, 0.36, 0.6, -1.4 + s * 0.5, F + 0.24, -2.8, '#5b3e28');
  for (let k = 0; k < 4; k++) {
    b.box('inner', 3.4, 0.05, 0.34, 1.9, F + 0.35 + k * 0.58, -d + 0.55, '#6d4c34');
    for (let x = 0.35; x < 3.4;) {
      const bw = 0.05 + r() * 0.08,
        h = 0.26 + r() * 0.2;
      if (r() < 0.78)
        b.box(
          'inner',
          bw * 0.9,
          h,
          0.22,
          x,
          F + 0.38 + k * 0.58 + h / 2,
          -d + 0.55,
          ['#8c3b2e', '#c9b48c', '#2f4c5a', '#d8d2c6', '#5f6b4a', '#b5803a'][(r() * 6) | 0],
        );
      x += bw + 0.01;
    }
  }
  for (let i = 0; i < 10; i++)
    b.box('inner', 0.95, 0.07, 0.3, -H + T + 0.6, F + 0.27 * (i + 1), -4.9 - i * 0.29, '#b8946a');
  const globes = [
    [-1.1, 3.9, -3.3, 0.2],
    [-0.35, 4.5, -3.0, 0.26],
    [0.4, 4.1, -3.6, 0.17],
  ];
  for (const [x, y, z, q] of globes) {
    b.add('lamp', new THREE.SphereGeometry(q, 18, 12), x, y, z, '#ffdca4');
    const top = line(x) - 0.02;
    b.box('steel', 0.015, top - y, 0.015, x, (top + y) / 2, z, steel);
  }
  b.add('lamp', new THREE.CylinderGeometry(0.16, 0.24, 0.32, 16, 1, true), -3.35, F + 1.65, -4.5, '#ffd79a');
  b.box('steel', 0.03, 1.5, 0.03, -3.35, F + 0.8, -4.5, steel);

  // Anbau: flaches Dach, Glas, rechts eine Sauna hinter Holzlatten
  const x0 = H,
    x1 = H + wing,
    zf = -1.7,
    zb = -9,
    sx = x1 - 3,
    cx = (x0 + x1) / 2;
  b.box('clad', wing, WH + F, 0.25, cx, (WH + F) / 2, zb, clad);
  b.box('clad', 0.25, WH + F, zf - zb, x1 - 0.12, (WH + F) / 2, (zf + zb) / 2, clad);
  b.box('clad', wing + 0.7, 0.34, zf - zb + 1.6, cx + 0.35, F + WH + 0.12, (zf + zb) / 2 + 0.45, clad);
  b.box('inner', wing + 0.5, 0.05, zf - zb + 1.4, cx + 0.3, F + WH - 0.07, (zf + zb) / 2 + 0.45, warm);
  const cap = new THREE.Shape(),
    cw = (wing + 0.7) / 2;
  cap.moveTo(-cw, 0);
  cap.lineTo(cw, 0);
  cap.lineTo(cw - 0.05, 0.36);
  cap.quadraticCurveTo(0, 0.56, -cw, 0.42);
  cap.closePath();
  b.add(
    'snow',
    extrude(cap, zf - zb + 1.4, { bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.12, bevelSegments: 4 }),
    cx + 0.35,
    F + WH + 0.3,
    zb - 0.25,
    snow,
  );
  b.box('inner', wing, 0.06, zf - zb, cx, F + 0.02, (zf + zb) / 2, '#9a7450');
  b.box('inner', wing - 0.3, WH, 0.05, cx, F + WH / 2, zb + 0.16, '#b89468');
  b.box('inner', 0.05, WH, zf - zb, sx, F + WH / 2, (zf + zb) / 2, '#b89468');
  b.box('glass', sx - x0, WH, 0.03, (x0 + sx) / 2, F + WH / 2, zf, '#ffffff');
  const n = 4;
  for (let i = 0; i <= n; i++)
    b.box('steel', 0.085, WH, 0.15, x0 + 0.05 + (i * (sx - x0 - 0.1)) / n, F + WH / 2, zf, steel);
  for (const y of [F + 0.05, F + WH - 0.1]) b.box('steel', sx - x0, 0.1, 0.16, (x0 + sx) / 2, y, zf, steel);
  b.box('slat', x1 - sx, WH, 0.16, (sx + x1) / 2, F + WH / 2, zf, '#7d5a3a');
  for (let x = sx + 0.06; x < x1; x += 0.13)
    if (Math.abs(x - sx - 1.95) > 0.55) b.box('slat', 0.06, WH, 0.08, x, F + WH / 2, zf + 0.12, '#94704a');
  b.box('steel', 1.04, 2.2, 0.05, sx + 1.95, F + 1.1, zf + 0.1, steel);
  roomBox(b, 'sauna', 0.42, 1.7, 0.03, sx + 1.95, F + 1.15, zf + 0.14);
  // Küche und Esstisch
  b.box('inner', 4.6, 0.9, 0.6, x0 + 3.3, F + 0.48, zb + 0.5, '#3a4a4c');
  b.box('inner', 4.6, 0.05, 0.64, x0 + 3.3, F + 0.95, zb + 0.5, '#d9d4c8');
  b.box('inner', 4.6, 0.7, 0.36, x0 + 3.3, F + 2.25, zb + 0.38, '#3a4a4c');
  b.box('lamp', 4.4, 0.04, 0.05, x0 + 3.3, F + 1.87, zb + 0.5, '#ffdca4');
  b.box('inner', 3, 0.07, 1.05, x0 + 3.2, F + 0.76, -4.4, '#7a5636');
  for (const s of [-1, 1]) {
    b.box('inner', 0.08, 0.72, 0.9, x0 + 3.2 + s * 1.3, F + 0.38, -4.4, '#5b3e28');
    for (let i = 0; i < 3; i++) {
      const x = x0 + 2.2 + i,
        z = -4.4 + s * 0.85;
      b.box('inner', 0.46, 0.05, 0.44, x, F + 0.46, z, '#2b2a28');
      b.box('inner', 0.46, 0.5, 0.05, x, F + 0.72, z + s * 0.2, '#2b2a28');
      for (const q of [-1, 1]) b.box('inner', 0.04, 0.44, 0.04, x + q * 0.18, F + 0.23, z, '#2b2a28');
    }
  }
  // Gedeckter Tisch im Wintergarten mit Steingut und einem kleinen Tannenzweig.
  for (const s of [-1, 1])
    for (const offset of [-1, 0, 1]) {
      const x = x0 + 3.2 + offset,
        z = -4.4 + s * 0.325;
      b.add('inner', new THREE.CylinderGeometry(0.137, 0.11, 0.025, 18), x, F + 0.808, z, '#d7e1d6');
      b.add(
        'inner',
        new THREE.CylinderGeometry(0.052, 0.04, 0.12, 12),
        x + s * 0.2,
        F + 0.855,
        z - s * 0.12,
        '#517172',
      );
    }
  b.add('inner', new THREE.CylinderGeometry(0.075, 0.12, 0.26, 16), x0 + 3.2, F + 0.925, -4.4, '#b5764b');
  for (const d of [-1, 0, 1])
    b.add('inner', new THREE.ConeGeometry(0.087, 0.38, 7), x0 + 3.2 + d * 0.08, F + 1.2, -4.4, '#3c5946', {
      rz: -d * 0.36,
    });
  const pend = [2.2, 3.2, 4.2].map((x) => [x0 + x, F + 1.85, -4.4]);
  for (const [x, y, z] of pend) {
    b.add('steel', new THREE.CylinderGeometry(0.04, 0.24, 0.24, 18, 1, true), x, y + 0.08, z, '#c08a3e');
    b.add('lamp', new THREE.SphereGeometry(0.1, 12, 8), x, y, z, '#ffe2b0');
    b.box('steel', 0.014, WH - 2, 0.014, x, F + WH - (WH - 2) / 2, z, steel);
  }

  // hohe schmale Fenster in der linken Längswand
  for (const z of [-3.2, -5.6, -8, -10.4]) {
    roomBox(b, 'pane', 0.04, 2.3, 0.62, -H - 0.02, F + 1.75, z);
    for (const s of [-1, 1]) b.box('steel', 0.1, 2.44, 0.07, -H - 0.04, F + 1.75, z + s * 0.35, steel);
    for (const s of [-1, 1]) b.box('steel', 0.1, 0.07, 0.76, -H - 0.04, F + 1.75 + s * 1.2, z, steel);
  }

  // Terrasse mit Stufen, Schneehauben, Brennholz und Skiern
  const tw = w + wing + 1.6,
    tx = -H - 0.8 + tw / 2;
  b.box('deck', tw, 0.14, 4.6, tx, F - 0.09, 0.65, '#75583e');
  b.box('clad', tw - 0.3, 0.6, 4.3, tx, F - 0.46, 0.6, '#1b1817');
  b.box('lamp', tw - 0.5, 0.03, 0.03, tx, F - 0.2, 2.86, '#ffb765');
  b.box('deck', 3.4, 0.12, 0.5, 0, F - 0.26, 3.2, '#75583e');
  const drift = (x, z, sx_, sz, h) =>
    b.add('snow', new THREE.SphereGeometry(1, 22, 10, 0, 7, 0, 1.57).scale(sx_, h, sz), x, F - 0.03, z, snow);
  drift(H + wing - 1.6, 1.9, 3, 0.95, 0.4);
  drift(H + 2.4, 2.2, 2.2, 0.6, 0.24);
  drift(-H - 0.2, 1.2, 0.8, 1.7, 0.34);
  for (let k = 0; k < 6; k++)
    for (let i = 0; i < 9 - (k % 2); i++)
      b.add(
        'log',
        new THREE.CylinderGeometry(0.085, 0.085, 0.5, 9),
        sx + 0.2 - 0 + (i + (k % 2) / 2) * 0.172 - 1.75,
        F + 0.09 + k * 0.15,
        zf + 0.42,
        ['#7b5a3a', '#8d6a45', '#6a4b30'][(r() * 3) | 0],
        { rx: Math.PI / 2 },
      );
  for (const [i, c] of [
    [0, '#b8322c'],
    [1, '#b8322c'],
    [2.6, '#2c6b8f'],
    [3.6, '#2c6b8f'],
  ])
    b.box('ski', 0.075, 1.95, 0.025, H - 0.62 + i * 0.12, F + 0.98, 0.1, c, { rx: -0.1 });

  const lamps = [
    ...globes.map(([x, y, z]) => [x, y, z, 3.2]),
    [-3.35, F + 1.6, -4.3, 0.9],
    [-1.4, 1.9, -2.85, 0.45],
    [-1, 5.4, -d + 3, 3],
    [1.8, 2.4, -d + 2.6, 2],
    ...pend.map(([x, y, z]) => [x, y - 0.1, z, 1.7]),
    [x0 + 3.3, F + 1.7, zb + 1, 0.8],
    [0, 3.6, -0.5, 0.7],
    [x0 + 5, F + 2.6, -0.9, 0.5],
  ];
  const L = {
    vertexColors: true,
    uniforms: { uLamp: { value: lamps.map((q) => new THREE.Vector4(...q)) }, uLit: { value: lit } },
    vertexPars: 'varying vec3 vL; varying vec3 vLN;',
    vertex: 'vL = position; vLN = normal;',
  };
  const PARS = `varying vec3 vL; varying vec3 vLN; uniform vec4 uLamp[${lamps.length}]; uniform float uLit;`;
  /** Licht der Lampen im Haus, ohne echte Lichtquellen: so kostet es fast nichts. */
  const GLOW = `{ vec3 N = normalize(vLN) * (gl_FrontFacing ? 1. : -1.); float s = .05; for (int i = 0; i < ${lamps.length}; i++) { vec3 q = uLamp[i].xyz - vL; float d2 = dot(q, q); float zone = i<3 ? 1. : .64+.36*smoothstep(-.38,.38,sin(uTime*.073+float(i)*.83)); s += zone * uLamp[i].w * (.22 + .78 * max(dot(N, q / sqrt(d2)), 0.)) / (1.2 + d2); } totalEmissiveRadiance += col * vec3(1., .72, .44) * s * 1.9 * uLit; }`;
  const boards = (width, dark) =>
    `float q = (abs(vLN.z) > .5 ? vL.x : vL.z) / ${width}; float id = fract(sin(floor(q) * 91.7) * 4375.5); vec4 n = texture2D(uNoise, vec2(q * .9 + id * 3., vL.y * .16)); col *= (.72 + .3 * id + .4 * n.r) * mix(1., ${dark}, smoothstep(.42, .5, abs(fract(q) - .5)));`;
  const mat = (key, surface, o = {}) =>
      surfaceMaterial(shared, { ...L, pars: PARS, roughness: 0.8, key: `glass-house-${key}`, surface, ...o }),
    plain = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const group = b.build({
    clad: mat('clad', `${boards('.17', '.35')} bump = n.r * .004;`),
    slat: mat(
      'slat',
      'vec4 n = texture2D(uNoise, vec2(vL.x * 7., vL.y * .3)); col *= .7 + .6 * n.r; totalEmissiveRadiance += col * vec3(1., .66, .36) * .3 * smoothstep(1.4, 3.4, vL.y) * uLit;',
    ),
    inner: mat(
      'inner',
      `vec4 n = texture2D(uNoise, vec2(vL.x + vL.y * 6., vL.z * .3 + vL.y * .2) * .5); col *= .82 + .32 * n.r; ${GLOW}`,
      { side: THREE.DoubleSide },
    ),
    deck: mat(
      'deck',
      `float q = vL.z / .14; vec4 n = texture2D(uNoise, vec2(vL.x * .2, q)); col *= (.7 + .5 * n.r) * mix(1., .4, smoothstep(.42, .5, abs(fract(q) - .5))); col = mix(col, vec3(.72, .78, .86), smoothstep(.4, .62, texture2D(uNoise, vL.xz * .13).g + max(vL.z - .6, 0.) * .13)); float w = smoothstep(2.6, -1., vL.z) * (smoothstep(5.5, 2.5, abs(vL.x)) + smoothstep(4.5, 2., abs(vL.x - 7.6)) * .8); totalEmissiveRadiance += col * vec3(1., .62, .32) * w * .55 * uLit;`,
    ),
    steel: plain({ roughness: 0.45, metalness: 0.4 }),
    log: plain({ roughness: 0.95 }),
    ski: plain({ roughness: 0.35 }),
    snow: plain({ roughness: 0.95 }),
    lamp: plain({ emissive: '#ffb765', emissiveIntensity: 1.5 * lit, roughness: 0.5, side: THREE.DoubleSide }),
    sauna: roomMaterial(shared, 'sauna', lit, 1),
    pane: roomMaterial(shared, 'cabin', lit, 1),
    glass: new THREE.MeshStandardMaterial({
      color: '#0c1a20',
      transparent: true,
      opacity: 0.2,
      roughness: 0.05,
      metalness: 0.1,
      envMapIntensity: 1.6,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  });
  return {
    object: group,
    chimney: new THREE.Vector3(fx, ridge + 1.05, fz),
    // Zum Gehen: halbe Breite x, vordere Kante z und Höhe y von Boden samt Terrasse und von der Stufe davor
    floor: { x: tw / 2, z: 2.95, y: F },
    step: { x: 1.7, z: 3.45, y: F - 0.2 },
  };
}
