import { buildHeidelberg } from './scene.js';

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'heidelberg',
  name: 'Heidelberg',
  country: 'Deutschland',
  lonLat: [8.71, 49.41],
  mapSide: 'above',
  intro:
    'Die Alte Brücke über dem Neckar, vor dem Brückentor mit den zwei runden Türmen. Der Platz ist auf das Pflaster gemalt, statt eines Netzes steht ein Metallgitter quer über die Fahrbahn. Es ist Hochsommer: Auf beiden Seiten springen Leute von der Brücke in den Neckar, und dicht am Feld schlendern die Spaziergänger vorbei.',

  /** Schmaler Platz, damit neben den Linien noch Gehwege auf die Brücke passen. Das Gitter ist überall gleich hoch. */
  court: { halfWidth: 3.3, postX: 3.8, netCenter: 1.07 },

  match: {
    opponent: {
      name: 'Lotte',
      speed: 5.4, // Meter pro Sekunde
      accuracy: 0.84, // 0 = macht viele Fehler, 1 = fast keine
      power: 0.62, // 0 = weich, 1 = hart
      look: {
        style: 'flechte',
        polo: { base: '#f6f1e4', trim: '#8c2f3a' },
        skirt: { color: '#8c2f3a', trim: '#f3efe4' },
        bottom: '#8c2f3a',
        shoes: '#ffffff',
        long: true,
        hair: '#b98a4a',
        skin: '#e2b18e',
        racket: '#f0c43a',
      },
    },
  },
  /** Was die eigene Figur hier trägt. */
  playerWear: {
    polo: { base: '#2f5486', trim: '#f2ead6' },
    bottom: '#f2ead6',
    shoes: '#ffffff',
    visor: '#2f5486',
    racket: '#e8e2d2',
  },

  // Ein kurzes Match im dichten Nebel. pace: Tempo der Bälle des Gegners, 1 = wie im Match. Man sieht sie erst ab dem Netz
  minigame: { id: 'nebel', games: 1, opponent: { speed: 5, accuracy: 0.72, power: 0.3, pace: 0.66 } },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    label: 'Laternenumzug im Herbst',
    time: 'nacht',
    minigame: { opponent: { speed: 5.3, accuracy: 0.8, power: 0.4, pace: 0.72 } },
    // lit: wie viele Fenster leuchten, lamps: Helligkeit der Laternen, leaves: Laub am Boden, fires: Feuer in beiden Türmen
    look: { style: 'flechte', water: '#0b1a22', lines: '#fff6e0', wear: 0.08, trees: '#d8904a', lit: 0.3, lamps: 0.55, leaves: true, fires: true }, // prettier-ignore
    opponent: {
      look: {
        style: 'flechte',
        knit: { base: '#8c2f3a', pattern: '#f6f1e4', accent: '#d08a3a' },
        warm: true,
        bottom: '#2b2a33',
        shoes: '#ffffff',
        long: true,
        hair: '#b98a4a',
        skin: '#e2b18e',
        racket: '#f0c43a',
      },
    },
    playerWear: {
      knit: { base: '#24456f', pattern: '#f2ead6', accent: '#d9a53c' },
      warm: true,
      bottom: '#8f8674',
      shoes: '#ffffff',
      visor: null,
      beanie: '#d9a53c',
      band: '#24456f',
      racket: '#e8e2d2',
    },
    gear: {
      x: 5.95,
      y: 1.2,
      mine: { bag: 'sport', towel: { style: 'folded' }, bottle: 'thermos', extras: ['pretzel'] },
      theirs: { bag: 'holdall', color: '#7a4a28', trim: '#8c2f3a', towel: { style: 'folded' }, bottle: 'thermos' },
    },
    sound: {
      tone: 700,
      wind: 0.75,
      beds: { stream: 0.3, chatter: 0.4, fire: 0.5 },
      ready: ['churchbells'],
      calls: [
        { name: 'giggle', every: [5, 14], first: [2, 5], level: 0.2, far: 0.25 },
        { name: 'churchbells', every: [80, 130], first: [15, 25], level: 0.24, far: 0.6, side: 0.2 },
        { name: 'tawny', every: [25, 50], level: 0.24, far: 0.6 },
      ],
    },
    quirk: {
      asset: 'vacuum-witch',
      size: 2,
      path: [
        [-9, 8, -18],
        [0, 9.5, -20],
        [9, 10, -24],
        [13, 14, -38],
        [3, 20, -50],
        [-11, 17, -42],
        [-14, 11, -28],
      ],
    },
    life: [
      // Der Umzug kommt rechts durchs Tor, dreht hinter der Kamera um und geht links zurück
      {
        asset: 'lantern-parade',
        count: 46,
        path: [
          [0.72, -60],
          [0.72, -38],
          [2.4, -34.5],
          [4.95, -30],
          [4.95, 27],
          [-4.95, 27],
          [-4.95, -30],
          [-2.4, -34.5],
          [-0.72, -38],
          [-0.72, -60],
        ],
      },
      // Zwei gehen neben dem Umzug her und bleiben beim Tennis stehen
      { asset: 'passers-by', count: 2, lanes: [4.26, 4.26], z: [-27, 26], stop: [8, 16], wear: 'winter' },
      { asset: 'net-keeper' },
      { asset: 'leaf-gust', count: 9, every: [2.5, 6] },
      { asset: 'falling', area: [-11, 9, -34, 9], count: 34, top: 10, size: 0.11 },
    ],
    atmosphere: {
      azimuth: 150,
      cover: 0.62,
      fog: 0.0011,
      wind: 0.95,
      nacht: {
        elevation: 26,
        sun: '#8fa8e0',
        sunPower: 0.55,
        zenith: '#0a1226',
        horizon: '#2c3350',
        cloudLight: '#56608a',
        cloudDark: '#0c1224',
        ambient: 0.32,
        exposure: 1.25,
      },
    },
  },

  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 5.95,
    y: 1.2,
    mine: { bag: 'sport', towel: { style: 'folded' }, bottle: 'sport', extras: ['pretzel'] },
    theirs: { bag: 'holdall', color: '#7a4a28', trim: '#8c2f3a', towel: { style: 'folded' }, bottle: 'glass' },
  },

  sound: {
    ground: 'sandstone',
    net: 'grid',
    wind: 0.2,
    beds: { stream: 0.6, chatter: 0.75 },
    calls: [
      { name: 'bike', every: [18, 42], first: [4, 12], level: 0.26, far: 0.15 },
      { name: 'duck', every: [12, 28], level: 0.34, far: 0.4 },
      { name: 'barge', every: [45, 90], first: [15, 35], level: 0.4, far: 0.25 },
    ],
  },
  atmosphere: {
    pace: 1.35,
    grade: { saturation: 1.08, contrast: 1.095 },
    azimuth: 128,
    cover: 0.3,
    fleece: 0.35,
    fog: 0.0015,
    wind: 0.2,
    tag: {
      elevation: 27,
      sun: '#ffd29e',
      sunPower: 4.3,
      zenith: '#2f74bd',
      horizon: '#bcd8ea',
      ambient: 0.9,
      exposure: 0.9,
    },
    abend: { ambient: 0.95 },
    nacht: { sunPower: 1.2, ambient: 0.75, exposure: 1.45 },
  },
  camera: { pitch: 6, top: 0.02 },
  lookAround: { from: [-3.4, 3.2, 14], to: [1.4, 3, -26], far: 60 },

  quirk: { asset: 'living-statue' },
  life: [
    {
      asset: 'passers-by',
      count: 6,
      lanes: [4.42, 4.86],
      z: [-58, 32],
      gate: { z: [-29, -37.5], x: 0.65 },
      wear: 'sommer',
    },
    { asset: 'net-keeper' },
    // Von beiden Seiten springen Leute in den Neckar: über die Holztreppe auf die Brüstung, unten eine Runde schwimmen, zurück
    {
      asset: 'bridge-jumpers',
      line: [
        [-5.42, 0.12, 26],
        [-5.42, 0.12, -4.55],
        [-5.42, 1.07, -5.7],
        [-5.98, 1.07, -6],
      ],
      steps: 0.95,
      leap: 2.4,
      out: [-1, 0],
      swim: [
        [-14, -9],
        [-21, -13],
        [-24, -8],
        [-17, -5],
        [-4, -5.5],
      ],
      count: 5,
      from: 0,
      every: [3, 7],
    },
    {
      asset: 'bridge-jumpers',
      line: [
        [5.42, 0.12, 26],
        [5.42, 0.12, -4.95],
        [5.42, 1.07, -6.1000000000000005],
        [5.98, 1.07, -6.4],
      ],
      steps: 0.95,
      leap: 2.4,
      out: [1, 0],
      swim: [
        [14, -9.4],
        [21, -13.4],
        [24, -8.4],
        [17, -5.4],
        [4, -5.9],
      ],
      count: 5,
      from: 3,
      every: [3, 7],
    },
    {
      asset: 'bathers',
      float: [
        { at: [21, -20], ring: 'flamingo', drift: 2 },
        { at: [27, -13], ring: 'reifen', drift: 1.6 },
        { at: [-22, -18], ring: 'donut', drift: 1.8 },
        { at: [-29, -12], ring: 'reifen', drift: 2 },
      ],
      from: 2,
    },
    { asset: 'birds', kind: 'taube', count: [2, 4], every: [16, 34] },
  ],

  look: {
    cobbles: '#a88b80',
    lines: '#f6f0e2',
    wear: 0.22,
    slabs: '#b8968a',
    kerb: '#a98a7e',
    stone: '#94705c',
    cap: '#ab8a72',
    grid: '#c3cace',
    gridPost: '#7d868d',
    water: '#1b4a48',
    trees: '#b4c88a',
    gate: { red: '#9d7162', white: '#ece4d4', slate: '#3d4048' },
    statue: { color: '#bda282', dark: '#927660', red: '#9a7060' },
    land: { grass: '#4c6a2c', dry: '#6a7038', heather: '#48562e', rock: '#5c5048', forest: '#2c3f1e' },
  },

  build(kit) {
    return buildHeidelberg(kit, this.look);
  },
};
