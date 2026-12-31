/** Aussehen der eigenen Figur. Ein Ort ändert davon mit `playerWear`, was dort nicht passt. */
export const PLAYER = {
  shirt: '#f4f2ec',
  bottom: '#27405a',
  hair: '#5a3118',
  skin: '#cb946f',
  visor: '#f4f2ec',
  long: true,
  style: 'zopf',
  racket: '#d5e04a',
};
/** Was die eigene Figur an diesem Ort trägt. */
export const playerLook = (location) => ({ ...PLAYER, ...location.playerWear });

/** Die zwei Farben, an denen man die Kleidung einer Figur erkennt: [Hauptfarbe, Nebenfarbe]. */
export function outfitColors(o) {
  const main =
      o.raincoat?.color ??
      o.parka ??
      o.knit?.base ??
      o.floral?.base ??
      o.polo?.base ??
      o.waistcoat?.color ??
      o.scales?.base ??
      o.shirt,
    second =
      o.raincoat?.trim ??
      o.yoke ??
      o.knit?.pattern ??
      o.floral?.flowers[0] ??
      o.polo?.trim ??
      o.striped?.base ??
      o.scales?.shine ??
      o.collar ??
      o.bottom;
  return o.striped ? [o.striped.stripe, o.striped.base] : [main ?? o.bottom, second];
}
