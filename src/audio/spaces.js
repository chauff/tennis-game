import { rng } from '../core/noise.js';

/**
 * Wie ein Ort die Geräusche zurückwirft. `seconds`: Nachhall, `level`: wie laut er ist, `thick`: Anteil dichter Nachhall,
 * `slaps`: einzelne Echos `[Sekunden, Stärke]`, `soft`: 0 = hell wie Stein, 1 = dumpf wie Holz.
 */
export const SPACES = {
  /** Konzertsaal aus Holz. */
  saal: { seconds: 2.1, level: 0.16, thick: 1, soft: 1 },
  /** Enge Gasse mit hohen Häusern: kurzer, harter Rückwurf von beiden Seiten. */
  gasse: { seconds: 0.7, level: 0.2, thick: 0.35, soft: 0.25, slaps: [[0.031, 1], [0.052, 0.8], [0.084, 0.55], [0.126, 0.35]] }, // prettier-ignore
  /** Innenhof aus Stein, alles hallt rundum. */
  hof: { seconds: 1.5, level: 0.17, thick: 0.8, soft: 0.35, slaps: [[0.11, 0.7], [0.17, 0.5]] }, // prettier-ignore
  /** Tal aus nacktem Fels: Das Echo kommt spät und einzeln zurück. */
  tal: { seconds: 2.2, level: 0.1, thick: 0.16, soft: 0.5, slaps: [[0.29, 1], [0.52, 0.55], [0.94, 0.3]] }, // prettier-ignore
  /** Weiter Platz vor einer großen Fassade: ein einziger später Rückwurf. */
  platz: { seconds: 1, level: 0.09, thick: 0.25, soft: 0.45, slaps: [[0.34, 1], [0.39, 0.6]] }, // prettier-ignore
  /** Unter Wasser: weicher, langer Nachklang ohne einzelne Echos. */
  tiefsee: { seconds: 2.8, level: 0.2, thick: 0.9, soft: 1 },
};

/** Impulsantwort eines Raums, eine Spur je Ohr. */
export function impulse({ seconds, thick = 1, soft = 0.5, slaps = [] }, rate, seed = 5) {
  const n = Math.round(rate * seconds),
    r = rng(seed);
  return [0, 1].map((ear) => {
    const d = new Float32Array(n);
    let s = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      // Hohe Töne verklingen zuerst, in Holz schneller als zwischen Steinmauern
      s += (r() * 2 - 1 - s) * (0.95 - 0.2 * soft - (0.3 + 0.3 * soft) * t);
      d[i] = thick * s * Math.min(1, i / (rate * 0.012)) * Math.exp(-6.2 * t) * (1 - t);
    }
    for (const [at, v] of slaps) {
      // Jede Wand streut ein wenig, deshalb ist ein Echo kein einzelner Knacks, sondern ein kurzes Rauschen
      const from = Math.round(rate * at * (ear ? 1.06 : 1)),
        len = Math.round(rate * (0.004 + at * 0.03));
      let q = 0;
      for (let i = 0; i < len && from + i < n; i++) {
        q += (r() * 2 - 1 - q) * (0.7 - 0.45 * soft);
        d[from + i] += v * 2.2 * q * Math.exp((-4 * i) / len);
      }
    }
    return d;
  });
}
