import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../core/noise.js';
import { createActor } from '../actor.js';
import { V } from '../animal.js';
import { attach, onCheer } from '../helpers.js';
import { createLeashDog } from '../leash-dog.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';
import { Batch } from '../street/batch.js';
import { createMugs } from '../drinks.js';
import { bistroChair, bistroTable } from '../garden/furniture.js';
import { createUmbrellas } from '../umbrellas.js';
import { createSmoke } from '../winter/smoke.js';
import { newspaper } from '../dashers.js';

/** Stammgäste auf der Dachterrasse: der Bäcker, im Winter jemand mit Glühwein, jemand mit Hund und ein Pfeifenraucher. Alle merken, wie das Wetter gerade ist (`atmosphere.air`). */

/** Baguette mit Einschnitten, liegt längs x. */
function baguette() {
  const b = new Batch(),
    g = new THREE.CapsuleGeometry(0.036, 0.56, 5, 12).rotateZ(Math.PI / 2).scale(1, 0.85, 1);
  b.add('m', g, 0, 0, 0, '#c98a3e');
  for (let i = 0; i < 6; i++) b.box('m', 0.075, 0.012, 0.018, -0.22 + i * 0.088, 0.029, 0, '#f0d296', { ry: 0.7 });
  return b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }) });
}
/** Weidenkorb mit Tuch, darin stehen die Brote. */
function basket(loaves) {
  const g = new THREE.Group(),
    b = new Batch();
  for (let i = 0; i < 7; i++) b.add('m', new THREE.TorusGeometry(0.2 + i * 0.008, 0.02, 6, 26).rotateX(Math.PI / 2).scale(1.15, 1, 0.8), 0, i * 0.043, 0, i % 2 ? '#a8783f' : '#8f6230'); // prettier-ignore
  b.add('m', new THREE.CylinderGeometry(0.2, 0.19, 0.03, 22).scale(1.15, 1, 0.8), 0, 0.01, 0, '#7a5428');
  b.add('m', new THREE.TorusGeometry(0.258, 0.03, 7, 26).rotateX(Math.PI / 2).scale(1.13, 0.9, 0.8), 0, 0.285, 0, '#f4f0e6'); // prettier-ignore
  g.add(b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }) }));
  loaves.forEach((l, i) => {
    const a = i * 2.4,
      d = 0.04 + 0.045 * Math.sqrt(i);
    l.home = V(Math.cos(a) * d * 1.3, 0.35, Math.sin(a) * d * 0.9);
    l.rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25 * Math.sin(a), a, Math.PI / 2 - 0.22 * Math.cos(a))); // prettier-ignore
    l.mesh.position.copy(l.home);
    l.mesh.quaternion.copy(l.rest);
    g.add(l.mesh);
  });
  return g;
}

/** Holztablett mit dampfenden Bechern. */
function tray(mugs) {
  const g = new THREE.Group(),
    b = new Batch();
  b.box('m', 0.5, 0.018, 0.34, 0, 0.13, 0, '#8a5a32');
  for (const s of [-1, 1]) {
    b.box('m', 0.5, 0.05, 0.016, 0, 0.15, s * 0.165, '#6f4526');
    b.box('m', 0.016, 0.05, 0.34, s * 0.25, 0.15, 0, '#6f4526');
  }
  g.add(b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }) }));
  mugs.forEach((l, i) => {
    l.home = V(-0.15 + (i % 3) * 0.15, 0.142, i < 3 ? 0.075 : -0.075);
    l.rest = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), i * 1.9);
    l.mesh.position.copy(l.home);
    l.mesh.quaternion.copy(l.rest);
    g.add(l.mesh);
  });
  return g;
}

/**
 * Bringt etwas an die Tische, siehe `createBaker` und `createMulledWine`. Gemeinsam sind Weg, Hinstellen und Rückweg.
 *   goods: [{ mesh }] was verteilt wird, crate: worin es getragen wird, laid: Höhe auf dem Tisch, hat: Kopfbedeckung, wear: Kleidung
 */
function createHost(
  { door, path, stops, first = 2.5, every = 9 },
  { place, sound, atmosphere },
  { goods: loaves, crate, laid, hat, wear: LOOK, steam },
) {
  // prettier-ignore
  const object = new THREE.Group(),
    limbs = createLimbs([LOOK]),
    p = createPerson(LOOK, 0, limbs, peopleFabric(), 1.02),
    me = createActor(p, { floor: (x, z) => place.ground(x, z).y, turn: Math.PI / 2 }),
    hand = V(),
    pole = V(),
    goal = V(),
    flat = new THREE.Quaternion(),
    turn = new THREE.Quaternion(),
    inv = new THREE.Matrix4();
  if (hat) p.head.add(hat);
  p.trunk.add(crate);
  crate.position.set(0, 0.02, -0.4);
  object.add(limbs.object, p.object);
  p.object.position.set(door[0], place.ground(...door).y, door[1]);
  let reach = 0,
    at = null,
    nod = 0;
  onCheer(place, () => (nod = 1.2));
  /** Nimmt ein Stück heraus und stellt es auf den Tisch, dort bleibt es. */
  function* serve({ table }, loaf) {
    const o = p.object.position;
    yield* me.turnTo(Math.atan2(-(table[0] - o.x), -(table[1] - o.z)), 0.5);
    sound?.call('crockery', { at: o, level: 0.2, far: 0.2 });
    yield* me.during(1.5, (q) => {
      me.rest();
      const { mesh } = loaf;
      if (mesh.parent === crate) object.attach(mesh);
      reach = smoothstep(0, 0.3, q) * smoothstep(1, 0.75, q);
      goal.set(table[0] + 0.1, laid, table[1] - 0.16);
      if (q < 0.72) {
        at = mesh;
        crate.updateWorldMatrix(true, false);
        hand.copy(loaf.home).applyMatrix4(crate.matrixWorld);
        const k = smoothstep(0.18, 0.68, q);
        mesh.position.lerpVectors(hand, goal, k);
        mesh.position.y += 0.25 * Math.sin(Math.PI * k);
        flat.setFromAxisAngle(pole.set(0, 1, 0), 0.5 + table[1]);
        crate.getWorldQuaternion(turn).multiply(loaf.rest);
        mesh.quaternion.slerpQuaternions(turn, flat, k);
      } else at = null;
    });
    reach = 0;
  }
  const back = () =>
    loaves.forEach((l) => {
      crate.add(l.mesh);
      l.mesh.position.copy(l.home);
      l.mesh.quaternion.copy(l.rest);
    });
  const pace = () => lerp(1.25, 2, atmosphere.air.rain ?? 0);
  function* day() {
    yield* me.during(first, () => me.rest());
    for (;;) {
      for (const [i, q] of path.entries()) {
        yield* me.walkTo(q, { pace: pace(), slow: false });
        for (const [k, s] of stops.entries()) if (s.after === i) (yield* me.walkTo(s.at, { pace: pace() }), yield* serve(s, loaves[loaves.length - 1 - k])); // prettier-ignore
      }
      yield* me.during(5, () => me.rest());
      yield* me.follow([...path].reverse(), pace());
      yield* me.walkTo(door, { pace: pace() });
      yield* me.during(every, () => me.rest());
      back();
    }
  }
  const run = day();
  return {
    object,
    update(dt, time) {
      Object.assign(me.clock, { dt, time });
      nod -= dt;
      run.next();
      p.head.rotation.x += 0.18 * clamp(nod) * Math.sin(time * 9);
      // Beide Arme halten den Korb, die rechte Hand reicht das Stück
      for (const s of [0, 1]) {
        const q = s ? 1 : -1;
        p.fromTrunk(hand.set(q * 0.225, 0.08, -0.44));
        if (s && reach > 0.01 && at) {
          inv.copy(p.object.matrixWorld).invert();
          hand.lerp(goal.copy(at.position).applyMatrix4(inv), reach);
        }
        p.arm(s, hand, pole.set(q, -0.8, 0.5));
      }
      limbs.flush();
      steam?.update(dt * 2.4);
    },
  };
}

/**
 * Der Bäcker aus dem Erdgeschoss bringt Baguettes: aus der Tür, an jeden Tisch eins, dann vorn aus dem Bild und mit dem leeren Korb zurück.
 *   door: [x, z] hinter der Tür, path: Weg [[x, z], …] bis aus dem Bild, stops: [{ at: [x, z], table: [x, z] }], every: Pause in der Backstube
 */
export function createBaker({ look, ...o }, kit) {
  const goods = Array.from({ length: 9 }, () => ({ mesh: baguette() })),
    hat = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.104, 0.085, 22).scale(1, 1, 1.12), new THREE.MeshStandardMaterial({ color: '#fbf9f2', roughness: 0.9 })); // prettier-ignore
  hat.position.set(0, 0.155, 0.012);
  hat.rotation.x = -0.1;
  const wear = { top: '#f3efe6', apron: '#f7f4ec', pants: '#5a6f8c', shoes: '#e9e4d8', hair: '#7a4a26', beard: true, bulk: 1.14, sleeve: 'short', skin: '#e2b494', ...look }; // prettier-ignore
  return createHost(o, kit, { goods, crate: basket(goods), laid: 0.76, hat, wear });
}

/** Im Winter kommt statt des Bäckers jemand mit einem Tablett voll Glühwein. Angaben wie bei `createBaker`. */
export function createMulledWine({ look, ...o }, kit) {
  const goods = createMugs(6).map(({ object }) => ({ mesh: object })),
    crate = tray(goods),
    steam = createSmoke(V(0, 0.23, 0), { color: '#e9ecf4', count: 10, wind: 0.12 }),
    wear = { coat: '#2d5a49', scarf: '#e0a53a', beanie: '#e0a53a', band: '#c98a24', gloves: '#3a2a26', pants: '#2c3140', shoes: '#3b2a20', hair: '#5a3220', sleeve: 'long', skin: '#e2b494', ...look }; // prettier-ignore
  steam.object.scale.setScalar(0.085);
  crate.add(steam.object);
  return createHost(o, kit, { goods, crate, laid: 0.735, wear, steam });
}

/**
 * Jemand geht mit dem Hund spazieren, bleibt stehen, schaut dem Tennis zu und geht weiter. Bei Regen geht der Schirm auf, sonst dient er als Stock.
 *   door: [x, z] hinter der Tür, path: Weg bis aus dem Bild, watch: Nummern der Wegpunkte mit Pause
 */
export function createDogWalker(
  { door, path, watch = [], first = 8, every = 6, look, dog, umbrella = '#a3322c' },
  { shared, place, sound, atmosphere },
) {
  // prettier-ignore
  const object = new THREE.Group(),
    LOOK = { coat: '#c08a4a', pants: '#2c2f3a', shoes: '#5a2f22', hair: '#d8d2c6', long: true, sleeve: 'long', skin: '#e6bfa2', ...look }, // prettier-ignore
    limbs = createLimbs([LOOK]),
    p = createPerson(LOOK, 0, limbs, peopleFabric(), 0.96),
    me = createActor(p, { floor: (x, z) => place.ground(x, z).y, turn: Math.PI / 2 }),
    pet = createLeashDog(shared, { coat: 'dackel', size: 0.62, side: -1, ahead: 1.05, leash: '#2f5f7a', ...dog }),
    shade = createUmbrellas(1, [umbrella]),
    owner = { x: door[0], z: door[1], yaw: 0, speed: 0 },
    hand = V(),
    pole = V(),
    lead = V(),
    size = V(),
    tilt = new THREE.Quaternion(),
    axis = V(1, 0, 0),
    m = new THREE.Matrix4();
  object.add(limbs.object, p.object, pet.object, shade.object);
  p.object.position.set(door[0], place.ground(...door).y, door[1]);
  let open = 0;
  const pace = () => lerp(0.95, 1.5, atmosphere.air.rain);
  function* stroll(points, stops) {
    for (const [i, q] of points.entries()) {
      const stay = stops.includes(i);
      yield* me.walkTo(q, { pace: pace(), slow: stay || i === points.length - 1 });
      if (!stay) continue;
      if (Math.random() < 0.6) sound?.call('bark', { at: p.object.position, level: 0.2, far: 0.2 });
      yield* me.during(atmosphere.air.rain > 0.3 ? 1.5 : 6, () => {
        const o = p.object.position,
          f = place.focus ?? { x: 0, z: 0 },
          g = Math.atan2(-(f.x - o.x), -(f.z - o.z)) - me.turn;
        me.rest();
        p.head.rotation.y = damp(p.head.rotation.y, clamp(Math.atan2(Math.sin(g), Math.cos(g)), -1.1, 1.1), 4, me.clock.dt); // prettier-ignore
      });
    }
  }
  function* day() {
    yield* me.during(first, () => me.rest());
    for (;;) {
      yield* stroll(path, watch);
      yield* me.during(every, () => me.rest());
      yield* stroll([...path.slice(0, -1).reverse(), door], []);
      yield* me.during(every, () => me.rest());
    }
  }
  const run = day();
  return {
    object,
    update(dt, time) {
      Object.assign(me.clock, { dt, time });
      const o = p.object.position,
        x = o.x,
        z = o.z;
      run.next();
      if (dt > 0) owner.speed = damp(owner.speed, Math.hypot(o.x - x, o.z - z) / dt, 8, dt);
      Object.assign(owner, { x: o.x, z: o.z, yaw: me.turn });
      open = damp(open, atmosphere.air.rain + atmosphere.air.snow * 0.9 > 0.12 ? 1 : 0, 3.2, dt);
      // Rechts der Schirm: zugeklappt als Stock, aufgespannt über dem Kopf
      p.hanging(1, 0, hand, 0);
      hand.x += 0.05;
      hand.z -= 0.12 + 0.1 * (1 - open) * Math.sin(me.phase * 6.283);
      hand.lerp(lead.set(0.2, 1.12, -0.24), open);
      p.arm(1, hand, pole.set(0.7, -0.7, 0.4));
      p.object.updateMatrix();
      tilt.setFromAxisAngle(axis, lerp(Math.PI - 0.25, -0.1, smoothstep(0, 0.7, open)));
      m.compose(hand, tilt, size.set(lerp(0.12, 1.05, smoothstep(0.45, 1, open)), lerp(0.85, 1, open), lerp(0.12, 1.05, smoothstep(0.45, 1, open)))); // prettier-ignore
      shade.set(0, m.premultiply(p.object.matrix));
      shade.flush();
      p.hanging(0, 0, lead, 0);
      lead.z -= 0.16;
      p.arm(0, lead, pole.set(-0.3, -0.5, 1));
      pet.follow(dt, time, owner, lead.applyMatrix4(p.object.matrix), (a, b) => place.ground(a, b).y);
      limbs.flush();
    },
  };
}

/** Tabakspfeife, Mundstück im Ursprung, der Kopf vorn bei -z. */
function pipe() {
  const g = new THREE.Group(),
    wood = new THREE.MeshStandardMaterial({ color: '#5a2c14', roughness: 0.3 }),
    black = new THREE.MeshStandardMaterial({ color: '#141210', roughness: 0.3 }),
    ember = new THREE.MeshStandardMaterial({ color: '#2a1208', emissive: '#ff5a18', emissiveIntensity: 0.6 });
  attach(g, new THREE.CylinderGeometry(0.0065, 0.008, 0.11, 8).rotateX(Math.PI / 2 - 0.35), black, 0, -0.018, -0.05);
  attach(g, new THREE.CylinderGeometry(0.024, 0.02, 0.055, 14), wood, 0, -0.018, -0.115);
  g.ember = attach(g, new THREE.CircleGeometry(0.019, 12).rotateX(-Math.PI / 2), ember, 0, 0.0105, -0.115);
  return g;
}

/**
 * Pfeifenraucher mit Zeitung in seinem Stuhl. Er zieht an der Pfeife, bläst Wölkchen und schaut dem Ball nach. Fängt es an zu regnen, kommt die Zeitung über den Kopf.
 *   at: [x, z] Platz des Stuhls, turn: Blickrichtung (0 = nach -z)
 */
export function createPipeSmoker({ at: [x, z], turn = 0, look, cushion = '#8a3a2a' }, { place, atmosphere }) {
  const object = new THREE.Group(),
    LOOK = { top: '#e9e2d0', vest: '#6a5236', pants: '#3a3f46', shoes: '#4a2a1a', hair: '#c9c4ba', beard: true, bulk: 1.12, sleeve: 'long', skin: '#deb090', ...look }, // prettier-ignore
    limbs = createLimbs([LOOK]),
    p = createPerson(LOOK, 0, limbs, peopleFabric()),
    b = new Batch(),
    paper = newspaper(),
    briar = pipe(),
    smoke = createSmoke(V(), { color: '#e8e4de', count: 9, wind: 0.5 }),
    hand = V(),
    pole = V(),
    foot = V(),
    mouth = V(),
    lap = V(),
    y = place.ground(x, z).y,
    s = Math.sin(turn),
    c = Math.cos(turn);
  bistroChair(b, 0, 0, 0, { metal: '#2f3a36', cushion });
  bistroTable(b, 0.75, -0.15, 0.62, { r: 0.28, flower: '#f2c230' });
  object.add(b.build({ plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }) }), p.object, limbs.object, paper, briar, smoke.object); // prettier-ignore
  object.position.set(x, y, z);
  object.rotation.y = turn;
  paper.scale.setScalar(1.15);
  smoke.object.scale.setScalar(0.17);
  let draw = 0,
    wait = 2,
    cover = 0,
    gaze = 0;
  return {
    object,
    update(dt, time) {
      if ((wait -= dt) <= 0) wait = 5.5;
      // Erst zieht er, die Glut leuchtet auf, dann nimmt er die Pfeife herunter
      draw = damp(draw, wait > 2.6 ? 1 : 0, 3.5, dt);
      cover = damp(cover, atmosphere.air.rain > 0.15 ? 1 : 0, 3, dt);
      const f = place.focus;
      let g = 0;
      if (f) {
        const dx = f.x - x,
          dz = f.z - z;
        g = clamp(Math.atan2(-(dx * c - dz * s), -(dx * s + dz * c)), -1.1, 1.1);
      }
      gaze = damp(gaze, g, 3.5, dt);
      p.trunk.position.set(0, 0.56 + 0.004 * Math.sin(time * 1.4), 0.07);
      p.trunk.rotation.set(0.12 - 0.12 * cover, 0, 0);
      p.head.rotation.set(-0.06 - 0.12 * cover, gaze, 0);
      p.ready();
      p.trunk.updateMatrix();
      p.head.updateMatrix();
      // Übergeschlagene Beine, der Fuß wippt
      p.leg(0, foot.set(-0.12, 0.088, -0.44), pole.set(-0.2, 1, -0.8), { turn: 0.2 });
      p.leg(1, foot.set(-0.16, 0.36 + 0.02 * Math.sin(time * 2.3), -0.62), pole.set(0.4, 1, -0.5), { toe: 0.3 });
      mouth.set(0.02, 0.005, -0.115).applyMatrix4(p.head.matrix).applyMatrix4(p.trunk.matrix);
      // Pfeife am Mund oder vor der Brust
      hand.set(0.24, 0.92, -0.34);
      briar.position.copy(hand).lerp(mouth, Math.max(draw, cover));
      briar.rotation.set(0, gaze * Math.max(draw, cover), 0);
      briar.ember.material.emissiveIntensity = 0.4 + 3 * draw * smoothstep(3.2, 5, wait);
      hand.set(briar.position.x - 0.12 * Math.sin(briar.rotation.y) + 0.01, briar.position.y - 0.04, briar.position.z - 0.12 * Math.cos(briar.rotation.y)); // prettier-ignore
      const over = lap.set(0, 1.5, -0.12);
      if (cover > 0.01) hand.lerp(foot.set(0.27, 1.45, -0.16), cover);
      p.arm(1, hand, pole.set(0.9, -0.7, 0.3));
      // Zeitung auf dem Schoß, bei Regen als Dach
      paper.position.set(-0.12, 0.72, -0.3).lerp(over, cover);
      paper.rotation.set(lerp(0.5, 0.06, cover), 0, lerp(0.15, 0, cover));
      paper.position.y += 0.012 * atmosphere.air.gust * Math.sin(time * 11);
      hand.set(-0.3, 0.72, -0.28).lerp(foot.set(-0.27, 1.45, -0.16), cover);
      p.arm(0, hand, pole.set(-0.9, -0.7, 0.3));
      smoke.object.position.set(briar.position.x, briar.position.y + 0.03, briar.position.z - 0.1);
      smoke.update(dt * 1.7);
      limbs.flush();
    },
  };
}
