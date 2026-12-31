import { YELLOW } from '../../assets/ball-marker.js';
import { buildParis } from './scene.js';

/** Zwei Tische mit Gästen und der Maler in der Ecke, in beiden Runden dabei. */
const GUESTS = { asset: 'cafe-guests', tables: [[7.25, -6.4], [7.25, -10.4]], from: 5 }, // prettier-ignore
  PAINTER = { asset: 'painter', at: [-7.1, -11], turn: 0.25 };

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
        striped: { base: '#f6f1e6', stripe: '#1f3358' },
        skirt: { color: '#b3202c', trim: '#f6f1e6' },
        beret: '#b3202c',
        scarf: '#b3202c',
        shoes: '#f3efe6',
        long: true,
        style: 'bob',
        hair: '#231712',
        skin: '#eac4a6',
        racket: '#b3202c',
      },
    },
  },
  playerWear: {
    striped: { base: '#f6f1e6', stripe: '#b3202c' },
    bottom: '#1f3358',
    beret: '#1f3358',
    shoes: '#f3efe6',
    visor: null,
    racket: '#1f3358',
  },

  ball: { color: YELLOW, edge: 1 },

  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 6.3,
    mine: { seat: 'crate', bag: 'holdall', color: '#1f3358', trim: '#f6f1e6', towel: { colors: ['#f6f1e6', '#b3202c'] }, bottle: 'thermos' }, // prettier-ignore
    theirs: { seat: 'crate', bag: 'holdall', color: '#b3202c', trim: '#f6f1e6', roll: '#f6f1e6', bottle: 'thermos' },
  },

  minigame: {
    id: 'gemaelde',
    operator: {
      jacket: { color: '#5d7fa8', collar: '#f1ead8', button: '#f1ead8' },
      trousers: true,
      bottom: '#4a4038',
      beret: '#1c1d26',
      scarf: '#d8862a',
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
    label: 'Blaue Stunde nach dem Regen',
    time: 'nacht',
    ball: { color: YELLOW },
    minigame: { goal: 12, seconds: 60, cols: 4, cell: [1.35, 0.9], roll: 1.1, motif: 'sterne' },
    atmosphere: {
      azimuth: 40,
      cover: 0.2,
      banks: 0.2,
      fog: 0.0004,
      nacht: {
        elevation: 34,
        sun: '#9fb4e6',
        sunPower: 0.7,
        zenith: '#0d1a40',
        horizon: '#5d5a7c',
        cloudLight: '#8a86b0',
        cloudDark: '#1a2140',
        ambient: 0.55,
        exposure: 1.05,
      },
    },
    look: { tower: 0.9, glow: 0.5, windows: { lit: 0.42, glow: 2.4 } },
    opponent: {
      look: {
        polo: { base: '#f3ead4', trim: '#17151c' },
        skirt: { color: '#17151c', trim: '#d9b36a' },
        beret: '#17151c',
        scarf: '#d9b36a',
        shoes: '#efe6d2',
        long: true,
        style: 'bob',
        hair: '#231712',
        skin: '#eac4a6',
        racket: '#d9b36a',
      },
    },
    playerWear: {
      jacket: { color: '#2b3a5e', collar: '#f3ead4', button: '#d9b36a' },
      trousers: true,
      bottom: '#d8cdb8',
      beret: '#7c2f45',
      scarf: '#f3ead4',
      shoes: '#efe6d2',
      visor: null,
      racket: '#d9b36a',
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
    quirk: { asset: 'tower-dance' },
    life: [
      GUESTS,
      { ...PAINTER, motif: 'sterne' },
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
  time: 'abend',
  atmosphere: {
    azimuth: -46,
    cover: 0.24,
    banks: 0.55,
    fog: 0.00044,
    wind: 0.2,
    shade: 0.4,
    abend: {
      // Goldener Spätnachmittag, die Sonne steht links hinter dem Gegner
      elevation: 17,
      light: 22,
      sun: '#ffd196',
      sunPower: 4.4,
      zenith: '#3f7fd0',
      horizon: '#efcfae',
      cloudLight: '#fff0da',
      cloudDark: '#a99fb0',
      ambient: 0.8,
      exposure: 0.86,
    },
  },
  camera: { pitch: 8, top: 0.1, upright: { pitch: 15, top: 0.26 } },
  lookAround: { from: [-9, 6, 24], to: [3, 2, -30], far: 40 },

  quirk: { asset: 'sweeps', at: [6.7, -2.05, -37.5] },
  life: [
    GUESTS,
    PAINTER,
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
