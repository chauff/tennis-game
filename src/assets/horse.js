import * as THREE from 'three';
import { hairMaterial } from '../tennis/head/hair.js';
import { V, loft, softShadow } from './animal.js';
import { atRest, furMaterial } from './creature/fur.js';
import { earGeometry, lockGeometry, sculpt } from './creature/sculpt.js';
import { createTube } from './creature/tube.js';
import { createLegs } from './quadruped.js';
import { Batch } from './street/batch.js';

const AHEAD = V(0, 0, -1);

/** Fell: Beine werden unten schwarz, das Maul ist dunkel, die Stirn trägt eine Blesse. */
const COAT = {
  body: 'col *= mix(.62, 1.06, smoothstep(.75, 1.4, vL.y)); col *= .92 + .22 * n.r; col = mix(col, vec3(.018, .013, .011), smoothstep(.62, .42, vL.y + (n.g - .5) * .12) * .94);',
  head: 'col *= .95; col = mix(col, vec3(.03, .022, .02), smoothstep(-.36, -.5, vL.z) * .85); col = mix(col, vec3(.86, .82, .76), smoothstep(.026, .018, abs(vL.x) + (f.r - .5) * .012) * smoothstep(-.44, -.36, vL.z) * smoothstep(.0, -.08, vL.z) * step(-.03, vL.y));',
};

/**
 * Kutschpferd im Geschirr, Widerrist 1,58 m. Blickrichtung ist -z.
 *   fur, mane: Farben, tack: Leder, pompoms: Farben der Quasten am Zaumzeug
 * `pose({ phase, move, turn, time, trot })`: phase zählt Doppelschritte, turn dreht Hals und Kopf.
 */
export function createHorse(
  shared,
  { seed = 1, fur = '#6e3d22', mane = '#191210', tack = '#1c1412', pompoms = ['#d8232a', '#f2c230'] } = {},
) {
  const root = new THREE.Group(),
    torso = new THREE.Group(),
    head = new THREE.Group();
  root.add(torso, head);
  const coat = (part, flow) => furMaterial(shared, { key: `horse-${part}`, pattern: COAT[part], flow, color: fur, roughness: 0.46, hair: 3.2, relief: 0.0012, down: 0.35, shift: seed * 0.31, side: part === 'head' ? THREE.DoubleSide : THREE.FrontSide }), // prettier-ignore
    plain = (color, roughness, more) => new THREE.MeshStandardMaterial({ color, roughness, ...more }),
    bodyFur = coat('body', 'z'),
    legFur = coat('body', 'y'),
    headFur = coat('head', 'z'),
    hair = hairMaterial(mane),
    dark = plain('#120d0b', 0.35),
    eye = plain('#1a0f0a', 0.06),
    leather = plain(tack, 0.45),
    brass = plain('#d2a24a', 0.25, { metalness: 0.85 });
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  /** Bewegliches Glied, dessen Punkte jedes Bild neu gerechnet werden. */
  const skin = (geo) => {
    const m = add(root, geo, legFur);
    m.frustumCulled = false;
    return m;
  };
  // Runde Kruppe, hochgezogene Flanke, tiefe Brust, Widerrist
  add(
    torso,
    atRest(
      sculpt(
        loft(
          [
            [0.87, 1.24, 0, 0],
            [0.84, 1.25, 0.13, 0.16],
            [0.7, 1.28, 0.23, 0.255],
            [0.46, 1.28, 0.262, 0.28],
            [0.14, 1.23, 0.258, 0.28],
            [-0.18, 1.18, 0.275, 0.32],
            [-0.46, 1.18, 0.245, 0.34],
            [-0.68, 1.18, 0.195, 0.27],
            [-0.82, 1.17, 0.11, 0.16],
            [-0.87, 1.17, 0, 0],
          ],
          36,
        ),
        [
          [[0, 1.52, -0.38], [0.08, 0.1, 0.2], 0.045],
          [[0, 1.5, 0.1], [0.05, 0.1, 0.3], -0.012],
          [[0.2, 1.24, -0.5], [0.12, 0.2, 0.13], 0.03],
          [[0.26, 1.3, 0.34], [0.12, 0.12, 0.1], -0.03],
          [[0.15, 1.42, 0.56], [0.12, 0.12, 0.2], 0.022],
          [[0, 1.56, 0.6], [0.02, 0.1, 0.25], -0.018],
          [[0.09, 1.16, -0.82], [0.07, 0.12, 0.1], 0.04],
          [[0, 1.0, -0.7], [0.03, 0.2, 0.2], -0.03],
        ],
      ),
    ),
    bodyFur,
  );
  const neck = createTube(
      [
        [0, 0.13, 0.27, 0.02],
        [0.5, 0.115, 0.23, 0.02],
        [1, 0.085, 0.165, 0.0],
        [1.6, 0.075, 0.125, 0],
        [2, 0.07, 0.105, 0],
      ],
      { seg: 18, rings: 7, soft: 0.3 },
    ),
    crest = new THREE.Group();
  skin(neck.geometry);
  root.add(crest);
  add(
    head,
    atRest(
      sculpt(
        loft(
          [
            [0.12, 0.0, 0, 0],
            [0.09, 0.0, 0.072, 0.1],
            [-0.02, -0.02, 0.094, 0.142],
            [-0.16, -0.035, 0.08, 0.125],
            [-0.32, -0.04, 0.058, 0.085],
            [-0.44, -0.05, 0.054, 0.069],
            [-0.53, -0.062, 0.052, 0.06],
            [-0.575, -0.07, 0.03, 0.036],
            [-0.585, -0.072, 0, 0],
          ],
          26,
        ),
        [
          [[0.08, -0.06, -0.02], [0.05, 0.08, 0.08], 0.018], // Ganasche
          [[0.075, 0.055, -0.13], [0.03, 0.022, 0.05], 0.016], // Augenbogen
          [[0.09, 0.025, -0.13], [0.03, 0.018, 0.035], -0.014],
          [[0.075, -0.005, -0.25], [0.03, 0.012, 0.11], 0.008], // Jochleiste
          [[0.05, -0.03, -0.36], [0.03, 0.03, 0.08], -0.008],
          [[0.045, -0.035, -0.53], [0.025, 0.025, 0.03], 0.013], // Nüstern
          [[0.05, -0.032, -0.555], [0.011, 0.014, 0.012], -0.02],
          [[0.05, -0.088, -0.54], [0.05, 0.006, 0.06], -0.012], // Maulspalte
        ],
      ),
    ),
    headFur,
  );
  const ears = [-1, 1].map((s) => {
    const ear = add(head, atRest(earGeometry(0.155, 0.062, { cup: 0.7, point: 0.6 }), 0, 0, 0.3), headFur, s * 0.05, 0.085, 0.045); // prettier-ignore
    ear.rotation.set(-0.12, 0, -s * 0.16);
    add(head, new THREE.SphereGeometry(0.024, 16, 12), eye, s * 0.074, 0.03, -0.13);
    add(head, new THREE.SphereGeometry(1, 10, 8).scale(0.006, 0.015, 0.013), dark, s * 0.053, -0.034, -0.536);
    return { ear, s };
  });
  // Mähne: fällt auf die linke Seite, der Schopf in die Stirn
  const wild = (k) => Math.sin(k * 12.9 + seed) * 0.5 + Math.sin(k * 4.1) * 0.5,
    fall = [];
  for (let k = 0; k < 34; k++) {
    const t = k / 33,
      z = 0.06 - t * 0.78,
      s = k % 5 === 4 ? 1 : -1;
    fall.push({
      path: [
        V(-s * 0.015, 0.015, z),
        V(s * 0.055, 0.03, z + 0.01),
        V(s * 0.12, -0.1, z + 0.03 + wild(k) * 0.01),
        V(s * (0.125 - t * 0.03), -(s > 0 ? 0.16 : 0.24) + t * 0.05 + wild(k) * 0.03, z + 0.06 + wild(k + 9) * 0.03),
      ],
      width: 0.075,
      out: V(s, 0.35, 0).normalize(),
    });
  }
  add(crest, lockGeometry(fall), hair);
  const forelock = Array.from({ length: 7 }, (_, k) => {
    const x = (k - 3) * 0.014;
    return { path: [V(x * 0.6, 0.1, 0.06), V(x, 0.135, 0), V(x * 1.4, 0.115, -0.08), V(x * 1.6, 0.06, -0.19 + wild(k) * 0.02)], width: 0.036, out: V(0, 1, -0.3).normalize() }; // prettier-ignore
  });
  add(head, lockGeometry(forelock), hair);

  // Zaumzeug mit Quasten wie bei den Kutschen in Sevilla
  const h = new Batch(),
    ring = (r, t, x, y, z, o, sx = 1, sy = 1) => h.add('leather', new THREE.TorusGeometry(r, t, 6, 26).scale(sx, sy, 1), x, y, z, tack, o); // prettier-ignore
  ring(0.075, 0.009, 0, -0.04, -0.4, {}, 1, 1.12);
  ring(0.13, 0.009, 0, -0.01, 0.01, { rx: -0.25 }, 0.8, 1.15);
  for (const s of [-1, 1]) h.box('leather', 0.006, 0.02, 0.4, s * 0.085, -0.03, -0.2, tack);
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) / 3) * 1.05;
    h.add('wool', new THREE.SphereGeometry(0.032, 10, 8), Math.sin(a) * 0.115, 0.03 + Math.cos(a) * 0.115, -0.075, pompoms[i % pompoms.length]); // prettier-ignore
  }
  const wool = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  head.add(h.build({ leather, wool }));
  const g = new Batch();
  for (const [z, y, w, ht] of [
    [-0.18, 1.17, 0.285, 0.34],
    [0.34, 1.26, 0.275, 0.295],
  ])
    g.add('leather', new THREE.TorusGeometry(1, 0.045, 6, 30).scale(w, ht, 0.55), 0, y, z, tack);
  for (const s of [-1, 1]) {
    g.box('leather', 0.018, 0.05, 1.42, s * 0.272, 1.2, 0.12, tack);
    g.add('brass', new THREE.SphereGeometry(0.022, 10, 8), s * 0.12, 1.5, -0.18, '#ffffff');
  }
  g.box('leather', 0.045, 0.02, 0.9, 0, 1.555, 0.25, tack);
  g.add('leather', new THREE.SphereGeometry(1, 16, 8).scale(0.13, 0.05, 0.14), 0, 1.505, -0.18, tack);
  torso.add(g.build({ leather, brass }));
  const collar = add(root, new THREE.TorusGeometry(0.245, 0.05, 10, 30).scale(0.86, 1.25, 1), leather);

  // Schweif: Strähnen, die am Ansatz bogenförmig nach hinten und dann schwer nach unten fallen
  const tail = new THREE.Group();
  tail.position.set(0, 1.43, 0.8);
  torso.add(tail);
  add(
    tail,
    lockGeometry(
      Array.from({ length: 26 }, (_, k) => {
        const q = (k / 26) * 6.283 * 2.6,
          r = 0.018 + 0.05 * ((k * 0.618) % 1),
          x = Math.cos(q) * r,
          z = Math.sin(q) * r;
        return {
          path: [
            V(x * 0.4, 0, -0.03),
            V(x * 0.9, 0.005 + z * 0.5, 0.1),
            V(x * 1.5, -0.24, 0.17 + z),
            V(x * 1.7, -0.6, 0.15 + z * 1.4),
            V(x * 1.1, -0.92 + wild(k) * 0.08, 0.11 + z),
          ],
          width: 0.07,
          out: V(Math.cos(q), 0.2, Math.sin(q)).normalize(),
        };
      }),
    ),
    hair,
  );

  const legs = createLegs({
    hind: {
      profile: [
        [0, 0.1, 0.2],
        [0.45, 0.112, 0.2],
        [0.85, 0.098, 0.15],
        [1.15, 0.076, 0.105],
        [1.55, 0.052, 0.07],
        [1.85, 0.038, 0.058],
        [2.0, 0.041, 0.062, 0.006],
        [2.2, 0.034, 0.045],
        [2.6, 0.027, 0.034],
        [2.85, 0.03, 0.036],
        [3.0, 0.036, 0.043, 0.004],
        [3.4, 0.028, 0.033],
        [4, 0.04, 0.044],
      ],
      x: 0.145,
      hip: [0.14, 1.26, 0.56],
      z: 0.6,
    },
    fore: {
      profile: [
        [0, 0.075, 0.17],
        [0.35, 0.082, 0.135],
        [0.65, 0.062, 0.085],
        [0.9, 0.044, 0.053],
        [1, 0.044, 0.05, -0.004],
        [1.15, 0.034, 0.038],
        [1.6, 0.026, 0.032],
        [1.88, 0.029, 0.036],
        [2, 0.036, 0.043, 0.004],
        [2.4, 0.028, 0.033],
        [3, 0.04, 0.044],
      ],
      x: 0.13,
      hip: [0.15, 1.14, -0.5],
      z: -0.52,
    },
    lengths: { hind: [0.43, 0.44, 0.5], fore: [0.55, 0.56] },
    pastern: 0.115,
    skin,
    hoof: () => add(root, new THREE.CylinderGeometry(0.046, 0.066, 0.09, 16).scale(1, 1, 1.15), dark),
    step: 1.05,
    duty: 0.56,
    lift: 0.2,
  });
  root.add(softShadow(1.1, 2.7));

  const base = V(),
    mid = V(),
    tip = V(),
    d = V();
  function pose({ phase = 0, move = 0, turn = 0, time = 0 }) {
    const nod = Math.sin(phase * 12.566) * 0.045 * move,
      bob = Math.cos(phase * 12.566) * 0.022 * move;
    torso.position.y = bob;
    torso.rotation.x = Math.sin(phase * 12.566) * 0.008 * move;
    const rise = 0.86 + nod + Math.sin(time * 0.7 + seed) * 0.02,
      L = 0.72,
      fw = Math.cos(rise) * L;
    base.set(0, 1.25 + bob, -0.56);
    tip.set(-Math.sin(turn) * fw, base.y + 0.02 + Math.sin(rise) * L, base.z - 0.04 - Math.cos(turn) * fw);
    // Der Hals ist oben gewölbt
    mid.lerpVectors(base, tip, 0.52);
    mid.y += 0.035;
    neck.pose([base, mid, tip]);
    d.subVectors(tip, mid).normalize();
    crest.position.lerpVectors(mid, tip, 1).addScaledVector(d, 0.02);
    crest.quaternion.setFromUnitVectors(AHEAD, d.subVectors(tip, base).normalize());
    crest.translateY(0.125);
    crest.translateZ(0.72);
    collar.position.lerpVectors(base, tip, 0.12);
    collar.quaternion.setFromUnitVectors(AHEAD, d);
    head.position.copy(tip);
    head.rotation.set(-0.72 + nod * 0.6 + Math.sin(time * 0.9 + seed) * 0.03, turn * 1.2, 0, 'YXZ');
    for (const { ear, s } of ears)
      ear.rotation.y = s * 0.5 * Math.max(0, Math.sin(time * 0.8 + s * 2 + seed) - 0.7) * 3;
    // Der Schweif pendelt und schlägt ab und zu nach Fliegen
    const swat = Math.max(0, Math.sin(time * 0.37 + seed) - 0.9) * 8;
    tail.rotation.set(-0.12 * move, 0, Math.sin(time * 1.7 + seed) * 0.05 + Math.sin(phase * 6.283) * 0.06 * move + swat * Math.sin(time * 6) * 0.5); // prettier-ignore
    legs.pose(phase, move);
  }
  pose({});
  return { object: root, head, pose };
}
