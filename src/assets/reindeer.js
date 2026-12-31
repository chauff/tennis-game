import * as THREE from 'three';
import { lerp, smoothstep, rng } from '../core/noise.js';
import { hairMaterial } from '../tennis/head/hair.js';
import { V, loft, softShadow } from './animal.js';
import { atRest, furMaterial } from './creature/fur.js';
import { earGeometry, lockGeometry, sculpt } from './creature/sculpt.js';
import { createTube } from './creature/tube.js';
import { createLegs } from './quadruped.js';
import { Batch } from './street/batch.js';

/** Geweih: zwei geschwungene Stangen mit Sprossen, zur Spitze hin dünner und heller. */
function antlers(rnd, size) {
  const b = new Batch(),
    tine = (pts, r) => {
      const n = pts.length - 1,
        t = createTube([[0, r * 1.15, r * 1.15], [n * 0.6, r * 0.9, r * 1.05], [n, r * 0.3, r * 0.3]], { seg: 8, rings: 3, soft: 0.45 }); // prettier-ignore
      t.pose(pts);
      b.add('horn', t.geometry);
    };
  for (const s of [-1, 1]) {
    const j = () => (rnd() - 0.5) * 0.05,
      P = (x, y, z) => V(s * (0.045 + (x + j()) * size), 0.07 + (y + j()) * size, 0.02 + (z + j()) * size);
    const beam = [
      V(s * 0.045, 0.05, 0.02),
      P(0.07, 0.16, 0.13),
      P(0.16, 0.38, 0.22),
      P(0.21, 0.6, 0.14),
      P(0.15, 0.8, -0.06),
    ];
    tine(beam, 0.019);
    tine([V(s * 0.047, 0.09, 0.02), P(0.02, 0.1, -0.12), P(-0.01, 0.18, -0.25), P(-0.02, 0.28, -0.3)], 0.013);
    tine([V(s * 0.047, 0.09, 0.02), P(0.05, 0.16, -0.08), P(0.06, 0.27, -0.15)], 0.011);
    tine([beam[1], P(0.12, 0.28, 0.02), P(0.15, 0.42, -0.12)], 0.013);
    tine([beam[2], P(0.2, 0.42, 0.34)], 0.01);
    tine([beam[3], P(0.22, 0.78, 0.2), P(0.19, 0.9, 0.18)], 0.011);
    tine([beam[3].clone().lerp(beam[4], 0.5), P(0.17, 0.9, 0.06), P(0.12, 0.99, 0.02)], 0.01);
  }
  return b.build({ horn: new THREE.MeshStandardMaterial({ color: '#8d7862', roughness: 0.72 }) });
}

const AHEAD = V(0, 0, -1);

/** Ein Rentier im Winterfell. Blickrichtung ist -z, Schulterhöhe 1,1 m. `pose({ phase, move, down, dig, turn, time })`: down 1 = Kopf im Schnee, dig = Takt des scharrenden Vorderhufs. */
export function createReindeer(shared, { seed = 1, fur = '#6f6255', antler = 1 } = {}) {
  const rnd = rng(seed),
    root = new THREE.Group(),
    torso = new THREE.Group(),
    head = new THREE.Group();
  root.add(torso, head);
  const coat = (key, flow, pattern, side = THREE.FrontSide) =>
      furMaterial(shared, {
        key: `ren-${key}`,
        flow,
        side,
        color: fur,
        roughness: 1,
        hair: 2.8,
        relief: 0.0045,
        down: 0.8,
        shift: seed * 0.23,
        pattern: `vec3 cream = vec3(.6, .56, .5); float pale; ${pattern}
        col *= .82 + .4 * n.b; col = mix(col, cream, clamp(pale, 0., 1.)); col = mix(col, vec3(.8, .85, .92), smoothstep(.75, 1., vWNor.y) * smoothstep(.5, .62, n.b) * .5);`,
      }),
    // Dunkle Flanke, heller Bauch, Hals und Spiegel, dunkle Läufe mit hellem Kranz über dem Huf
    BODY = `float rag = (n.g - .5) * .14; pale = smoothstep(.79, .7, vL.y + rag) * smoothstep(.55, .66, vL.y) * .6 + smoothstep(-.4, -.62, vL.z + rag) * smoothstep(.62, .8, vL.y) * .9 + smoothstep(.55, .66, vL.z + rag * .6) * smoothstep(.72, .86, vL.y) * .95 + smoothstep(.17, .11, vL.y) * .7;
      col *= 1. - .35 * smoothstep(.13, .0, abs(vL.y - .84 + rag * .5)) * smoothstep(.5, .3, abs(vL.z)); col *= mix(.62, 1., smoothstep(.35, .75, vL.y));`,
    bodyFur = coat('body', 'z', BODY),
    legFur = coat('body', 'y', BODY),
    face = coat(
      'head',
      'z',
      'pale = smoothstep(-.3, -.35, vL.z) * .7 + smoothstep(-.02, -.08, vL.y) * smoothstep(-.26, -.1, vL.z) * .7; col *= .8;',
      THREE.DoubleSide,
    ),
    dark = new THREE.MeshStandardMaterial({ color: '#0e0a08', roughness: 0.08 }),
    hoofMat = new THREE.MeshStandardMaterial({ color: '#231d19', roughness: 0.7 }),
    shag = hairMaterial('#8f877a');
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

  add(
    torso,
    atRest(
      sculpt(
        loft(
          [
            [0.7, 0.98, 0, 0],
            [0.67, 0.98, 0.1, 0.13],
            [0.52, 0.965, 0.19, 0.215],
            [0.25, 0.93, 0.225, 0.24],
            [-0.05, 0.875, 0.262, 0.29],
            [-0.34, 0.875, 0.24, 0.32],
            [-0.53, 0.92, 0.18, 0.265],
            [-0.66, 0.94, 0.115, 0.17],
            [-0.72, 0.94, 0, 0],
          ],
          30,
        ),
        [
          [[0, 1.2, -0.34], [0.07, 0.1, 0.18], 0.035],
          [[0.14, 1.1, 0.42], [0.1, 0.1, 0.12], 0.02],
          [[0.2, 1.0, 0.22], [0.1, 0.1, 0.1], -0.022],
          [[0.19, 0.95, -0.42], [0.1, 0.18, 0.1], 0.02],
        ],
      ),
    ),
    bodyFur,
  );
  const wisp = (n, at) => lockGeometry(Array.from({ length: n }, (_, k) => at(k, (rnd() - 0.5) * 2)));
  // Wedel
  add(
    torso,
    wisp(8, (k, r) => {
      const q = (k / 8) * 6.283,
        out = V(Math.cos(q), 0.2, Math.sin(q)).normalize();
      return { path: [V(0, 1.06, 0.66), V(out.x * 0.03, 1.05, 0.72 + out.z * 0.02), V(out.x * 0.04, 0.97, 0.745 + out.z * 0.02), V(out.x * 0.02, 0.88 + r * 0.01, 0.73)], width: 0.06, out, shade: 1.5 }; // prettier-ignore
    }),
    shag,
  );
  const neck = createTube(
      [
        [0, 0.13, 0.235, 0.02],
        [0.5, 0.115, 0.2, 0.03],
        [1, 0.1, 0.165, 0.025],
        [1.6, 0.08, 0.115, 0.005],
        [2, 0.07, 0.09, 0],
      ],
      { seg: 18, rings: 7, soft: 0.3 },
    ),
    beard = new THREE.Group();
  skin(neck.geometry);
  root.add(beard);
  // Winterbart unter dem Hals
  add(
    beard,
    wisp(22, (k, r) => {
      const z = -0.02 + (k / 22) * 0.44,
        s = k % 2 ? 1 : -1,
        l = 0.13 + 0.1 * Math.sin((k / 22) * 3);
      return { path: [V(s * 0.05, 0.05, z), V(s * 0.055, -0.03, z + 0.01), V(s * 0.04 + r * 0.01, -l * 0.6, z + 0.03), V(s * 0.012 + r * 0.02, -l - r * 0.02, z + 0.045)], width: 0.075, out: V(s, 0.1, -0.2).normalize(), shade: 1.35 }; // prettier-ignore
    }),
    shag,
  );
  add(
    head,
    atRest(
      sculpt(
        loft(
          [
            [0.07, 0, 0, 0],
            [0.05, 0, 0.062, 0.075],
            [-0.05, -0.008, 0.08, 0.098],
            [-0.16, -0.03, 0.062, 0.079],
            [-0.27, -0.046, 0.047, 0.057],
            [-0.35, -0.052, 0.046, 0.05],
            [-0.385, -0.054, 0.03, 0.034],
            [-0.392, -0.054, 0, 0],
          ],
          24,
        ),
        [
          [[0.068, 0.045, -0.1], [0.025, 0.018, 0.04], 0.013],
          [[0.075, 0.015, -0.105], [0.022, 0.014, 0.026], -0.01],
          [[0.045, -0.02, -0.22], [0.02, 0.03, 0.07], -0.006],
          [[0.03, -0.035, -0.365], [0.016, 0.016, 0.02], 0.007],
          [[0.04, -0.075, -0.35], [0.04, 0.005, 0.045], -0.008],
        ],
      ),
    ),
    face,
  );
  for (const s of [-1, 1]) {
    add(head, atRest(earGeometry(0.135, 0.07, { cup: 0.65 }), 0, 0, 0.2), face, s * 0.062, 0.045, 0.03).rotation.set(0.2, -s * 0.5, -s * 1.15); // prettier-ignore
    add(head, new THREE.SphereGeometry(0.018, 14, 10), dark, s * 0.0635, 0.018, -0.105);
    add(head, new THREE.SphereGeometry(1, 8, 6).scale(0.005, 0.009, 0.009), hoofMat, s * 0.036, -0.036, -0.37);
  }
  if (antler) head.add(antlers(rnd, antler));
  const legs = createLegs({
    hind: {
      profile: [
        [0, 0.08, 0.165],
        [0.45, 0.09, 0.155],
        [0.85, 0.076, 0.115],
        [1.2, 0.054, 0.078],
        [1.6, 0.036, 0.052],
        [1.88, 0.029, 0.047],
        [2.02, 0.031, 0.048, 0.005],
        [2.25, 0.025, 0.034],
        [2.7, 0.022, 0.028],
        [3, 0.03, 0.036, 0.004],
        [3.4, 0.028, 0.032],
        [4, 0.038, 0.042],
      ],
      x: 0.125,
      hip: [0.105, 0.94, 0.42],
      z: 0.47,
    },
    fore: {
      profile: [
        [0, 0.06, 0.145],
        [0.35, 0.068, 0.11],
        [0.65, 0.05, 0.068],
        [0.9, 0.036, 0.043],
        [1, 0.036, 0.042, -0.003],
        [1.18, 0.027, 0.032],
        [1.65, 0.023, 0.028],
        [2, 0.031, 0.036, 0.004],
        [2.4, 0.028, 0.032],
        [3, 0.038, 0.042],
      ],
      x: 0.105,
      hip: [0.13, 0.88, -0.42],
      z: -0.46,
    },
    lengths: { hind: [0.31, 0.32, 0.36], fore: [0.42, 0.42] },
    skin,
    hoof: () => add(root, new THREE.CylinderGeometry(0.036, 0.054, 0.07, 12).scale(1, 1, 1.35), hoofMat),
  });
  const blob = softShadow(0.9, 2);
  root.add(blob);

  const base = V(),
    mid = V(),
    tip = V(),
    d = V();
  function pose({ phase = 0, move = 0, down = 0, dig = -1, turn = 0, time = 0 }) {
    torso.position.y = Math.cos(phase * 12.566) * 0.012 * move + Math.sin(time * 1.3 + seed) * 0.003;
    torso.rotation.x = -0.045 * down;
    // Hals und Kopf
    const an = lerp(0.42, -1.06, smoothstep(0, 1, down)) + Math.sin(phase * 12.566) * 0.03 * move,
      L = 0.62;
    base.set(0, 0.97 - 0.03 * down, -0.5);
    const fw = Math.cos(an) * L;
    tip.set(base.x - Math.sin(turn) * fw, base.y + 0.02 + Math.sin(an) * L, base.z - Math.cos(turn) * fw);
    mid.lerpVectors(base, tip, 0.5);
    mid.y += lerp(-0.02, 0.05, down);
    neck.pose([base, mid, tip]);
    beard.position.lerpVectors(base, tip, 0.86);
    beard.position.y -= 0.1 - 0.04 * down;
    beard.quaternion.setFromUnitVectors(AHEAD, d.subVectors(tip, base).normalize());
    head.position.copy(tip);
    head.rotation.set(
      lerp(-0.22, -1.02, down) + 0.05 * Math.sin(time * 2.6 + seed) * down,
      turn * 1.35 + 0.07 * Math.sin(time * 0.9 + seed) * down,
      0,
      'YXZ',
    );
    legs.pose(phase, move, dig);
  }
  pose({});
  return { object: root, head, pose };
}
