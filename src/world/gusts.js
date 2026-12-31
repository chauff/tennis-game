import { clamp } from '../core/noise.js';

/** Böen: Stärke des Winds zur Zeit `t` (0 = Pause, 1 = kräftig). Ball, Drachen und Fahnen fragen alle hier, darum zieht es überall zugleich. Der Wind weht nach +x. */
export const gustAt = (t) =>
  clamp(0.5 + 0.34 * Math.sin(t * 0.83) + 0.24 * Math.sin(t * 0.37 + 1.3) + 0.1 * Math.sin(t * 2.1));
