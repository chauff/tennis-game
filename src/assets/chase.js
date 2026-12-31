import { clamp, damp } from '../core/noise.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Lässt eine Person ihrem Platz in einer Gruppe hinterhergehen: Sie holt auf, wird langsamer, bleibt stehen und dreht sich dann zu `look`.
 * `p` braucht x, z, y, v, yaw, phase (x = null: stellt sich gleich hin) und bekommt `go` (0 steht, 1 geht) und `d` (Weg in diesem Bild).
 *   to: { x, z, yaw } Platz und Richtung der Gruppe, pace: Tempo der Gruppe, top: schneller läuft sie nie, look: [x, z] wohin sie im Stehen schaut
 *   stride: Meter je Doppelschritt, turn: wie schnell sie sich dreht, floor(x, z): Höhe des Bodens oder null
 */
export function chase(p, to, dt, { pace = 0, top = 1.7, look = null, stride = 1.36, turn = 3.6, floor }) {
  if (p.x === null) [p.x, p.z, p.yaw, p.y] = [to.x, to.z, to.yaw, floor(to.x, to.z) ?? 0];
  const dx = to.x - p.x,
    dz = to.z - p.z,
    d = Math.hypot(dx, dz);
  p.v = damp(p.v, d < 0.05 ? 0 : Math.min(top, pace * 0.9 + d * 1.7), 6, dt);
  const s = Math.min(d, p.v * dt);
  if (d > 1e-3) {
    p.x += (dx / d) * s;
    p.z += (dz / d) * s;
  }
  p.go = damp(p.go ?? 1, clamp((s / Math.max(dt, 1e-3) - 0.12) / 0.5), 8, dt);
  p.still = !!look && p.go < 0.4;
  const goal = p.still ? Math.atan2(p.x - look[0], p.z - look[1]) : p.go > 0.3 && d > 0.02 ? Math.atan2(-dx, -dz) : p.yaw; // prettier-ignore
  p.yaw += wrap(goal - p.yaw) * (1 - Math.exp(-turn * dt));
  p.phase += s / (stride * p.object.scale.y);
  p.y = damp(p.y, floor(p.x, p.z) ?? p.y, 12, dt);
}

/** Kopfdrehung einer Person zum Punkt [x, z], höchstens `max` Bogenmaß. */
export const glance = (p, [x, z], max = 1) => clamp(wrap(Math.atan2(p.x - x, p.z - z) - p.yaw), -max, max);
