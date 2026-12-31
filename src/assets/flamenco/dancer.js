import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { createPerson, standing } from '../people.js';

/** Höhe des Saums unter dem Hüftgelenk und Zahl der Volants. */
const HEM = -0.86,
  TIERS = 4;

/** Kleid mit Volants: oben eng, vom Knie an vier Stufen, die nach unten immer weiter werden. In `fold` steht, wie locker der Stoff dort fällt. */
function dressGeometry() {
  const seg = 72,
    prof = [
      [0.12, 0.128],
      [0.05, 0.162],
      [-0.08, 0.2],
      [-0.22, 0.212],
      [-0.34, 0.212],
    ];
  for (let k = 0; k < TIERS; k++) {
    const y0 = lerp(-0.34, HEM, k / TIERS),
      y1 = lerp(-0.34, HEM, (k + 1) / TIERS),
      r = 0.214 + 0.045 * k;
    prof.push([y0 - 0.002, r + 0.012], [lerp(y0, y1, 0.35), r + 0.034], [y1 - 0.035, r + 0.082]);
  }
  const p = [],
    fold = [],
    ix = [],
    uv = [];
  prof.forEach(([y, r], j) => {
    // Die unterste Reihe jedes Volants ist gekräuselt, die oberste angenäht
    const loose = j < 5 ? 0 : ((j - 5) % 3) / 2;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      p.push(Math.sin(a) * r, y, Math.cos(a) * r * (y > -0.02 ? 0.88 : 1));
      fold.push(clamp((0.12 - y) / (0.12 - HEM)), loose);
      uv.push((i / seg) * 26, y * 15);
      if (j && i) {
        const q = j * (seg + 1) + i;
        ix.push(q - seg - 2, q - 1, q - seg - 1, q - seg - 1, q - 1, q);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('fold', new THREE.Float32BufferAttribute(fold, 2));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** Stoff mit Punkten, der sich beim Drehen hebt und nachzieht. */
function dressMaterial({ color, dots, edge }) {
  const u = {
      uSpin: { value: 0 },
      uSway: { value: new THREE.Vector2() },
      uClock: { value: 0 },
      cDots: { value: new THREE.Color(dots) },
      cEdge: { value: new THREE.Color(edge) },
    },
    mat = new THREE.MeshStandardMaterial({ color, roughness: 0.72, side: THREE.DoubleSide }),
    move = /* glsl */ `
      float h = fold.x, ang = atan(position.x, position.z);
      float open = abs(uSpin), wave = sin(ang * 11. + fold.x * 21. + uClock * (1.5 + open * 3.)) * .5 + sin(ang * 17. - uClock * 1.1 + fold.x * 9.) * .5;
      float k = 1. + open * h * h * .85 + wave * fold.y * .055, turn = -uSpin * h * h * .75, c = cos(turn), s = sin(turn);
      transformed.xz = mat2(c, s, -s, c) * (transformed.xz * k) + uSway * h * h;
      transformed.y += open * h * h * .3 + wave * fold.y * .012;`;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 fold; varying vec2 vFold, vDot; uniform float uSpin, uClock; uniform vec2 uSway;') // prettier-ignore
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFold = fold; vDot = uv;${move}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n{ float a = atan(position.x, position.z), w = cos(a * 11. + fold.x * 21. + uClock * (1.5 + abs(uSpin) * 3.)) * fold.y * .75; objectNormal = normalize(objectNormal + vec3(-cos(a), 0., sin(a)) * w); }`); // prettier-ignore
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFold, vDot; uniform vec3 cDots, cEdge;')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        vec2 q = vec2(vDot.x + .5 * mod(floor(vDot.y), 2.), vDot.y); float d = length(fract(q) - .5), w = fwidth(d) + .02;
        diffuseColor.rgb = mix(diffuseColor.rgb, cDots, smoothstep(.24 + w, .24 - w, d));
        diffuseColor.rgb = mix(diffuseColor.rgb, cEdge, smoothstep(.8, .92, vFold.y)); diffuseColor.rgb *= mix(.62, 1.06, smoothstep(.0, .55, vFold.y)) * (gl_FrontFacing ? 1. : .55);`,
      );
  };
  mat.customProgramCacheKey = () => 'flamenco-dress';
  return { mat, u };
}

/** Rose im Haar und Creolen. */
function finery(head, flower) {
  const petals = new THREE.Group(),
    m = new THREE.MeshStandardMaterial({ color: flower, roughness: 0.7, side: THREE.DoubleSide }),
    gold = new THREE.MeshStandardMaterial({ color: '#e0b04a', roughness: 0.25, metalness: 0.8 });
  for (let i = 0; i < 9; i++) {
    const q = new THREE.Mesh(new THREE.SphereGeometry(0.022 - (i > 4) * 0.006, 8, 6).scale(1, 1, 0.45), m),
      a = i * 1.4;
    q.position.set(Math.cos(a) * (i > 4 ? 0.01 : 0.02), Math.sin(a) * (i > 4 ? 0.01 : 0.02), i > 4 ? 0.008 : 0);
    q.rotation.set(0.5 * Math.sin(a), -0.5 * Math.cos(a), a);
    petals.add(q);
  }
  petals.position.set(0.088, 0.075, 0.01);
  petals.rotation.y = Math.PI / 2;
  head.add(petals);
  for (const s of [-1, 1]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0028, 6, 18), gold);
    hoop.position.set(s * 0.084, -0.052, 0.0);
    hoop.rotation.y = 0.5;
    head.add(hoop);
  }
}

export const DANCERS = [
  { top: '#b3141f', pants: '#8c1018', shoes: '#b3141f', hair: '#140d0a', long: true, skin: '#c98f68', sleeve: 'short', dress: { color: '#b3141f', dots: '#fff4e6', edge: '#fff4e6' }, flower: '#d8182a' }, // prettier-ignore
  { top: '#17141a', pants: '#17141a', shoes: '#17141a', hair: '#1f130c', long: true, skin: '#d6a27c', sleeve: 'short', dress: { color: '#17141a', dots: '#d8182a', edge: '#d8182a' }, flower: '#d8182a' }, // prettier-ignore
];

const ease = (t) => t * t * (3 - 2 * t);
/** Armhaltungen: Hand links und rechts am Rumpf (x nach außen, y über der Schulter, z nach vorn negativ). */
const POSE = {
  crown: [
    [-0.13, 0.5, -0.12],
    [0.13, 0.5, -0.12],
  ],
  left: [
    [-0.1, 0.52, -0.1],
    [0.3, -0.28, -0.22],
  ],
  right: [
    [-0.3, -0.28, -0.22],
    [0.1, 0.52, -0.1],
  ],
  wide: [
    [-0.52, 0.12, -0.12],
    [0.52, 0.12, -0.12],
  ],
  skirt: [
    [-0.4, -0.42, -0.08],
    [0.4, -0.42, -0.08],
  ],
  low: [
    [-0.24, -0.46, -0.16],
    [0.24, -0.46, -0.16],
  ],
};
/** Ablauf in Gruppen aus zwei Takten: [Haltung, Drehungen, Absätze]. */
const STEPS = [
  ['left', 0.25, 0],
  ['right', -0.25, 0],
  ['crown', 1, 0],
  ['skirt', 0, 1],
  ['wide', 0.5, 0],
  ['crown', 0.5, 0],
  ['left', 0, 1],
  ['skirt', -1, 0.4],
  ['right', 0.25, 0],
  ['wide', -0.25, 0],
  ['crown', 2, 0],
  ['low', 0, 1],
];

/**
 * Flamencotänzerin im Volantkleid. `side`: 1 oder -1, spiegelt die Schritte, damit zwei sich gegenüber tanzen.
 * `update(dt, beat, bar, on)`: Schläge seit Beginn, Schläge je Takt, `on` 0..1: tanzt oder steht.
 */
export function createDancer(look, id, limbs, fabric, side = 1) {
  const p = createPerson(look, id, limbs, fabric, 0.97),
    { mat, u } = dressMaterial(look.dress),
    dress = new THREE.Mesh(dressGeometry(), mat),
    hands = [V(-0.24, -0.46, -0.16), V(0.24, -0.46, -0.16)],
    want = V(),
    hand = V(),
    pole = V(),
    foot = V();
  dress.castShadow = true;
  p.trunk.add(dress);
  finery(p.head, look.flower);
  let yaw = 0,
    goal = 0,
    last = -1,
    spin = 0,
    sway = 0,
    stamp = 0;
  return {
    ...p,
    /** Grundrichtung, 0 schaut nach -z. */
    face: 0,
    update(dt, beat, bar, on, time) {
      const long = bar * 2,
        n = Math.max(0, Math.floor(beat / long)),
        t = clamp(beat / long - n),
        [name, turns, heels] = on > 0.5 ? STEPS[n % STEPS.length] : ['low', 0, 0],
        pose = POSE[side < 0 && (name === 'left' || name === 'right') ? (name === 'left' ? 'right' : 'left') : name];
      if (n !== last) {
        if (last >= 0) goal += (STEPS[last % STEPS.length][1] ?? 0) * side;
        last = n;
      }
      // Drehung mit Schwung: langsam an, schnell durch die Mitte, auf dem letzten Schlag stehen
      const to = (goal + turns * side * ease(clamp((t - 0.08) / 0.78))) * Math.PI * 2 * (on > 0.5 ? 1 : 0),
        was = yaw;
      yaw = damp(yaw, to, 14, dt);
      const rate = dt ? (yaw - was) / dt : 0;
      spin = damp(spin, clamp(rate * 0.16, -1, 1), 7, dt);
      const pulse = Math.abs(Math.sin(beat * Math.PI)) * on,
        step = heels * on;
      sway = Math.sin((beat / bar) * Math.PI) * on;
      stamp = step * Math.max(0, Math.sin(beat * Math.PI * 2));
      p.object.rotation.y = yaw + this.face;
      const hip = standing(p.body) - 0.05 - 0.03 * step - 0.018 * pulse;
      p.trunk.position.set(0.035 * sway, hip, 0);
      p.trunk.rotation.set(0.07 * on - 0.1 * step, 0.16 * Math.sin((beat / bar) * Math.PI + 0.6) * on, -0.06 * sway);
      p.head.rotation.set(-0.1 + 0.16 * step, 0.35 * Math.sin((beat / bar) * Math.PI * 0.5) * on, 0.1 * sway);
      p.ready();
      const top = p.body.shoulder.y;
      for (const s of [0, 1]) {
        const e = s ? 1 : -1;
        want.set(...pose[s]);
        want.y += top;
        // Braceo: Die Hände kreisen aus dem Handgelenk
        const a = beat * 1.9 + s * 2.4;
        want.x += 0.05 * Math.cos(a) * on;
        want.y += 0.045 * Math.sin(a) * on + 0.008 * Math.sin(time * 1.6 + s);
        hands[s].lerp(want, 1 - Math.exp(-5.5 * dt));
        hand.copy(hands[s]);
        p.arm(s, p.fromTrunk(hand), pole.set(e, hands[s].y > top ? 0.15 : -0.35, 0.55));
        const up = step ? (s === (Math.floor(beat * 2) & 1) ? stamp : 0) : 0;
        p.leg(s, foot.set(e * 0.085 + 0.02 * sway, 0.088 + 0.11 * up, s ? 0.02 : -0.05), pole.set(e * 0.1, 0, -1));
      }
      u.uSpin.value = spin * (0.35 + 0.65 * smoothstep(0, 0.4, Math.abs(spin)));
      u.uSway.value.set(-0.05 * sway, 0.03 * Math.sin(beat * 2) * on);
      u.uClock.value += dt * (1 + 2 * on);
    },
  };
}
