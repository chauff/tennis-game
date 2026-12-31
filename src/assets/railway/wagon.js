import * as THREE from 'three';
import { canvasTexture, surfaceMaterial } from '../../core/materials.js';
import { linesGLSL } from '../../world/court.js';
import { Batch } from '../street/batch.js';
import { LIVERY, railwayMaterials } from './materials.js';

/** Halbe Breite und Länge des Wagendecks und Höhe der Schienen darunter. */
export const WAGON = { x: 6.2, z: 15.4, rail: -1.35 };
const L = LIVERY;

/** Schild über dem Wagenende: goldene Schrift auf Nachtblau. */
const signFace = (text) =>
  canvasTexture(1024, 180, (c, r, w, h) => {
    c.fillStyle = L.blue;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = c.fillStyle = L.gold;
    c.lineWidth = 8;
    c.strokeRect(14, 14, w - 28, h - 28);
    c.lineWidth = 3;
    c.strokeRect(27, 27, w - 54, h - 54);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 74px Georgia, "Times New Roman", serif';
    c.letterSpacing = '10px';
    c.fillText(text, w / 2 + 5, h / 2 + 6);
    for (const x of [62, w - 62]) {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2,
          q = i % 2 ? 11 : 26;
        c.lineTo(x + Math.cos(a) * q, h / 2 + Math.sin(a) * q);
      }
      c.fill();
    }
  });

/**
 * Offener Salonwagen als Tennisplatz: Teakdeck mit Messingkante, darauf ein Teppich mit eingewebten Linien, hinten ein Bogen mit Schild.
 * `carpet`, `border`: Farben. Liefert `object`, `lamps` (Stellen der Lampen) und `arch` (Höhe und Tiefe des Bogens, daran kann etwas hängen).
 */
export function createWagon(
  shared,
  { carpet = '#0f4a3a', border = '#0a3026', gold = '#d3a549', wood = '#8a5a34', sign = 'ORIENT-EXPRESS', lit = 1 } = {},
) {
  const object = new THREE.Group(),
    { x: X, z: Z, rail } = WAGON,
    c = (v) => ({ value: new THREE.Color(v) }),
    b = new Batch(),
    mats = railwayMaterials(shared, { glow: 3.5 * lit });
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(X * 2, Z * 2).rotateX(-Math.PI / 2),
    surfaceMaterial(shared, {
      color: wood,
      roughness: 0.4,
      key: 'salonwagen',
      uniforms: { cFelt: c(carpet), cRim: c(border), cGold: c(gold), cLine: c('#fbf1d8') },
      pars: `uniform vec3 cFelt, cRim, cGold, cLine; ${linesGLSL()}`,
      surface: /* glsl */ `
        vec2 p = vWPos.xz, a = abs(p), w = fwidth(p) * .75 + .002; float px = max(w.x, w.y), near = smoothstep(.05, .012, px);
        // Teak in schmalen Planken, schwarz verfugt
        float W = .145, u = p.x / W, lane = floor(u), id = fract(sin(lane * 91.7) * 437.5), e = (.5 - abs(fract(u) - .5)) * W, butt = abs(fract(p.y / 3.1 + id * 7.) - .5) * 3.1;
        vec4 n = texture2D(uNoise, vec2(p.x * 2.6 + id * 9., p.y * .16)), f = texture2D(uNoise, vec2(p.x * 11. + id * 3., p.y * .9)), q = texture2D(uNoise, p * 1.7), t = texture2D(uNoise, p * 6.3), big = texture2D(uNoise, p * .07);
        vec3 teak = col * (.66 + .42 * n.r + .3 * id * .7 + .22 * (f.g - .5)); float seam = max(cov(e, .0045, w.x) , cov(butt, .003, w.y)) * mix(.45, 1., near); teak = mix(teak, vec3(.018, .013, .01), seam); float gloss = .3 + .22 * f.r;
        // Teppich mit gewebtem Rand
        vec2 E = vec2(5.55, 14.2); float rim = min(E.x - a.x, E.y - a.y), on = clamp(rim / px + .5, 0., 1.);
        vec3 felt = cFelt * (.84 + .22 * big.r + .16 * (q.g - .5) + .12 * (t.r - .5)); felt *= 1. + .04 * sin(p.x * 420.) * near;
        // Mäander und Rauten im Rand
        float inRim = clamp((.62 - rim) / px + .5, 0., 1.); vec3 edge = cRim * (.86 + .2 * q.g); float run = E.x - a.x < E.y - a.y ? p.y : p.x, k = (rim - .31) / .17, z = fract(run / .42) - .5; float gem = abs(k) + abs(z) * 2.;
        edge = mix(edge, cGold * .72, (clamp((.92 - gem) * 8., 0., 1.) - clamp((.62 - gem) * 8., 0., 1.) + clamp((.3 - gem) * 8., 0., 1.)) * mix(.55, 1., near)); edge = mix(edge, cGold * .8, max(cov(rim - .07, .022, px), cov(rim - .56, .022, px)));
        felt = mix(felt, edge, inRim); float fringe = cov(rim, .012, px);
        float line = courtLines(p, w); felt = mix(felt, cLine * (.88 + .14 * q.g), line); float halo = clamp(courtLinesWide(p, w, .018) - courtLinesWide(p, w, .008), 0., 1.); felt = mix(felt, cGold * .7, halo * .55 * near);
        col = mix(teak, felt, on); rough = mix(gloss, .93, on); col *= 1. - .45 * smoothstep(.0, -.16, rim) * smoothstep(-.5, -.0, rim) * (1. - on);
        vec2 brim = vec2(${X.toFixed(2)}, ${Z.toFixed(2)}) - a; float out1 = min(brim.x, brim.y); col = mix(col, cGold * .75, cov(out1 - .2, .012, px));
        bump = on * (t.r * .0012 * near + line * .002) - seam * .002 * near * (1. - on);`,
    }),
  );
  deck.receiveShadow = true;
  object.add(deck);

  // Kante, Schürze und Fahrgestell
  for (const s of [-1, 1]) {
    b.box('messing', 0.09, 0.09, 2 * Z + 0.18, s * (X + 0.03), -0.02, 0, L.gold);
    b.box('lack', 0.08, 0.72, 2 * Z + 0.1, s * (X + 0.01), -0.42, 0, L.blue);
    b.box('messing', 0.1, 0.03, 2 * Z + 0.1, s * (X + 0.015), -0.62, 0, L.gold);
    b.box('messing', 2 * X + 0.18, 0.09, 0.09, 0, -0.02, s * (Z + 0.03), L.gold);
    b.box('lack', 2 * X + 0.1, 0.72, 0.08, 0, -0.42, s * (Z + 0.01), L.blue);
    for (const z of [-12, -10.2, -1, 1, 10.2, 12]) {
      b.add(
        'eisen',
        new THREE.CylinderGeometry(0.45, 0.45, 0.13, 28).rotateZ(Math.PI / 2),
        s * 4,
        rail + 0.46,
        z,
        '#6a6d74',
      );
      b.box('eisen', 0.24, 0.24, 0.34, s * 4.2, rail + 0.46, z, '#1b1c20');
    }
  }
  b.box('eisen', 2 * X - 1.4, 0.34, 2 * Z - 0.6, 0, -0.78, 0, '#17181b');

  // Bogen am hinteren Ende: zwei Säulen, geschmiedeter Bogen, Schild
  const z = -Z - 0.12,
    H = 4.7,
    x = X - 0.25,
    tube = (pts, r) =>
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p, z))), 40, r, 8);
  for (const s of [-1, 1]) {
    b.add('lack', new THREE.CylinderGeometry(0.09, 0.12, H, 18), s * x, H / 2, z, L.blue);
    for (const y of [0.15, 1.4, H - 0.12])
      b.add('messing', new THREE.CylinderGeometry(0.15, 0.15, 0.1, 20), s * x, y, z, L.gold);
    b.add(
      'messing',
      new THREE.TorusGeometry(0.34, 0.03, 8, 26, 4.7).rotateZ(s > 0 ? 1.2 : -2.76),
      s * (x - 0.42),
      H - 0.42,
      z,
      L.gold,
    );
  }
  const bow = (h, k) => Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return [u * x * k, H + h * (1 - u * u)]; }); // prettier-ignore
  b.add('lack', tube(bow(0.95, 1), 0.075), 0, 0, 0, L.blue);
  b.add('messing', tube(bow(0.62, 1), 0.035), 0, 0, 0, L.gold);
  b.box('lack', 5.7, 1.06, 0.14, 0, H + 0.72, z, L.blue);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.98), new THREE.MeshStandardMaterial({ map: signFace(sign), roughness: 0.35, metalness: 0.2, emissive: '#ffd9a0', emissiveMap: null, emissiveIntensity: 0.02 })); // prettier-ignore
  face.position.set(0, H + 0.72, z + 0.08);
  object.add(face);

  // Kleine Messinglampen mit Glaskugel, vorn an den Seiten und am Bogen
  const lamps = [];
  const lamp = (lx, ly, lz, foot) => {
    if (foot) {
      b.add('messing', new THREE.CylinderGeometry(0.035, 0.05, ly - 0.1, 14), lx, (ly - 0.1) / 2, lz, L.gold);
      b.add('messing', new THREE.CylinderGeometry(0.1, 0.12, 0.06, 18), lx, 0.03, lz, L.gold);
    }
    b.add('licht', new THREE.SphereGeometry(0.13, 20, 14), lx, ly, lz, '#ffffff');
    b.add('messing', new THREE.CylinderGeometry(0.02, 0.09, 0.09, 14), lx, ly + 0.15, lz, L.gold);
    lamps.push([lx, ly, lz]);
  };
  for (const s of [-1, 1]) {
    for (const lz of [2.6, 8.4, 14.6]) lamp(s * (X - 0.12), 0.95, lz, true);
    lamp(s * x, H + 0.32, z, false);
    lamp(s * 3.3, H + 0.3, z + 0.25, false);
  }
  object.add(b.build(mats));
  return { object, lamps, arch: { y: H + 0.2, z }, light: mats.licht };
}
