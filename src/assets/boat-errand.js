import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import { createActor } from './actor.js';
import { V } from './animal.js';
import { between } from './helpers.js';
import { STROKE, createOars, onOar, row, seat, setOars } from './rowing.js';
import { createRowboat } from './rowboat.js';

const WALK = 1.42, // Meter je Doppelschritt
  AHEAD = Math.PI, // der Ruderer schaut zum Heck
  /** Ruhelage der Ruder: `reach` */
  REST = 0.5;

/**
 * Jemand geht ans Telefon, das draußen auf dem See klingelt (`createPhoneBoat`): zum Boot laufen, hinrudern, abnehmen, reden, zurückrudern.
 *   mooring: [x, z] dort liegt das Boot mit dem Bug nach -z, das Ufer liegt auf seiner rechten Seite, shore: [x, z] dort steigt man ein, home: [x, z, Blickrichtung]
 *   loop: Punkte [x, z] des Rückwegs, sie schließen an die Telefonzelle an und enden beim Liegeplatz. Gefahren wird immer gegen den Uhrzeigersinn.
 * `p`: Person aus `createPerson`, `lay(k)`: legt ihre Sachen ab (0 = in der Hand, 1 = am Boden) und liefert, wo die Hände dabei sind
 * `run()` startet den Weg und liefert einen Generator, der einmal je Bild weiterläuft. `idle(dt, time)` bewegt das leere Boot.
 */
export function createBoatErrand(
  { mooring, shore, home, loop, speed = 1.85, hull = '#2f5f86' },
  { p, lay, sitting },
  { shared, place, sound, atmosphere },
) {
  const boat = createRowboat(shared, hull, { oars: false }),
    oars = createOars(boat, new THREE.MeshStandardMaterial({ color: '#c79a62', roughness: 0.7 })),
    pole = V(),
    a = V(),
    b = V(),
    calm = 0.5 + atmosphere.wind,
    spot = V(mooring[0], 0, mooring[1]),
    me = createActor(p, { floor: (x, z) => Math.max(place.ground(x, z).y, place.waterY - 0.12), turn: home[2] }),
    { clock, hands, during, face, stand } = me;
  let yaw = 0;
  setOars(oars, REST, 1, 1);

  function float(time) {
    boat.position.set(spot.x, place.waterY + 0.18 + Math.sin(time * 1.2) * 0.02 * calm, spot.z);
    boat.rotation.set(
      Math.sin(time * 1.2 + 1.2) * 0.012 * calm,
      yaw,
      Math.sin(time * 1.1) * 0.024 * calm + boat.userData.tip,
    );
    boat.updateMatrix();
  }
  boat.userData.tip = 0;

  /** Großer Schritt von einem wackligen Boden zum nächsten, `from` und `to` liefern den Punkt in der Welt. */
  function* step(from, to, look, seconds = 1.5) {
    from(a);
    to(b);
    const way = Math.atan2(a.x - b.x, a.z - b.z),
      far = a.distanceTo(b),
      start = me.phase;
    yield* during(seconds, (q) => {
      const k = smoothstep(0, 1, q);
      from(a);
      to(b);
      a.lerp(b, k);
      a.y += 0.16 * Math.sin(q * Math.PI);
      const go = (me.go = smoothstep(0, 0.2, q) * smoothstep(1, 0.8, q));
      face(q < 0.6 ? way : look(), 7);
      me.phase = (start + (k * Math.max(far, 1.1)) / WALK) % 1;
      stand(a.x, a.y, a.z);
      p.head.rotation.set(0.35 * go, 0, 0);
      me.swing(p.walk(me.phase, go), go);
    });
  }

  const inBoat = (out) => out.set(0, -0.115, 0.02).applyMatrix4(boat.matrix),
    onShore = (out) => out.set(shore[0], place.ground(...shore).y, shore[1]),
    toStern = () => boat.rotation.y + AHEAD,
    /** Hinsetzen und die Ruder greifen (`q` 0..1), rückwärts: aufstehen. */
    settle = (q) => {
      const up = 1 - smoothstep(0, 0.55, q),
        grab = smoothstep(0.45, 0.7, q);
      setOars(oars, REST, 1, 1 - smoothstep(0.65, 1, q));
      sitting(1 - up);
      seat(p, boat, 0.02, AHEAD, 0.25 * Math.sin(clamp(q / 0.55) * Math.PI) + 0.08 * (1 - up), up);
      me.turn = toStern();
      p.head.rotation.set(0.1, 0, 0);
      for (const s of [0, 1]) {
        p.hanging(s, 0, hands[s], 0).lerp(onOar(oars, s, a), grab);
        p.arm(s, hands[s], pole.set((s ? 1 : -1) * 0.5, -0.7, 0.4));
      }
    };

  /** Rudert auf der Kurve von u0 nach u1. */
  function* sail(curve, u0, u1) {
    const length = curve.getLength(),
      ahead = V();
    let u = u0,
      v = 0,
      beat = 0.75,
      strokes = 0;
    while (u1 - u > 0.02 / length) {
      const left = (u1 - u) * length,
        // Kurz vor dem Ziel hebt er die Ruder und lässt das Boot gleiten
        glide = smoothstep(2.6, 1.4, left);
      if (left > 2) {
        const was = beat;
        beat = (beat + clock.dt / STROKE) % 1;
        if (was > beat && strokes++ % 2 === 0) sound?.call('oars', { at: boat.position, level: 0.2 });
      }
      const pull = 0.8 + 0.45 * Math.exp(-((beat - 0.4) ** 2) * 14);
      v = damp(v, Math.min(speed * pull, 0.12 + 0.55 * left), 1.6, clock.dt);
      u = Math.min(u1, u + (v * clock.dt) / length);
      curve.getPointAt(u % 1, spot);
      curve.getTangentAt(u % 1, ahead);
      yaw = Math.atan2(-ahead.x, -ahead.z);
      float(clock.time);
      row(p, boat, oars, beat);
      sitting(1);
      me.turn = toStern();
      // Ab und zu ein Blick über die Schulter
      const look = Math.max(0, Math.sin(clock.time * 0.9)) ** 3;
      p.head.rotation.set(0.05, -1.1 * look * (1 - glide), 0);
      if (glide > 0) {
        const reach = lerp(0, REST, glide);
        setOars(oars, reach, glide);
        for (const s of [0, 1]) p.arm(s, onOar(oars, s, hands[s]), pole.set((s ? 1 : -1) * 0.5, -0.7, 0.4));
      }
      yield;
    }
  }

  /** Plauderei am Hörer. `up` 0..1: Hörer am Ohr. */
  function chat(up, phone) {
    const t = clock.time * 0.9;
    inBox(a);
    face(phone.raft.rotation.y, 6);
    stand(a.x, a.y, a.z);
    const swing = p.walk(0, 0);
    p.trunk.rotation.set(0, 0.25 * Math.sin(t * 0.37) * up, 0.02 * Math.sin(t * 0.6));
    p.head.rotation.set(0.06 * Math.sin(t * 1.9) * up, 0.3 * Math.sin(t * 0.53) * up, 0.12 * up);
    p.ready();
    // Links wird gestikuliert, rechts ist der Hörer
    hands[0].set(-0.2, 1.12 + 0.09 * Math.sin(t * 2.7) * Math.sin(t * 0.8), -0.24 - 0.05 * Math.sin(t * 2.1));
    p.arm(0, p.hanging(0, swing[0], b, 0).lerp(hands[0], up), pole.set(-0.5, -1, 0.3));
    p.arm(1, p.hanging(1, swing[1], b, 0).lerp(hands[1].set(0.15, 1.62, -0.05), up), pole.set(0.6, -0.7, -0.3));
  }
  const inBox = (out) => out.set(0, 0.13, -0.04).applyMatrix4(place.phone.raft.matrix);

  function* run(ear) {
    const { phone } = place,
      { raft } = phone,
      floor = place.ground(home[0], home[1]).y;
    phone.answer = true;
    // Er stutzt, lauscht und schaut zum Telefon
    const toPhone = () => Math.atan2(home[0] - raft.position.x, home[1] - raft.position.z);
    yield* during(1.6, (q) => {
      face(toPhone() * 0.4 + me.turn * 0.6, 2);
      stand(home[0], floor, home[1]);
      p.walk(0, 0);
      const d = toPhone() - me.turn;
      p.head.rotation.set(0, clamp(Math.atan2(Math.sin(d), Math.cos(d)), -1, 1) * smoothstep(0, 0.4, q), 0);
      lay(0);
    });
    yield* bend(0, 1, floor);
    yield* me.walkTo(shore, { pace: 1.9 });
    float(clock.time);
    yield* step(onShore, inBoat, toStern);
    yield* during(1.6, settle);
    // Hin und zurück ist eine Runde, die Zelle liegt an ihrem Scheitel
    const { x, z } = raft.position,
      out = [mooring, [mooring[0] - 0.4, mooring[1] - 2.6], [mooring[0] - 3.6, z + 1.9], [lerp(mooring[0], x, 0.55), z + 1.5], [x + 3, z + 1.9], [x, z + 1.9]], // prettier-ignore
      curve = new THREE.CatmullRomCurve3(
        [...out, [x - 3, z + 1.9], ...loop].map(([q, w]) => V(q, 0, w)),
        true,
      );
    curve.arcLengthDivisions = 500;
    const n = out.length + 1 + loop.length,
      l = curve.getLengths(),
      stop = l[Math.round((500 * (out.length - 1)) / n)] / l.at(-1);
    yield* sail(curve, 0, stop);
    yield* during(1.4, (q) => settle(1 - q));
    // Tür auf, über den Schlauch hinein, umdrehen
    yield* during(0.8, (q) => {
      const k = smoothstep(0, 0.4, q);
      phone.door(smoothstep(0.35, 1, q));
      inBoat(a);
      face(raft.rotation.y + Math.PI, 7);
      stand(a.x, a.y, a.z);
      p.walk(0, 0);
      p.head.rotation.set(0, 0, 0);
      p.arm(0, p.hanging(0, 0, hands[0], 0), pole.set(-0.15, 0, 1));
      p.arm(1, p.hanging(1, 0, hands[1], 0).lerp(b.set(0.25, 1.15, -0.6), k * smoothstep(1, 0.7, q)), pole.set(0.5, -0.8, 0.4)); // prettier-ignore
    });
    sound?.call('creak', { at: raft.position, level: 0.2 });
    yield* step(inBoat, inBox, () => raft.rotation.y + Math.PI, 1.9);
    yield* during(1.0, (q) => {
      phone.door(1 - smoothstep(0, 1, q));
      chat(0, phone);
      // Er greift nach hinten zum Hörer
      p.arm(1, p.hanging(1, 0, hands[1], 0).lerp(b.set(0.13, 1.35, 0.1), smoothstep(0.3, 1, q)), pole.set(0.9, -0.3, 0)); // prettier-ignore
    });
    phone.lift(true);
    ear.visible = true;
    let next = 0.6;
    yield* during(between([11, 15]), (q, t) => {
      chat(smoothstep(0, 0.05, q) * smoothstep(1, 0.96, q), phone);
      if (t > next && q < 0.85) {
        sound?.call('mumble', { at: raft.position, level: 0.3 });
        next = t + between([2.6, 4.2]);
      }
    });
    ear.visible = false;
    phone.lift(false);
    yield* during(0.7, (q) => {
      phone.door(smoothstep(0, 1, q));
      chat(0, phone);
      p.arm(1, p.hanging(1, 0, hands[1], 0).lerp(b.set(0.2, 1.15, -0.5), Math.sin(q * Math.PI)), pole.set(0.6, -0.7, 0.3)); // prettier-ignore
    });
    yield* step(inBox, inBoat, toStern, 1.9);
    sound?.call('creak', { at: raft.position, level: 0.2 });
    yield* during(1.6, (q) => {
      phone.door(1 - smoothstep(0, 0.6, q));
      settle(q);
    });
    phone.done();
    yield* sail(curve, stop, 1);
    spot.set(mooring[0], 0, mooring[1]);
    yield* during(1.4, (q) => settle(1 - q));
    yield* step(inBoat, onShore, () => -Math.PI / 2);
    yield* me.walkTo(home, { pace: 1.5 });
    yield* bend(1, 0, floor);
  }

  /** Bückt sich und legt etwas ab (0 nach 1) oder hebt es auf (1 nach 0). */
  function* bend(from, to, floor) {
    yield* during(2, (q) => {
      const down = smoothstep(0, 0.45, q) * smoothstep(1, 0.6, q),
        k = to > from ? smoothstep(0.02, 0.5, q) : smoothstep(0.5, 0.98, q);
      me.go = damp(me.go, 0, 9, clock.dt);
      face(home[2], 5);
      stand(home[0], floor, home[1]);
      p.walk(me.phase, me.go);
      p.trunk.position.y -= 0.3 * down;
      p.trunk.position.z = 0.12 * down;
      p.trunk.rotation.set(-1.15 * down, 0, 0);
      p.head.rotation.set(0.35 * down, 0, 0);
      p.ready();
      for (const s of [0, 1]) p.leg(s, a.set((s ? 1 : -1) * 0.13, 0.088, 0), pole.set((s ? 1 : -1) * 0.25, 0, -1));
      p.object.updateMatrix();
      const grip = lay(lerp(from, to, k)),
        hold = to > from ? smoothstep(0.7, 0.5, q) : smoothstep(0.3, 0.5, q);
      for (const s of [0, 1])
        p.arm(s, p.hanging(s, 0, hands[s], 0).lerp(grip[s], hold), pole.set((s ? 1 : -1) * 0.7, -0.4, 0.5));
    });
  }

  return {
    object: boat,
    run,
    /** Vor jedem Bild: hält die Zeit fest und lässt das Boot schaukeln, auch wenn keiner darin sitzt. */
    tick(dt, time) {
      clock.dt = dt;
      clock.time = time;
      float(time);
    },
  };
}
