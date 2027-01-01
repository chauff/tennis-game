import { YELLOW } from '../../assets/ball-marker.js';
import { TABLES, buildParis } from './scene.js';

/** Zwei Tische mit Gästen und der Maler in der Ecke, in beiden Runden dabei. */
const GUESTS = { asset: 'cafe-guests', tables: TABLES, from: 5 },
  PAINTER = { asset: 'painter', at: [-9.2, -13.4], turn: 0.25 },
  /** Hinter der Tür des Treppenhauses, siehe `createStairhead` in scene.js. */
  DOOR = [9.5, -15.7],
  BAKER = {
    asset: 'baker',
    door: DOOR,
    path: [
      [8.2, -15.2],
      [7.35, -13.6],
      [7.35, -3.2],
      [7.7, 4],
      [8.9, 17.6],
    ],
    stops: TABLES.map(([x, z]) => ({ at: [x - 1.35, z + 0.1], table: [x, z], after: 1 })),
  },
  DOG = {
    asset: 'dog-walker',
    door: DOOR,
    path: [
      [8.2, -15.2],
      [6.6, -14.9],
      [-5.4, -14.9],
      [-6.9, -10.4],
      [-7.05, -4],
      [-7.4, 4],
      [-8.9, 18.4],
    ],
    watch: [2, 4],
  },
  SMOKER = { asset: 'pipe-smoker', at: [-9.2, -6.4], turn: -1.95 };

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'paris',
  name: 'Paris',
  country: 'Frankreich',
  lonLat: [2.35, 48.86],
  mapSide: 'left',
  intro:
    'Gespielt wird auf einer Dachterrasse über Paris. Geht der Ball über das Geländer, liegt er sechs Stockwerke tiefer auf der Straße.',

  match: {
    opponent: {
      name: 'Zoé',
      speed: 5.45,
      accuracy: 0.85,
      power: 0.64,
      look: {
        polo: { base: '#e3b04b', trim: '#23483f', sleeveless: true },
        skirt: { color: '#23483f', trim: '#e3b04b' },
        shoes: '#f6f2e8',
        long: true,
        style: 'bob',
        hair: '#231712',
        skin: '#c08a66',
        racket: '#23483f',
      },
    },
  },
  playerWear: {
    polo: { base: '#7fb2cf', trim: '#ffffff' },
    bottom: '#f4f1e8',
    shoes: '#ffffff',
    visor: '#ffffff',
    racket: '#2b5f86',
  },

  ball: { color: YELLOW, edge: 1 },

  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 6.3,
    mine: { seat: 'crate', bag: 'holdall', color: '#2b5f86', trim: '#f6f1e6', towel: { colors: ['#f6f1e6', '#7fb2cf'] }, bottle: 'thermos' }, // prettier-ignore
    theirs: { seat: 'crate', bag: 'holdall', color: '#23483f', trim: '#e3b04b', roll: '#f6f1e6', bottle: 'thermos' },
  },

  minigame: {
    id: 'gemaelde',
    operator: {
      jacket: { color: '#5d7fa8', collar: '#f1ead8', button: '#f1ead8' },
      trousers: true,
      bottom: '#4a4038',
      straw: { color: '#e6cf9a', band: '#5d7fa8' },
      shoes: '#2a1f18',
      beard: true,
      hair: '#4a3020',
      skin: '#e6bc9c',
    },
    goal: 9,
    seconds: 50,
    interval: 1.6,
    motif: 'morgen',
  },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    label: 'Schneetreiben zur blauen Stunde',
    time: 'nacht',
    ball: { color: YELLOW },
    minigame: { goal: 12, seconds: 60, cols: 4, cell: [1.35, 0.9], roll: 1.1, motif: 'sterne' },
    atmosphere: {
      azimuth: 150,
      cover: 0.34,
      banks: 0.5,
      pace: 1.6,
      fog: 0.0006,
      wind: 0.2,
      snowCover: 0.85,
      // Mal rieselt es, mal treibt der Wind dichte Flocken und Nebel über die Dächer, dann reißt es auf
      changing: [
        { last: 22, snow: 0.55, gust: 0.12 },
        { last: 20, snow: 1, gust: 0.9, gloom: 0.7, mist: 0.9 },
        { last: 14, snow: 0.5, gust: 0.3, mist: 0.5 },
        { last: 24, snow: 0.08, gust: 0.06 },
      ],
      nacht: {
        elevation: 34,
        sun: '#a9bdf0',
        sunPower: 1.5,
        zenith: '#16265a',
        horizon: '#6f6f96',
        cloudLight: '#9a98c4',
        cloudDark: '#26305a',
        ambient: 0.75,
        exposure: 1.05,
      },
    },
    look: { tower: 0.9, glow: 0.5, windows: { lit: 0.42, glow: 2.4 }, parasol: '#e9eef6', winter: true },
    opponent: {
      look: {
        knit: { base: '#7a2f45', pattern: '#f3ead4', accent: '#e3b04b' },
        warm: true,
        bottom: '#262a38',
        beanie: '#e3b04b',
        band: '#7a2f45',
        shoes: '#f6f2e8',
        long: true,
        style: 'bob',
        hair: '#231712',
        skin: '#c08a66',
        racket: '#e3b04b',
      },
    },
    playerWear: {
      jacket: { color: '#2f7f86', collar: '#f3ead4', button: '#f3ead4' },
      warm: true,
      trousers: true,
      bottom: '#39404e',
      beanie: '#f3ead4',
      band: '#2f7f86',
      scarf: '#e3754b',
      shoes: '#f6f2e8',
      visor: null,
      racket: '#f3ead4',
    },
    sound: {
      wind: 0.02,
      ready: ['clink'],
      calls: [
        { name: 'musette', every: [34, 50], first: [2, 4], level: 0.2, far: 0.55, side: -0.5 },
        { name: 'scooter', every: [18, 40], first: [10, 16], level: 0.12, far: 0.75 },
        { name: 'churchbells', every: [70, 110], first: [24, 34], level: 0.12, far: 0.85 },
      ],
    },
    quirk: {
      asset: 'cat-burglar',
      first: 9,
      path: [
        [9.5, 0, -15.7],
        [8.1, 0, -15.3],
        [6.4, 0, -15.9],
        [-6.2, 0, -15.9],
        [-7.7, 0, -14],
        [-8, 0, -9],
        [-8, 0, 2],
        [-9, 0, 18.5],
      ],
    },
    life: [
      { ...GUESTS, wear: 'winter', hot: true },
      { ...PAINTER, motif: 'sterne' },
      { ...BAKER, asset: 'mulled-wine' },
      { ...DOG, look: { coat: '#2f4f5c', beanie: '#e3754b', gloves: '#e3754b' }, umbrella: '#e3b04b' },
      { ...SMOKER, look: { coat: '#4a3a2c', beanie: '#8a3a2a', gloves: '#2a2420' } },
      {
        asset: 'moths',
        lamps: [
          [-8.1, 4.1, -16.4],
          [8.1, 4.1, -16.4],
        ],
      },
    ],
  },

  sound: {
    ground: 'tiles',
    wind: 0.03,
    tone: 262,
    beds: { rooftops: 0.55 },
    calls: [
      { name: 'crockery', every: [9, 19], first: [2, 4], level: 0.18, far: 0.3 },
      { name: 'churchbells', every: [60, 100], first: [12, 20], level: 0.12, far: 0.85 },
      { name: 'musette', every: [60, 95], first: [16, 24], level: 0.13, far: 0.7, side: 0.6 },
    ],
    ready: ['clink'],
  },
  time: 'tag',
  atmosphere: {
    grade: { contrast: 1.105, saturation: 1.09, bloom: 0.071 },
    // Die Sonne steht links hinter der Kamera, der Regenbogen also über der Stadt
    azimuth: 163,
    cover: 0.34,
    banks: 0.75,
    pace: 1.9,
    fog: 0.00026,
    wind: 0.3,
    shade: 0.5,
    // Aprilwetter: Sonne, Böen, dunkle Wolken, Schauer, Regenbogen
    changing: [
      { last: 26, gust: 0.35 },
      { last: 9, gust: 0.95, gloom: 0.75 },
      { last: 17, gust: 0.7, gloom: 1, rain: 1, mist: 0.5 },
      { last: 8, gust: 0.3, rain: 0.35, bow: 0.8 },
      { last: 24, gust: 0.12, bow: 1, mist: 0.15 },
      { last: 14, gust: 0.8, gloom: 0.3 },
    ],
    tag: {
      elevation: 21,
      sun: '#ffc38c',
      sunPower: 5,
      zenith: '#2f74c6',
      horizon: '#94c3e7',
      cloudLight: '#fff6e8',
      cloudDark: '#8d99a8',
      ambient: 0.8,
      exposure: 0.84,
    },
  },
  camera: { pitch: 8, top: 0.1, upright: { pitch: 15, top: 0.26 } },
  lookAround: { from: [-9, 6, 24], to: [3, 2, -30], far: 40 },

  quirk: { asset: 'sweeps', at: [6.7, -2.05, -37.5] },
  life: [
    GUESTS,
    PAINTER,
    BAKER,
    DOG,
    SMOKER,
    { asset: 'laundry', lines: [{ from: [-10.2, 2.5, -16.3], to: [-5.4, 2.4, -16.3], n: 6 }] },
    { asset: 'leaf-gust', count: 8, every: [4, 9], size: 0.06, colors: ['#f3c6d2', '#f7dbe2', '#e8a9bc', '#fbeef0'] },
    { asset: 'birds', kind: 'taube', count: [3, 6], every: [9, 22], first: [2, 5], height: [3, 9], distance: [30, 70] },
    {
      asset: 'butterflies',
      areas: [
        [-7.9, -7, -15, -7],
        [-6.8, -3, -16.6, -15.6],
      ],
      count: 4,
    },
  ],

  look: {},
  build(kit) {
    return buildParis(kit, this.look);
  },
};
