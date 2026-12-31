import * as THREE from 'three';
import { clamp, damp, lerp, rng, smoothstep } from '../../core/noise.js';
import { V, span } from '../animal.js';
import { createEmbers } from '../embers.js';
import { createGlow } from '../glow.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';
import { Batch } from '../street/batch.js';
import { createFlames, flicker } from '../torches.js';
import { castOf } from '../wardrobe.js';

/** Oberkante der Baumstämme, auf denen alle sitzen, und Höhe der Hüfte darüber. */
const SEAT = 0.38,
  HIP = SEAT + 0.075,
  /** So weit sitzen sie von der Mitte des Feuers. */
  AROUND = 1.62,
  STICK = 0.86,
  /** Ablauf mit dem Stock in Sekunden: rösten, anheben, pusten, essen, neues aufstecken, zurück ins Feuer. */
  ROAST = 15,
  LIFT = ROAST + 1.3,
  BLOW = LIFT + 2.2,
  EATEN = BLOW + 0.9,
  LOAD = EATEN + 2.4,
  ROUND = LOAD + 1.5,
  ROLES = ['stick', 'smore', 'stick', 'mug', 'stick'];

/** Keks, Schokolade, geröstetes Marshmallow, Keks. */
function smoreShape() {
  const b = new Batch();
  b.box('m', 0.085, 0.012, 0.085, 0, 0, 0, '#c98d48');
  b.box('m', 0.075, 0.009, 0.075, 0, 0.011, 0, '#3d2015');
  b.add('m', new THREE.CylinderGeometry(0.036, 0.04, 0.026, 12), 0, 0.028, 0, '#f3e2c4');
  b.box('m', 0.085, 0.012, 0.085, 0, 0.047, 0, '#d29a55');
  return b.build({ m: new THREE.MeshStandardMaterial() }).children[0].geometry;
}

/**
 * Lagerfeuer am Strand: Steinkreis, brennende Scheite, Funken, Baumstämme als Bänke. Ringsum sitzen Leute, rösten Marshmallows am Stock, essen S’mores, trinken und erzählen.
 *   fires: [x, z, Leute, Drehung der Runde] der Reihe nach nach Wichtigkeit, lights: so viele davon beleuchten ihre Umgebung wirklich, wear: Kleidung aus wardrobe.js, wind: wohin die Funken treiben
 */
export function createCampfires({ fires, wear = 'strand', lights = 6, wind = 0.25 }, { place, sound }) {
  const object = new THREE.Group(),
    b = new Batch(),
    r = rng(fires.length * 13 + 5),
    seats = [],
    flamesAt = [],
    coals = [],
    mids = fires.map(([x, z]) => V(x, place.ground(x, z).y, z)),
    o = new THREE.Object3D(),
    m = new THREE.Matrix4(),
    up = V(0, 1, 0);
  const wood = (a, c, radius, color, tip = 0.85) => {
    const d = V().subVectors(c, a),
      l = d.length(),
      q = new THREE.Quaternion().setFromUnitVectors(up, d.normalize());
    b.add('wood', new THREE.CylinderGeometry(radius * tip, radius, l, 9).applyQuaternion(q), (a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2, color); // prettier-ignore
  };
  mids.forEach((c, f) => {
    const [, , n, turn = 0] = fires[f];
    // Steinkreis, Glut und Scheite
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * 6.283 + r() * 0.2,
        s = 0.1 + r() * 0.05;
      b.add('stone', new THREE.IcosahedronGeometry(s, 1).scale(1.15, 0.75, 1), c.x + Math.cos(a) * 0.56, c.y + s * 0.4, c.z + Math.sin(a) * 0.56, ['#55504a', '#6b655d', '#48433f'][i % 3]); // prettier-ignore
    }
    for (let i = 0; i < 26; i++) {
      const a = r() * 6.283,
        q = Math.sqrt(r()) * 0.4;
      coals.push([c.x + Math.cos(a) * q, c.y + 0.02 + 0.06 * (1 - q / 0.4), c.z + Math.sin(a) * q, 0.03 + r() * 0.035]);
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.283 + r() * 0.5,
        foot = V(c.x + Math.cos(a) * 0.4, c.y + 0.03, c.z + Math.sin(a) * 0.4),
        top = V(c.x - Math.cos(a) * (0.02 + r() * 0.08), c.y + 0.42 + r() * 0.14, c.z - Math.sin(a) * 0.05);
      wood(foot, top, 0.045 + r() * 0.02, ['#2a1c14', '#3b271a', '#1c1512'][i % 3], 0.75);
    }
    flamesAt.push([c.x, c.y + 0.08, c.z], [c.x - 0.17, c.y + 0.05, c.z + 0.08], [c.x + 0.18, c.y + 0.05, c.z - 0.05]);
    flamesAt.push([c.x + 0.05, c.y + 0.05, c.z + 0.17]);
    // Vorrat an Brennholz
    const pile = turn + (n / 5) * Math.PI + 0.35;
    for (let i = 0; i < 6; i++) {
      const row = i < 3 ? 0 : i < 5 ? 1 : 2,
        x = c.x + Math.cos(pile) * 2.2,
        z = c.z + Math.sin(pile) * 2.2,
        k = (i - [0, 3, 5][row]) * 0.13 + row * 0.065;
      wood(V(x + k, c.y + 0.07 + row * 0.11, z - 0.3), V(x + k, c.y + 0.07 + row * 0.11, z + 0.3), 0.062, ['#6b4d33', '#7d5c3e', '#59402b'][i % 3], 1); // prettier-ignore
    }
    // Die Runde lässt eine Lücke, damit man von der Kamera aus ins Feuer schaut
    const step = 0.92;
    for (let i = 0; i < n; i++) {
      const a = turn - ((n - 1) / 2 - i) * step - Math.PI / 2,
        x = c.x + Math.cos(a) * AROUND,
        z = c.z + Math.sin(a) * AROUND,
        y = place.ground(x, z).y,
        tx = -Math.sin(a) * 0.56,
        tz = Math.cos(a) * 0.56;
      wood(V(x - tx, y + SEAT / 2 - 0.02, z - tz), V(x + tx, y + SEAT / 2 - 0.02, z + tz), SEAT / 2 + 0.015, ['#8a7a66', '#7a6a56', '#968672'][i % 3], 0.93); // prettier-ignore
      seats.push({ x, y, z, fire: c, yaw: Math.atan2(x - c.x, z - c.z), role: ROLES[(seats.length * 2 + f) % ROLES.length], small: (seats.length + f) % 4 === 2 }); // prettier-ignore
    }
    // Ein Baumstumpf mit Keksen, Schokolade und einer Tüte Marshmallows
    const s = turn - Math.PI / 2 - (n / 2) * step - 0.1,
      x = c.x + Math.cos(s) * 1.7,
      z = c.z + Math.sin(s) * 1.7,
      y = place.ground(x, z).y + 0.34;
    b.add('wood', new THREE.CylinderGeometry(0.21, 0.24, 0.36, 14), x, y - 0.17, z, '#86735a');
    b.add('wood', new THREE.CylinderGeometry(0.19, 0.19, 0.012, 14), x, y + 0.012, z, '#d9bf94');
    for (let i = 0; i < 5; i++) b.box('wood', 0.085, 0.012, 0.085, x - 0.08, y + 0.026 + i * 0.013, z + 0.04, i % 2 ? '#c98d48' : '#d29a55'); // prettier-ignore
    b.box('wood', 0.13, 0.014, 0.07, x + 0.03, y + 0.026, z - 0.08, '#3d2015');
    for (let i = 0; i < 7; i++)
      b.add('wood', new THREE.CylinderGeometry(0.02, 0.02, 0.032, 10), x + 0.07 + (i % 3) * 0.038, y + 0.034 + (i > 4 ? 0.03 : 0), z + 0.03 + ((i / 3) | 0) * 0.04, '#fbf4e8'); // prettier-ignore
  });

  const extra = { gloves: null, skirt: null, fine: 0.55 },
    kids = castOf('kinder', seats.length, { seed: 7, extra }),
    looks = castOf(wear, seats.length, { seed: 9, extra }).map((o, i) => (seats[i].small ? kids[i] : o)),
    limbs = createLimbs(looks, { fine: 0.55 }),
    fabric = peopleFabric(),
    flames = createFlames(flamesAt, { size: [0.62, 1.15], strength: 0.36 }),
    sparks = createEmbers(
      mids.map((c) => [c.x, c.y + 0.4, c.z]),
      { per: 20, height: 3.4, spread: 0.22, wind, size: 0.028 },
    ),
    bed = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshBasicMaterial({ color: '#ff5a16' }),
      coals.length,
    ),
    lamps = mids.slice(0, lights).map((c) => {
      const l = new THREE.PointLight('#ff9040', 0, 19, 1.05);
      l.position.set(c.x, c.y + 1.2, c.z);
      return l;
    }),
    count = (role) => seats.filter((s) => s.role === role).length,
    props = (geo, mat, n) => {
      const mesh = new THREE.InstancedMesh(geo, mat, n);
      mesh.frustumCulled = false;
      object.add(mesh);
      return mesh;
    },
    sticks = props(new THREE.CylinderGeometry(0.0055, 0.009, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#7d5f3f', roughness: 0.9 }), count('stick')), // prettier-ignore
    mallows = props(new THREE.CapsuleGeometry(0.022, 0.02, 4, 10), new THREE.MeshStandardMaterial({ roughness: 0.75 }), count('stick')), // prettier-ignore
    smores = props(smoreShape(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), count('smore')), // prettier-ignore
    mugs = props(new THREE.CylinderGeometry(0.04, 0.036, 0.09, 14), new THREE.MeshStandardMaterial({ color: '#e8e2d2', roughness: 0.4 }), count('mug')), // prettier-ignore
    white = new THREE.Color('#fff8ec'),
    brown = new THREE.Color('#a8662c'),
    tone = new THREE.Color(),
    used = { stick: 0, smore: 0, mug: 0 };
  coals.forEach(([x, y, z, s], i) => {
    o.position.set(x, y, z);
    o.rotation.set(i, i * 2.1, 0);
    o.scale.setScalar(s);
    o.updateMatrix();
    bed.setMatrixAt(i, o.matrix);
    bed.setColorAt(i, tone.setScalar(0.35 + 1.1 * r()));
  });
  object.add(
    b.build({
      wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
      stone: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }),
    }),
    limbs.object,
    flames.object,
    sparks.object,
    bed,
    createGlow(mids.map((c) => [c.x, c.y + 0.6, c.z]), { color: '#ff8a3a', size: 5, strength: 0.42 }), // prettier-ignore
    ...lamps,
  );

  const people = seats.map((s, i) => {
    const size = s.small ? 0.68 : looks[i].long ? 0.95 : 1,
      p = createPerson(looks[i], i, limbs, fabric, size);
    p.object.position.set(s.x, s.y, s.z);
    p.object.rotation.y = s.yaw;
    p.object.updateMatrix();
    p.object.traverse((q) => (q.castShadow = false));
    object.add(p.object);
    const inverse = p.object.matrix.clone().invert(),
      to = V(s.fire.x - s.x, 0, s.fire.z - s.z).normalize(),
      tip = V(s.fire.x - to.x * 0.3, s.fire.y + 0.62 + r() * 0.12, s.fire.z - to.z * 0.3).applyMatrix4(inverse);
    return { ...p, ...s, size, hip: HIP / size, tip, slot: used[s.role]++, t: r() * 40, look: 0, near: 0, clap: 0, beat: i, keen: r() < 0.4 }; // prettier-ignore
  });
  let applause = 0;
  const cheer = place.cheer;
  place.cheer = () => {
    cheer?.();
    applause = 1.8;
    sound?.call('applause', { level: 0.25, far: 0.2, side: 0.4 });
  };

  const hand = V(),
    other = V(),
    pole = V(),
    foot = V(),
    mouth = V(),
    tip = V(),
    aim = V();
  function pose(p, i, dt) {
    p.t += dt;
    const { t } = p,
      mate = people[i + 1]?.fire === p.fire ? people[i + 1] : people[i - 1],
      chat = Math.sin(t * 0.23 + p.slot) > 0.35,
      lean = p.role === 'stick' ? 0.2 : 0.1;
    p.trunk.position.set(0, p.hip + 0.004 * Math.sin(t * 1.6), 0.02);
    p.trunk.rotation.set(-lean - 0.03 * Math.sin(t * 0.4), 0.05 * Math.sin(t * 0.33), 0);
    // Blick: ins Feuer, zum Nachbarn oder zum Ball
    const eye = p.keen && place.focus ? place.focus : chat ? mate?.object.position : p.fire,
      q = eye ? Math.atan2(-(eye.x - p.x), -(eye.z - p.z)) - p.yaw : 0,
      off = Math.atan2(Math.sin(q), Math.cos(q));
    p.look = damp(p.look, Math.abs(off) > 2.1 ? 0 : clamp(off, -1.1, 1.1), 3, dt);
    p.head.rotation.set(0.12 * lean + 0.04 * Math.sin(t * 2.1) * (chat ? 1 : 0.2), p.look, 0);
    p.ready();
    for (const k of [0, 1]) {
      const e = k ? 1 : -1;
      p.leg(k, foot.set(e * 0.15, 0.088, -0.42 - 0.09 * ((i + k) % 2)), pole.set(e * 0.35, 1, -1), { turn: 0.25 });
    }
    mouth.set(0, p.body.head.y - 0.05, -0.17).applyMatrix4(p.trunk.matrix);
    p.clap = damp(p.clap, applause > 0 && p.role !== 'stick' ? 1 : 0, 9, dt);
    p.beat += dt * 13;
    if (p.role === 'stick') {
      const c = t % ROUND,
        lifted = smoothstep(ROAST, LIFT, c) * smoothstep(LOAD, EATEN + 0.4, c),
        load = smoothstep(EATEN, EATEN + 0.8, c) * smoothstep(ROUND, LOAD, c),
        eat = smoothstep(BLOW, EATEN - 0.2, c) * smoothstep(EATEN + 0.6, EATEN, c);
      hand
        .set(0.2, 0.74, -0.5)
        .lerp(other.set(0.3, 0.68, -0.46), lifted)
        .multiplyScalar(1 / Math.max(0.86, p.size));
      // Beim Rösten zeigt der Stock ins Feuer und dreht sich, zum Pusten kommt die Spitze vors Gesicht
      aim.copy(p.tip);
      aim.x += 0.05 * Math.sin(t * 0.9);
      aim.y += 0.03 * Math.sin(t * 0.7 + i);
      tip.copy(mouth).add(other.set(0.02, -0.02, lerp(-0.2, -0.03, eat)));
      aim.lerp(tip, lifted).lerp(other.set(-0.1, 0.78, -0.62), load);
      const l = lerp(STICK, aim.distanceTo(hand), Math.max(lifted, load));
      tip.subVectors(aim, hand).setLength(l).add(hand);
      p.arm(1, hand, pole.set(0.8, -1, 0.3));
      span(o, hand, tip);
      o.updateMatrix();
      sticks.setMatrixAt(p.slot, m.multiplyMatrices(p.object.matrix, o.matrix));
      const size = c > EATEN - 0.1 && c < EATEN + 1.6 ? 0 : 1;
      o.position.copy(tip);
      o.scale.setScalar(size);
      o.updateMatrix();
      mallows.setMatrixAt(p.slot, m.multiplyMatrices(p.object.matrix, o.matrix));
      mallows.setColorAt(p.slot, tone.lerpColors(white, brown, smoothstep(3, ROAST, c) * (c < EATEN ? 1 : 0)));
      // Die linke Hand liegt auf dem Knie oder steckt ein neues Marshmallow auf
      hand.set(-0.17, p.hip + 0.12, -0.34).lerp(other.copy(tip).add(foot.set(-0.03, 0.02, 0.03)), load);
      p.arm(0, hand, pole.set(-0.9, -0.8, 0.3));
      return;
    }
    const wait = p.role === 'smore' ? 7 : 10,
      c = t % wait;
    p.near = smoothstep(0, 0.9, c) * smoothstep(3, 2.1, c);
    const rest = p.role === 'smore' ? tip.set(0.03, p.hip + 0.32, -0.36) : tip.set(0.16, p.hip + 0.25, -0.36);
    rest.x += 0.02 * Math.sin(t * 1.1);
    rest.lerp(other.copy(mouth).add(foot.set(0, -0.045, -0.035)), p.near);
    hand.copy(rest).add(foot.set(0.05, -0.02, 0.02));
    p.arm(1, hand, pole.set(0.9, -0.9, 0.3));
    o.position.copy(rest);
    o.rotation.set(p.role === 'mug' ? 0.7 * p.near : 0.3 * p.near, 0.3, 0);
    o.scale.setScalar(1);
    o.updateMatrix();
    (p.role === 'mug' ? mugs : smores).setMatrixAt(p.slot, m.multiplyMatrices(p.object.matrix, o.matrix));
    if (p.role === 'smore') hand.copy(rest).add(foot.set(-0.05, -0.02, 0.02));
    else {
      hand.set(-0.16, p.hip + 0.12, -0.34);
      if (chat) hand.add(foot.set(-0.06, 0.18 + 0.06 * Math.sin(t * 4.3), 0.02 * Math.sin(t * 3.1)));
    }
    p.arm(0, hand, pole.set(-0.9, -0.9, 0.3));
  }

  return {
    object,
    people,
    update(dt, time) {
      applause -= dt;
      flames.update(time);
      sparks.update(time);
      lamps.forEach((l, i) => (l.intensity = 13 * flicker(time, i)));
      people.forEach((p, i) => pose(p, i, dt));
      limbs.flush();
      for (const q of [sticks, mallows, smores, mugs]) q.instanceMatrix.needsUpdate = true;
      if (mallows.instanceColor) mallows.instanceColor.needsUpdate = true;
    },
  };
}
