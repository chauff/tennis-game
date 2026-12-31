import { Vector2 } from 'three';

const size = new Vector2();
/** So viele Bildpunkte ist das Bild hoch, das gerade gezeichnet wird: Leinwand, Zwischenbild oder Spiegelung. Für Punkte, die in Bildpunkten gemessen werden. */
export const pixelsHigh = (renderer) => renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(size).y;
