import { YELLOW } from '../../assets/ball-marker.js';
import { buildSaimaa } from './scene.js';

const LEAVES = ['#e0b03a', '#c98a2c', '#d8bf55', '#b56a28'],
  /** Tanzabend am Rand des Bodens. */
  DANCE = {
    asset: 'dance',
    band: { at: [-8.6, -14.6], face: 3.6 },
    rings: [
      { at: [8.55, -8], half: [0.85, 5.2], pairs: 3 },
      { at: [-8.75, -7.4], half: [0.75, 3.6], pairs: 1 },
    ],
  },
  /** Aus der Sauna über den Steg in den See, dann außen herum zurück. */
  SWIMMERS = {
    asset: 'bridge-jumpers',
    line: [
      [-15.8, -0.17, -13.8],
      [-13.8, -0.45, -12.6],
      [-11.6, -0.45, -19],
      [-10.6, -0.32, -22],
      [-9.45, -0.3, -34.6],
    ],
    out: [0.1, -1],
    swim: [
      [-9, -37.5],
      [-14, -36],
      [-19.5, -31],
      [-21, -25],
    ],
    count: 3,
  };

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'saimaa',
  name: 'Saimaa-See',
  country: 'Finnland',
  lonLat: [28.9, 61.9],
  mapSide: 'left',
  intro:
    'Mittsommer in Finnland: Die Sonne geht heute nicht unter. Gespielt wird auf dem alten Tanzboden am See, und die Kapelle spielt Tango dazu.',

  match: {
    opponent: {
      name: 'Onni',
      speed: 5.4,
      accuracy: 0.84,
      power: 0.64,
      look: {
        shirt: '#f6f3ea',
        collar: '#2f5f9f',
        bottom: '#2f5f9f',
        shoes: '#efe8d8',
        hair: '#dcbf86',
        beard: true,
        skin: '#e8bfa0',
        racket: '#c9a35a',
      },
    },
  },
  playerWear: { shirt: '#ffffff', collar: '#c8322c', bottom: '#c8322c', shoes: '#f6f2e6', visor: null, racket: '#c8322c' }, // prettier-ignore
  ball: { color: YELLOW, edge: 1 },
  gear: {
    x: 6.6,
    mine: { seat: 'log', bag: 'backpack', color: '#c8322c', trim: '#f6f2e6', towel: { colors: ['#f6f2e6', '#c8322c'] }, bottle: 'thermos' }, // prettier-ignore
    theirs: { seat: 'log', bag: 'backpack', color: '#2f5f9f', trim: '#f6f3ea', roll: '#f6f3ea', bottle: 'canteen' },
  },

  minigame: {
    id: 'moelkky',
    operator: {
      shirt: '#f6f3ea',
      collar: '#2f5f9f',
      trousers: true,
      bottom: '#4a4038',
      shoes: '#2a1f18',
      straw: { color: '#e6cf98', band: '#2f5f9f' },
      hair: '#b9b4aa',
      beard: true,
      skin: '#e2b494',
    },
    goal: 50,
    seconds: 60,
    interval: 1.7,
  },

  second: {
    label: 'Goldener Herbstmorgen',
    time: 'tag',
    minigame: { exact: true, seconds: 80 },
    atmosphere: {
      azimuth: 26,
      cover: 0.42,
      banks: 0.7,
      fog: 0.0016,
      wind: 0.3,
      // Der Nebel zieht ab, dann fegt der Wind durch die Birken, ein kurzer Schauer, und der Nebel kommt zurück
      changing: [
        { last: 16, mist: 0.75, gust: 0.05 },
        { last: 22, mist: 0.1, gust: 0.25 },
        { last: 16, gust: 0.95, gloom: 0.45 },
        { last: 13, gust: 0.5, gloom: 0.8, rain: 0.7, mist: 0.4 },
        { last: 20, gust: 0.1, mist: 0.6 },
      ],
      tag: {
        elevation: 13,
        light: 15,
        sun: '#ffd9a4',
        sunPower: 4.4,
        zenith: '#5f8fc4',
        horizon: '#f3dcc0',
        cloudLight: '#fff0dc',
        cloudDark: '#a3a4b4',
        ambient: 1.05,
        exposure: 0.92,
      },
    },
    look: {
      birch: 'birke',
      trees: '#f6ffba',
      water: '#15303a',
      waves: 0.2,
      meadow: { grass: '#6d6a2e', light: '#a08c40', dry: '#b08a48', tuft: '#a99648', sere: 0.7 },
      reed: '#c0a45a',
      flowers: ['klee', 'margerite'],
      lit: 0.9,
      bulbs: 0,
      bunting: ['#d9932b', '#f4ead2', '#a8432a'],
      mist: 0.62,
      leaves: true,
    },
    opponent: {
      look: {
        knit: { base: '#2c4a72', pattern: '#f1ebdc', accent: '#d8a23c' },
        warm: true,
        bottom: '#33343c',
        shoes: '#efe8d8',
        long: false,
        hair: '#dcbf86',
        beard: true,
        beanie: '#2c4a72',
        skin: '#e8bfa0',
        racket: '#c9a35a',
      },
    },
    playerWear: {
      knit: { base: '#8f2f28', pattern: '#f3ead6', accent: '#e0a63a' },
      warm: true,
      bottom: '#3c3a40',
      shoes: '#f6f2e6',
      visor: null,
      beanie: '#e0a63a',
      racket: '#f3ead6',
    },
    sound: {
      wind: 0.22,
      beds: { lakemorning: 0.45 },
      calls: [{ name: 'cranes', every: [18, 34], first: [4, 7], level: 0.24, far: 0.7, side: 0.8 }],
    },
    quirk: { asset: 'raft-band', at: [3.4, -45], turn: -0.05 },
    life: [
      { asset: 'birds', kind: 'kranich', count: [5, 9], every: [16, 34], first: [3, 6] },
      { asset: 'leaf-gust', count: 7, every: [3, 8] },
      { asset: 'falling', area: [-19, -11, -14, 14], count: 34, y: -0.36, top: 8, colors: LEAVES },
      { asset: 'falling', area: [11, 19, -16, 12], count: 34, y: -0.36, top: 8, colors: LEAVES },
      {
        asset: 'rowers',
        count: 2,
        speed: 0.7,
        crew: 'oilskins',
        path: [
          [-22, -52],
          [-4, -60],
          [20, -64],
          [44, -58],
          [48, -78],
          [18, -100],
          [-16, -96],
          [-40, -74],
        ],
      },
    ],
  },

  sound: {
    ground: 'dancefloor',
    wind: 0.04,
    beds: { midsummer: 0.5 },
    calls: [{ name: 'cuckoo', every: [14, 30], first: [5, 9], level: 0.2, far: 0.7, side: 0.7 }],
    ready: ['clink'],
  },
  time: 'abend',
  atmosphere: {
    beams: 0.28,
    glare: 0.31,
    grade: { saturation: 1.1, bloom: 0.08 },
    azimuth: -17,
    cover: 0.3,
    banks: 0.4,
    fog: 0.00032,
    wind: 0.16,
    // Ein Mittsommerabend: klar, dann Wolken mit Wind, ein paar Tropfen im Gegenlicht, dann steigt Dunst aus dem See
    changing: [
      { last: 30, gust: 0.15 },
      { last: 12, gust: 0.8, gloom: 0.4 },
      { last: 12, gust: 0.5, gloom: 0.6, rain: 0.6 },
      { last: 20, gust: 0.1, mist: 0.5 },
      { last: 14, gust: 0.4 },
    ],
    abend: {
      // Mitternachtssonne: knapp über den Wäldern, links hinter dem Gegner
      elevation: 6.5,
      light: 17,
      sun: '#ffbf7a',
      sunPower: 4.18,
      zenith: '#4a7fc0',
      horizon: '#ffcf94',
      cloudLight: '#ffd9ae',
      cloudDark: '#9a86a4',
      ambient: 0.85,
      exposure: 0.9,
    },
  },
  camera: { pitch: 8, top: 0.08, upright: { pitch: 15, top: 0.26 } },
  lookAround: { from: [-8, 4, 23], to: [2, 1, -30], far: 60 },

  quirk: {
    asset: 'carry-race',
    path: [
      [-22, -20.4],
      [-16.5, -20.3],
      [-11.4, -19.4],
      [-4, -18.7],
      [4, -18.8],
      [11.5, -18.9],
      [18, -21],
      [25, -30.5],
    ],
  },
  life: [
    DANCE,
    { asset: 'pyre', at: [13, -0.2, -78] },
    SWIMMERS,
    { asset: 'birds', kind: 'moewe', count: [1, 3], every: [14, 30], first: [4, 9] },
  ],
  look: {
    birch: 'sommerbirke',
    trees: '#ffffff',
    net: 'tanzboden',
    water: '#0c2a3a',
    waves: 0.32,
    lamps: 0,
    floor: {},
    meadow: { grass: '#4a6a2a', light: '#7f9a40', dry: '#a39a54', tuft: '#7f9a48', sere: 0.15 },
    reed: '#8a9a52',
    flowers: ['margerite', 'hahnenfuss', 'glockenblume', 'margerite', 'klee'],
    smoke: '#d6d0cc',
    lit: 0.5,
    bulbs: 0.5,
    bunting: ['#ffffff', '#2f62b0'],
    mist: 0,
  },
  build(kit) {
    return buildSaimaa(kit, this.look);
  },
};
