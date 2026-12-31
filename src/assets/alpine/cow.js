import * as THREE from 'three';
import { lerp, smoothstep } from '../../core/noise.js';
import { hairMaterial } from '../../tennis/head/hair.js';
import { V, loft, softShadow } from '../animal.js';
import { atRest, furMaterial } from '../creature/fur.js';
import { earGeometry, lockGeometry, sculpt } from '../creature/sculpt.js';
import { createTube } from '../creature/tube.js';
import { createLegs } from '../quadruped.js';

/** Fell je Körperteil. Pinzgauer sind kastanienbraun und haben ein weißes Band über Rücken, Hinterteil und Bauch. */
const COAT = {
  body: `float ragged = (n.g - .5) * .16 + (f.r - .5) * .08, back = smoothstep(.1, .06, abs(vL.x) + ragged - .12 * smoothstep(.1, .8, vL.z)) * step(1.1, vL.y) * smoothstep(-.75, -.6, vL.z),
      rear = smoothstep(.62, .7, vL.z + ragged) * smoothstep(.6, .75, vL.y), belly = smoothstep(.8, .73, vL.y + ragged) * smoothstep(-.5, -.35, vL.z) * smoothstep(.62, .68, vL.y) * step(abs(vL.x), .3); white = max(max(back, rear), belly);`,
  head: 'col *= mix(1., .6, smoothstep(-.34, -.4, vL.z)); col = mix(col, vec3(.6, .5, .42), smoothstep(-.375, -.395, vL.z) * smoothstep(-.455, -.43, vL.z) * .8);',
};

/**
 * Eine Kuh auf der Alm, Schulterhöhe 1,38 m, mit Glocke am Lederriemen. Blickrichtung ist -z.
 * `pose({ phase, move, down, turn, time, chew })`: down 1 = Maul im Gras, chew 0..1: kaut wieder.
 */
export function createCow(shared, { seed = 1, fur = '#5a2614', white = '#e9e1d2', bell = 1 } = {}) {
  const root = new THREE.Group(),
    torso = new THREE.Group(),
    head = new THREE.Group();
  root.add(torso, head);
  const coat = (part, flow, side = THREE.FrontSide) =>
      furMaterial(shared, {
        key: `cow-${part}`,
        flow,
        side,
        color: fur,
        roughness: 0.7,
        hair: 2.6,
        relief: 0.0022,
        shift: seed * 0.37,
        uniforms: { cWhite: { value: new THREE.Color(white) } },
        pars: 'uniform vec3 cWhite;',
        pattern: `float white = 0.; ${COAT[part]} col *= .74 + .5 * n.r; col = mix(col, cWhite * (.8 + .25 * n.b), clamp(white, 0., 1.));`,
      }),
    plain = (color, roughness = 0.6, more) => new THREE.MeshStandardMaterial({ color, roughness, ...more }),
    rosy = plain('#b98d7c', 0.7),
    muzzle = plain('#5b4038', 0.32),
    eye = plain('#120a07', 0.06),
    horn = plain('#ffffff', 0.4, { vertexColors: true }),
    dark = plain('#14100e', 0.3),
    leather = plain('#3a2416', 0.8),
    brass = plain('#b98a3c', 0.35, { metalness: 0.75 });
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    },
    bodyFur = coat('body', 'z'),
    legFur = coat('body', 'y'),
    face = coat('head', 'z', THREE.DoubleSide),
    /** Bewegliches Glied, dessen Punkte jedes Bild neu gerechnet werden. */
    skin = (geo) => {
      const m = add(root, geo, legFur);
      m.frustumCulled = false;
      return m;
    };

  // Kantiges Becken, tiefer Bauch, gerade Rückenlinie
  add(
    torso,
    atRest(
      sculpt(
        loft(
          [
            [0.9, 1.1, 0, 0],
            [0.87, 1.11, 0.14, 0.19],
            [0.74, 1.1, 0.235, 0.255],
            [0.5, 1.06, 0.29, 0.315],
            [0.2, 1.0, 0.345, 0.375],
            [-0.15, 0.98, 0.35, 0.395],
            [-0.45, 1.01, 0.285, 0.37],
            [-0.68, 1.05, 0.21, 0.31],
            [-0.84, 1.06, 0.13, 0.21],
            [-0.93, 1.05, 0, 0],
          ],
          36,
        ),
        [
          [[0.2, 1.32, 0.42], [0.09, 0.1, 0.1], 0.055], // Hüfthöcker
          [[0.1, 1.3, 0.8], [0.06, 0.1, 0.09], 0.045], // Sitzbein
          [[0.3, 1.2, 0.26], [0.12, 0.12, 0.13], -0.045], // Hungergrube
          [[0, 1.4, -0.45], [0.09, 0.12, 0.2], 0.035], // Widerrist
          [[0.17, 1.33, 0.05], [0.1, 0.1, 0.5], 0.02], // gerader Rücken
          [[0.24, 1.12, -0.52], [0.12, 0.24, 0.11], 0.03], // Schulter
          [[0.29, 1.12, -0.32], [0.1, 0.2, 0.06], -0.014],
          [[0, 0.68, -0.6], [0.09, 0.12, 0.16], 0.05], // Brustkern
        ],
      ),
    ),
    bodyFur,
  );
  // Euter und Schwanz mit Quaste
  add(torso, new THREE.SphereGeometry(1, 18, 12).scale(0.15, 0.13, 0.17), rosy, 0, 0.7, 0.46);
  for (const [x, z] of [
    [-0.06, 0.45],
    [0.06, 0.45],
    [-0.06, 0.56],
    [0.06, 0.56],
  ])
    add(torso, new THREE.CylinderGeometry(0.018, 0.014, 0.08, 8), rosy, x, 0.56, z - 0.04);
  const hair = hairMaterial('#a89a86'),
    tail = createTube([[0, 0.034, 0.04], [0.5, 0.022, 0.024], [1.5, 0.015, 0.016], [3, 0.012, 0.012]], { seg: 8, rings: 5, soft: 0.5 }), // prettier-ignore
    tassel = new THREE.Group(),
    rope = [V(0, 1.29, 0.84), V(0, 1.22, 0.93), V(0, 0.9, 0.93), V(0, 0.6, 0.92)];
  skin(tail.geometry);
  root.add(tassel);
  add(
    tassel,
    lockGeometry(
      Array.from({ length: 9 }, (_, k) => {
        const q = k * 2.4,
          x = Math.cos(q) * 0.022,
          z = Math.sin(q) * 0.022;
        return { path: [V(0, 0.05, 0), V(x, -0.03, z), V(x * 1.5, -0.13, z * 1.5), V(x * 0.8, -0.24 - 0.03 * (k % 3), z)], width: 0.05, out: V(Math.cos(q), 0, Math.sin(q)) }; // prettier-ignore
      }),
    ),
    hair,
  );
  const neck = createTube(
      [
        [0, 0.17, 0.33, 0.02],
        [0.5, 0.15, 0.28, 0.03],
        [1, 0.125, 0.22, 0.03],
        [1.6, 0.11, 0.165, 0.01],
        [2, 0.1, 0.14, 0],
      ],
      { seg: 18, rings: 7, soft: 0.3 },
    ),
    dewlap = createTube([[0, 0.03, 0.1], [0.5, 0.03, 0.11], [1.3, 0.025, 0.08], [2, 0.02, 0.03]], { seg: 10, rings: 6 }), // prettier-ignore
    strap = new THREE.Group();
  skin(neck.geometry);
  skin(dewlap.geometry);
  root.add(strap);
  add(strap, new THREE.TorusGeometry(0.2, 0.02, 8, 28).scale(1, 1.22, 2), leather);
  const ringer = new THREE.Group();
  ringer.position.y = -0.24;
  strap.add(ringer);
  if (bell)
    add(
      ringer,
      new THREE.CylinderGeometry(0.055, 0.1, 0.17, 16, 1, false).scale(1, 1, 0.72).translate(0, -0.08, 0).scale(bell, bell, bell), // prettier-ignore
      brass,
    );

  add(
    head,
    atRest(
      sculpt(
        loft(
          [
            [0.1, 0.03, 0, 0],
            [0.075, 0.02, 0.095, 0.1],
            [-0.04, 0, 0.118, 0.135],
            [-0.17, -0.03, 0.094, 0.12],
            [-0.31, -0.055, 0.07, 0.088],
            [-0.41, -0.065, 0.073, 0.078],
            [-0.465, -0.07, 0.066, 0.064],
            [-0.49, -0.072, 0, 0],
          ],
          26,
        ),
        [
          [[0.1, 0.06, -0.1], [0.035, 0.025, 0.05], 0.02], // Augenbogen
          [[0.11, 0.025, -0.11], [0.03, 0.02, 0.035], -0.014],
          [[0, 0.13, 0.03], [0.07, 0.05, 0.05], 0.03], // Stirnwulst
          [[0.05, 0.1, -0.15], [0.03, 0.04, 0.1], -0.012],
          [[0.08, -0.03, -0.24], [0.03, 0.012, 0.1], 0.008],
          [[0.075, -0.1, -0.05], [0.05, 0.05, 0.09], 0.016],
          [[0.07, -0.105, -0.42], [0.06, 0.006, 0.06], -0.012], // Maul
        ],
      ),
    ),
    face,
  );
  // Flotzmaul, dunkel und feucht
  add(
    head,
    sculpt(new THREE.SphereGeometry(1, 24, 18).scale(0.072, 0.052, 0.05), [
      [[0.034, 0.012, -0.042], [0.013, 0.012, 0.014], -0.02],
      [[0.05, 0.01, -0.03], [0.02, 0.025, 0.02], 0.007],
    ]),
    muzzle,
    0,
    -0.045,
    -0.452,
  );
  add(head, lockGeometry(Array.from({ length: 9 }, (_, k) => ({ path: [V((k - 4) * 0.017, 0.145, 0.05), V((k - 4) * 0.02, 0.158, 0), V((k - 4) * 0.022, 0.135, -0.06), V((k - 4) * 0.021, 0.108, -0.12 - 0.02 * (k % 2))], width: 0.045, out: V(0, 1, -0.4).normalize() }))), hairMaterial(fur)); // prettier-ignore
  const ears = [-1, 1].map((s) => {
    const e = new THREE.Group();
    e.position.set(s * 0.105, 0.055, 0.035);
    // liegt zur Seite, die Öffnung schaut nach vorn unten
    add(e, atRest(earGeometry(0.19, 0.105, { cup: 0.5, point: 0.15 }), 0, 0, 0.2), face).rotation.set(
      0.35,
      0,
      -s * 1.5,
    );
    head.add(e);
    // Hörner: erst zur Seite, dann nach vorn und oben, zur Spitze dünner und dunkel
    const t = createTube([[0, 0.026, 0.026], [1, 0.024, 0.024], [2, 0.018, 0.018], [3, 0.006, 0.006]], { seg: 10, rings: 5, soft: 0.45 }); // prettier-ignore
    t.pose([V(s * 0.06, 0.1, 0.04), V(s * 0.17, 0.13, 0.03), V(s * 0.24, 0.2, -0.03), V(s * 0.235, 0.32, -0.07)]);
    const P = t.geometry.attributes.position,
      c = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) {
      const k = smoothstep(0.24, 0.29, P.getY(i)),
        g = smoothstep(0.12, 0.04, Math.abs(P.getX(i))) * 0.35;
      [0.68, 0.6, 0.46].forEach((q, j) => (c[i * 3 + j] = lerp(q * (1 - g), 0.035, k)));
    }
    t.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3));
    add(head, t.geometry, horn);
    add(head, new THREE.SphereGeometry(0.024, 16, 12), eye, s * 0.095, 0.03, -0.11);
    return e;
  });
  const legs = createLegs({
    hind: {
      profile: [
        [0, 0.11, 0.21],
        [0.45, 0.115, 0.2],
        [0.85, 0.098, 0.15],
        [1.2, 0.075, 0.105],
        [1.6, 0.052, 0.072],
        [1.88, 0.043, 0.066],
        [2.02, 0.046, 0.066, 0.006],
        [2.25, 0.036, 0.046],
        [2.7, 0.033, 0.038],
        [3, 0.045, 0.05, 0.004],
        [3.4, 0.04, 0.043],
        [4, 0.05, 0.052],
      ],
      x: 0.17,
      hip: [0.15, 1.06, 0.58],
      z: 0.64,
    },
    fore: {
      profile: [
        [0, 0.08, 0.19],
        [0.35, 0.088, 0.145],
        [0.65, 0.066, 0.09],
        [0.9, 0.05, 0.06],
        [1, 0.052, 0.058, -0.004],
        [1.18, 0.038, 0.043],
        [1.65, 0.033, 0.037],
        [2, 0.045, 0.049, 0.004],
        [2.4, 0.04, 0.043],
        [3, 0.05, 0.052],
      ],
      x: 0.15,
      hip: [0.16, 1.0, -0.53],
      z: -0.56,
    },
    lengths: { hind: [0.335, 0.34, 0.42], fore: [0.49, 0.48] },
    pastern: 0.085,
    skin,
    hoof: () => add(root, new THREE.CylinderGeometry(0.052, 0.07, 0.09, 14).scale(1, 1, 1.2), dark),
    step: 0.6,
    duty: 0.7,
    lift: 0.12,
  });
  root.add(softShadow(1.1, 2.5));

  const base = V(),
    tip = V(),
    mid = V(),
    under = [V(), V(), V()],
    a = V(),
    d = V();
  let swing = 0;
  function pose({ phase = 0, move = 0, down = 0, turn = 0, time = 0, chew = 0 }) {
    const t = time + seed * 3.1,
      nod = Math.sin(phase * 12.566) * 0.035 * move;
    torso.position.y = Math.cos(phase * 12.566) * 0.012 * move + Math.sin(t * 1.1) * 0.003;
    torso.rotation.z = Math.sin(phase * 6.283) * 0.012 * move;
    const rise = lerp(0.24, -1.03, smoothstep(0, 1, down)) + nod,
      L = lerp(0.66, 0.92, down);
    base.set(0, 1.09 - 0.05 * down, -0.62);
    const fw = Math.cos(rise) * L;
    tip.set(base.x - Math.sin(turn) * fw, base.y + 0.02 + Math.sin(rise) * L, base.z - Math.cos(turn) * fw);
    mid.lerpVectors(base, tip, 0.5);
    mid.y += 0.05 * down;
    neck.pose([base, mid, tip]);
    d.subVectors(tip, base).normalize();
    // Die Wamme hängt unter dem Hals, von der Brust bis zur Kehle
    under[0].set(0, base.y - 0.36, base.z + 0.06);
    under[1].copy(mid).add(a.set(0, -0.24 + 0.05 * down, 0.1 * down));
    under[2].copy(tip).add(a.set(0, -0.13 * (1 - down), 0.1 * down + 0.04));
    dewlap.pose(under);
    // Der Riemen sitzt um den Hals, die Glocke pendelt darunter
    a.lerpVectors(base, tip, 0.56);
    a.y -= 0.03;
    strap.position.copy(a);
    strap.quaternion.setFromUnitVectors(UP, d).multiply(LAY);
    swing = Math.sin(t * 5.2) * (0.08 + 0.3 * move) + Math.sin(t * 2.3) * 0.12 * down;
    ringer.rotation.set(0, 0, 0);
    ringer.quaternion.copy(strap.quaternion).invert();
    ringer.rotateZ(swing);
    head.position.copy(tip);
    head.rotation.set(
      lerp(-0.42, -0.86, down) + 0.045 * Math.sin(t * 2.4) * down + 0.02 * Math.sin(t * 7) * chew,
      turn * 1.4 + 0.12 * Math.sin(t * 0.8) * down,
      0.03 * Math.sin(t * 7) * chew,
      'YXZ',
    );
    ears.forEach((e, i) => {
      const flick = Math.max(0, Math.sin(t * 0.9 + i * 2.1) - 0.93) * 14;
      e.rotation.z = (i ? 1 : -1) * (-0.25 + 0.5 * flick * Math.sin(t * 30));
    });
    // Der Schwanz schlägt ab und zu nach Fliegen, die Quaste kommt später an
    const slap = smoothstep(0.55, 0.9, Math.sin(t * 0.45));
    [0, 0.12, 0.6, 1].forEach((k, i) => {
      if (!i) return;
      const w = 0.12 * Math.sin(t * 1.7 - k) + 0.75 * slap * Math.sin(t * 5 - k * 1.3);
      rope[i].x = Math.sin(w) * 0.62 * k * k;
      rope[i].y = 1.27 - (0.68 * k + 0.03) * Math.cos(w * k);
    });
    tail.pose(rope);
    tassel.position.copy(rope[3]);
    tassel.rotation.z = Math.atan2(rope[3].x - rope[2].x, rope[2].y - rope[3].y);
    legs.pose(phase, move);
  }
  pose({});
  return { object: root, pose, head };
}
const UP = V(0, 1, 0);
/** Dreht den Ring des Riemens quer zum Hals, der entlang +y gespannt ist. */
const LAY = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2);
