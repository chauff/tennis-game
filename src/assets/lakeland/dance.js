import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../core/noise.js';
import { Concert } from '../../music/concert.js';
import { DANCES, danceBand } from '../../music/dance-floor.js';
import { V } from '../animal.js';
import { createLimbs, createPerson, peopleFabric, standing } from '../people.js';
import { Batch } from '../street/batch.js';

const MEN = [
    { top: '#f4efe4', vest: '#2c3a4e', pants: '#26262c', shoes: '#1c1512', hair: '#c9a566', sleeve: 'long' },
    { top: '#d8dfe6', pants: '#3a3a42', shoes: '#241a14', hair: '#a8a49c', beard: true, sleeve: 'long' },
    { top: '#f0e9da', vest: '#7a2a24', pants: '#2a2c34', shoes: '#1c1512', hair: '#5a3a22', sleeve: 'long' },
    { top: '#aebfa4', pants: '#4a4238', shoes: '#2a1d14', hair: '#e0c488', sleeve: 'long' },
  ],
  WOMEN = [
    { top: '#c8322c', skirt: '#c8322c', shoes: '#f3ede0', hair: '#e2c280', long: true, sleeve: 'short', wreath: true },
    { top: '#f4f0e4', skirt: '#5f86b8', shoes: '#efe6d6', hair: '#d8d2c6', long: true, sleeve: 'short' },
    { top: '#e8b23c', skirt: '#e8b23c', shoes: '#f3ede0', hair: '#8a4a26', long: true, sleeve: 'short', wreath: true },
    { top: '#6f9a86', skirt: '#f1ead8', shoes: '#efe6d6', hair: '#c79a56', long: true, sleeve: 'short', wreath: true },
  ],
  BAND = [
    { top: '#f6f2e6', vest: '#8a2a22', pants: '#26262c', shoes: '#1a1310', hair: '#b9b4aa', beard: true, sleeve: 'long' }, // prettier-ignore
    { top: '#f6f2e6', vest: '#2c4a72', pants: '#26262c', shoes: '#1a1310', hair: '#c9a05c', sleeve: 'long' },
  ],
  STRIDE = 1.3,
  SEAT = 0.46;

/** Kranz aus Wiesenblumen für den Kopf. */
export function createWreath() {
  const b = new Batch(),
    petal = new THREE.SphereGeometry(0.017, 7, 5);
  b.add('m', new THREE.TorusGeometry(0.108, 0.013, 6, 28).rotateX(Math.PI / 2), 0, 0, 0, '#4f7a34');
  for (let i = 0; i < 26; i++) {
    const a = i * 0.2417;
    b.add('m', petal, Math.cos(a) * 0.112, 0.008 * (i % 3), Math.sin(a) * 0.112, ['#fdfbf2', '#f2c53a', '#6f86d8', '#fdfbf2', '#e58ab0'][i % 5]); // prettier-ignore
  }
  const w = b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }) });
  w.position.set(0, 0.125, 0.012);
  w.rotation.x = -0.12;
  return w;
}

/** Akkordeon vor der Brust: zwei Kästen und ein Balg, `open(q)` zieht ihn auf (0..1). */
function accordion() {
  const g = new THREE.Group(),
    plain = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o }),
    half = (s) => {
      const b = new Batch();
      b.box('m', 0.085, 0.36, 0.17, 0, 0, 0, '#a31f26');
      b.box('m', 0.09, 0.37, 0.02, 0, 0, 0.08, '#d9b45a');
      if (s > 0) {
        b.box('m', 0.05, 0.36, 0.055, 0.035, 0, -0.105, '#f6f2e8');
        for (let i = 0; i < 9; i++) b.box('m', 0.02, 0.018, 0.034, 0.063, -0.15 + i * 0.037, -0.113, '#15131a');
      } else
        for (let i = 0; i < 40; i++) b.box('m', 0.008, 0.011, 0.011, -0.046, -0.14 + (i % 10) * 0.031, -0.05 + Math.floor(i / 10) * 0.034, '#f6f2e8'); // prettier-ignore
      return b.build({ m: plain({ roughness: 0.25 }) });
    },
    folds = new Batch();
  for (let i = 0; i < 12; i++) folds.box('m', 0.075, 0.33 - 0.02 * (i % 2), 0.155 - 0.016 * (i % 2), (i + 0.5) / 12 - 0.5, 0, 0, i % 2 ? '#1c1a20' : '#d8c9a8'); // prettier-ignore
  const right = half(1),
    left = half(-1),
    bellows = folds.build({ m: plain({ roughness: 0.8 }) });
  g.add(right, left, bellows);
  return {
    object: g,
    open(q) {
      const w = lerp(0.1, 0.34, q);
      right.position.x = 0.12;
      left.position.x = 0.12 - 0.085 - w;
      left.rotation.z = 0.16 * q;
      bellows.position.x = 0.12 - 0.0425 - w / 2;
      bellows.scale.x = w;
      return left.position.x;
    },
  };
}
/** Kontrabass, steht auf dem Stachel, Hals nach oben, Decke nach -z. */
function doubleBass() {
  const b = new Batch(),
    s = new THREE.Shape(),
    wide = (t) => (t < 0.44 ? 0.33 * Math.sqrt(clamp(1 - ((t - 0.24) / 0.25) ** 2)) : 0) + (t > 0.36 ? 0.255 * Math.sqrt(clamp(1 - ((t - 0.68) / 0.34) ** 2)) : 0), // prettier-ignore
    w = (t) => clamp(wide(t), 0.02, 0.33);
  for (const q of [1, -1])
    for (let i = 0; i <= 40; i++) {
      const t = q > 0 ? i / 40 : 1 - i / 40;
      s[i || q < 0 ? 'lineTo' : 'moveTo'](q * w(t), t * 1.1);
    }
  b.add('m', new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), 0, 0.16, -0.09, '#8a4a1e'); // prettier-ignore
  b.box('m', 0.05, 0.98, 0.04, 0, 1.52, -0.1, '#1a1210');
  b.box('m', 0.08, 0.2, 0.06, 0, 1.98, -0.06, '#5a2f16');
  b.box('m', 0.13, 0.09, 0.012, 0, 0.62, -0.13, '#d9b27a');
  for (const q of [-1, 1]) b.box('m', 0.012, 0.16, 0.004, q * 0.12, 0.66, -0.104, '#120c08');
  for (let i = 0; i < 4; i++) b.box('m', 0.003, 1.5, 0.003, (i - 1.5) * 0.011, 1.22, -0.135, '#e8e2d2');
  b.add('m', new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), 0, 0.09, 0, '#c8ccd0');
  return b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }) });
}

/**
 * Tanzabend: Eine Kapelle spielt Tango und Humppa, daneben tanzen Paare. In den Pausen stehen sie beieinander und klatschen.
 *   band: { at: [x, z], face } Platz der Kapelle, rings: [{ at: [x, z], half: [x, z], pairs }] auf diesen Ovalen tanzen sie
 */
export function createDance({ band, rings, level = 0.5, pause = 11, first = 1.5 }, { place, sound }) {
  const object = new THREE.Group(),
    concert = new Concert(sound, { program: DANCES, band: danceBand, pause, first, level, wet: 0.35 }),
    couples = rings.flatMap(({ at, half, pairs }) => Array.from({ length: pairs }, (_, i) => ({ at, half, way: i / pairs }))), // prettier-ignore
    looks = [...couples.flatMap((_, i) => [MEN[i % 4], WOMEN[i % 4]]), ...BAND].map((l) => ({ fine: 0.75, ...l })),
    limbs = createLimbs(looks),
    fabric = peopleFabric(),
    hand = V(),
    pole = V(),
    foot = V(),
    grip = V(),
    people = looks.map((look, i) => {
      const p = createPerson(look, i, limbs, fabric, look.skirt ? 0.95 : 1.02);
      if (look.wreath) p.head.add(createWreath());
      object.add(p.object);
      return p;
    });
  object.add(limbs.object);
  const pairs = couples.map((c, i) => ({ ...c, him: people[i * 2], her: people[i * 2 + 1], i, spin: 0, x: 0, z: 0, yaw: 0, phase: i * 0.3 })); // prettier-ignore

  // Kapelle: Akkordeonspieler auf dem Stuhl, daneben der Bassist
  const [player, bassist] = people.slice(-2),
    stage = new THREE.Group(),
    box = accordion(),
    bass = doubleBass(),
    b = new Batch(),
    ahead = V(0, 0, -1);
  object.remove(player.object, bassist.object);
  limbs.object.removeFromParent();
  object.add(limbs.object);
  const seat = [band.at[0], band.at[1]],
    c = Math.cos(band.face),
    s = Math.sin(band.face),
    spot = (x, z) => [seat[0] + x * c + z * s, seat[1] - x * s + z * c];
  for (const [p, x, z] of [
    [player, -0.55, 0],
    [bassist, 0.75, 0.15],
  ]) {
    const [X, Z] = spot(x, z);
    p.object.position.set(X, place.ground(X, Z).y, Z);
    p.object.rotation.y = band.face;
    object.add(p.object);
  }
  b.box('m', 0.44, 0.04, 0.44, 0, SEAT, 0.02, '#8a5a34');
  b.box('m', 0.44, 0.5, 0.035, 0, SEAT + 0.3, 0.24, '#8a5a34');
  for (const x of [-0.19, 0.19]) for (const z of [-0.17, 0.21]) b.box('m', 0.04, SEAT, 0.04, x, SEAT / 2, z, '#6b4428');
  stage.add(b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) }));
  stage.position.copy(player.object.position);
  stage.rotation.y = band.face;
  object.add(stage);
  player.trunk.add(box.object);
  box.object.position.set(0, 0.24, -0.235);
  bassist.object.add(bass);
  bass.position.set(-0.16, 0, -0.33);
  bass.rotation.set(0.14, 0.25, -0.1);

  const lead = concert.now.bind(concert);
  let dance = 0,
    clap = 0,
    was = false,
    pull = 0;
  const oval = (q, w, out) => out.set(q.at[0] + Math.cos(w) * q.half[0], 0, q.at[1] + Math.sin(w) * q.half[1]);

  function step(q, dt, time) {
    // Tango: zwei langsame Schritte, dann schnell, schnell, langsam. Ab und zu dreht sich das Paar
    const beat = (concert.t / 60) * 118,
      slow = beat % 8 < 4 ? 0.6 : 1.15,
      v = 0.62 * dance * slow;
    q.way = (q.way + (v * dt) / (4 * (q.half[0] + q.half[1]))) % 1;
    const w = q.way * Math.PI * 2,
      p = oval(q, w, grip),
      x = p.x,
      z = p.z;
    oval(q, w + 0.03, p);
    if (dance > 0.5 && (beat + q.i * 5) % 32 < 4) q.spin += dt * 3.1;
    else q.spin = damp(q.spin, Math.round(q.spin / (Math.PI * 2)) * Math.PI * 2, 4, dt);
    const go = Math.atan2(-(p.x - x), -(p.z - z)) + q.spin,
      gap = lerp(0.46, 0.21, dance),
      { him, her } = q,
      fx = -Math.sin(go),
      fz = -Math.cos(go),
      y = place.ground(x, z).y,
      sway = 0.05 * dance * Math.sin((beat * Math.PI) / 2);
    q.phase = (q.phase + (v * dt) / STRIDE + (dance > 0.5 && (beat + q.i * 5) % 32 < 4 ? dt * 0.55 : 0)) % 1;
    him.object.position.set(x - fx * gap, y, z - fz * gap);
    her.object.position.set(x + fx * gap, y, z + fz * gap);
    him.object.rotation.set(0, go, sway);
    her.object.rotation.set(0, go + Math.PI, -sway);
    him.walk(q.phase, 0.62 * dance);
    // Sie geht rückwärts
    her.walk((1 - q.phase + 0.5) % 1, 0.62 * dance);
    him.head.rotation.set(-0.05, lerp(0.3 * Math.sin(time * 0.4 + q.i), 0.35, dance), 0);
    her.head.rotation.set(0.02, lerp(0.3 * Math.sin(time * 0.5 + q.i * 2), 0.5, dance), 0.1 * dance);
    const claps = clamp(clap) * (1 - dance),
      hold = (who, s, x, y, z, px, py, pz) => {
        who.hanging(s, 0, hand, 0);
        hand.lerp(foot.set(x, y, z), dance);
        if (claps > 0.01) hand.lerp(who.clapping(s, time * 13 + q.i, foot), claps);
        who.arm(s, hand, pole.set(px, py, pz));
      },
      up = standing(him.body) + 0.34;
    // Seine linke und ihre rechte Hand zusammen zur Seite, seine rechte auf ihrem Rücken, ihre linke auf seiner Schulter
    hold(him, 0, -0.52, up + 0.04, -0.2, -0.3, -1, 0.2);
    hold(her, 1, 0.52, up + 0.08, -0.22, 0.3, -1, 0.2);
    hold(him, 1, 0.1, up - 0.12, -0.52, 1, -0.4, 0.1);
    hold(her, 0, -0.17, up + 0.14, -0.36, -0.8, -0.8, 0.1);
  }

  return {
    object,
    concert,
    update(dt, time) {
      concert.update(dt);
      const on = concert.playing && concert.t > -0.6;
      if (was && !on) {
        clap = 3.2;
        sound?.call('applause', { at: player.object.position, level: 0.14 });
      }
      was = on;
      clap = Math.max(0, clap - dt);
      dance = damp(dance, on ? 1 : 0, 2.2, dt);
      for (const q of pairs) step(q, dt, time);

      // Akkordeon: Der Balg geht im Takt auf und zu, die rechte Hand wandert über die Tasten
      pull += dt * dance;
      const e = smoothstep(0, 1, dance),
        q = 0.15 + 0.7 * e * (0.5 - 0.5 * Math.cos(pull * 1.9)),
        far = box.open(q),
        key = lead('melody')?.note?.midi ?? 69,
        nod = Math.sin(pull * 6.2);
      player.trunk.position.set(0, SEAT + 0.1, 0.02);
      player.trunk.rotation.set(-0.04 - 0.03 * e * nod, 0.06 * e * Math.sin(pull), 0.07 * e * Math.sin(pull * 1.9));
      player.head.rotation.set(-0.1 * e, 0.25 * Math.sin(time * 0.35), 0.06 * nod * e);
      player.ready();
      player.arm(0, player.fromTrunk(hand.set(far - 0.05, 0.2, -0.24)), pole.set(-0.8, -0.8, 0.2));
      player.arm(1, player.fromTrunk(hand.set(0.215, 0.24 - (clamp((key - 64) / 20) - 0.5) * 0.26, -0.33)), pole.set(0.9, -0.7, 0.2)); // prettier-ignore
      for (const s of [0, 1]) player.leg(s, foot.set((s ? 1 : -1) * 0.15, 0.088, -0.4), pole.set(s ? 0.2 : -0.2, 1, -0.6), { toe: s ? 0.2 * e * Math.max(0, nod) : 0 }); // prettier-ignore

      const deep = lead('bass')?.note?.midi ?? 40;
      bassist.trunk.position.set(0, standing(bassist.body) - 0.01 - 0.015 * e * Math.abs(nod), 0);
      bassist.trunk.rotation.set(-0.08, -0.12, 0.03 * e * nod);
      bassist.head.rotation.set(-0.12, 0.2 * Math.sin(time * 0.3 + 2), 0.05 * e * nod);
      bassist.ready();
      bassist.arm(0, hand.set(-0.2, 1.62 - clamp((deep - 38) / 14) * 0.3, -0.33), pole.set(-0.9, -0.7, 0));
      bassist.arm(1, hand.set(0.03 + 0.05 * e * Math.sin(pull * 12.4), 0.98, -0.5), pole.set(0.9, -0.5, 0.3));
      for (const s of [0, 1]) bassist.leg(s, foot.set((s ? 1 : -1) * 0.14, 0.088, s ? -0.06 : 0.05), ahead, { turn: 0.25 }); // prettier-ignore
      limbs.flush();
    },
    dispose: () => concert.dispose(),
  };
}
