import { YELLOW } from '../../assets/ball-marker.js';
import { buildOrientExpress } from './scene.js';

const NIGHT_RIDGES = [
  { z: -4200, base: -60, height: 900, rough: 0.9, color: '#5d6a86', seed: 3, snow: 560, dip: 0.35, haze: 0.5 },
  { z: -2300, base: -60, height: 360, rough: 0.4, color: '#26304a', seed: 8, dip: 0.5, haze: 0.42, trees: 1 },
  { z: -1150, base: -40, height: 130, rough: 0.12, color: '#161d2e', seed: 5, dip: 0.7, haze: 0.25, trees: 1 },
];
const DAY_RIDGES = [
  { z: -4200, base: -60, height: 900, rough: 0.9, color: '#77747a', seed: 3, snow: 560, dip: 0.35, haze: 0.42 },
  { z: -2300, base: -60, height: 360, rough: 0.4, color: '#5c5a48', seed: 8, dip: 0.5, haze: 0.42, trees: 1 },
  { z: -1150, base: -40, height: 130, rough: 0.12, color: '#6b5a30', seed: 5, dip: 0.7, haze: 0.16, trees: 1 },
];

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'orient-express',
  name: 'Orient-Express',
  country: 'Rumänien',
  lonLat: [25.2, 45.5],
  mapSide: 'above',
  intro:
    'Dein Platz ist ein offener Salonwagen im Orient-Express. Zwei Dampfloks schieben ihn durch die herbstlichen Karpaten, über Brücken und durch den Tunnel.',

  match: {
    opponent: {
      name: 'Greta',
      speed: 5.35,
      accuracy: 0.84,
      power: 0.62,
      look: {
        polo: { base: '#f3ead4', trim: '#0f4a3a' },
        skirt: { color: '#f3ead4', trim: '#0f4a3a' },
        shoes: '#efe6d2',
        long: true,
        style: 'bob',
        hair: '#3a2318',
        skin: '#e8c2a4',
        racket: '#a8743c',
      },
    },
  },
  playerWear: {
    polo: { base: '#8ac5e5', trim: '#16254a' },
    bottom: '#16254a',
    shoes: '#f8f5ee',
    visor: null,
    racket: '#a8743c',
  },

  ball: { color: YELLOW, edge: 1 },

  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 5.75,
    mine: { seat: 'crate', bag: 'holdall', color: '#7a4a2a', trim: '#d9a84a', wood: '#6b3f24', towel: { colors: ['#f4efe2', '#16254a'] }, bottle: 'thermos' }, // prettier-ignore
    theirs: { seat: 'crate', bag: 'holdall', color: '#0f4a3a', trim: '#d9a84a', roll: '#efe3c8', wood: '#6b3f24', bottle: 'thermos' }, // prettier-ignore
  },

  minigame: {
    id: 'champagner',
    operator: {
      jacket: { color: '#16254a', collar: '#16254a', button: '#d3a549' },
      kepi: { color: '#16254a', band: '#8e1f1a', badge: '#d3a549' },
      trousers: true,
      bottom: '#16254a',
      shoes: '#17130f',
      beard: true,
      hair: '#6b4a34',
      skin: '#e0b492',
    },
    goal: 55,
    seconds: 45,
    interval: 2.5,
    look: { cloth: '#0f4a3a' },
  },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    label: 'Geisterstunde in Transsilvanien',
    time: 'nacht',
    ball: { color: YELLOW },
    minigame: { goal: 68, seconds: 45, pace: 1.35 },
    atmosphere: {
      azimuth: 24,
      cover: 0.3,
      banks: 0.4,
      fog: 0.0036,
      nacht: {
        elevation: 24,
        sun: '#bcd0ff',
        sunPower: 1.5,
        zenith: '#070d24',
        horizon: '#33436b',
        cloudLight: '#8494c0',
        cloudDark: '#1a2140',
        ambient: 0.5,
        exposure: 1.3,
      },
    },
    look: {
      ridges: NIGHT_RIDGES,
      ground: { grass: '#4a5a38', dry: '#6d6040' },
      leaves: '#a5764a',
      needles: '#7d8a7a',
      river: '#1b2a3c',
      windows: 5,
      start: 130,
      steam: 0.7,
      wagon: { carpet: '#5b1220', border: '#2c0910', lit: 1.6 },
    },
    opponent: {
      look: {
        polo: { base: '#6b1626', trim: '#d3a549' },
        warm: true,
        bottom: '#d8cdb8',
        shoes: '#f8f1dc',
        long: true,
        style: 'bob',
        hair: '#3a2318',
        skin: '#e8c2a4',
        racket: '#d3a549',
      },
    },
    playerWear: {
      polo: { base: '#faf2d8', trim: '#8e1f1a' },
      warm: true,
      bottom: '#2a2f3c',
      shoes: '#e9e2d2',
      visor: null,
      racket: '#d3a549',
    },
    sound: {
      wind: 0.4,
      ready: ['passing', 'flutter'],
      calls: [
        { name: 'steamwhistle', every: [28, 52], first: [5, 9], level: 0.28, far: 0.35 },
        { name: 'wolf', every: [20, 38], first: [9, 14], level: 0.24, far: 0.85 },
        { name: 'tawny', every: [24, 50], level: 0.18, far: 0.6 },
      ],
    },
    quirk: { asset: 'vampire' },
    life: [{ asset: 'passing-train', first: [34, 50] }],
  },

  sound: {
    ground: 'wagon',
    wind: 0.32,
    tone: 200,
    beds: { rails: 0.6 },
    calls: [
      { name: 'steamwhistle', every: [26, 48], first: [5, 9], level: 0.3, far: 0.25 },
      { name: 'cowbell', every: [18, 40], level: 0.16, far: 0.6, side: 0.6 },
      { name: 'churchbells', every: [70, 120], first: [16, 24], level: 0.16, far: 0.8, side: -0.6 },
    ],
    ready: ['passing', 'whoop'],
  },
  time: 'abend',
  atmosphere: {
    headwind: 1.34,
    pennant: '#e5bf69',
    grade: { saturation: 1.09, contrast: 1.08 },
    azimuth: -58,
    cover: 0.36,
    banks: 0.5,
    fog: 0.0034,
    wind: 0.25,
    shade: 0.45,
    halo: 1.2,
    abend: {
      // Goldener Oktobernachmittag
      elevation: 14,
      light: 19,
      sun: '#ffbc74',
      sunPower: 4.2,
      zenith: '#3f79bd',
      horizon: '#d9cdb8',
      cloudLight: '#fff4e4',
      cloudDark: '#9aa0b4',
      ambient: 0.8,
      exposure: 0.88,
    },
  },
  camera: { pitch: 8, top: 0.1, upright: { pitch: 15, top: 0.26 } },
  lookAround: { from: [-7, 5, 24], to: [4, 2, -40], far: 40 },

  quirk: { asset: 'handcar-chase' },
  life: [{ asset: 'passing-train' }],

  look: {
    ridges: DAY_RIDGES,
    ground: { grass: '#6a7430', dry: '#b58f42' },
    leaves: '#f0a04a',
    needles: '#c4cc98',
    river: '#3f6a6e',
    windows: 0.35,
  },
  build(kit) {
    return buildOrientExpress(kit, this.look);
  },
};
