import { clamp } from '../core/noise.js';

/** Ist der Balken voll, fällt er in dieser Zeit wieder auf null (Sekunden). */
const FALL = 0.62,
  /** Ab hier gilt er als voll: Der Aufschlag ist perfekt. */
  FULL = 0.94;

/** Stand des Balkens beim Aufschlag (0..1), `t` Sekunden nach dem ersten Klick. Voll ist er nach `full` Sekunden, dann ist der Ball ganz oben. */
export const servePower = (t, full) => clamp(t < full ? t / full : 1 - (t - full) / FALL);

/** Wie gut der Aufschlag bei diesem Stand wird: 1 = perfekt, das heißt schnell und genau. */
export const serveQuality = (power) => clamp(power / FULL) ** 2;
