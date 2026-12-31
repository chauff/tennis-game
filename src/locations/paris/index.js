import { YELLOW } from '../../assets/ball-marker.js';
import { buildParis } from './scene.js';

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'paris',
  name: 'Paris',
  country: 'Frankreich',
  lonLat: [2.35, 48.86],
  mapSide: 'left',
  intro:
    'Dein Platz ist ein Platzdeckchen auf einem Pariser Bistrotisch. Ihr seid drei Zentimeter groß, und das Frühstück ist schon serviert.',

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
    mine: { seat: 'sugar', bag: 'holdall', color: '#1f3358', trim: '#f6f1e6', towel: { colors: ['#f6f1e6', '#b3202c'] }, bottle: 'thermos' }, // prettier-ignore
    theirs: { seat: 'sugar', bag: 'holdall', color: '#b3202c', trim: '#f6f1e6', roll: '#f6f1e6', bottle: 'thermos' },
  },

  minigame: {
    id: 'ameisen',
    operator: {
      jacket: { color: '#f8f6f0', collar: '#f8f6f0', button: '#2a2a2e' },
      toque: true,
      trousers: true,
      bottom: '#3a4048',
      shoes: '#17130f',
      scarf: '#b3202c',
      hair: '#4a3020',
      skin: '#e6bc9c',
    },
    goal: 10,
    seconds: 45,
    interval: 2.3,
    pace: 1.15,
  },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    label: 'Blaue Stunde nach dem Regen',
    time: 'nacht',
    ball: { color: YELLOW },
    minigame: { goal: 11, seconds: 45, pace: 1.6 },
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
        horizon: '#7a5a70',
        cloudLight: '#8a86b0',
        cloudDark: '#1a2140',
        ambient: 0.55,
        exposure: 1.05,
      },
    },
    look: { evening: true, wet: 0.55, marble: '#b9b2ac', street: 0.8, mat: { color: '#17414c', trim: '#d9b36a', line: '#fff3da' } }, // prettier-ignore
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
        { name: 'crockery', every: [9, 20], first: [5, 8], level: 0.2, far: 0.4 },
        { name: 'scooter', every: [22, 44], first: [10, 16], level: 0.13, far: 0.6 },
      ],
    },
    quirk: { asset: 'mouse-waltz' },
    life: [{ asset: 'ladybird', at: [[-9.5, -16], [-9, -5], [-10, 4], [-8.8, 14]] }], // prettier-ignore
  },

  sound: {
    ground: 'linen',
    wind: 0.03,
    tone: 262,
    beds: { terrace: 0.5 },
    calls: [
      { name: 'crockery', every: [7, 16], first: [2, 4], level: 0.24, far: 0.35 },
      { name: 'bikebell', every: [16, 34], first: [6, 10], level: 0.16, far: 0.5 },
      { name: 'musette', every: [60, 95], first: [16, 24], level: 0.13, far: 0.7, side: 0.6 },
    ],
    ready: ['clink'],
  },
  time: 'tag',
  atmosphere: {
    azimuth: 34,
    cover: 0.3,
    banks: 0.3,
    fog: 0.0004,
    wind: 0.1,
    shade: 0.4,
    tag: {
      elevation: 36,
      sun: '#ffe6bd',
      sunPower: 4.1,
      zenith: '#6f9fd2',
      horizon: '#f0e4d2',
      cloudLight: '#fff8ee',
      cloudDark: '#b6bccb',
      ambient: 0.85,
      exposure: 0.84,
    },
  },
  camera: { pitch: 8, top: 0.1, upright: { pitch: 15, top: 0.26 } },
  lookAround: { from: [-9, 6, 24], to: [3, 2, -30], far: 40 },

  quirk: { asset: 'table-cat' },
  life: [
    { asset: 'table-bird', kind: 'rotkehlchen' },
    { asset: 'ladybird', at: [[9, 14], [8.8, 6], [9.4, -4], [8.8, -13], [6, -19]] }, // prettier-ignore
  ],

  look: { street: 1 },
  build(kit) {
    return buildParis(kit, this.look);
  },
};
