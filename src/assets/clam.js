import * as THREE from 'three';
import { clamp, damp, rng, smoothstep } from '../core/noise.js';
import { inkLine, toon } from '../map/ink.js';
import { COLORS, INK, brushed, canvas } from '../map/paint.js';
import { createGlow } from './glow.js';
import { scallopGeometry } from './sea/shell.js';

/** Maße einer Muschel in Metern: Länge der Schalen, halbe Breite, Mitte der Perle vor dem Gelenk und über dem Boden, Radius der Perle. */
export const CLAM = { size: 1.75, reach: 1.25, pearl: [0.42, 0.95], radius: 0.3 };
const WIDE = 1.75;

const texture = (c) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
/** Gemalte Schale: u quer über den Fächer, v vom Rand (oben 0) zum Gelenk. */
function face(base, light, dark, seed) {
  const S = 512,
    [c, g] = canvas(S, S),
    r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  brushed(g, 0, 0, S, S, [light, base, dark], {
    count: 70,
    len: 190,
    wide: 30,
    angle: Math.PI / 2,
    spread: 0.25,
    alpha: 0.4,
    seed,
  });
  g.strokeStyle = INK;
  g.lineCap = 'round';
  // Tuschstriche in den Rillen, zum Gelenk hin dünner
  for (let i = 0; i <= 11; i++) {
    const x = ((i + 0.5) / 11) * S - S / 22;
    for (let k = 0; k < 7; k++) {
      g.lineWidth = 9 - k * 1.1;
      g.globalAlpha = 0.75;
      g.beginPath();
      g.moveTo(x + (r() - 0.5) * 4, 14 + k * 52);
      g.lineTo(x + (r() - 0.5) * 4, 58 + k * 52);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  g.fillStyle = INK;
  g.fillRect(0, 0, S, 13);
  return texture(c);
}
/** Schale mit Dicke, damit der Tuschrand außen herum läuft. Höhlung nach +z. */
function valve() {
  const inner = scallopGeometry(CLAM.size, { depth: 0.2, nu: 88, nv: 16 }),
    outer = scallopGeometry(CLAM.size, { depth: 0.27, nu: 88, nv: 16 }),
    p = outer.attributes.position;
  // Zur Mitte hin etwas nach hinten, am Rand schließen sich beide Flächen
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - 0.03);
  const ix = outer.index.array;
  for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  outer.computeVertexNormals();
  return { inner, outer };
}

let kit;
/** Formen und gemalte Flächen teilen sich alle Muscheln. */
function shared() {
  kit ??= {
    ...valve(),
    pink: face('#ff9db0', '#ffe0d6', '#e8587f', 3),
    skin: face('#7d4bb5', '#b98ae8', '#4a2a7a', 5),
    ball: new THREE.SphereGeometry(CLAM.radius, 32, 22),
  };
  for (const k of ['pink', 'skin']) kit[k].userData.shared = true;
  return kit;
}

/**
 * Gemalte Riesenmuschel mit Perle, Gelenk hinten, Öffnung nach +z, Perle genau über (x, z).
 *   open({ life, gold })  klappt auf, `left` zählt herunter: Der Deckel senkt sich immer weiter, zittert und schnappt zu
 *   take()                die Perle springt heraus und schwebt nach oben
 *   knock()               ein Ball trifft die geschlossene Schale
 * `state` ist 'shut' oder 'open'.
 */
export function createClam({ x = 0, z = 0 } = {}) {
  const { inner, outer, pink, skin, ball } = shared(),
    object = new THREE.Group(),
    line = inkLine(0.03),
    lid = new THREE.Group(),
    base = new THREE.Group(),
    half = (to) => {
      const a = new THREE.Mesh(inner, toon({ map: pink })),
        b = new THREE.Mesh(outer, toon({ map: skin }));
      b.add(new THREE.Mesh(outer, line));
      a.add(new THREE.Mesh(inner, line));
      for (const m of [a, b]) m.castShadow = m.receiveShadow = true;
      to.add(a, b);
    };
  half(base);
  half(lid);
  // Untere Schale: Höhlung nach oben, Rand nach vorn. Der Deckel liegt gespiegelt darauf
  base.rotation.set(-Math.PI / 2, 0, Math.PI);
  base.position.y = 0.4;
  const hinge = new THREE.Group();
  hinge.position.y = 0.44;
  hinge.add(lid);
  lid.rotation.set(Math.PI / 2, 0, 0);
  object.add(base, hinge);
  object.position.set(x, 0, z - CLAM.pearl[1]);
  object.scale.x = WIDE / CLAM.size;

  const pearl = new THREE.Group(),
    glow = toon({ color: '#ffffff' }),
    halo = createGlow([[0, 0, 0]], { color: '#ffffff', size: 2.6, strength: 0.9 }),
    beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.2, 3.4, 26, 1, true).translate(0, 1.7, 0),
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color() }, uShow: { value: 0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec2 vP; varying float vE; void main(){ vP = uv; vec4 w = modelViewMatrix * vec4(position, 1.); vE = abs(dot(normalize(normalMatrix * normal), normalize(w.xyz))); gl_Position = projectionMatrix * w; }',
        fragmentShader:
          'varying vec2 vP; varying float vE; uniform vec3 uColor; uniform float uShow; void main(){ gl_FragColor = vec4(uColor * pow(1. - vP.y, 1.6) * uShow * vE * vE * .4, 1.); }',
      }),
    ),
    round = new THREE.Mesh(ball, glow);
  round.add(new THREE.Mesh(ball, inkLine(0.022)));
  round.castShadow = true;
  pearl.add(round, halo);
  const rest = new THREE.Vector3(x, CLAM.pearl[0] + CLAM.radius * 0.6, z);
  pearl.position.copy(rest);
  beam.position.set(x, 0.5, z);
  beam.renderOrder = 5;
  const group = new THREE.Group();
  group.add(object, pearl, beam);

  const clam = {
    object: group,
    x,
    z,
    at: rest,
    state: 'shut',
    left: 0,
    life: 1,
    gold: false,
    angle: 0,
    flying: 0,
    shake: 0,
    open({ life, gold = false }) {
      Object.assign(clam, { state: 'open', left: life, life, gold, flying: 0 });
      const c = gold ? COLORS.yellow : '#f4fbff';
      glow.color.set(c);
      if (halo.material) halo.material.color.set(gold ? '#ffb020' : '#8fe9ff');
      beam.material.uniforms.uColor.value.set(gold ? '#ffb430' : '#7fe8ff');
      pearl.position.copy(rest);
      pearl.scale.setScalar(1);
    },
    take() {
      clam.state = 'shut';
      clam.flying = 0.001;
      clam.shake = 1;
    },
    knock() {
      clam.shake = 0.7;
    },
    /** Liefert 'shut', wenn sie in diesem Bild von selbst zugeschnappt ist. */
    update(dt) {
      let news = null;
      if (clam.state === 'open') {
        clam.left -= dt;
        if (clam.left <= 0) {
          clam.state = 'shut';
          clam.shake = 0.8;
          news = 'shut';
        }
      }
      const open = clam.state === 'open',
        q = open && Number.isFinite(clam.life) ? clamp(clam.left / clam.life) : 1,
        // Der Deckel zeigt die Zeit: erst weit offen, dann immer tiefer
        want = open ? 0.62 + 1.25 * smoothstep(0, 1, q) : 0.02,
        nervous = open && q < 0.35 ? Math.sin(clam.left * 46) * 0.05 : 0;
      clam.angle = damp(clam.angle, want, open ? 9 : 22, dt);
      hinge.rotation.x = -clam.angle + nervous;
      clam.shake = damp(clam.shake, 0, 7, dt);
      object.rotation.z = Math.sin(clam.shake * 21) * clam.shake * 0.07;
      object.scale.y = 1 - clam.shake * 0.08;
      if (clam.flying) {
        // Die Perle steigt kreiselnd auf und verblasst
        clam.flying += dt;
        const t = clam.flying;
        pearl.position.set(x + Math.sin(t * 7) * 0.22 * t, rest.y + 2.6 * t + 1.5 * t * t, z);
        pearl.scale.setScalar(Math.max(0.001, 1 + 0.3 * t - smoothstep(0.7, 1.3, t) * 1.4));
        if (t > 1.3) clam.flying = 0;
      }
      pearl.visible = open || !!clam.flying || clam.angle > 0.16;
      const u = beam.material.uniforms.uShow;
      u.value = damp(u.value, open ? 0.75 + 0.25 * Math.sin(performance.now() * 0.005) : 0, 10, dt);
      beam.visible = u.value > 0.02;
      return news;
    },
  };
  clam.update(0.016);
  return clam;
}
