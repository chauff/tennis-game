import { lerp } from '../core/noise.js';

/** Jeder Ort hat zwei Runden, jede mit Match und Minispiel. In der zweiten sind Licht und Wetter anders, und alles ist schwerer. */
export const ROUNDS = [1, 2];

/** So viel stärker ist derselbe Gegner in Runde 2, wenn der Ort nichts anderes sagt. */
const TOUGHER = (o) => ({
  speed: o.speed * 1.08,
  accuracy: lerp(o.accuracy, 1, 0.35),
  power: Math.min(1, o.power + 0.12),
});

/**
 * Der Ort, wie er in dieser Runde aussieht. Runde 2 steht in `second` in der Datei des Orts:
 * `label` für die Tafel, `time`, `weather` und `ball`, `opponent` und `minigame` mit allem, was von Runde 1 abweicht.
 * `look`, `sound` und `atmosphere` ergänzen die Angaben des Orts, `life`, `quirk`, `gear`, `playerWear` und `ceremony` ersetzen sie. `atmosphere` ist zum Beispiel Licht für eine Tageszeit, die es sonst dort nicht gibt.
 */
export function inRound(location, round = 1) {
  const s = location?.second;
  if (round !== 2 || !s) return location;
  const o = location.match.opponent;
  const rival = { ...o, ...TOUGHER(o), ...s.opponent };
  if (s.time === 'nacht' && rival.look?.shades) rival.look = { ...rival.look, shades: false };
  return {
    ...location,
    ...Object.fromEntries(
      ['time', 'weather', 'ball', 'life', 'quirk', 'gear', 'playerWear', 'ceremony']
        .filter((k) => s[k])
        .map((k) => [k, s[k]]),
    ),
    round,
    look: { ...location.look, ...s.look },
    sound: { ...location.sound, ...s.sound },
    atmosphere: { ...location.atmosphere, ...s.atmosphere },
    match: { ...location.match, opponent: rival },
    minigame: location.minigame && { ...location.minigame, ...s.minigame },
  };
}
