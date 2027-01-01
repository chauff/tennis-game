/** Größe der Ortsnamen, Radius der Ortsmarken und des Balls darin in Karteneinheiten. */
export const NAME = 38,
  DOT = 30,
  BALL = 15,
  /** Zeilenabstand, wenn ein langer Name auf zwei Zeilen steht. */
  LINE = 33;

/**
 * Setzt den Namen neben die Ortsmarke. `side`: right, left, above oder below, `nudge`: feine Verschiebung [x, y].
 * `name` darf eine Liste von Zeilen sein (`mapName` im Ort), die letzte steht auf `y`.
 * `box` ist der ungefähre Platzbedarf [links, oben, rechts, unten], damit ein Test Überlappungen findet.
 */
export function placeName([x, y], name, side = 'above', [dx, dy] = [0, 0]) {
  const lines = [name].flat(),
    w = Math.max(...lines.map((l) => l.length)) * NAME * 0.5,
    more = (lines.length - 1) * LINE,
    gap = DOT + 9,
    [align, tx, ty] = {
      right: ['left', x + gap, y + NAME * 0.34],
      left: ['right', x - gap, y + NAME * 0.34],
      above: ['center', x, y - gap],
      below: ['center', x, y + gap + NAME * 0.7],
    }[side],
    X = tx + dx,
    Y = ty + dy,
    left = align === 'left' ? X : align === 'right' ? X - w : X - w / 2;
  return { align, x: X, y: Y, lines, box: [left, Y - more - NAME * 0.76, left + w, Y + NAME * 0.16] };
}

/** Name für die Tafel und für Screenreader. Das Fragezeichen verrät vor dem Freispielen keinen Ort. */
export function stopName(stop, i, locked) {
  if (stop.final && locked) return '?';
  return stop.location?.name ?? stop.name ?? `Ort ${i + 1}`;
}
