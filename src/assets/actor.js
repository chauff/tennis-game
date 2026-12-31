import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import { V } from './animal.js';
import { standing } from './people.js';

/** Weg in Metern, den ein Doppelschritt schafft. */
const STRIDE = 1.42;

/**
 * Regie für eine Person aus `createPerson`: Bausteine für kleine Szenen, die man als Generator schreibt.
 * Jeder Schritt läuft mit `yield*`, je Bild geht es ein `yield` weiter. Vorher `clock.dt` und `clock.time` setzen.
 *   floor(x, z): Höhe des Bodens, turn: Blickrichtung am Anfang (0 = nach -z)
 */
export function createActor(p, { floor, turn = 0 }) {
  const hands = [V(), V()],
    pole = V(),
    foot = V();
  const me = {
    p,
    hands,
    turn,
    /** Schrittphase und wie sehr die Person gerade geht (0..1). */
    phase: 0,
    go: 0,
    clock: { dt: 0, time: 0 },

    face(goal, rate) {
      const d = goal - me.turn;
      me.turn += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-rate * me.clock.dt));
    },
    stand(x, y, z) {
      p.object.position.set(x, y, z);
      p.object.rotation.set(0, me.turn, 0);
    },
    /** Arme beim Gehen, `out` 0..1: zum Balancieren zur Seite. */
    swing(legs, out = 0) {
      for (const s of [0, 1]) {
        const q = s ? 1 : -1;
        p.hanging(s, legs[s], hands[s], me.go);
        hands[s].x += q * 0.24 * out;
        hands[s].y += 0.26 * out;
        p.arm(s, hands[s], pole.set(q * (0.15 + 0.5 * out), -0.4 * out, 1));
      }
    },
    /** Steht ruhig und schaut nach vorn. */
    rest() {
      me.go = damp(me.go, 0, 9, me.clock.dt);
      p.object.rotation.y = me.turn;
      me.swing(p.walk(me.phase, me.go));
    },

    /** `seconds` lang jedes Bild `make(q, t)` mit q von 0 bis 1. */
    *during(seconds, make) {
      for (let t = 0; t < seconds;) {
        t += me.clock.dt;
        make(clamp(t / seconds), t);
        yield;
      }
    },
    /** Geht zum Punkt [x, z]. `slow`: bremst vor dem Ziel, sonst geht es gleich weiter zum nächsten. */
    *walkTo([x, z], { pace = 1.4, slow = true } = {}) {
      const at = p.object.position;
      me.v ??= 0.3;
      for (;;) {
        const dx = x - at.x,
          dz = z - at.z,
          d = Math.hypot(dx, dz);
        if (d < (slow ? 0.04 : 0.12)) break;
        me.v = damp(me.v, slow ? Math.min(pace, 0.5 + d * 2.4) : pace, 5, me.clock.dt);
        me.go = damp(me.go, 1, 7, me.clock.dt);
        const s = Math.min(d, me.v * me.clock.dt);
        me.face(Math.atan2(-dx, -dz), 7);
        me.phase = (me.phase + s / STRIDE) % 1;
        const nx = at.x + (dx / d) * s,
          nz = at.z + (dz / d) * s;
        me.stand(nx, damp(at.y, floor(nx, nz), 14, me.clock.dt), nz);
        p.head.rotation.set(0.05, 0, 0);
        me.swing(p.walk(me.phase, me.go));
        yield;
      }
      if (slow) me.v = 0.3;
    },
    /** Geht alle Punkte nacheinander ab. */
    *follow(points, pace) {
      for (const [i, q] of points.entries()) yield* me.walkTo(q, { pace, slow: i === points.length - 1 });
    },
    /** Dreht sich am Platz. */
    *turnTo(goal, seconds = 0.7) {
      yield* me.during(seconds, () => {
        me.face(goal, 6);
        me.phase += me.clock.dt * 0.9;
        p.object.rotation.y = me.turn;
        me.swing(p.walk(me.phase % 1, 0.35));
      });
      me.go = 0.35;
    },
    /** Setzt die Person hin: `k` 0 = steht, 1 = sitzt in Höhe `seat`. Arme und Kopf stellt danach, wer es aufruft. */
    sit(k, seat = 0.48, lean = 0) {
      const { body } = p;
      p.trunk.position.set(0, lerp(standing(body), seat + 0.1, k), 0.04 * k);
      p.trunk.rotation.set(-0.7 * Math.sin(k * Math.PI) - lean * k, 0, 0);
      p.ready();
      for (const s of [0, 1]) {
        const q = s ? 1 : -1;
        p.leg(s, foot.set(q * 0.12, 0.088, lerp(0, s ? -0.46 : -0.4, k)), pole.set(q * 0.12, k, lerp(-1, -0.6, k)));
      }
    },
    /** Verbeugung, `q` 0..1. */
    bow(q) {
      const k = smoothstep(0, 0.4, q) * smoothstep(1, 0.6, q);
      me.go = damp(me.go, 0, 9, me.clock.dt);
      p.walk(me.phase, me.go);
      p.trunk.position.z = 0.07 * k;
      p.trunk.rotation.set(-0.75 * k, 0, 0);
      p.head.rotation.set(-0.3 * k, 0, 0);
      p.ready();
      p.trunk.position.z = 0;
      for (const s of [0, 1]) {
        p.leg(s, foot.set((s ? 1 : -1) * 0.1, 0.088, 0), pole.set(0, 0, -1));
        p.arm(s, p.hanging(s, 0, hands[s], 0), pole.set((s ? 1 : -1) * 0.2, 0, 1));
      }
    },
  };
  return me;
}
