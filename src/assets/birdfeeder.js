import * as THREE from 'three';
import { clamp, lerp, rng, smoothstep } from '../core/noise.js';
import { between, sometimes } from './helpers.js';
import { createSongbird } from './songbird.js';
import { Batch } from './street/batch.js';

/** Maße des Futterhauses: Höhe und halbe Größe des Bretts, Höhe der Pfosten, halbe Breite und Anstieg des Dachs. */
const TRAY = { y: 1.28, x: 0.3, z: 0.23 },
  POSTS = 0.27,
  ROOF = { x: 0.42, z: 0.36, rise: 0.21 },
  /** Landeplätze [x, y, z, Blickrichtung]: Rand des Bretts, Dachfirst und Boden, wo Körner herunterfallen. */
  PERCHES = [
    [-0.13, TRAY.y + 0.045, TRAY.z, 1.1],
    [0.14, TRAY.y + 0.045, TRAY.z, -1.25],
    [-TRAY.x, TRAY.y + 0.045, 0.04, -1.5],
    [TRAY.x, TRAY.y + 0.045, 0.02, 1.5],
    [0.12, TRAY.y + POSTS + ROOF.rise + 0.075, 0, 2.3],
  ],
  /** Flugtempo in Metern pro Sekunde, Flügelschläge pro Sekunde. */
  SPEED = 7,
  BEAT = 13;

/** Futterhaus aus Holz auf einem Pfosten, mit Körnern, Meisenknödeln und `snow` auf dem Dach. */
function createHouse(snow) {
  const b = new Batch(),
    r = rng(5),
    wood = ['#6f5a44', '#7d6750', '#5e4a37'],
    { y, x, z } = TRAY;
  b.box('wood', 0.085, y + 0.4, 0.085, 0, (y - 0.4) / 2, 0, wood[2]);
  for (const s of [-1, 1]) b.box('wood', 0.045, 0.3, 0.045, s * 0.11, y - 0.13, 0, wood[0], { rz: -s * 0.75 });
  b.box('wood', x * 2, 0.025, z * 2, 0, y, 0, wood[1]);
  for (const s of [-1, 1]) {
    b.box('wood', x * 2 + 0.03, 0.05, 0.022, 0, y + 0.02, s * z, wood[0]);
    b.box('wood', 0.022, 0.05, z * 2, s * x, y + 0.02, 0, wood[0]);
    for (const k of [-1, 1]) b.box('wood', 0.03, POSTS, 0.03, s * (x - 0.05), y + POSTS / 2, k * (z - 0.04), wood[2]);
    // Dachhälfte aus drei Brettern, darauf eine dicke Lage Schnee
    const tilt = Math.atan2(ROOF.rise, ROOF.z),
      long = Math.hypot(ROOF.rise, ROOF.z),
      top = y + POSTS + ROOF.rise / 2;
    for (let i = 0; i < 3; i++) {
      const q = (i + 0.5) / 3 - 0.5;
      b.box('wood', ROOF.x * 2, 0.018, long / 3 + 0.012, 0, top - q * ROOF.rise + 0.006 * i, s * ROOF.z * (0.5 + q), wood[i], { rx: s * tilt }); // prettier-ignore
    }
    if (snow) {
      const g = new THREE.SphereGeometry(1, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2),
        p = g.attributes.position,
        soft = (v) => Math.sign(v) * Math.abs(v) ** 0.45;
      for (let i = 0; i < p.count; i++)
        p.setXYZ(i, soft(p.getX(i)) * (ROOF.x - 0.012), p.getY(i) ** 0.5 * 0.062, soft(p.getZ(i)) * (long / 2 + 0.012));
      g.computeVertexNormals();
      b.add('snow', g, 0, top + 0.008, (s * ROOF.z) / 2, '#ffffff', { rx: s * tilt });
    }
  }
  // Körner: ein Haufen auf dem Brett, ein paar liegen darunter
  const seed = new THREE.SphereGeometry(0.0085, 6, 5).scale(1, 0.6, 1.5),
    tones = ['#2b2621', '#c99b52', '#e2c58b', '#8a6236'];
  for (let i = 0; i < 260; i++) {
    const a = r() * 6.283,
      q = Math.sqrt(r()),
      heap = 0.045 * (1 - q * q);
    b.add('seed', seed, Math.cos(a) * q * (x - 0.05), y + 0.018 + heap * r(), Math.sin(a) * q * (z - 0.05), tones[(r() * 4) | 0], { rx: r() * 3, ry: r() * 6 }); // prettier-ignore
  }
  // Zwei Meisenknödel im Netz hängen an den Giebeln
  for (const s of [-1, 1]) {
    b.add(
      'wood',
      new THREE.CylinderGeometry(0.0025, 0.0025, 0.12, 4),
      s * (ROOF.x - 0.03),
      y + POSTS - 0.02,
      0,
      '#3f7a3a',
    );
    b.add('seed', new THREE.IcosahedronGeometry(0.038, 2), s * (ROOF.x - 0.03), y + POSTS - 0.115, 0, '#b8925c');
  }
  return b.build({
    wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
    snow: new THREE.MeshStandardMaterial({ color: '#dfe4ea', roughness: 0.95 }),
    seed: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
  });
}

/**
 * Futterhaus am Spielfeldrand. Ab und zu fliegen Singvögel aus den Bäumen herbei, picken Körner und fliegen wieder fort.
 * Kommt ein Spieler zu nah, flattern sie auf.
 * at: [x, z], turn: Drehung, kinds: Arten aus `PLUMAGE`, count: [min, max] Vögel, every und first: Sekunden Pause, stay: so lange bleiben sie,
 * trees: Punkte [x, y, z], von denen sie kommen, size: Größe der Vögel (1 = naturgetreu), scale: Größe des Hauses, shy: Fluchtabstand in Metern, song: wie oft einer nach der Landung ruft (0..1).
 */
export function createBirdfeeder(
  {
    at: [X, Z],
    turn = 0,
    kinds = ['blaumeise', 'rotkehlchen', 'blaumeise', 'gimpel'],
    count = [1, 3],
    every = [9, 22],
    first = [2, 5],
    stay = [7, 15],
    trees = [[20, 6, -24]],
    size = 1.7,
    scale = 1.25,
    shy = 1.6,
    song = 0.6,
  },
  { shared, sound, place },
) {
  const object = new THREE.Group(),
    base = new THREE.Vector3(X, place.ground ? place.ground(X, Z).y : 0, Z),
    house = createHouse(shared.uSnow.value > 0),
    timer = sometimes(every, first),
    up = new THREE.Vector3(0, 1, 0),
    before = new THREE.Vector3();
  let visit = false;
  house.position.copy(base);
  house.rotation.y = turn;
  house.scale.setScalar(scale);
  object.add(house);

  const birds = kinds.map((kind) => {
    const b = { ...createSongbird(kind), state: 'away', t: 0, phase: Math.random() * 6 };
    b.object.scale.setScalar(size);
    b.object.visible = false;
    object.add(b.object);
    return b;
  });
  /** Punkt auf dem Weg zwischen Baum und Futterhaus: flacher Bogen, der beim Landen von oben kommt. */
  const along = (b, q, out) => {
    out.lerpVectors(b.far, b.seat, q);
    out.y += Math.sin(q * Math.PI) * 0.9 + Math.sin(q * b.waves * 6.283) * 0.16 * (1 - q) * Math.min(1, q * 6);
    return out;
  };
  const treetop = () => new THREE.Vector3(...trees[(Math.random() * trees.length) | 0]);
  function come() {
    const seats = PERCHES.map((p) => ({ p, r: Math.random() })).sort((p, q) => p.r - q.r),
      idle = birds.filter((b) => b.state === 'away').sort(() => Math.random() - 0.5);
    idle.slice(0, Math.round(between(count))).forEach((b, i) => {
      const [x, y, z, yaw] = seats[i].p;
      b.seat = new THREE.Vector3(x, y, z).multiplyScalar(scale).applyAxisAngle(up, turn).add(base);
      b.yaw = yaw + turn;
      b.far = treetop();
      Object.assign(b, { state: 'in', t: -i * between([0.5, 1.4]), stay: between(stay), waves: 5 + Math.random() * 3 });
      b.time = b.far.distanceTo(b.seat) / SPEED;
    });
  }
  function leave(b) {
    if (b.state !== 'sit') return;
    b.far = treetop();
    Object.assign(b, { state: 'out', t: 0, time: b.far.distanceTo(b.seat) / SPEED });
    sound?.call('flutter', { level: 0.12, at: base });
  }

  function fly(b, dt) {
    const home = b.state === 'in',
      q = clamp(b.t / b.time),
      // beim Landen wird er langsamer, beim Abflug schneller
      s = home ? 1 - (1 - q) ** 1.35 : 1 - q ** 1.35,
      o = b.object;
    before.copy(o.position);
    along(b, s, o.position);
    const dx = o.position.x - before.x,
      dz = o.position.z - before.z;
    if (o.visible && dx * dx + dz * dz > 1e-8) o.rotation.y = Math.atan2(-dx, -dz);
    o.visible = true;
    // Kurz vor dem Sitz dreht er sich in seine Richtung
    if (home && q > 0.9) o.rotation.y = lerp(o.rotation.y, b.yaw, (q - 0.9) * 4);
    b.phase += dt * BEAT * 6.283;
    // Kleine Vögel flattern in Schüben und legen dazwischen die Flügel an
    const rest = q > 0.12 && q < 0.85 ? smoothstep(0.45, 0.8, Math.sin(b.t * 7)) * 0.8 : 0;
    b.pose({ fold: rest, phase: b.phase });
    if (q < 1) return;
    b.state = home ? 'sit' : 'away';
    b.t = 0;
    if (!home) o.visible = false;
    else {
      o.position.copy(b.seat);
      o.rotation.y = b.yaw;
      if (Math.random() < song) sound?.call('tit', { level: 0.22, at: base });
    }
  }
  /** Sitzen: umschauen, ein paar Mal picken, ab und zu ein Hüpfer zur Seite. */
  function sit(b, dt) {
    b.next = (b.next ?? 0) - dt;
    if (b.next <= 0) {
      b.next = 0.5 + Math.random() * 1.1;
      b.busy = Math.random() < 0.62 ? 'peck' : 'look';
      b.look = (Math.random() - 0.5) * 1.8;
      if (Math.random() < 0.22) b.hop = 0.18;
      b.since = 0;
    }
    b.since += dt;
    // Kopf und Schnabel bewegen sich ruckartig wie bei echten Vögeln
    b.turn = lerp(b.turn ?? 0, b.busy === 'look' ? b.look : 0, 1 - Math.exp(-22 * dt));
    const peck = b.busy === 'peck' ? Math.max(0, Math.sin(Math.min(b.since * 9, 9.42))) : 0;
    b.hop = Math.max(0, (b.hop ?? 0) - dt);
    b.object.position.y = b.seat.y + Math.sin((b.hop / 0.18) * Math.PI) * 0.035;
    if (b.hop) b.object.rotation.y += dt * 3 * Math.sign(b.look);
    else b.object.rotation.y = lerp(b.object.rotation.y, b.yaw, 1 - Math.exp(-3 * dt));
    b.pose({ fold: 1, peck, turn: b.turn });
  }

  return {
    object,
    birds,
    come,
    update(dt) {
      if (timer.tick(dt)) come();
      const scared = place.players?.some((p) => Math.hypot(p.x - X, p.z - Z) < shy);
      let busy = false;
      for (const b of birds) {
        if (b.state === 'away') continue;
        busy = true;
        b.t += dt;
        if (b.t < 0) continue;
        if (b.state === 'sit') {
          sit(b, dt);
          if (b.t > b.stay || (scared && b.t > 0.4)) leave(b);
        } else fly(b, dt);
      }
      // Erst wenn alle fort sind, beginnt die nächste Pause
      if (visit && !busy) timer.rest();
      visit = busy;
    },
  };
}
