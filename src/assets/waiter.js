import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import { V, softShadow } from './animal.js';
import { TABLE, createCafeGuests } from './cafe-guests.js';
import { createDrinks } from './drinks.js';
import { sometimes } from './helpers.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { Batch } from './street/batch.js';

/** Weißes Hemd, schwarze Weste, Fliege und lange Schürze. */
const LOOK = {
  top: '#f7f4ec',
  vest: '#1b1b20',
  front: { shirt: '#f7f4ec', bow: '#1b1b20' },
  pants: '#1e1e24',
  apron: '#f3efe4',
  shoes: '#141316',
  hair: '#2a1d14',
};
const SPEED = 1.35,
  STRIDE = 1.42,
  SERVE = 3,
  /** So viele Gläser passen auf das Tablett. */
  LOAD = 4;

/** Beistelltische mit weißer Decke, alle in einem Netz. */
function sideTables(tables) {
  const b = new Batch(),
    group = new THREE.Group();
  for (const [x, z] of tables) {
    b.add('m', new THREE.CylinderGeometry(0.31, 0.31, 0.025, 28), x, TABLE - 0.0125, z, '#fbf8f0');
    b.add('m', new THREE.CylinderGeometry(0.312, 0.335, 0.2, 28, 1, true), x, TABLE - 0.12, z, '#f5f0e4');
    b.add('m', new THREE.CylinderGeometry(0.022, 0.022, TABLE - 0.04, 10), x, TABLE / 2 - 0.02, z, '#a87445');
    b.add('m', new THREE.CylinderGeometry(0.17, 0.2, 0.03, 20), x, 0.015, z, '#a87445');
    const shade = softShadow(0.8, 0.8);
    shade.position.set(x, 0.004, z);
    group.add(shade);
  }
  group.add(
    b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }) }),
  );
  return group;
}

/**
 * Ein Ober, der Spielern und Gästen Getränke bringt: Er kommt mit dem Tablett, stellt volle Gläser hin, nimmt die leeren mit und geht wieder.
 * Bei jeder Runde sind die dran, deren Gläser am leersten sind.
 *   from: [x, z] außerhalb des Bilds, lane: x der Spur, auf der er geht, tables: [x, z] der Beistelltische für die Spieler
 *   cafe: [x, z] der Tische, an denen je zwei Gäste sitzen (`createCafeGuests`)
 *   every: Pause zwischen zwei Runden in Sekunden, first: Wartezeit bis zur ersten Runde
 */
export function createWaiter({ from, lane, tables, cafe = [], every = [25, 45], first = [2, 4] }, kit) {
  const { place, sound } = kit,
    object = new THREE.Group(),
    limbs = createLimbs([LOOK]),
    p = createPerson(LOOK, 0, limbs, peopleFabric()),
    clock = sometimes(every, first),
    guests = createCafeGuests({ tables: cafe, from: lane }, kit),
    /** Alle Plätze, an denen ein Glas steht: `x`, `z`, `stand` (wo der Ober dafür steht), `glass` und `level` (0 = leer, 1 = voll). */
    spots = [
      ...tables.map(([x, z]) => ({ x: x - 0.1, z, stand: { x: lane, z }, glass: null, level: 0, sip: 1 / 90 })),
      ...guests.spots,
    ],
    slots = Array.from({ length: Math.min(LOAD, spots.length) }, () => ({ glass: null })),
    spare = createDrinks(slots.length + tables.length),
    tray = new THREE.Group(),
    disc = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.19, 0],
          [0.205, 0.018],
          [0.21, 0.018],
          [0.195, -0.006],
          [0, -0.006],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        32,
      ),
      new THREE.MeshStandardMaterial({ color: '#d9dadd', metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide }),
    );
  disc.castShadow = true;
  tray.add(disc);
  object.add(limbs.object, p.object, tray, sideTables(tables), guests.object);
  /** Stellt ein Glas an einen Platz auf dem Tablett, gleichmäßig um die Mitte verteilt. */
  const load = (slot, i, glass) => {
    slot.glass = glass;
    if (!glass) return;
    const a = (i / slots.length) * Math.PI * 2;
    glass.object.position.set(Math.cos(a) * 0.105, 0.004, Math.sin(a) * 0.105);
    glass.object.rotation.set(0, 0, 0);
    tray.add(glass.object);
  };
  const setDown = (spot, glass) => {
    spot.glass = glass;
    glass.object.position.set(spot.x, TABLE, spot.z);
    object.add(glass.object);
  };

  let stops = [],
    step = -1,
    serve = 0,
    swapped = false,
    speed = 0,
    phase = 0,
    turn = 0,
    course = 0,
    reach = 0;
  const at = { x: from[0], z: from[1] };
  const show = (on) => {
    limbs.object.visible = p.object.visible = tray.visible = on;
  };
  const hand = V(),
    pole = V(),
    goal = V();

  /** Plant eine Runde: die leersten Gläser zuerst aussuchen, dann der Reihe nach abgehen, immer über seine Spur. */
  function plan() {
    const dry = spots
      .filter((s) => s.level < 0.6)
      .sort((a, b) => a.level - b.level)
      .slice(0, slots.length)
      .sort((a, b) => b.stand.z - a.stand.z || b.z - a.z);
    if (!dry.length) return false;
    stops = [];
    let last = { x: lane, z: from[1] };
    dry.forEach((spot, i) => {
      const { stand } = spot;
      if (stand !== last) {
        if (last.x !== lane) stops.push({ x: lane, z: last.z });
        if (stand.x !== lane) stops.push({ x: lane, z: stand.z });
      }
      stops.push({ ...stand, spot, slot: i });
      last = stand;
    });
    if (last.x !== lane) stops.push({ x: lane, z: last.z });
    stops.push({ x: from[0], z: from[1] });
    slots.forEach((slot, i) => {
      if (!slot.glass) load(slot, i, spare.pop());
      slot.glass.object.visible = i < dry.length;
      slot.glass.fill(1);
    });
    return true;
  }

  function advance(dt) {
    const s = stops[step];
    if (serve > 0) {
      // Trinkt der Gast gerade noch, wartet der Ober
      if (!swapped && s.spot.held && serve < SERVE * 0.62) return 0;
      serve -= dt;
      const t = 1 - serve / SERVE;
      reach = smoothstep(0.1, 0.45, t) * smoothstep(0.95, 0.6, t);
      if (t > 0.5 && !swapped) {
        swapped = true;
        sound?.call('clink', { at, level: 0.4 });
        const { spot } = s,
          slot = slots[s.slot],
          full = slot.glass;
        load(slot, s.slot, spot.glass);
        setDown(spot, full);
        spot.level = 1;
      }
      if (serve <= 0) step++;
      return 0;
    }
    const dx = s.x - at.x,
      dz = s.z - at.z,
      d = Math.hypot(dx, dz);
    if (d < (s.spot ? 0.06 : 0.12)) {
      if (s.spot) {
        serve = SERVE;
        swapped = false;
        return 0;
      }
      if (++step >= stops.length) {
        step = -1;
        clock.rest();
        show(false);
      }
      return speed;
    }
    at.x += (dx / d) * Math.min(d, speed * dt);
    at.z += (dz / d) * Math.min(d, speed * dt);
    course = Math.atan2(-dx, -dz);
    return Math.min(SPEED, 0.25 + d * 1.6);
  }

  show(false);
  return {
    object,
    spots,
    guests,
    get serving() {
      return serve > 0;
    },
    update(dt, time) {
      for (const s of spots) {
        // Die Gläser der Spieler werden langsam von selbst leer, die Gäste trinken
        if (s.sip && s.level > 0) s.level = Math.max(0.02, s.level - dt * s.sip);
        s.glass?.fill(s.level);
        s.hold = false;
      }
      for (let i = Math.max(0, step); step >= 0 && i < Math.min(stops.length, step + 3); i++)
        if (stops[i].spot) stops[i].spot.hold = !swapped || i > step;
      const now = stops[step];
      guests.update(dt, time, step >= 0 && now?.spot && Math.hypot(now.x - at.x, now.z - at.z) < 1.5 ? now : null, at);
      if (step < 0) {
        if (!clock.tick(dt)) return;
        if (!plan()) return clock.rest();
        step = 0;
        turn = course = 0;
        show(true);
      }
      speed = damp(speed, advance(dt), 6, dt);
      if (step < 0) return;
      const spot = stops[step]?.spot,
        face = serve > 0 ? Math.atan2(-(spot.x - at.x), -(spot.z - at.z)) : course,
        go = clamp(speed / SPEED);
      turn += Math.atan2(Math.sin(face - turn), Math.cos(face - turn)) * (1 - Math.exp(-6 * dt));
      phase += (speed * dt) / STRIDE;
      p.object.position.set(at.x, place.ground(at.x, at.z).y, at.z);
      p.object.rotation.y = turn;
      const swing = p.walk(phase, go);
      p.trunk.position.z = 0.06 * reach;
      if (reach > 0.01) {
        p.trunk.rotation.x -= 0.1 * reach;
        p.ready();
        for (const s of [0, 1]) p.leg(s, hand.set((s ? 1 : -1) * 0.095, 0.088, s ? 0.02 : -0.03), pole.set(0, 0, -1));
      }
      p.head.rotation.set(0.05 + 0.3 * reach, 0.12 * Math.sin(time * 0.5) * go, 0);
      // Links hält er das Tablett auf der flachen Hand, rechts stellt er das Glas ab
      const y = p.trunk.position.y,
        sway = 0.008 * Math.sin(phase * Math.PI * 4) * go;
      hand.set(-0.27, y + 0.36 + sway, -0.32 + 0.1 * reach);
      p.arm(0, hand, pole.set(-0.8, -1, 0.3));
      tray.position
        .copy(hand)
        .add(goal.set(0, 0.05, -0.02))
        .applyMatrix4(p.object.matrix);
      tray.rotation.y = turn;
      p.hanging(1, swing[1], hand, go);
      const away = spot ? Math.hypot(spot.x - at.x, spot.z - at.z) : 0.6;
      hand.lerp(goal.set(0.04, TABLE + 0.13, -away), reach);
      p.arm(1, hand, pole.set(lerp(0.12, 0.8, reach), lerp(0, -0.4, reach), 1));
      limbs.flush();
    },
  };
}
