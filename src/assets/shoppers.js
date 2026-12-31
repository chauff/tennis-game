import * as THREE from 'three';
import { quality } from '../core/quality.js';
import { clamp, damp, lerp, rng } from '../core/noise.js';
import { V } from './animal.js';
import { between } from './helpers.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { STROLLERS } from './passers-by.js';
import { castOf } from './wardrobe.js';
import { Batch } from './street/batch.js';
import { createLeashDog } from './leash-dog.js';
import { createShopDoor } from './street/door.js';
import { createUmbrellas } from './umbrellas.js';

/** Kleidung wie bei `STROLLERS`, zusätzlich zu den Leuten dort. */
const LOOKS = [
  { top: '#20304a', pants: '#8f7a5a', shoes: '#5a3a26', hair: '#8c4a24', sleeve: 'long', scarf: '#a3322c' },
  { top: '#e4c7c0', pants: '#33506e', shoes: '#efeade', hair: '#c79a5a', long: true, sleeve: 'long', bag: '#3a2a20' },
  { top: '#34503c', coat: '#6f5a3c', pants: '#2b2a2e', shoes: '#33241a', hair: '#8d8a84', cap: '#5c5444', beard: true },
  { top: '#c9502e', skirt: '#2e2c33', shoes: '#26201e', hair: '#1a1210', long: true, skin: '#8a5a3c', sleeve: 'long' },
  { top: '#6d86a8', pants: '#26262c', shoes: '#f0ece2', hair: '#3a2418', sleeve: 'short', pack: '#2f3a34' },
  {
    top: '#f1ece0',
    coat: '#8c2a32',
    pants: '#2a2f3c',
    shoes: '#2a2320',
    hair: '#b8763a',
    long: true,
    scarf: '#e6d9bc',
  },
  { top: '#4a4458', pants: '#5a6470', shoes: '#ece8de', hair: '#15100e', skin: '#c08a64', sleeve: 'long' },
  { top: '#dfe3dc', skirt: '#4f6a4a', shoes: '#6a4326', hair: '#d9c08a', long: true, sleeve: 'short', bag: '#a8703c' },
  { top: '#2a2c30', coat: '#3e4a5c', pants: '#1f2126', shoes: '#1c1a19', hair: '#5a3a22', scarf: '#d9a92f' },
  { top: '#b88aa0', pants: '#e2dccc', shoes: '#efeade', hair: '#6a4024', long: true, sleeve: 'long' },
];
const CHILD = { top: '#f0b52e', pants: '#3a5a8a', shoes: '#d8402e', hair: '#a8622e', sleeve: 'short' };
const PAPER = ['#d9b98a', '#c8352c', '#f4efe4', '#1f4fb4', '#d8317c', '#2f7a5a', '#e8a02c', '#26231f'];

const STRIDE = 1.42,
  /** Feinheit der Figuren, siehe `createTrunk`: Es sind viele, und sie sind immer ein Stück weg. */
  FINE = 0.5,
  /** Abstand zur Seite, mit dem man an anderen vorbeigeht, und wie weit man dafür vorausschaut (Meter). */
  ROOM = 0.66,
  AHEAD = 4.5;

/** Einkaufstüte mit zwei Henkeln, der Griff liegt im Ursprung. */
function bagGeometry() {
  const b = new Batch();
  b.box('m', 0.3, 0.34, 0.12, 0, -0.33, 0, '#ffffff');
  b.box('m', 0.26, 0.006, 0.09, 0, -0.158, 0, '#6a6058');
  for (const z of [-0.045, 0.045])
    for (const s of [-1, 1]) b.box('m', 0.012, 0.18, 0.012, s * 0.045, -0.085, z * 0.6, '#d8cfc0', { rz: s * 0.45 });
  return b.build({ m: new THREE.MeshBasicMaterial() }).children[0].geometry;
}

/**
 * Leute beim Einkaufen: Sie schlendern auf beiden Gehwegen, bleiben vor Schaufenstern stehen, gehen in Läden, kommen mit einer Tüte
 * mehr wieder heraus und schauen ab und zu am Bordstein dem Spiel zu. Manche sind zu zweit unterwegs. Den Gehweg verlassen sie nie.
 *   count: Zahl der Leute (auf schwächeren Geräten weniger), range: [von, bis] Strecke, gemessen wie bei `pavement.along`
 *   dogs: [{ coat, size, leash }] so viele Leute führen einen Hund an der Leine, sie gehen damit in keinen Laden
 *   umbrellas: Anteil der Leute mit Regenschirm
 *   court: [von, bis] in z, dort bleiben Zuschauer stehen
 * Der Ort braucht `place.pavement`: { along(s, side), shops: [{ side, door, window, width, leaf, matrix }], kerb, wall, y, zero }.
 */
export function createShoppers(
  {
    count = 24,
    range = [10, 70],
    court = [-13, 13],
    speed = [0.95, 1.35],
    stop = [4, 10],
    inside = [3, 8],
    umbrellas: share = 0,
    dogs = [],
  },
  { shared, place, sound },
) {
  const { along, shops, kerb, wall, y: floor, zero } = place.pavement,
    n = Math.round(count * (0.55 + 0.45 * quality.scatter)),
    pairs = Math.round(n / 6),
    r = rng(21),
    object = new THREE.Group(),
    /** Zu zweit unterwegs: Die letzten `pairs` gehen neben den ersten her, einer davon ist ein Kind. */
    looks = castOf([...LOOKS, ...STROLLERS], n, { seed: 0, extra: { fine: FINE } }).map((o, i) =>
      i === n - 1 ? { ...CHILD, fine: FINE } : o,
    ),
    limbs = createLimbs(looks, { fine: FINE }),
    fabric = peopleFabric(),
    /** Laufspuren (Abstand zur Straßenmitte): vom Betrachter weg außen, auf ihn zu innen, dahinter stehen die Leute am Fenster. */
    LANES = { away: kerb + 0.5, near: kerb + 1.18, window: wall - 1.05 },
    free = [kerb + 0.36, wall - 0.92],
    doors = shops.map((s) => {
      const d = createShopDoor(s.leaf);
      d.object.applyMatrix4(s.matrix);
      d.object.translateZ(-0.26);
      object.add(d.object);
      return { ...s, view: d, open: 0, user: null, hold: 0 };
    });
  object.add(limbs.object);

  const bags = new THREE.InstancedMesh(
    bagGeometry(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
    n * 2,
  );
  bags.castShadow = true;
  bags.frustumCulled = false;
  object.add(bags);
  const umbrellas = share && createUmbrellas(n);
  if (umbrellas) object.add(umbrellas.object);
  const tint = new THREE.Color();
  for (let i = 0; i < n * 2; i++) bags.setColorAt(i, tint.set(PAPER[(r() * PAPER.length) | 0]));

  const people = looks.map((look, i) => {
    const child = look.top === CHILD.top,
      p = createPerson(look, i, limbs, fabric, child ? 0.66 : 0.95 + r() * 0.1),
      side = i % 2 ? 1 : -1,
      dir = (i >> 1) % 2 ? 1 : -1;
    object.add(p.object);
    return {
      ...p,
      i,
      side,
      dir,
      child,
      s: lerp(range[0], range[1], ((i + 0.5) / (n - pairs)) ** 1.15),
      d: 0,
      vs: 0,
      vd: 0,
      v: between(speed),
      mode: 'walk',
      rest: 0,
      scan: r() * 0.2,
      way: 0,
      next: 1 + r() * 9,
      phase: r(),
      go: 1,
      turn: dir > 0 ? 0 : Math.PI,
      look: 0,
      clap: 0,
      beat: r() * 6,
      jitter: (r() - 0.5) * 0.24,
      umbrella: !child && r() < share,
      load: child ? [0, 0] : [+(r() < 0.45), +(r() < 0.25)],
      visible: true,
    };
  });
  people.forEach((p, i) => {
    if (i >= n - pairs) {
      const L = people[i - (n - pairs)];
      Object.assign(p, { leader: L, side: L.side, dir: L.dir, s: L.s });
      L.mate = p;
    }
  });
  const lane = (p) => LANES[p.dir > 0 ? 'away' : 'near'] + p.jitter;
  // Hunde an der Leine: Ihre Leute sind allein unterwegs und haben die linke Hand frei
  people
    .filter((p) => !p.child && !p.mate && !p.leader)
    .filter((p, i, all) => i % Math.max(1, Math.floor(all.length / dogs.length)) === 1)
    .slice(0, dogs.length)
    .forEach((p, i) => {
      p.dog = createLeashDog(shared, { side: -p.side * 0.4, ahead: 1.05, ...dogs[i] });
      p.load[0] = 0;
      p.grip = V();
      object.add(p.dog.object);
    });
  // Die rechte Hand hält den Schirm
  for (const p of people) if (p.umbrella) p.load[1] = 0;
  for (const p of people) p.d = p.way = p.leader ? lane(p.leader) + 0.58 : lane(p);

  let applause = 0;
  const cheer = place.cheer;
  place.cheer = () => {
    cheer?.();
    applause = 1.7;
    sound?.call('applause', { level: 0.38, far: 0.15, side: Math.random() - 0.5 });
  };

  const ahead = (p, x, near, far) => (x - p.s) * p.dir > near && (x - p.s) * p.dir < far;
  /** Sucht die nächste Beschäftigung aus, die gerade vor der Person liegt. */
  function plan(p) {
    const q = Math.random();
    p.next = 2 + Math.random() * 7;
    if (q < 0.42 && !p.mate && !p.dog) {
      const shop = doors.find((o) => o.side === p.side && !o.user && ahead(p, o.door, 1.5, 11));
      if (shop) {
        shop.user = p;
        return Object.assign(p, { mode: 'enter', shop, at: [shop.door, LANES.window - 0.1] });
      }
    }
    if (q < 0.82) {
      const shop = doors.find((o) => o.side === p.side && ahead(p, o.window, 1, 11));
      if (shop) {
        const at = shop.window + (Math.random() - 0.5) * Math.max(0, shop.width - 1.2);
        if (!people.some((o) => o !== p && o.at && o.side === p.side && Math.abs(o.at[0] - at) < (p.mate ? 1.5 : 0.9)))
          return Object.assign(p, { mode: 'window', at: [at, LANES.window], rest: between(stop) });
      }
    }
    const z = zero - p.s - p.dir * 1.5;
    if (z > court[0] && z < court[1] && people.filter((o) => o.mode === 'watch').length < 5)
      Object.assign(p, { mode: 'watch', at: [p.s + p.dir * 1.5, kerb + 0.42], rest: between(stop) * 1.3 });
  }
  /** Glöckchen an der Ladentür. Bei so vielen Kunden klingelt nur ab und zu eines hörbar. */
  let hush = 3;
  const chime = (p) => {
    if (hush > 0) return;
    hush = 7 + Math.random() * 9;
    sound?.call('doorbell', { at: p.object.position, level: 0.2 });
  };
  const leave = (p) => {
    Object.assign(p, { mode: 'walk', at: null, next: 4 + Math.random() * 8 });
  };

  const meets = (p, o) => o !== p && o.side === p.side && o.visible && o !== p.mate && o !== p.leader;
  /** Sucht beim Gehen die Spur, auf der in den nächsten Metern niemand steht oder entgegenkommt, möglichst nah an der eigenen. */
  function pick(p) {
    const own = lane(p),
      wide = p.mate ? 0.58 : 0;
    let best = own,
      least = 1e9;
    for (let d = free[0]; d <= free[1] - wide + 0.01; d += 0.13) {
      let cost = Math.abs(d - own) + 0.25 * Math.abs(d - p.d);
      for (const o of people) {
        if (!meets(p, o)) continue;
        const es = (o.s - p.s) * p.dir;
        // Wer im gleichen Tempo vorausgeht, stört nicht
        if (es < -0.2 || es > AHEAD || (o.vs * p.dir > p.v * 0.8 && es > 1)) continue;
        const gap = o.d < d ? d - o.d : o.d > d + wide ? o.d - d - wide : 0;
        if (gap < ROOM) cost += (3 * (ROOM - gap) * (AHEAD + 1 - Math.max(0, es))) / AHEAD;
      }
      if (cost < least) [least, best] = [cost, d];
    }
    return best;
  }

  /** Wunschgeschwindigkeit entlang des Gehwegs (vs) und quer dazu (vd). */
  function steer(p, dt) {
    let ts = p.s + p.dir * 2.2,
      td = lane(p),
      fast = p.v;
    if (p.leader) {
      const L = p.leader,
        still = L.mode !== 'walk' && Math.hypot(L.at[0] - L.s, L.at[1] - L.d) < 0.5;
      ts = still ? L.s + 0.64 : L.s - L.dir * 0.04;
      td = still ? L.d : L.d + 0.58;
      const far = Math.hypot(ts - p.s, td - p.d);
      fast = Math.min(1.9, far * 2.6 + (still ? 0 : Math.abs(L.vs) * 0.9));
      if (still && far < 0.12) fast = 0;
      // Beim Gehen gibt der andere das Tempo vor
      if (!still) {
        p.vs = damp(p.vs, L.vs + (ts - p.s) * 2.2, 8, dt);
        p.vd = damp(p.vd, L.vd + (td - p.d) * 2.2, 8, dt);
        return;
      }
    } else if (p.mode === 'walk') {
      if ((p.s - (p.dir > 0 ? range[1] : range[0])) * p.dir > 0) p.dir *= -1;
      if ((p.next -= dt) < 0) plan(p);
      if ((p.scan -= dt) < 0) {
        p.scan = 0.25;
        p.way = pick(p);
      }
      td = p.way;
    } else {
      [ts, td] = p.at;
      const far = Math.hypot(ts - p.s, td - p.d);
      if (p.mode === 'enter') {
        if (far < 0.3) {
          if (p.at[1] < wall) {
            p.at = [p.shop.door, wall + 1.3];
            chime(p);
          } else {
            p.mode = 'inside';
            p.rest = between(inside);
            p.visible = false;
          }
        }
      } else if (p.mode === 'inside') {
        fast = 0;
        if ((p.rest -= dt) < 0) {
          // Mit einer Tüte mehr wieder heraus
          if (!p.load[0]) p.load[0] = 1;
          else if (!p.umbrella) p.load[1] = 1;
          Object.assign(p, { mode: 'exit', visible: true, at: [p.shop.door, LANES.window - 0.25] });
          p.dir = p.s > range[1] - 8 ? -1 : p.s < range[0] + 8 ? 1 : Math.random() < 0.5 ? -1 : 1;
          chime(p);
        }
      } else if (p.mode === 'exit') {
        if (far < 0.3) {
          p.shop.user = null;
          leave(p);
        }
      } else if (far < 0.14 || (p.near = far < 0.5 ? (p.near ?? 0) + dt : 0) > 2) {
        fast = 0;
        if ((p.rest -= dt) < 0) leave(p);
      }
    }
    const ds = ts - p.s,
      dd = td - p.d,
      l = Math.hypot(ds, dd) || 1,
      calm = p.mode === 'walk' ? 1 : clamp(l / 0.4, 0.25, 1);
    let vs = (ds / l) * fast * calm,
      vd = (dd / l) * fast * calm * (p.mode === 'walk' ? 2 : 1);
    if (p.mode === 'walk') vd = clamp(vd, -0.45, 0.45);
    // Langsamer werden, wenn jemand direkt davor ist, und Abstand halten
    if (p.mode !== 'inside' && p.d < wall - 0.5) {
      let slow = 1;
      for (const o of people) {
        if (!meets(p, o)) continue;
        const es = o.s - p.s,
          ed = o.d - p.d,
          far = Math.hypot(es, ed);
        if (fast > 0 && far < 1.1 && Math.abs(ed) < 0.42 && es * vs > 0)
          slow = Math.min(slow, clamp((far - 0.5) / 0.6, p.i > o.i ? 0.06 : 0.25, 1));
        if (far < 0.62) vd -= (Math.sign(ed) || (p.i > o.i ? 1 : -1)) * (0.62 - far) * 3.5;
      }
      for (const a of place.animals ?? [])
        if (a.visible && a.position.distanceTo(p.object.position) < 1.3) slow = Math.min(slow, 0.05);
      vs *= slow;
    }
    p.vs = damp(p.vs, vs, 6, dt);
    p.vd = damp(p.vd, vd, 6, dt);
  }

  const hand = V(),
    clap = V(),
    pole = V(),
    grip = new THREE.Matrix4(),
    none = new THREE.Matrix4().makeScale(0, 0, 0),
    spin = new THREE.Matrix4();
  function pose(p, dt) {
    const swing = p.walk(p.phase, p.go);
    p.head.rotation.set(p.mode === 'window' && p.go < 0.3 ? 0.16 : 0.02, p.look, 0);
    p.clap = damp(p.clap, applause > 0 && p.mode === 'watch' && p.go < 0.3 && !p.load[0] && !p.dog ? 1 : 0, 9, dt);
    p.beat += dt * 13;
    for (const s of [0, 1]) {
      const side = s ? 1 : -1,
        bag = p.load[s];
      if (s && p.umbrella) {
        hand.set(0.12, 1.16, -0.2);
        p.arm(s, hand, pole.set(0.6, -1, 0.2));
        umbrellas.set(
          p.i,
          grip.makeTranslation(0.1, hand.y, hand.z).multiply(spin.makeRotationY(p.i)).premultiply(p.object.matrix),
        );
        bags.setMatrixAt(p.i * 2 + s, none);
        continue;
      }
      // Mit einer Tüte schwingt der Arm kaum
      p.hanging(s, swing[s] * (bag ? 0.3 : 1), hand, p.go);
      if (bag) hand.x += side * 0.06;
      if (p.dog && !s) hand.add(pole.set(0.02, 0.17, -0.16));
      if (p.clap > 0.01) hand.lerp(p.clapping(s, p.beat, clap), p.clap);
      p.arm(s, hand, pole.set(side * (0.12 + 0.3 * p.clap), -0.2 * p.clap, 1));
      if (p.dog && !s) p.grip.copy(hand).applyMatrix4(p.object.matrix);
      if (bag) {
        grip
          .makeTranslation(hand.x, hand.y - 0.03, hand.z)
          .multiply(spin.makeRotationY(Math.PI / 2 + side * 0.12))
          .premultiply(p.object.matrix);
        bags.setMatrixAt(p.i * 2 + s, grip);
      } else bags.setMatrixAt(p.i * 2 + s, none);
    }
  }

  const spot = [0, 0];
  function update(dt, time) {
    applause -= dt;
    hush -= dt;
    for (const o of doors) {
      const u = o.user,
        use =
          u && (u.mode === 'enter' || u.mode === 'exit') && Math.abs(u.s - o.door) < 0.8 && u.d > LANES.window - 0.5;
      o.open = clamp(o.open + (use ? 2.4 : -1.5) * dt);
      o.view.open = o.open;
    }
    for (const p of people) {
      steer(p, dt);
      p.s += p.vs * dt;
      p.d += p.vd * dt;
      // Niemand tritt auf die Straße
      p.d = Math.max(free[0], p.d);
      if (!p.shop?.user || p.shop.user !== p) p.d = Math.min(free[1], p.d);
      const pace = Math.hypot(p.vs, p.vd);
      p.go = damp(p.go, clamp((pace - 0.08) / 0.7), 9, dt);
      p.phase = (p.phase + (pace * dt) / (STRIDE * (p.child ? 0.66 : 1))) % 1;
      [spot[0], spot[1]] = along(p.s, p.side * p.d);
      const [x, z] = spot,
        // Blickrichtung ist -z; `out` zeigt vom Platz weg zu den Häusern, `on` die Straße entlang nach hinten
        [ox, oz] = along(p.s, p.side * (p.d + 0.5)),
        [nx, nz] = along(p.s + 0.5, p.side * p.d),
        host = p.leader ?? p,
        facing =
          pace > 0.22
            ? [(nx - x) * p.vs + (ox - x) * p.vd, (nz - z) * p.vs + (oz - z) * p.vd]
            : host.mode === 'watch'
              ? [x - ox, z - oz]
              : [ox - x, oz - z],
        goal = Math.atan2(-facing[0], -facing[1]),
        turn = Math.atan2(Math.sin(goal - p.turn), Math.cos(goal - p.turn));
      p.turn += turn * (1 - Math.exp(-5.5 * dt));
      p.object.position.set(x, floor + 0.1 * clamp((p.d - wall + 0.15) / 0.3), z);
      p.object.rotation.y = p.turn;
      p.object.visible = p.visible;
      if (!p.visible) p.object.position.y = -50;
      // Kopf: Zuschauer sehen dem Ball nach, Paare schauen sich beim Reden an, andere blicken in die Schaufenster
      let see = Math.sin(p.beat * 0.045 + p.i) > 0.55 && p.go > 0.5 ? -p.side * p.dir * -0.6 : 0;
      const friend = p.mate ?? p.leader,
        eye = host.mode === 'watch' ? place.focus : friend && Math.sin(p.beat * 0.07 + p.i) > 0 ? friend.object.position : null; // prettier-ignore
      if (eye) {
        const q = Math.atan2(-(eye.x - x), -(eye.z - z)) - p.turn;
        see = Math.atan2(Math.sin(q), Math.cos(q));
        see = Math.abs(see) > 2 ? 0 : clamp(see, -1.1, 1.1);
      }
      p.look = damp(p.look, see, 4, dt);
      p.object.updateMatrix();
      pose(p, dt);
      p.dog?.follow(dt, time, { x, z, yaw: p.turn, speed: pace }, p.grip, () => floor);
    }
    limbs.flush();
    bags.instanceMatrix.needsUpdate = true;
    umbrellas?.flush?.();
  }
  return { object, people, update };
}
