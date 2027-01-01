/** Kleine Ortsstempel für die Anreise und die Anzeigetafel, alle im selben 40er Raster. */
const STAMPS = {
  'loch-ness': [
    '#ffb869',
    'M3 30q4-3 8 0t8 0 8 0 9 0M5 35q4-3 8 0t8 0 8 0 7 0M8 26V9h3v3h4V9h3v17m0-7h9v7m0-9V6h3v3h4V6h2v20M12 19h2m17-4h1M3 24l5-4',
  ],
  edinburgh: [
    '#ffab92',
    'M3 33h34M5 33V17l7-7 7 7v16m0-12 8-8 8 8v12M9 33v-8h6v8M11 18h2m11 5h1m4 0h1m-6 5h1m4 0h1M16 14V6h3v11m11-2V9h3v10',
  ],
  lapland: [
    '#6bf6e3',
    'M20 3v34M6 12l28 16M6 28l28-16M15 7l5 4 5-4M15 33l5-4 5 4M7 18l5-3-1-6m18 22-1-6 5-3M7 22l5 3-1 6m18-22-1 6 5 3M20 14l5 3v6l-5 3-5-3v-6z',
  ],
  saimaa: [
    '#ffd07a',
    'M3 29h34M6 33h12m4 0h9m-17 4h13M10 28l4-7h-3l4-6h-3l5-10 5 10h-3l4 6h-3l4 7m3-2a6 6 0 1 0-3-9M4 23h3',
  ],
  skagen: [
    '#83e9ee',
    'M3 31q4-3 8 0t8 0 8 0 9 0M11 35h17M15 28l2-14h7l2 14M14 14h13l-6-6zM21 8V5m-4 14 8 4m-9 0 8 4M12 17l-8-3m25 3 7-3M4 21l8-1m17 0 7 1',
  ],
  gardasee: ['#76e0d1', 'M4 28h32l-5 5H10zM20 28V4L8 24h12m4-13 9 13h-9zM8 37h21'],
  rom: [
    '#ffc487',
    'M4 33V14l20-8v8l12 4v15zM4 21l20-6 12 4M4 26l20-3 12 2M8 32v-3a2 2 0 0 1 4 0v3m5 0v-4a2 2 0 0 1 4 0v4m5 0v-4a2 2 0 0 1 4 0v4M9 15v2m6-4v2m5-4v2m-5 8v1m5-2v1m7-2v1',
  ],
  athen: ['#f5cb80', 'M4 15 20 5l16 10zM5 18h30M8 21v10m4-10v10m6-10v10m4-10v10m6-10v10m4-10v10M5 32h30M3 36h34'],
  meteora: [
    '#ffb882',
    'M16 27C10 22 7 18 7 13a13 10 0 0 1 26 0c0 5-3 9-9 14zM17 31h6v5h-6zM20 3c-7 5-7 15 0 24 7-9 7-19 0-24M9 17q11 4 22 0',
  ],
  'orient-express': [
    '#efc37f',
    'M9 29V11q0-5 11-5t11 5v18zM12 12h16v7H12zm8 0v7M14 24h1m10 0h1M13 29l-7 7m21-7 7 7m-23-4h18M10 36h20',
  ],
  verzasca: [
    '#91c7ff',
    'M3 25Q20 4 37 25M3 29q4 0 6-4c7-12 15-12 22 0q2 4 6 4M5 34h10m3-4h6m-2 5h11M16 7a5 5 0 0 1 9 4',
  ],
  alm: ['#ffe593', 'M2 32 15 8l8 13 5-7 10 18H2M10 18l5 3 4-6M17 31l6-10m1 0 5 3 3-2M27 6h.1m7 4h.1'],
  heidelberg: [
    '#f3bf85',
    'M3 32h34M6 32V16h8v16M4 16l6-10 6 10m10 16V16h8v16M24 16l6-10 6 10M14 22h12M16 32v-3a4 4 0 1 1 8 0v3M10 20v3m20-3v3',
  ],
  hamburg: [
    '#8adcec',
    'M20 12v23M16 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M11 16h18M5 22q2 11 15 13 13-2 15-13M3 28l2-6 6 3m18 0 6-3 2 6',
  ],
  paris: [
    '#ffb8cb',
    'M20 3v5m-1 0q-1 16-13 27h7q7-11 14 0h7Q22 24 21 8h-2M15 18h10M10 27h20M16 26l6-7m2 7-6-7M6 12h6m-3-3v6m20 1h6m-3-3v6',
  ],
  sevilla: [
    '#ffad79',
    'M20 34 3 19a19 19 0 0 1 34 0L20 34M8 23a14 14 0 0 1 24 0M20 34 9 12m11 22L17 8m3 26 3-26m-3 26 11-22M16 35h8',
  ],
  unterwasser: [
    '#89f2ee',
    'M17 33 4 20a6 6 0 0 1 3-9 6 6 0 0 1 9-4q4-4 8 0a6 6 0 0 1 9 4 6 6 0 0 1 3 9L23 33zM7 11l9 15m0-19 3 18m5-18-3 18m12-14-9 15M15 36h10',
  ],
};

export function stamp(location) {
  const [ink, path] = STAMPS[location.id] ?? STAMPS.gardasee;
  return {
    ink,
    svg: `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${path}"/></svg>`,
  };
}
