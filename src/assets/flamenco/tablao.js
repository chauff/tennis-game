import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../core/noise.js';
import { Concert } from '../../music/concert.js';
import { FLAMENCO, tablao } from '../../music/flamenco.js';
import { V } from '../animal.js';
import { createLampions } from '../lampions.js';
import { createLimbs, createPerson, peopleFabric, standing } from '../people.js';
import { Batch } from '../street/batch.js';
import { DANCERS, createDancer } from './dancer.js';

const PLAYER = { top: '#1a171b', vest: '#5a1a20', pants: '#1a171b', shoes: '#120e0d', hair: '#1c120d', beard: true, skin: '#c08a62' }, // prettier-ignore
  CLAPPERS = [
    { top: '#f4efe4', pants: '#1f1c22', shoes: '#1a1210', hair: '#2a1a12', vest: '#26242c', skin: '#d2a07a' },
    { top: '#d9a53c', skirt: '#17141a', pants: '#17141a', shoes: '#17141a', hair: '#140d0a', long: true, skin: '#a8714e', sleeve: 'short' }, // prettier-ignore
  ],
  /** Maße der Bühne in Metern. */
  STAGE = { w: 5.4, d: 3.4, h: 0.42 },
  SEAT = 0.46;

/** Flamencogitarre: Boden im Ursprung, Hals nach +x, Decke nach -z. */
function guitar() {
  const b = new Batch(),
    s = new THREE.Shape(),
    half = (t) =>
      0.185 * Math.sqrt(clamp(1 - ((t - 0.3) / 0.31) ** 2)) * (t < 0.46) +
      (t >= 0.46 ? 0.142 * Math.sqrt(clamp(1 - ((t - 0.76) / 0.25) ** 2)) : 0),
    L = 0.48,
    n = 36;
  for (const q of [1, -1])
    for (let i = 0; i <= n; i++) {
      const t = q > 0 ? i / n : 1 - i / n;
      s[i || q < 0 ? 'lineTo' : 'moveTo'](t * L, q * Math.max(0.02, half(t), t > 0.42 && t < 0.56 ? 0.118 : 0));
    }
  s.closePath();
  const body = (depth) => new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  b.add('wood', body(0.088), 0, 0, 0, '#b06a2c');
  b.add('wood', body(0.004), 0, 0, -0.004, '#e0a85a');
  b.add('wood', new THREE.CircleGeometry(0.043, 28).rotateY(Math.PI), 0.31, 0, -0.0052, '#1a0f0a');
  b.add('wood', new THREE.RingGeometry(0.044, 0.056, 28).rotateY(Math.PI), 0.31, 0, -0.0054, '#7a2a18');
  b.box('wood', 0.44, 0.052, 0.022, 0.62, 0, 0.004, '#2a1a12');
  b.box('wood', 0.15, 0.066, 0.018, 0.9, 0, 0.014, '#5a2f18');
  b.box('wood', 0.02, 0.15, 0.01, 0.13, 0, -0.008, '#2a1a12');
  for (let i = 0; i < 6; i++) b.box('wood', 0.72, 0.0012, 0.0012, 0.49, (i - 2.5) * 0.0085, -0.013, '#efe9da');
  return b.build({ wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }) });
}

/** Sitzt mit der Gitarre auf dem Stuhl. Der Ursprung liegt auf dem Boden unter ihm. */
function createGuitarist(look, id, limbs, fabric) {
  const p = createPerson(look, id, limbs, fabric),
    g = guitar(),
    hand = V(),
    pole = V(),
    foot = V();
  g.position.set(0.16, 0.17, -0.25);
  g.rotation.set(-0.12, Math.PI - 0.16, 0.34);
  p.trunk.add(g);
  let strum = 0,
    way = 1,
    last = -1,
    neck = 0.5;
  return {
    ...p,
    update(dt, concert, on, time) {
      const s = concert.now('guitar');
      if (s?.note && s.index !== last) {
        if (s.note.t - (this.when ?? -1) > 0.07) {
          strum = 1;
          way = -way;
        }
        this.when = s.note.t;
        last = s.index;
      }
      strum = damp(strum, 0, 12, dt);
      const midi = s?.note?.midi ?? 60;
      neck = damp(neck, 0.78 - clamp((midi - 45) / 30) * 0.2, 6, dt);
      p.trunk.position.set(0, SEAT + 0.1, 0.03);
      p.trunk.rotation.set(-0.16, 0.05 * Math.sin(time * 0.9), 0.02 * Math.sin(time * 1.4));
      p.head.rotation.set(-0.28 + 0.06 * Math.sin(time * 1.7) * on, -0.35 * on, 0.06);
      p.ready();
      g.updateMatrix();
      hand.set(0.27 + 0.02 * way * strum, (0.075 * strum - 0.02) * way, -0.05).applyMatrix4(g.matrix);
      p.arm(1, p.fromTrunk(hand), pole.set(0.9, -0.5, 0.4));
      hand.set(neck, 0.01, 0.045).applyMatrix4(g.matrix);
      p.arm(0, p.fromTrunk(hand), pole.set(-0.5, -1, 0.1));
      // Der vordere Fuß wippt im Takt mit
      const tap = 0.03 * Math.abs(Math.sin((concert.t / (concert.piece.beat * 2)) * Math.PI)) * on;
      p.leg(0, foot.set(-0.13, 0.088, -0.42), pole.set(-0.2, 1, -0.5));
      p.leg(1, foot.set(0.2, 0.088 + tap, -0.36), pole.set(0.35, 1, -0.5), { toe: -tap * 3 });
    },
  };
}

/** Holzstuhl mit geflochtenem Sitz. */
function chair(b, x, z, turn) {
  const keep = b.at.clone(),
    c = '#8c2a1f';
  b.at.multiply(new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z));
  for (const s of [-1, 1]) {
    b.box('wood', 0.035, 0.44, 0.035, s * 0.19, 0.22, -0.18, c);
    b.box('wood', 0.035, 0.95, 0.035, s * 0.19, 0.475, 0.19, c);
  }
  for (const y of [0.62, 0.76, 0.9]) b.box('wood', 0.36, 0.05, 0.018, 0, y, 0.19, c);
  b.box('wood', 0.42, 0.035, 0.42, 0, 0.445, 0, '#d9b878');
  b.at.copy(keep);
}

/**
 * Flamenco auf einer kleinen Holzbühne: zwei Tänzerinnen in Volantkleidern, Gitarrist und zwei, die den Takt klatschen. Alle folgen derselben Musik.
 *   at: [x, z], turn: wohin die Bühne zeigt (0 = nach +z), level: Lautstärke, pause: Sekunden zwischen zwei Stücken
 *   float: Die Bühne schwimmt als Floß auf dem Wasser
 */
export function createTablao({ at: [x, z], turn = 0, level = 0.6, pause = 9, float = false }, { place, sound }) {
  const object = new THREE.Group(),
    concert = new Concert(sound, { program: FLAMENCO, band: tablao, pause, first: 2, level, wet: 0.3 }),
    looks = [...DANCERS, PLAYER, ...CLAPPERS],
    limbs = createLimbs(looks),
    fabric = peopleFabric(),
    b = new Batch(),
    { w, d, h } = STAGE;
  const { y } = place.ground(x, z);
  object.position.set(x, y, z);
  object.rotation.y = turn;

  // Bühne aus Dielen mit rotem Tuch davor
  for (let i = 0; i < 18; i++)
    b.box('wood', w / 18 - 0.008, 0.05, d, -w / 2 + ((i + 0.5) * w) / 18, h - 0.025, 0, i % 3 ? '#9a6a3e' : '#85592f');
  b.box('wood', w, h - 0.05, d - 0.1, 0, (h - 0.05) / 2, 0, '#3a2417');
  const cloth = new THREE.PlaneGeometry(w, h - 0.04, 90, 3),
    p = cloth.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.03 * Math.sin(p.getX(i) * 14) * (0.6 - p.getY(i)));
  cloth.computeVertexNormals();
  b.add('cloth', cloth, 0, (h - 0.04) / 2, d / 2 + 0.03, '#8c1420');
  for (const s of [-1, 1]) b.add('cloth', new THREE.PlaneGeometry(d, h - 0.04), s * (w / 2 + 0.01), (h - 0.04) / 2, 0, '#7a1019', { ry: s * 1.5708 }); // prettier-ignore
  if (float) {
    b.box('wood', w + 0.5, 0.34, d + 0.5, 0, 0.02, 0, '#4a2f1e');
    for (let i = 0; i < 9; i++) b.box('wood', 0.5, 0.03, d + 0.5, -w / 2 - 0.0 + (i * w) / 8, 0.2, 0, i % 2 ? '#7a5232' : '#6c482b'); // prettier-ignore
  }
  b.at = new THREE.Matrix4().makeTranslation(0, h, 0);
  chair(b, -1.75, -1.05, Math.PI - 0.5);
  chair(b, 1.9, -1.15, Math.PI + 0.45);
  object.add(
    b.build({
      wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
      cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
    }),
  );
  // Papierlaternen über der Bühne
  const X = w / 2 + 0.5,
    Z = d / 2 + 0.4,
    lampions = createLampions(
      [
        [[-X, 3.5, -Z], [X, 3.5, -Z]],
        [[-X, 3.5, -Z], [-X, 3.4, Z]],
        [[X, 3.5, -Z], [X, 3.4, Z]],
        [[-X, 3.5, -Z], [X, 3.4, Z]],
        [[X, 3.5, -Z], [-X, 3.4, Z]],
      ], // prettier-ignore
      { gap: 0.95, sag: 0.3, size: [0.24, 0.34], colors: ['#ff5a3c', '#ffd27a', '#ffffff', '#ff8a4a'], glow: 2.1 },
    );
  object.add(lampions.object);
  const lamp = new THREE.PointLight('#ffb066', 38, 13, 1.6);
  lamp.position.set(0, 3.1, 1.2);
  object.add(lamp);

  const floor = new THREE.Group();
  floor.position.y = h;
  object.add(floor);
  const dancers = [0, 1].map((i) => {
      const q = createDancer(looks[i], i, limbs, fabric, i ? -1 : 1);
      q.home = i ? 1.05 : -1.05;
      // Blick zum Platz
      q.face = Math.PI + (i ? 0.35 : -0.35);
      return q;
    }),
    player = createGuitarist(looks[2], 2, limbs, fabric),
    clappers = [3, 4].map((i) => createPerson(looks[i], i, limbs, fabric)),
    hand = V(),
    pole = V(),
    foot = V();
  player.object.position.set(-1.75, 0, -1.05);
  player.object.rotation.y = Math.PI - 0.5;
  clappers[0].object.position.set(0.15, 0, -1.3);
  clappers[1].object.position.set(1.0, 0, -1.28);
  clappers.forEach((c, i) => (c.object.rotation.y = Math.PI + (i ? 0.25 : -0.1)));
  floor.add(limbs.object, player.object, ...dancers.map((q) => q.object), ...clappers.map((c) => c.object));

  let on = 0,
    was = false,
    claps = [0, 0],
    last = -1;
  return {
    object,
    concert,
    update(dt, time) {
      concert.update(dt);
      if (float) {
        object.position.y = y + 0.025 * Math.sin(time * 0.9);
        object.rotation.z = 0.006 * Math.sin(time * 0.7);
      }
      lampions.update(time);
      const { beat, bar } = concert.piece,
        n = concert.t / beat;
      on = damp(on, concert.playing && n > -1 && concert.t < concert.piece.seconds ? 1 : 0, 3.5, dt);
      const e = smoothstep(0, 1, on);
      dancers.forEach((q, i) => {
        // Sie umkreisen einander und kommen auf ihren Platz zurück
        const round = (Math.max(0, n) / (bar * 16)) * Math.PI * 2,
          a = round + (i ? 0 : Math.PI);
        q.object.position.set(lerp(q.home, Math.cos(a) * 1.05, e), 0, 0.35 + Math.sin(a) * 0.42 * e);
        q.update(dt, n, bar, e, time + i * 3);
      });
      player.update(dt, concert, e, time);
      const s = concert.now('palmas');
      if (s?.note && s.index !== last) {
        last = s.index;
        claps[s.note.midi === 2 ? 0 : 1] = 1;
      }
      claps = claps.map((c) => damp(c, 0, 11, dt));
      clappers.forEach((c, i) => {
        c.trunk.position.set(0.02 * Math.sin(time * 2.1 + i * 2), standing(c.body), 0);
        c.trunk.rotation.set(-0.04, 0.1 * Math.sin(time * 1.1 + i), 0);
        c.head.rotation.set(0, (i ? 0.3 : -0.2) + 0.15 * Math.sin(time * 0.8 + i), 0);
        c.ready();
        const gap = 0.035 + 0.11 * (1 - Math.max(claps[0], claps[1])) * e;
        for (const q of [0, 1]) {
          const f = q ? 1 : -1;
          hand.set(f * gap + 0.02, c.trunk.position.y + c.body.shoulder.y - 0.14 + f * 0.02, -0.3);
          c.arm(q, hand, pole.set(f, -0.8, 0.3));
          c.leg(q, foot.set(f * 0.11, 0.088, q ? 0.02 : -0.05), pole.set(0, 0, -1), { turn: 0.25 });
        }
      });
      limbs.flush();
      if (was && !concert.playing) {
        place.cheer?.();
        sound?.call('applause', { at: object.position, level: 0.22 });
      }
      was = concert.playing;
    },
    dispose: () => concert.dispose(),
  };
}
