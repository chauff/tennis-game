import * as THREE from 'three';
import { rng } from '../core/noise.js';
import { STROLLERS } from './passers-by.js';

/** Kleidung für Leute am Rand, nach Anlass sortiert. Aufbau der Einträge: siehe `STROLLERS` in passers-by.js und `createTrunk` in people.js. */
const WINTER = [
  { top: '#8e2f2b', coat: '#7a2a28', pants: '#23262e', shoes: '#2a201a', hair: '#7a4a26', long: true, beanie: '#efe7d8', band: '#c9b48c', scarf: '#efe7d8', gloves: '#efe7d8' }, // prettier-ignore
  { top: '#26364e', coat: '#24344c', pants: '#1f2126', shoes: '#3a2a1e', hair: '#3a2820', beard: true, beanie: '#a3322c', band: '#7a231f', scarf: '#a3322c', gloves: '#2a2a2e' }, // prettier-ignore
  { top: '#c9a25a', coat: '#b98f4e', pants: '#2f3a4c', shoes: '#4a3222', hair: '#d2b27a', long: true, scarf: '#3f6a5a', gloves: '#3f6a5a' }, // prettier-ignore
  { top: '#3f5a46', coat: '#3a5040', pants: '#2c2a2a', shoes: '#241c18', hair: '#8d8a84', cap: '#4c4638', beard: true, scarf: '#c8a34a', gloves: '#3a2a20' }, // prettier-ignore
  { top: '#6a4a7a', coat: '#5c3f6c', skirt: '#33293e', shoes: '#241c18', hair: '#1f1713', long: true, skin: '#a8714e', beanie: '#d9b04a', band: '#b98a2c', gloves: '#d9b04a' }, // prettier-ignore
  { top: '#c8562e', coat: '#c04e2a', pants: '#2b2d36', shoes: '#ece8de', hair: '#5a3a22', beanie: '#2f4f78', band: '#f0ece2', gloves: '#2f4f78' }, // prettier-ignore
  { top: '#4a5868', coat: '#46505e', pants: '#26282e', shoes: '#1c1a19', hair: '#b9b4ac', beard: true, scarf: '#d8d2c2', gloves: '#26282e' }, // prettier-ignore
  { top: '#e4ddd0', coat: '#ddd4c4', pants: '#4a4a56', shoes: '#8a5a34', hair: '#a8622e', long: true, beanie: '#8c2f4a', band: '#6e2238', scarf: '#8c2f4a', gloves: '#8c2f4a' }, // prettier-ignore
];
const SUMMER = [
  { top: '#f4efe4', shorts: '#6d86a8', shoes: '#efeade', hair: '#4a3020', sleeve: 'short', straw: { color: '#e6cf98', band: '#26364e' } }, // prettier-ignore
  { top: '#d9584a', skirt: '#d9584a', shoes: '#efe6d6', hair: '#7a4a26', long: true, sleeve: 'short', straw: { color: '#efdcae', band: '#d9584a' } }, // prettier-ignore
  { top: '#e8b84a', shorts: '#e9e2d2', shoes: '#c8b48c', hair: '#1f1713', skin: '#a8714e', sleeve: 'short' },
  { top: '#7fb0b8', skirt: '#f2ece0', shoes: '#efe6d6', hair: '#d2b27a', long: true, sleeve: 'short' },
  { top: '#5e7a4a', shorts: '#b9a47c', shoes: '#6a4326', hair: '#b9b4ac', beard: true, sleeve: 'short', pack: '#8a5a34' }, // prettier-ignore
  { top: '#f0c8c0', shorts: '#48648c', shoes: '#efeade', hair: '#2a1a12', long: true, skin: '#c68f68', sleeve: 'short' }, // prettier-ignore
];
const EVENING = [
  { top: '#17161a', pants: '#17161a', shoes: '#0e0d0f', hair: '#5a3a22', front: { shirt: '#f2efe6', bow: '#17161a' } },
  { top: '#7a1c2c', gown: '#7a1c2c', shoes: '#2a1214', hair: '#3a2418', long: true, sleeve: 'short' },
  { top: '#1f2a44', pants: '#1f2a44', shoes: '#121214', hair: '#8d8a84', beard: true, front: { shirt: '#e9e6dc', bow: '#8a2f3a' } }, // prettier-ignore
  { top: '#1d4a44', gown: '#1d4a44', shoes: '#1c1a19', hair: '#c79a5a', long: true, sleeve: 'short' },
  { top: '#c9a553', gown: '#c9a553', shoes: '#6a4a26', hair: '#1a1210', long: true, skin: '#a8714e', sleeve: 'short' },
  { top: '#2c2a2e', pants: '#2c2a2e', shoes: '#0e0d0f', hair: '#1c1512', skin: '#c08a62', front: { shirt: '#f2efe6', bow: '#2c2a2e' } }, // prettier-ignore
];
/** Badesachen: nackte Haut bekommt die Farbe der Haut, barfuß sind alle. */
const bather = (skin, hair, o) => ({ skin, hair, arms: skin, shoes: skin, ...(o.shorts ? { top: skin } : { top: o.suit, pants: skin, long: true }), ...o }); // prettier-ignore
const BATHING = [
  bather('#d9a27c', '#4a3020', { shorts: '#e2502f' }),
  bather('#e3b592', '#c79a5a', { suit: '#1f7f9e' }),
  bather('#a8714e', '#1c1410', { shorts: '#f2c23c' }),
  bather('#d2a07a', '#3a2012', { suit: '#d8344f' }),
  bather('#dba883', '#8a4a24', { shorts: '#2f5fa8', beard: true }),
  bather('#c08a62', '#1f1510', { suit: '#f0a83a' }),
  bather('#e6bb98', '#d2b27a', { shorts: '#3f8a5a' }),
];
/** Wanderer: karierte Hemden sind hier einfach kräftige Farben, dazu Rucksack, kurze Hosen und feste Schuhe. */
const HIKING = [
  { top: '#c8402f', shorts: '#6a5b45', socks: '#e4dcc8', shoes: '#4a3222', hair: '#7a4a26', long: true, sleeve: 'short', pack: '#2f6f8a', straw: { color: '#d9c391', band: '#7a4326' } }, // prettier-ignore
  { top: '#3f6fa8', shorts: '#3a3f46', socks: '#8a8f96', shoes: '#5a3a22', hair: '#4a3020', beard: true, sleeve: 'short', pack: '#d98a26', cap: '#ece6d8' }, // prettier-ignore
  { top: '#e0b23a', shorts: '#4a5a48', socks: '#3a3f36', shoes: '#3a2a1e', hair: '#c79a5a', long: true, sleeve: 'short', pack: '#8c2f4a' }, // prettier-ignore
  { top: '#4f7a4a', pants: '#8a7a5c', shoes: '#4a3222', hair: '#b9b4ac', beard: true, pack: '#3a4a66', cap: '#5a4a34' }, // prettier-ignore
];
/** Kinder an einem kalten Tag: bunte kurze Jacken, Strumpfhosen, Mützen und Schals. */
const CHILDREN = [
  { top: '#d8402f', pants: '#2c3f63', shoes: '#e9b23c', hair: '#7a4a26', long: true, beanie: '#f2c14a', band: '#d8402f', scarf: '#f4efe2', gloves: '#f2c14a' }, // prettier-ignore
  { top: '#2f6fa8', pants: '#4a4038', shoes: '#7a2a22', hair: '#d2b27a', beanie: '#e0662f', band: '#24507c', scarf: '#e0662f', gloves: '#24507c' }, // prettier-ignore
  { top: '#e8a92f', pants: '#3c4a3a', shoes: '#2f5a4a', hair: '#1f1713', skin: '#a8714e', beanie: '#2f7a6a', band: '#e8a92f', gloves: '#2f7a6a' }, // prettier-ignore
  { top: '#b0487e', skirt: '#5a2f5e', shoes: '#8a3a5a', hair: '#a8622e', long: true, beanie: '#f0d9e2', band: '#b0487e', scarf: '#f0d9e2', gloves: '#f0d9e2' }, // prettier-ignore
  { top: '#3f8a5a', pants: '#2b2d36', shoes: '#c8562e', hair: '#3a2820', beanie: '#c8402f', band: '#f0ece2', scarf: '#c8402f', gloves: '#2b2d36' }, // prettier-ignore
  { top: '#e06a3a', pants: '#54608a', shoes: '#efe6d6', hair: '#5a3a22', long: true, skin: '#c68f68', scarf: '#2f5f7a', gloves: '#2f5f7a' }, // prettier-ignore
  { top: '#5f4a9a', pants: '#3a3436', shoes: '#d9a53c', hair: '#c79a5a', beanie: '#8fc0d8', band: '#5f4a9a', scarf: '#8fc0d8', gloves: '#5f4a9a' }, // prettier-ignore
];

/** Kühler Sommerabend am Strand: Wollpullover, Kapuzenjacken, aufgekrempelte Jeans. `shoes: 'skin'` heißt barfuß. */
const BEACH_EVENING = [
  { top: '#e9e0cc', pants: '#3f5a7c', shoes: '#c9a06c', hair: '#d2b27a', long: true },
  { top: '#26405e', pants: '#a8946e', shoes: '#6a4326', hair: '#4a3020', beard: true },
  { top: '#b8452f', shorts: '#4a5a70', shoes: 'skin', hair: '#7a4a26', long: true, band: '#f0ece2' },
  { top: '#7d8a6a', pants: '#33363e', shoes: '#efe6d6', hair: '#1f1713', skin: '#a8714e' },
  { top: '#d9a23a', pants: '#5a7494', shoes: '#efeade', hair: '#a8622e', long: true },
  { top: '#8a8f98', shorts: '#8a7a5c', shoes: 'skin', hair: '#b9b4ac', beard: true, beanie: '#a3322c', band: '#7a231f' }, // prettier-ignore
  { top: '#4f7f8a', pants: '#d6ccb6', shoes: '#8a5a34', hair: '#2a1a12', long: true, skin: '#c68f68', scarf: '#efe7d8' }, // prettier-ignore
  { top: '#5c3f5e', pants: '#40506a', shoes: '#3a2a1e', hair: '#5a3a22', cap: '#2f3f56' },
  { top: '#c98a8f', pants: '#8c95a4', shoes: '#f1ece0', hair: '#e0c48a', long: true, scarf: '#4a5a70' },
  { top: '#33524a', shorts: '#c2b08a', shoes: 'skin', hair: '#6a4326', beanie: '#d9a53c', band: '#b98a2c' },
];

export const WARDROBE = {
  strand: BEACH_EVENING,
  kinder: CHILDREN,
  wandern: HIKING,
  baden: BATHING,
  stadt: STROLLERS,
  winter: WINTER,
  sommer: SUMMER,
  abend: EVENING,
};

/** Hautton und Haarfarben, die zusammen vorkommen. */
const FOLK = [
  ['#e8c0a0', ['#d2b27a', '#a8622e', '#7a4a26', '#e0c890']],
  ['#dba883', ['#4a3020', '#5a3a22', '#8a5a32', '#2a1a12', '#c79a5a']],
  ['#e0b190', ['#7a4a26', '#b98a4e', '#3a2418', '#a04a22']],
  ['#c9966f', ['#1f1713', '#3a2618', '#2a1a12']],
  ['#a8714e', ['#1a1210', '#241a15']],
  ['#7a4e36', ['#15100e', '#1c1512']],
];
const GREY = ['#b9b4ac', '#8d8a84', '#d8d4cc', '#6a655e'];
const MEN = ['kurz', 'zurueck', 'wild', 'locken', 'stoppel', 'kurz'],
  OLD = ['kurz', 'glatze', 'zurueck', 'glatze'],
  WOMEN = ['zopf', 'offen', 'bob', 'dutt', 'offen'];
const tone = new THREE.Color();
/** Dieselbe Farbe, ein wenig anders. */
const shift = (color, r) =>
  '#' +
  tone
    .set(color)
    .offsetHSL((r() - 0.5) * 0.07, (r() - 0.5) * 0.12, (r() - 0.5) * 0.09)
    .getHexString();

/**
 * `count` Leute in der Kleidung `wear`, von denen keine zwei gleich aussehen: Haut, Haar, Frisur, Bart, Größe und Statur wechseln,
 * und jeder trägt Teile aus zwei Einträgen der Liste. `extra` kommt zu jedem Eintrag dazu, etwa `fine`.
 */
export function castOf(wear, count, { seed = 1, extra = {} } = {}) {
  const list = Array.isArray(wear) ? wear : WARDROBE[wear],
    r = rng(seed * 37 + 11),
    pick = (a) => a[Math.floor(r() * a.length)];
  return Array.from({ length: count }, (_, i) => {
    const a = list[(i + seed) % list.length],
      others = list.filter((o) => !!o.long === !!a.long && o !== a),
      b = others.length ? pick(others) : a,
      [skin, hairs] = pick(FOLK),
      old = r() < 0.15,
      hair = old ? pick(GREY) : pick(hairs),
      bathing = a.arms && a.arms === a.skin,
      o = { ...a, skin, hair, seed: Math.floor(r() * 9999) };
    for (const k of ['pants', 'shorts', 'skirt', 'scarf', 'gloves', 'shoes', 'coat', 'socks'])
      if (a[k] && b[k] && r() < 0.6) o[k] = b[k];
    if (a.beanie && b.beanie && r() < 0.6) Object.assign(o, { beanie: b.beanie, band: b.band });
    if (o.scarf && r() < 0.25) o.scarf = null;
    if (!a.front) for (const k of ['top', 'coat', 'skirt', 'gown', 'suit']) if (o[k]) o[k] = shift(o[k], r);
    if (a.shoes === 'skin' || (o.shoes === 'skin' && a.shoes)) o.shoes = skin;
    // Badesachen: was Haut war, bleibt Haut
    if (bathing) for (const k of ['arms', 'shoes', ...(a.shorts ? ['top'] : ['pants'])]) o[k] = skin;
    if (bathing && a.suit) o.top = o.suit;
    return {
      ...o,
      beard: !a.long && r() < (old ? 0.5 : 0.24),
      style: pick(a.long ? WOMEN : old ? OLD : MEN),
      tall: 0.95 + r() * 0.1,
      bulk: 0.93 + r() ** 1.6 * (old ? 0.26 : 0.18),
      ...extra,
    };
  });
}
