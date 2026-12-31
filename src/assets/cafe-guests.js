import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import { V, softShadow } from './animal.js';
import { createDrinks, createMugs } from './drinks.js';
import { bistroChair, bistroTable } from './garden/furniture.js';
import { between } from './helpers.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { Batch } from './street/batch.js';
import { castOf } from './wardrobe.js';

/** Höhe der Tische (Meter). */
export const TABLE = 0.72;

/** Sommerlich elegant, immer zwei gehören zusammen. */
const LOOKS = [
    { top: '#f1e9d8', pants: '#b99f74', shoes: '#6a4326', hair: '#a9a49a', straw: { color: '#e6cf9a', band: '#1f3a5f' } },
    { top: '#d8485a', pants: '#f4efe4', shoes: '#c79a3b', hair: '#2a1a12', long: true, sleeve: 'short' },
    { top: '#f6f3ea', pants: '#2f6fa3', shoes: '#f1ece0', hair: '#c9a05c', long: true, sleeve: 'short', straw: { color: '#f0e2bd', band: '#d8485a' } },
    { top: '#8fb8d4', pants: '#26314a', shoes: '#4a3022', hair: '#2b1c14', beard: true, sleeve: 'long' },
    { top: '#efbf4a', pants: '#efe6d6', shoes: '#f1ece0', hair: '#d9d4ca', long: true, sleeve: 'long' },
    { top: '#ffffff', pants: '#6f7f56', shoes: '#5a3a26', hair: '#1a1210', skin: '#a8714e', sleeve: 'short' },
  ], // prettier-ignore
  FLOWERS = ['#e88ab0', '#f2c230', '#d8485a'],
  /** Abstand der Gäste zur Tischmitte und wie weit sie sich zum Platz drehen. */
  SEAT = 0.72,
  TURN = 0.5,
  HIP = 0.52,
  /** So weit steht das Glas von der Tischmitte zum Gast hin und zum Platz hin. */
  GLASS = [-0.13, 0.17],
  /** Ablauf beim Trinken in Sekunden: greifen, (anstoßen,) zum Mund, trinken, abstellen, loslassen. */
  GRAB = 0.6,
  CHEERS = 1.1,
  DRINK = 1,
  /** So viel fehlt nach einem Schluck im Glas. */
  GULP = 0.1;

/**
 * Gäste, die zu zweit an Bistrotischen neben dem Platz sitzen: Sie schauen dem Ball nach, unterhalten sich, trinken, stoßen an und klatschen nach Punkten.
 *   tables: [x, z] der Tische, from: x der Spur, von der aus der Ober bedient, wear: Kleidung aus wardrobe.js, hot: Glühwein statt kalter Getränke
 * `spots` sind ihre Gläser für den Ober (siehe waiter.js), `update(dt, time, stop, at)` bekommt, wen er gerade bedient und wo er steht.
 */
export function createCafeGuests({ tables, from, wear = LOOKS, hot = false }, { place, sound }) {
  const object = new THREE.Group(),
    looks = castOf(wear, tables.length * 2, { seed: 0, extra: { fine: 0.7 } }),
    limbs = createLimbs(looks),
    fabric = peopleFabric(),
    glasses = (hot ? createMugs : createDrinks)(looks.length),
    b = new Batch(),
    guests = [];
  object.add(limbs.object);

  tables.forEach(([x, z], i) => {
    bistroTable(b, x, z, TABLE, { flower: FLOWERS[i % FLOWERS.length] });
    const shade = softShadow(1, 1),
      // Der Ober steht zwischen den beiden, auf der Seite zum Platz
      stand = { x: x + Math.sign(from - x) * 0.68, z },
      pair = [1, -1].map((side, k) => {
        const n = i * 2 + k,
          p = createPerson(looks[n], n, limbs, fabric, looks[n].long ? 0.95 : 1),
          yaw = side > 0 ? TURN : Math.PI - TURN,
          spot = { x: x + GLASS[0], z: z + side * GLASS[1], stand, glass: glasses[n], level: between([0.35, 1]) },
          g = {
            ...p,
            spot,
            yaw,
            i: n,
            act: 'watch',
            t: 0,
            wait: between([1, 9]),
            look: 0,
            clap: 0,
            talk: 0,
            lean: 0,
            beat: n,
          };
        bistroChair(b, x, z + side * SEAT, yaw);
        p.object.position.set(x, place.ground(x, z).y, z + side * SEAT);
        p.object.rotation.y = yaw;
        p.object.updateMatrix();
        g.inverse = p.object.matrix.clone().invert();
        g.home = V(spot.x, TABLE, spot.z).applyMatrix4(g.inverse);
        // Treffpunkt der Gläser beim Anstoßen: über der Tischmitte
        g.meet = V(x - 0.1, TABLE + 0.33, z + side * 0.05).applyMatrix4(g.inverse);
        spot.glass.object.position.set(spot.x, TABLE, spot.z);
        object.add(p.object, spot.glass.object);
        return g;
      });
    shade.position.set(x, 0.004, z);
    object.add(shade);
    pair[0].mate = pair[1];
    pair[1].mate = pair[0];
    guests.push(...pair);
  });
  if (tables.length)
    object.add(
      b.build({
        plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
        cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }),
      }),
    );

  let applause = 0;
  if (tables.length) {
    const { cheer } = place;
    place.cheer = () => {
      cheer?.();
      applause = 1.8;
      sound?.call('applause', { level: 0.3, far: 0.15, side: 0.5 });
    };
  }

  const start = (g, act) => Object.assign(g, { act, t: 0, clinked: false });
  /** Sucht die nächste Beschäftigung aus. */
  function choose(g) {
    const free = (q) => q.act === 'watch' && !q.spot.hold && q.spot.glass,
      r = Math.random();
    g.wait = between([4, 10]);
    if (r < 0.14 && free(g) && free(g.mate) && g.spot.level > 0.3 && g.mate.spot.level > 0.3) {
      start(g, 'toast');
      start(g.mate, 'toast');
      g.mate.wait = between([6, 12]);
    } else if (r < 0.55 && free(g) && g.spot.level > 0.08) start(g, 'sip');
    else if (r < 0.9 && g.mate.act !== 'talk') {
      start(g, 'talk');
      g.for = between([3, 6]);
    }
  }

  const hand = V(),
    held = V(),
    mouth = V(),
    grip = V(0.02, 0.075, 0.035),
    pole = V(),
    foot = V();
  function pose(g, dt, time, server) {
    const { spot } = g,
      drinking = g.act === 'sip' || g.act === 'toast',
      s = time + g.i * 1.7;
    g.t += dt;
    let near = 0,
      lift = 0,
      meet = 0,
      tilt = 0;
    if (drinking) {
      const toast = g.act === 'toast',
        up = GRAB + (toast ? CHEERS : 0),
        sip = up + 0.7,
        down = sip + DRINK,
        done = down + 0.8;
      near = smoothstep(0, GRAB, g.t) * smoothstep(done + 0.5, done, g.t);
      meet = toast ? smoothstep(GRAB, GRAB + 0.55, g.t) * smoothstep(up + 0.6, up, g.t) : 0;
      lift = smoothstep(up, sip, g.t) * smoothstep(done, down, g.t);
      tilt = smoothstep(sip - 0.15, sip + 0.3, g.t) * smoothstep(down + 0.2, down - 0.2, g.t);
      if (toast && !g.clinked && g.t > GRAB + 0.62) {
        g.clinked = g.mate.clinked = true;
        sound?.call('clink', { at: g.object.position, level: 0.3 });
      }
      if (g.t > sip && g.t < down) spot.level = Math.max(0.03, spot.level - (GULP / DRINK) * dt);
      if (g.t > done + 0.5) start(g, 'watch');
    } else if (g.act === 'talk') {
      if (g.t > g.for) start(g, 'watch');
    } else if ((g.wait -= dt) < 0) choose(g);
    spot.held = drinking && near > 0.9;

    // Oberkörper: angelehnt, beim Greifen und Reden etwas vor
    g.talk = damp(g.talk, g.act === 'talk' ? 1 : 0, 4, dt);
    g.lean = damp(g.lean, near * (1 - lift) * 0.2 + g.talk * 0.08, 5, dt);
    g.trunk.position.set(0, HIP + 0.004 * Math.sin(s * 1.5), 0.05);
    g.trunk.rotation.set(0.06 - g.lean, 0.05 * Math.sin(s * 0.4), 0);
    // Blick: zum Ober, zum Gegenüber oder zum Ball
    const chat = g.act === 'talk' || g.mate.act === 'talk' || g.act === 'toast',
      eye = server ?? (chat ? g.mate.object.position : place.focus);
    let look = 0;
    if (eye && lift < 0.3) {
      const q = Math.atan2(-(eye.x - g.object.position.x), -(eye.z - g.object.position.z)) - g.yaw;
      look = clamp(Math.atan2(Math.sin(q), Math.cos(q)), -1.15, 1.15);
    }
    g.look = damp(g.look, look, 4, dt);
    g.head.rotation.set((server ? -0.12 : 0.02) - 0.22 * tilt + 0.05 * g.talk * Math.sin(s * 5), g.look, 0);
    g.ready();
    for (const k of [0, 1]) {
      const e = k ? 1 : -1;
      g.leg(k, foot.set(e * 0.13, 0.088, k ? -0.34 : -0.42), pole.set(e * 0.2, 1, -1), { turn: 0.2 });
    }

    // Glas in der rechten Hand: vom Tisch zum Anstoßen oder zum Mund
    if (drinking && spot.glass) {
      mouth.set(0, g.body.head.y - 0.055, -0.15).applyMatrix4(g.trunk.matrix);
      mouth.y -= 0.185 - 0.05 * tilt;
      mouth.z -= 0.015 + 0.09 * tilt;
      held.copy(g.home).lerp(g.meet, meet).lerp(mouth, lift);
      const o = spot.glass.object;
      o.position.copy(held).applyMatrix4(g.object.matrix);
      o.rotation.set(0.75 * tilt, g.yaw, 0, 'YXZ');
    }
    g.clap = damp(g.clap, applause > 0 && !drinking ? 1 : 0, 9, dt);
    g.beat += dt * 13;
    // Rechte Hand am Tischrand oder am Glas, die linke liegt auf dem Oberschenkel. Beim Reden bewegen sich beide mit
    for (const k of [0, 1]) {
      const e = k ? 1 : -1;
      if (k) hand.set(0.17, TABLE + 0.03, -0.4);
      else hand.set(-0.13, HIP + 0.13, -0.24);
      hand.x += 0.04 * g.talk * Math.sin(s * 3.1 + k);
      hand.y += g.talk * (k ? 0.14 + 0.06 * Math.sin(s * 4.3) : 0.07 + 0.05 * Math.sin(s * 3.7));
      if (k && drinking) hand.lerp(held.add(grip), near);
      if (g.clap > 0.01) hand.lerp(g.clapping(k, g.beat, held), g.clap);
      g.arm(k, hand, pole.set(e * 0.9, lerp(-1, -0.6, lift), 0.35));
    }
  }

  return {
    object,
    guests,
    spots: guests.map((g) => g.spot),
    update(dt, time, stop = null, at = null) {
      if (!guests.length) return;
      applause -= dt;
      for (const g of guests) pose(g, dt, time, stop?.spot?.stand === g.spot.stand ? at : null);
      limbs.flush();
    },
  };
}
