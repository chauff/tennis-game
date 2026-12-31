import { canvasTexture } from '../../core/materials.js';

/** Schild mit einem Wort. `back`: Grund, `ink`: Schrift. */
export function signTexture(text, { back = '#f6efdc', ink = '#17130f', width = 512, height = 104 } = {}) {
  return canvasTexture(width, height, (g) => {
    g.fillStyle = back;
    g.fillRect(0, 0, width, height);
    g.fillStyle = ink;
    g.font = `700 ${height * 0.74}px "Barlow Semi Condensed", "Arial Narrow", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const wide = g.measureText(text).width,
      room = width * 0.88;
    g.translate(width / 2, height * 0.54);
    // Kurze Wörter bekommen Luft zwischen den Buchstaben, lange werden schmaler
    if (wide > room) g.scale(room / wide, 1);
    else if ('letterSpacing' in g) g.letterSpacing = `${Math.min(height * 0.16, (room - wide) / text.length)}px`;
    g.fillText(text, 0, 0);
  });
}
