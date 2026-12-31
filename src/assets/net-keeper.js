import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import { V } from './animal.js';

const FLAT = Math.PI / 2,
  WALK = 1.42, // Meter je Doppelschritt
  AWAY = 0.44, // so weit steht die Person hinter der Stange
  GRIP = 0.27,
  LIFT = 1.25;

/**
 * Ein Netz, das umfällt, wenn der Ball hineinfliegt (`createGridNet`), und einer der Passanten, der es wieder aufstellt.
 * Braucht `place.net` (`tilt`, `rail`) und `place.helpers` (siehe passers-by.js). Solange es liegt, wartet das Spiel (`place.hold`).
 *   x: so weit außen fasst die Person an, side: so weit außen geht sie um das liegende Netz herum
 */
export function createNetKeeper({ x = 2.5, side = 4.3 } = {}, { place, sound }) {
  const net = place.net,
    hand = V(),
    pole = V(),
    foot = V(),
    inverse = new THREE.Matrix4();
  let angle = 0,
    speed = 0,
    way = 1,
    state = 'up',
    who = null,
    t = 0,
    route = [],
    landed = 0;

  /** Geht oder rennt zum Punkt. Liefert true, wenn er erreicht ist. */
  function walk(p, [tx, tz], pace, dt) {
    const dx = tx - p.x,
      dz = tz - p.z,
      d = Math.hypot(dx, dz),
      run = clamp((pace - 1.7) / 1.6);
    p.v2 = damp(p.v2 ?? 1, Math.min(pace, 0.7 + d * 3), 6, dt);
    const s = Math.min(d, p.v2 * dt);
    if (d > 1e-4) {
      p.x += (dx / d) * s;
      p.z += (dz / d) * s;
      turn(p, Math.atan2(-dx, -dz), 9, dt);
    }
    p.go = damp(p.go, 1, 8, dt);
    p.phase = (p.phase + s / (WALK * (1 + 0.7 * run))) % 1;
    stand(p, dt);
    const swing = p.walk(p.phase, p.go, run);
    p.head.rotation.set(0.05, 0, 0);
    for (const h of [0, 1])
      p.arm(h, p.hanging(h, swing[h], hand, p.go, run), pole.set((h ? 1 : -1) * 0.15, -0.3 * run, 1));
    return d < 0.06;
  }
  const turn = (p, goal, rate, dt) => {
      const d = goal - p.turn;
      p.turn += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-rate * dt));
    },
    stand = (p, dt) => {
      const y = place.ground(p.x, p.z).y;
      p.object.position.set(p.x, damp(p.object.position.y, y, 14, dt), p.z);
      p.object.rotation.y = p.turn;
    };

  /** Gebückt (`k` 0..1), beide Hände an der Stange (`hold` 0..1). `step` lässt die Füße beim Aufrichten mitgehen. */
  function stoop(p, k, hold, step, dt) {
    turn(p, way > 0 ? 0 : Math.PI, 10, dt);
    stand(p, dt);
    p.walk(0, 0);
    p.trunk.position.y -= 0.27 * k;
    p.trunk.position.z = 0.1 * k;
    p.trunk.rotation.set(-1.02 * k - 0.1 * hold * (1 - k), 0, 0);
    p.head.rotation.set(0.5 * k, 0, 0);
    p.ready();
    for (const h of [0, 1]) {
      const a = step * 6.283 + h * Math.PI,
        go = Math.sin(clamp(step) * Math.PI);
      foot.set((h ? 1 : -1) * 0.12, 0.088 + 0.07 * Math.max(0, Math.sin(a)) * go, -0.14 * Math.cos(a) * go);
      p.leg(h, foot, pole.set((h ? 1 : -1) * 0.25, 0, -1));
    }
    const [y, z] = net.rail(angle);
    p.object.updateMatrix();
    inverse.copy(p.object.matrix).invert();
    for (const h of [0, 1]) {
      const at = p.hanging(h, 0, hand, 0),
        rail = foot.set(p.x + (h ? 1 : -1) * way * GRIP, y, way * z).applyMatrix4(inverse);
      p.arm(h, at.lerp(rail, hold), pole.set((h ? 1 : -1) * 0.8, 0.1, 0.6));
    }
  }

  const JOBS = {
    /** Hinlaufen, um das liegende Netz herum. */
    come(p, dt) {
      if (!walk(p, route[0], 3.1, dt)) return;
      if (route.length > 1) route.shift();
      else if (landed > 0.5) next('bend');
      else p.go = 0;
    },
    bend(p, dt) {
      p.go = damp(p.go, 0, 9, dt);
      const k = smoothstep(0, 0.5, t);
      stoop(p, k, smoothstep(0.2, 0.55, t), 0, dt);
      if (t > 0.6) next('lift');
    },
    lift(p, dt) {
      const q = clamp(t / LIFT),
        k = q * q * (3 - 2 * q);
      angle = FLAT * (1 - k);
      net.tilt(angle, way);
      p.z = way * (net.rail(angle)[1] + AWAY);
      stoop(p, 1 - smoothstep(0, 0.6, k), 1, q * 1.5, dt);
      if (q < 1) return;
      net.fallen = 0;
      sound?.play('grid', 0.25);
      next('check');
    },
    /** Kurz rütteln, ob es steht. */
    check(p, dt) {
      const shake = 0.035 * Math.sin(t * 24) * smoothstep(0.55, 0.1, t);
      angle = Math.max(0, shake);
      net.tilt(angle, way);
      stoop(p, 0, smoothstep(0.75, 0.5, t), 0, dt);
      if (t < 0.75) return;
      net.tilt((angle = 0), way);
      route = [
        [Math.sign(p.x) * side, way * 1.4],
        [Math.sign(p.x) * side, way * 3],
      ];
      next('leave');
    },
    leave(p, dt) {
      if (Math.abs(p.x) > 3.7 && state !== 'up') state = 'up';
      if (!walk(p, route[0], 2.2, dt)) return;
      route.shift();
      if (route.length) return;
      p.job = null;
      p.rest = 0;
      p.next = 12;
      who = null;
    },
  };
  let job = 'come';
  const next = (name) => {
    job = name;
    t = 0;
  };

  /** Wer am nächsten ist und gerade nichts anderes tut. */
  function call() {
    let best = null,
      least = 34;
    for (const p of place.helpers ?? []) {
      const d = Math.abs(p.z - way * 1.7) + (p.z < -24 ? 12 : 0);
      if (p.job || d > least) continue;
      least = d;
      best = p;
    }
    return best;
  }

  net.struck = (bx, by, dir) => {
    if (state !== 'up' || who) return;
    way = dir;
    who = call();
    if (!who) return;
    state = 'down';
    net.fallen = way;
    speed = 1.1 + 0.6 * by;
    landed = 0;
    const s = Math.sign(who.x);
    route = [
      [s * side, way * 1.75],
      [s * x, way * (net.rail(FLAT)[1] + AWAY)],
    ];
    who.v2 = who.v * who.go;
    job = 'come';
    t = -0.35;
    who.job = (p, dt) => {
      t += dt;
      // Ein kurzer Schreckmoment
      if (t < 0 && job === 'come') return (stand(p, dt), p.walk(p.phase, (p.go = damp(p.go, 0, 8, dt))), hang(p));
      JOBS[job](p, dt);
    };
  };
  const hang = (p) => {
    for (const h of [0, 1]) p.arm(h, p.hanging(h, 0, hand, 0), pole.set(h ? 0.15 : -0.15, 0, 1));
  };
  place.hold = () => state !== 'up';

  return {
    object: new THREE.Group(),
    update(dt) {
      if (state !== 'down' || job === 'lift' || job === 'check') return;
      if (landed) landed += dt;
      if (angle >= FLAT && Math.abs(speed) < 0.05) return;
      speed += 13 * Math.sin(angle + 0.03) * dt;
      angle += speed * dt;
      if (angle > FLAT) {
        angle = FLAT;
        sound?.play('grid', clamp(speed / 5, 0.1, 1));
        landed ||= 0.001;
        speed = speed > 0.9 ? -speed * 0.2 : 0;
      }
      net.tilt(angle, way);
    },
  };
}
