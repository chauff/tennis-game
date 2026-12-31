/** So lange stehen Titel, Ziel und 3, 2, 1 im Bild (Sekunden). */
export const INTRO = 5.2;

/** Zählt vor einem Minispiel herunter: erst Titel und Ziel zum Lesen, dann 3, 2, 1. `game` hat `count`, `ui` und `options`. Wahr, sobald es läuft. */
export function countdown(game, dt) {
  if (game.count <= 0) return true;
  const n = Math.ceil(game.count - 0.2),
    { goal } = game.constructor;
  game.count -= dt;
  if (game.count > 0)
    game.ui.call(
      n > 3 ? game.constructor.titleFor(game.options) : n > 0 ? String(n) : 'Los!',
      n > 0 ? goal(game.options) : '',
    );
  else game.ui.call('');
  return false;
}
