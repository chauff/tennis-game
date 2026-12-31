import { clamp } from '../core/noise.js';

/**
 * Kraft im Ballwechsel, 0 (erschöpft) bis 1 (frisch). Laufen, Schlagen und die Dauer kosten Kraft. Nach dem Punkt kommt sie schnell zurück,
 * im Stehen während des Ballwechsels nur ganz langsam. Erst unter `FRESH` wird man langsamer, ganz leer läuft man noch mit `SLOWEST`.
 */
const COST = { metre: 0.0085, shot: 0.022, second: 0.004 },
  REST = { rally: 0.012, point: 0.17 },
  FRESH = 0.7,
  SLOWEST = 0.66,
  STILL = 0.6;

export class Stamina {
  constructor() {
    this.level = 1;
  }

  /** Tempo der Beine, verglichen mit ausgeruht. */
  get pace() {
    return SLOWEST + (1 - SLOWEST) * clamp(this.level / FRESH);
  }

  /** Wie schwer man atmet (0..1). */
  get puff() {
    return clamp(1 - this.level / FRESH);
  }

  /** `speed`: Meter pro Sekunde, `playing`: Der Ball ist im Spiel. */
  update(dt, speed, playing) {
    const spent = playing ? COST.second + speed * COST.metre : 0,
      back = playing ? (speed < STILL ? REST.rally : 0) : REST.point;
    this.level = clamp(this.level + (back - spent) * dt);
  }

  shot() {
    this.level = clamp(this.level - COST.shot);
  }
}
