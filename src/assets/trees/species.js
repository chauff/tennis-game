import { NEEDLES, paintBranch } from '../alpine/needles.js';
import { paintBlossom, paintLeaves, paintTufts } from './foliage.js';

/**
 * Baumarten, Höhe des ganzen Baums = 1.
 *   crown   Hülle der Krone: { y: Mitte, x: Breite, h: halbe Höhe, top: wie spitz (0 rund),
 *           wild: wie unregelmäßig (0 glatt), dense: wie dunkel es innen wird,
 *           spire: schlanke Säule }
 *   lobes   Zahl und Größe der Laubpolster, aus denen die Krone besteht
 *   cards   Laubbüschel je Polster, size: Größe eines Büschels, droop: hängen nach unten
 *   trunk   { fork: Höhe der ersten Gabel, r: Radius, stems: Zahl der Stämme, lean }
 *   twigs   Zweige je Ast, nur für kahle Bäume
 *   tone    Laubfarbe als [r, g, b], bark: Rinde, scars: 1 = schwarze Querstreifen wie bei der Birke
 */
const leafy =
  (tone, o = {}) =>
  (g, r, w, h) =>
    paintLeaves(g, r, w, h, { tone, ...o });

export const SPECIES = {
  /** Linde, Ahorn: hohe, rundliche Krone aus vielen Polstern. */
  laub: {
    crown: { y: 0.6, x: 0.31, h: 0.37, top: 0.35 },
    lobes: [30, 0.085, 0.135],
    cards: 74,
    size: 0.062,
    trunk: { fork: 0.24, r: 0.019 },
    bark: '#5b4d3e',
    paint: leafy([86, 112, 48]),
  },
  ulme: {
    crown: { y: 0.62, x: 0.34, h: 0.35, top: 0.1 },
    lobes: [26, 0.1, 0.15],
    cards: 86,
    size: 0.064,
    trunk: { fork: 0.27, r: 0.022 },
    bark: '#4d4136',
    paint: leafy([80, 104, 46]),
  },
  /** Eiche: breit, knorrig, Krone aus wenigen großen Polstern mit Lücken. */
  eiche: {
    crown: { y: 0.6, x: 0.42, h: 0.34, top: 0 },
    lobes: [24, 0.09, 0.15],
    cards: 80,
    size: 0.06,
    trunk: { fork: 0.2, r: 0.03, lean: 0.05 },
    bark: '#4a4136',
    paint: leafy([96, 104, 44], { lobed: true }),
  },
  /** Birke im Herbst: weißer Stamm, lichte Krone, hängende Zweige. */
  birke: {
    crown: { y: 0.6, x: 0.23, h: 0.38, top: 0.7 },
    lobes: [30, 0.06, 0.1],
    cards: 46,
    size: 0.052,
    droop: 0.6,
    trunk: { fork: 0.55, r: 0.013, lean: 0.03 },
    bark: '#b9b3a4',
    scars: 1,
    paint: leafy([168, 142, 46], { small: true }),
  },
  /** Birke im Juni: frisches, lichtes Grün. */
  sommerbirke: {
    crown: { y: 0.6, x: 0.17, h: 0.39, top: 0.7 },
    lobes: [32, 0.05, 0.08],
    cards: 36,
    size: 0.052,
    droop: 0.6,
    trunk: { fork: 0.55, r: 0.013, lean: 0.03 },
    bark: '#c4bfb2',
    scars: 1,
    paint: leafy([98, 134, 50], { small: true }),
  },
  /** Laubbaum im Winter: nur Äste und Zweige. */
  kahl: {
    crown: { y: 0.62, x: 0.33, h: 0.36, top: 0.1 },
    lobes: [30, 0.09, 0.14],
    cards: 0,
    size: 0.06,
    twigs: 13,
    trunk: { fork: 0.27, r: 0.02 },
    bark: '#54483d',
    paint: leafy([90, 80, 60]),
  },
  oleander: {
    crown: { y: 0.63, x: 0.3, h: 0.34, top: 0 },
    lobes: [26, 0.08, 0.12],
    cards: 62,
    size: 0.062,
    trunk: { fork: 0.05, r: 0.009, stems: 5, lean: 0.12 },
    bark: '#7d6a56',
    paint: leafy([84, 108, 58], { slim: true }),
    blossom: { share: 0.34, paint: paintBlossom },
  },
  /** Schirmpinie: hoher Stamm, flacher Schirm. */
  pinie: {
    crown: { y: 0.86, x: 0.42, h: 0.1, top: 0 },
    lobes: [34, 0.06, 0.095],
    cards: 54,
    size: 0.05,
    trunk: { fork: 0.56, r: 0.017, lean: 0.07 },
    bark: '#7a5a44',
    paint: (g, r, w, h) => paintTufts(g, r, w, h, [66, 90, 42]),
  },
  zypresse: {
    crown: { y: 0.5, x: 0.09, h: 0.49, top: 0, spire: true, dense: 0.42 },
    lobes: [58, 0.03, 0.042],
    cards: 58,
    size: 0.036,
    droop: -0.9,
    trunk: { fork: 0.1, r: 0.012 },
    bark: '#5a4a3a',
    paint: (g, r, w, h) => paintTufts(g, r, w, h, [62, 86, 46]),
  },
  busch: {
    crown: { y: 0.46, x: 0.48, h: 0.46, top: 0 },
    lobes: [22, 0.13, 0.2],
    cards: 60,
    size: 0.1,
    trunk: { fork: 0.05, r: 0.012, stems: 4, lean: 0.2 },
    bark: '#5b4d3e',
    paint: leafy([92, 106, 44]),
  },
  /** Fichten wachsen in Quirlen (`alpine/spruce.js`). */
  fichte: { spruce: true, bark: '#4a382a', paint: (g, r, w, h) => paintBranch(g, r, w, h, NEEDLES.sommer) },
  schneefichte: { spruce: true, bark: '#4a382a', paint: (g, r, w, h) => paintBranch(g, r, w, h, NEEDLES.winter) },
};
