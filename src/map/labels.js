/** Größe der Ortsnamen, Radius der Ortsmarken und des Balls darin in Karteneinheiten. */
export const NAME = 50,
  DOT = 36,
  BALL = 18;

/**
 * Setzt den Namen neben die Ortsmarke. `side`: right, left, above oder below, `nudge`: feine Verschiebung [x, y].
 * `box` ist der ungefähre Platzbedarf [links, oben, rechts, unten], damit ein Test Überlappungen findet.
 */
export function placeName([x, y], name, side = 'above', [dx, dy] = [0, 0]) {
  const w = name.length * NAME * 0.5,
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
  return { align, x: X, y: Y, box: [left, Y - NAME * 0.76, left + w, Y + NAME * 0.16] };
}
