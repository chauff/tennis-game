/** Die Runde wählt den Ort und seine Variante, die Spielstärke den Gegner und die Aufgabe. */
export const DIFFICULTY = {
  leicht: { label: 'Leicht', rank: 0, note: 'Das bisherige Matchtempo.' },
  mittel: { label: 'Mittel', rank: 1, note: 'Schnellere Beine und gezieltere Konter.' },
  schwer: { label: 'Schwer', rank: 2, note: 'Frühe Reaktionen, Winkel und Tempowechsel.' },
};

export const validLevel = (value) => (Object.hasOwn(DIFFICULTY, value) ? value : 'leicht');

function opponent(o, rank) {
  return {
    ...o,
    rank,
    speed: o.speed * (1 + rank * 0.058),
    accuracy: o.accuracy + (1 - o.accuracy) * rank * 0.24,
    power: Math.min(1, o.power + 0.086 * rank),
    pace: (o.pace ?? 1) * (1 + rank * 0.045),
    react: rank === 1 ? [0.09, 0.22] : [0.065, 0.165],
  };
}

/** Je nach Spiel eine andere Herausforderung. Die Zahl der Tafeln, Gläser, Paare usw. bleibt erreichbar. */
function drill(o, rank) {
  const scale = (xs, factor) => xs.map((v) => v * factor);
  switch (o.id) {
    case 'dosen':
      return { goal: o.goal + rank };
    case 'bullseye':
      return { goal: o.goal + 5 * rank, speed: scale(o.speed, 1 + rank * 0.085) };
    case 'schneemann':
      return { seconds: o.seconds - 3 * rank, feedPace: 1 + rank * 0.065 };
    case 'moelkky':
      return { seconds: o.seconds - 4 * rank };
    case 'memory':
      return { seconds: o.seconds - 5 * rank };
    case 'multiball':
      return { goal: o.goal + rank, feedPace: 1 + rank * 0.06 };
    case 'lava':
      return { warn: o.warn - rank * 0.21, every: scale(o.every, 1 - rank * 0.1), pace: 1 + rank * 0.055 };
    case 'burgen':
      return { defense: o.defense + rank * 0.055, speed: o.speed + rank, pause: o.pause - 0.1 * rank };
    case 'sandsaecke':
      return { seconds: o.seconds - 3 * rank, swing: 1 + rank * 0.32 };
    case 'champagner':
      return { goal: o.goal + 4 * rank, pace: (o.pace ?? 1) * (1 + rank * 0.12) };
    case 'wind':
      return { goal: o.goal + rank, every: scale(o.every, 1 - rank * 0.08) };
    case 'zugeschneit':
      return { goal: o.goal + 4 * rank };
    case 'nebel':
      return { opponent: opponent(o.opponent, rank) };
    case 'koerbe':
      return { goal: o.goal + 2 * rank };
    case 'gemaelde':
      return { seconds: o.seconds - rank * 3, roll: (o.roll ?? 0) + rank * 0.28 };
    case 'farbfelder':
      return { goal: o.goal + 2 * rank, life: scale(o.life, 1 - rank * 0.04) };
    case 'perlen':
      return { goal: o.goal + rank, life: scale(o.life, 1 - rank * 0.075) };
    default:
      return {};
  }
}

/** Erst nach inRound anwenden. Die Route selbst wird nie verändert. */
export function atDifficulty(location, level) {
  const { rank } = DIFFICULTY[validLevel(level)];
  if (!rank) return location;
  const { match, minigame } = location;
  return {
    ...location,
    match: { ...match, opponent: opponent(match.opponent, rank) },
    minigame: minigame && { ...minigame, ...drill(minigame, rank) },
  };
}
