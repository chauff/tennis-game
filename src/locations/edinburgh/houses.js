/**
 * Die Häuser der Victoria Street, von vorne (bei der Kamera) nach hinten. `w` ist die Breite in Metern.
 * Was sonst noch geht, steht bei `facade` in src/assets/street/facade.js. Die Ladennamen sind erfunden.
 */
export const SIGNS = [
  ['The Racket Room', '#1b1a1d', '#e8b2c8'],
  ['MacLeod & Daughters', '#1f4fb4', '#f3e6b8'],
  ['Old Town Books', '#15171a', '#d9c07a'],
  ['Thistle & Thread', '#a3261f', '#f6ead0'],
  ['The Copper Kettle', '#20382f', '#e6cf94'],
  ['Fiddle & Bow', '#1b2c4a', '#e9e4d4'],
  ['Heather Cheese Co.', '#d9cba6', '#3a2a20'],
  ['Close & Wynd', '#7b1e2b', '#f1dfb6'],
  ['Sweet Haar', '#3f8f94', '#fbf4e0'],
  ['The Wax Seal', '#26231f', '#d8a24a'],
  ['Auld Maps', '#33502f', '#f0e3bd'],
  ['Lantern & Loom', '#c9762a', '#fff2d6'],
];

const TWO = (o) => [
  { h: 3.1, ...o },
  { h: 3.1, ...o },
];
const GREY = '#8d8980',
  SAND = '#ab8c70',
  BROWN = '#8f745c',
  WARM = '#b89a7a';

/** Rechts: bunt, niedrig, oben die Terrasse. */
export const RIGHT = [
  {
    w: 9,
    color: '#c9bfa6',
    trim: '#6f8a5a',
    wall: 'render',
    floors: TWO({ w: 1.05 }),
    shop: { color: '#33502f', trim: '#5f7a4a', sign: 10 },
  },
  {
    w: 8,
    color: '#d9d2c2',
    trim: '#3f8f94',
    wall: 'render',
    floors: TWO({ w: 1.1, arch: false }),
    shop: { color: '#3f8f94', trim: '#6fb4b2', sign: 8, baskets: 2 },
  },
  {
    w: 7.4,
    color: '#e6b04a',
    trim: '#f0e8d4',
    wall: 'render',
    floors: TWO({ w: 1.05 }),
    shop: { color: '#7b1e2b', trim: '#a8434c', sign: 7 },
  },
  // weiß mit pinken Bögen
  {
    w: 8.2,
    color: '#ebe6dc',
    trim: '#cf1f6c',
    trimWidth: 0.2,
    wall: 'render',
    cornice: true,
    corniceColor: '#ebe6dc',
    bandColor: '#ebe6dc',
    bands: true,
    floors: [
      { h: 3, n: 3, w: 1.15, wh: 2 },
      { h: 3.2, n: 3, w: 1.15, wh: 2.15, arch: true, sill: 0.5 },
    ],
    shop: { color: '#1d1b1e', trim: '#cf1f6c', doorColor: '#cf1f6c', sign: 0 },
  },
  // weiß mit blauen Bögen über dem blauen Laden
  {
    w: 9.4,
    color: '#e8e6e0',
    trim: '#2356c0',
    trimWidth: 0.17,
    wall: 'render',
    corniceColor: '#2356c0',
    floors: [
      { h: 3, n: 4, w: 1.05, wh: 1.95 },
      { h: 3.2, n: 4, w: 1.05, wh: 2.1, arch: true, sill: 0.5 },
    ],
    shop: { color: '#1f4fb4', trim: '#3a70d8', sign: 1, baskets: 4, garland: true },
  },
  {
    w: 6.4,
    color: '#ece7da',
    trim: '#2f62bd',
    trimWidth: 0.1,
    wall: 'render',
    corniceColor: '#ece7da',
    floors: TWO({ n: 3, w: 0.95 }),
    shop: { color: '#26231f', trim: '#4c443a', sign: 9, garland: true },
  },
  {
    w: 5.2,
    color: '#c23a26',
    trim: '#e9dfca',
    trimWidth: 0.09,
    wall: 'render',
    corniceColor: '#c23a26',
    floors: TWO({ n: 2, w: 1 }),
    shop: { color: '#a3261f', trim: '#c9503f', sign: 3, garland: true, baskets: 2 },
  },
  {
    w: 5.6,
    color: '#efe9da',
    trim: '#8f897c',
    trimWidth: 0.09,
    wall: 'render',
    floors: TWO({ n: 2, w: 1 }),
    shop: { color: '#20382f', trim: '#3f5f50', sign: 4, garland: true },
  },
  {
    w: 9.2,
    color: '#2c4f8c',
    trim: '#e6e2d6',
    trimWidth: 0.08,
    wall: 'render',
    corniceColor: '#2c4f8c',
    floors: TWO({ n: 4, w: 0.95 }),
    shop: { color: '#17181b', trim: '#33343a', sign: 2, garland: true },
  },
  {
    w: 6,
    color: '#e9e2d2',
    trim: '#3b5f9c',
    trimWidth: 0.1,
    wall: 'render',
    floors: TWO({ n: 2, w: 1 }),
    shop: { color: '#1b2c4a', trim: '#35507e', sign: 5 },
  },
  // am Ende der Kurve: brauner Sandstein mit Treppengiebeln
  {
    w: 6.6,
    color: SAND,
    plain: true,
    roof: 'gable',
    floors: [
      { h: 3.2, n: 2 },
      { h: 3.1, n: 2 },
      { h: 3, n: 2 },
    ],
    shop: { color: '#1d2420', trim: '#4a5a4a', sign: 10, garland: true },
  },
  {
    w: 8.2,
    color: WARM,
    plain: true,
    roof: 'slate',
    dormers: 2,
    floors: [
      { h: 3.3, n: 3 },
      { h: 3.2, n: 3 },
      { h: 3.1, n: 3 },
    ],
    shop: { color: '#5a1f22', trim: '#8a4440', sign: 7 },
  },
  {
    w: 6.8,
    color: BROWN,
    plain: true,
    roof: 'gable',
    floors: [
      { h: 3.3, n: 2 },
      { h: 3.2, n: 2 },
      { h: 3.1, n: 2 },
    ],
    shop: { color: '#22304a', trim: '#46597e', sign: 5 },
  },
  {
    w: 8,
    color: SAND,
    plain: true,
    roof: 'slate',
    floors: [
      { h: 3.3, n: 3 },
      { h: 3.2, n: 3 },
      { h: 3, n: 3 },
    ],
    shop: { color: '#2b2622', trim: '#5a4e42', sign: 9 },
  },
  {
    w: 7,
    color: WARM,
    plain: true,
    roof: 'gable',
    floors: [
      { h: 3.3, n: 2 },
      { h: 3.2, n: 2 },
      { h: 3.2, n: 2 },
    ],
    shop: { color: '#20382f', trim: '#4a6a5a', sign: 4 },
  },
];

/** Links: hohe Sandsteinhäuser mit bunten Läden. */
const F = (n, o) => [
  { h: 3.4, n, wh: 2.05, ...o },
  { h: 3.2, n, ...o },
  { h: 3.1, n, ...o },
];
export const LEFT = [
  {
    w: 9,
    color: BROWN,
    roof: 'slate',
    bands: true,
    floors: F(3),
    shop: { color: '#1b2c4a', trim: '#3b5684', sign: 5 },
  },
  { w: 8, color: SAND, roof: 'slate', dormers: 2, floors: F(3), shop: { color: '#c9762a', trim: '#e39a50', sign: 11 } },
  {
    w: 7.6,
    color: WARM,
    roof: 'slate',
    bands: true,
    floors: F(3),
    shop: { color: '#7b1e2b', trim: '#a8434c', sign: 2, garland: true },
  },
  {
    w: 9,
    color: BROWN,
    roof: 'slate',
    dormers: 3,
    floors: F(4, { flowers: 0.25 }),
    shop: { color: '#d9cba6', trim: '#efe5c8', sign: 6, baskets: 3 },
  },
  {
    w: 7.4,
    color: SAND,
    roof: 'slate',
    bands: true,
    floors: F(3),
    shop: { color: '#20382f', trim: '#45655a', sign: 4, garland: true },
  },
  {
    w: 8.4,
    color: WARM,
    roof: 'slate',
    dormers: 2,
    floors: F(3),
    shop: { color: '#a3261f', trim: '#cf5a48', sign: 3, baskets: 3 },
  },
  {
    w: 7,
    color: BROWN,
    roof: 'slate',
    bands: true,
    floors: F(3),
    shop: { color: '#3f8f94', trim: '#6fb4b2', sign: 8 },
  },
  {
    w: 7.2,
    color: SAND,
    roof: 'slate',
    dormers: 2,
    floors: F(3),
    shop: { color: '#26231f', trim: '#584c3e', sign: 9 },
  },
  { w: 7.4, color: WARM, roof: 'slate', floors: F(3), shop: { color: '#1f4fb4', trim: '#4a7ad8', sign: 1 } },
  {
    w: 7,
    color: BROWN,
    roof: 'slate',
    bands: true,
    floors: F(3),
    shop: { color: '#33502f', trim: '#5f7a4a', sign: 10 },
  },
];

/** Die grauen Häuser hinter der Terrasse. */
const U = (n) => [3.4, 3.3, 3.2, 3].map((h) => ({ h, n, w: 1.05, wh: 1.85 }));
export const UPPER = [
  { w: 13, color: GREY, roof: 'slate', floors: U(4) },
  { w: 11, color: '#7f7b74', roof: 'slate', floors: U(4).slice(1) },
  { w: 14, color: '#97918a', roof: 'slate', dormers: 3, floors: U(5) },
  { w: 12, color: '#858078', roof: 'slate', floors: U(4) },
  { w: 11, color: '#94897a', roof: 'slate', dormers: 2, floors: U(4).slice(1) },
];

/** Querhaus hinter der Kamera, damit die Straße auch dort zu ist. */
export const BACK = [
  {
    w: 9.6,
    color: SAND,
    roof: 'slate',
    dormers: 2,
    floors: F(3),
    shop: { color: '#20382f', trim: '#4a6a5a', sign: 4 },
  },
  {
    w: 9.6,
    color: BROWN,
    roof: 'slate',
    bands: true,
    floors: F(3),
    shop: { color: '#5a1f22', trim: '#8a4440', sign: 0 },
  },
];
