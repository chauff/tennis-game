import * as THREE from 'three';
import { clamp, damp, lerp, rng, smoothstep } from '../../core/noise.js';
import { Concert } from '../../music/concert.js';
import { METAL, metalBand } from '../../music/metal.js';
import { V } from '../animal.js';
import { createGlow } from '../glow.js';
import { onCheer } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric, standing } from '../people.js';
import { Batch } from '../street/batch.js';
import { createFlames } from '../torches.js';

const BLACK = { top: '#17161a', pants: '#121114', shoes: '#0d0c0e', skin: '#e6c4ac', fine: 0.8 },
  LOOKS = [
    { ...BLACK, vest: '#0e0d10', hair: '#d8b878', beard: true, sleeve: 'short', bulk: 1.12, tall: 1.05 },
    { ...BLACK, hair: '#241812', sleeve: 'long', beard: true },
    { ...BLACK, top: '#5a1216', hair: '#8a3f1c', beard: true, sleeve: 'short', bulk: 1.18 },
  ],
  /** Halbe Maße des Floßes, Höhe der Stämme über dem Wasser, Sitzhöhe am Schlagzeug. */
  RAFT = { x: 3.3, z: 2.3 },
  DECK = 0.34,
  STOOL = 0.52,
  /** Schläge je Sekunde, danach fliegen die Haare. */
  BEAT = 164 / 60;

/** Lange Haare: Strähnen, die am Hinterkopf hängen und beim Schütteln fliegen. `hang(a, b)`: nach vorn und zur Seite. */
function mane(color, seed) {
  const g = new THREE.Group(),
    b = new Batch(),
    r = rng(seed),
    dye = new THREE.Color(color);
  for (let i = 0; i < 26; i++) {
    const a = lerp(-2, 2, i / 25),
      long = 0.34 + 0.12 * r(),
      s = new THREE.CapsuleGeometry(0.017 + 0.008 * r(), long, 3, 6);
    s.scale(1.25, 1, 0.8).translate(0, -long / 2, 0).rotateX(0.1 * r()).rotateY(a); // prettier-ignore
    b.add('m', s, Math.sin(a) * 0.088, 0.02 * r(), Math.cos(a) * 0.085, '#' + dye.clone().multiplyScalar(0.75 + 0.45 * r()).getHexString()); // prettier-ignore
  }
  g.add(b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }) }));
  g.position.set(0, 0.13, 0.01);
  return g;
}

/** E-Gitarre in V-Form, Hals nach +x, Decke nach -z. `long`: Länge des Halses. */
function flyingV(color, long) {
  const b = new Batch(),
    s = new THREE.Shape();
  s.moveTo(0.1, 0.045);
  s.lineTo(-0.36, 0.25);
  s.lineTo(-0.41, 0.19);
  s.lineTo(-0.12, 0);
  s.lineTo(-0.41, -0.19);
  s.lineTo(-0.36, -0.25);
  s.lineTo(0.1, -0.045);
  b.add('m', new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }), 0, 0, -0.02, color); // prettier-ignore
  b.box('m', long, 0.05, 0.022, 0.08 + long / 2, 0, -0.022, '#1c1410');
  b.box('m', 0.17, 0.075, 0.02, 0.14 + long, 0.012, -0.018, color);
  for (const x of [-0.04, -0.13]) b.box('m', 0.03, 0.075, 0.012, x, 0, -0.03, '#d8d8dc');
  for (let i = 0; i < 4; i++)
    b.box('m', long + 0.25, 0.003, 0.003, long / 2 - 0.05, (i - 1.5) * 0.011, -0.036, '#e8e8ea');
  return b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.1 }) });
}

/** Floß aus Fichtenstämmen mit Verstärkern, Schlagzeug und vier Düsen für die Flammen. */
function platform(jets) {
  const b = new Batch(),
    r = rng(5),
    { x: X, z: Z } = RAFT;
  for (let i = 0; i < 12; i++) {
    const w = X * (0.96 + 0.08 * r()),
      z = lerp(-Z, Z, i / 11);
    b.add('w', new THREE.CylinderGeometry(0.2, 0.22, w * 2, 12).rotateZ(Math.PI / 2), 0, DECK - 0.24, z, i % 2 ? '#6e5136' : '#7d5f42'); // prettier-ignore
    for (const q of [-1, 1]) b.add('w', new THREE.CylinderGeometry(0.19, 0.19, 0.02, 12).rotateZ(Math.PI / 2), q * w, DECK - 0.24, z, '#c9a26c'); // prettier-ignore
  }
  for (let i = 0; i < 24; i++) b.box('w', (2 * X) / 24 - 0.015, 0.04, Z * 2, lerp(-X, X, (i + 0.5) / 24), DECK - 0.02, 0, ['#7a6248', '#6c563f', '#84694c'][i % 3]); // prettier-ignore
  // Verstärker: je zwei Boxen übereinander, obendrauf das Topteil
  for (const x of [-2.55, -1.7, 1.7, 2.55]) {
    for (const y of [0.4, 1.17]) {
      b.box('w', 0.78, 0.75, 0.42, x, DECK + y, -1.75, '#141316');
      b.box('w', 0.68, 0.65, 0.02, x, DECK + y, -1.535, '#2b2a2e');
      for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add('w', new THREE.CylinderGeometry(0.14, 0.14, 0.012, 20).rotateX(Math.PI / 2), x + u * 0.165, DECK + y + v * 0.16, -1.522, '#1b1a1d'); // prettier-ignore
    }
    b.box('w', 0.74, 0.24, 0.3, x, DECK + 1.67, -1.78, '#141316');
    b.box('w', 0.66, 0.08, 0.01, x, DECK + 1.64, -1.625, '#c9a24a');
  }
  // Schlagzeug mit doppelter großer Trommel
  const drum = (R, H, x, y, z, tilt = 0, turn = 0) => {
    b.add('c', new THREE.CylinderGeometry(R, R, H, 26, 1, true).rotateX(tilt).rotateY(turn), x, y, z, '#7a1418');
    for (const q of [-1, 1]) {
      const n = V(0, (q * H) / 2, 0)
        .applyEuler(new THREE.Euler(tilt, 0, 0))
        .applyAxisAngle(V(0, 1, 0), turn);
      b.add('w', new THREE.CircleGeometry(R, 26).rotateX((-q * Math.PI) / 2).rotateX(tilt).rotateY(turn), x + n.x, y + n.y, z + n.z, '#f1ede2'); // prettier-ignore
      b.add('c', new THREE.TorusGeometry(R, 0.014, 6, 28).rotateX(Math.PI / 2 + tilt).rotateY(turn), x + n.x, y + n.y, z + n.z, '#d2d4d8'); // prettier-ignore
    }
  };
  for (const q of [-1, 1]) drum(0.3, 0.42, q * 0.33, DECK + 0.31, -0.5, Math.PI / 2);
  drum(0.17, 0.15, 0.36, DECK + 0.66, -0.98);
  drum(0.21, 0.32, -0.52, DECK + 0.42, -1.02);
  for (const q of [-1, 1]) drum(0.145, 0.2, q * 0.2, DECK + 0.88, -0.62, 0.35);
  for (const [x, y, z, R] of [
    [0.72, 0.92, -0.9, 0.18],
    [-0.75, 1.36, -0.72, 0.24],
    [0.68, 1.42, -0.62, 0.22],
  ]) {
    b.add('c', new THREE.ConeGeometry(R, 0.035, 26, 1, true).rotateX(0.2), x, DECK + y, z, '#e0b956');
    b.add('c', new THREE.CylinderGeometry(0.011, 0.011, y, 7), x, DECK + y / 2, z, '#b8babf');
  }
  b.add('w', new THREE.CylinderGeometry(0.17, 0.17, 0.09, 18), 0, DECK + STOOL - 0.05, -1.35, '#17161a');
  b.add('c', new THREE.CylinderGeometry(0.02, 0.02, STOOL - 0.08, 8), 0, DECK + STOOL / 2, -1.35, '#b8babf');
  for (const [x, , z] of jets) {
    b.add('c', new THREE.CylinderGeometry(0.1, 0.13, 0.3, 14), x, DECK + 0.15, z, '#3a3a40');
    b.add('c', new THREE.TorusGeometry(0.1, 0.016, 6, 18).rotateX(Math.PI / 2), x, DECK + 0.3, z, '#8a8a92');
  }
  return b.build({
    w: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
    c: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.55, side: THREE.DoubleSide }),
  });
}

/**
 * Eine Metal-Band spielt auf einem Floß mitten im See, mit fliegenden Haaren und Flammenwerfern. Nach jedem Punkt schießen die Flammen hoch.
 *   at: [x, z] Platz auf dem Wasser, turn: Drehung, pause: Sekunden zwischen den Liedern
 */
export function createRaftBand({ at, turn = 0, first = 7, pause = 26, level = 0.3 }, { place, sound }) {
  const object = new THREE.Group(),
    concert = new Concert(sound, { program: METAL, band: metalBand, first, pause, level, wet: 0.7 }),
    limbs = createLimbs(LOOKS),
    fabric = peopleFabric(),
    jets = [-2.9, -1.2, 1.2, 2.9].map((x) => [x, DECK + 0.3, 1.85]),
    flames = createFlames(jets, { size: [0.9, 2.6], strength: 1 }),
    glow = createGlow(jets.map(([x, y, z]) => [x, y + 0.9, z]), { size: 5, strength: 1, color: '#ff8a30' }), // prettier-ignore
    { uA, uSize } = flames.object.material.uniforms,
    hand = V(),
    pole = V(),
    foot = V(),
    goal = V(),
    UP = V(0, 1, 0),
    hairs = LOOKS.map((l, i) => mane(l.hair, i + 3));
  object.position.set(at[0], place.waterY, at[1]);
  object.rotation.y = turn;
  object.add(platform(jets), limbs.object, flames.object, glow);
  const [axe, bass, drummer] = LOOKS.map((look, i) => {
    const p = createPerson(look, i, limbs, fabric, 1.03);
    p.head.add(hairs[i]);
    object.add(p.object);
    p.object.position.set([1.65, -1.65, 0][i], DECK, [0.75, 0.75, -1.35][i]);
    p.object.rotation.y = Math.PI + [0.25, -0.25, 0][i];
    return p;
  });
  const slung = [flyingV('#f2efe6', 0.62), flyingV('#a3161c', 0.84)];
  [axe, bass].forEach((p, i) => p.object.add(slung[i]));
  const sticks = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.42, 6).translate(0, 0.17, 0), new THREE.MeshStandardMaterial({ color: '#d9b987', roughness: 0.6 })); // prettier-ignore
    drummer.object.add(m);
    return m;
  });
  let play = 0,
    fire = 0,
    count = 0,
    bar = -1;
  onCheer(place, () => (fire = 1.3));

  /** Breitbeinig, die Gitarre tief, der Kopf im Takt. */
  function guitarist(p, i, w, time) {
    const bang = play * (0.5 + 0.5 * Math.cos(w)),
      sway = 0.09 * play * Math.sin(w / 4 + i),
      g = slung[i],
      neck = 0.5 + 0.14 * play * Math.sin(w / 8 + i * 2);
    p.trunk.position.set(0, standing(p.body) - 0.09 - 0.05 * bang, 0.02);
    p.trunk.rotation.set(-0.1 - 0.42 * bang, 0.15 * Math.sin(w / 8 + i) * play, sway);
    p.head.rotation.set(-0.1 - 0.75 * bang, 0.25 * (1 - play) * Math.sin(time * 0.4 + i * 2), 0.25 * play * Math.sin(w / 2 + i)); // prettier-ignore
    p.ready();
    // Die Gitarre hängt vor der Hüfte, der Hals zeigt von ihm aus nach links
    g.position.set(0.07, 0, -0.25);
    p.fromTrunk(g.position.setY(0.08));
    g.rotation.set(-0.12 - 0.3 * bang, Math.PI, neck);
    g.updateMatrix();
    hand.set(0.5 + 0.14 * Math.sin(w / 4 + i), -0.01, 0.045).applyMatrix4(g.matrix);
    p.arm(0, hand, pole.set(-0.7, -1, 0.2));
    hand.set(-0.09, 0.03 + 0.05 * play * Math.sin(w * 2), 0.06).applyMatrix4(g.matrix);
    p.arm(1, hand, pole.set(1, -0.3, 0.5));
    for (const s of [0, 1]) p.leg(s, foot.set((s ? 1 : -1) * 0.3, 0.088, s ? 0.12 : -0.12), pole.set(s ? 0.5 : -0.5, 0, -1), { turn: 0.5 }); // prettier-ignore
  }

  return {
    object,
    concert,
    update(dt, time) {
      concert.update(dt);
      flames.update(time * 1.6);
      const on = concert.playing && concert.t > -0.2 && concert.t < concert.piece.seconds - 0.2,
        beat = concert.t * BEAT,
        w = beat * Math.PI * 2;
      play = damp(play, on ? 1 : 0, on ? 6 : 2.5, dt);
      // Am Anfang jedes vierten Takts und beim Schlussakkord gehen die Düsen los
      const now = on ? Math.floor(beat / 16) : -1;
      if (now !== bar) {
        if (on || bar >= 0) fire = on ? 0.9 : 1.6;
        bar = now;
      }
      fire = Math.max(0, fire - dt);
      const blast = smoothstep(0, 0.35, fire);
      count = damp(count, blast, blast > count ? 22 : 7, dt);
      uA.value = count;
      uSize.value.set(0.5 + 0.55 * count, 0.3 + 3.4 * count);
      if (glow.material) glow.material.opacity = 0.7 * count;

      object.position.y = place.waterY + 0.03 * Math.sin(time * 0.9) + 0.012 * play * Math.sin(w);
      object.rotation.x = 0.012 * Math.sin(time * 0.7);
      object.rotation.z = 0.014 * Math.sin(time * 0.6 + 1);
      guitarist(axe, 0, w, time);
      guitarist(bass, 1, w, time);

      const d = drummer,
        nod = play * (0.5 + 0.5 * Math.cos(w));
      d.trunk.position.set(0, STOOL + 0.1, 0);
      d.trunk.rotation.set(-0.12 - 0.1 * nod, 0.12 * play * Math.sin(w / 4), 0);
      d.head.rotation.set(-0.5 * nod, 0.3 * Math.sin(w / 4) * play + 0.2 * (1 - play) * Math.sin(time * 0.5), 0);
      d.ready();
      for (const s of [0, 1]) {
        // Links Snare und Tom, rechts Hi-Hat und Becken, mit hohem Ausholen
        const q = s ? 1 : -1,
          up = play * (0.5 + 0.5 * Math.cos(w * (s ? 1 : 2) + s * Math.PI)),
          far = Math.floor(beat / 8) % 2 && s;
        hand.set(q * (far ? 0.42 : 0.2), 0.78 + 0.34 * up + (far ? 0.25 : 0), -0.34);
        d.arm(s, hand, pole.set(q, -0.5, 0.5));
        goal.set(q * 0.12, -0.35 + 0.95 * up, -1).normalize();
        sticks[s].position.copy(hand);
        sticks[s].quaternion.setFromUnitVectors(UP, goal);
        d.leg(s, foot.set(q * 0.27, 0.088 + 0.03 * play * Math.max(0, Math.sin(w * 2 + s * Math.PI)), -0.45), pole.set(q * 0.35, 1, -0.6), { toe: -0.1 }); // prettier-ignore
      }
      // Die Haare bleiben hinter dem Kopf zurück und fliegen
      hairs.forEach((h, i) => {
        const bang = play * (0.5 + 0.5 * Math.cos(w - 0.9)),
          q = i < 2 ? 1 : 0.5;
        h.rotation.x = clamp(q * (0.35 + 1.25 * bang) * play + 0.05, 0, 1.6);
        h.rotation.z = 0.35 * q * play * Math.sin(w / 2 + i);
      });
      limbs.flush();
    },
    dispose: () => concert.dispose(),
  };
}
