import { buildGardasee } from './scene.js';

/** Was die Ober an den Ballmaschinen tragen. */
const OBER = {
  shirt: '#ffffff',
  waistcoat: { color: '#17161a', bow: '#17161a' },
  trousers: true,
  bottom: '#17161a',
  shoes: '#0e0e10',
};

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'gardasee',
  name: 'Gardasee',
  country: 'Italien',
  lonLat: [10.84, 45.88],
  mapOffset: [22, 30],
  mapSide: 'right',
  intro:
    'Hochsommer am Nordufer. Der Sandplatz einer Villa liegt direkt am See, frisch abgezogen und von Balustraden mit Blumenvasen eingefasst. An den Tischen daneben sitzen Gäste, der Ober bringt Getränke.',

  match: {
    opponent: {
      name: 'Lorenzo',
      speed: 5.2, // Meter pro Sekunde
      accuracy: 0.82, // 0 = macht viele Fehler, 1 = fast keine
      power: 0.6, // 0 = weich, 1 = hart
      look: {
        style: 'stoppel',
        polo: { base: '#1c2c4f', trim: '#f6f1e4' },
        bottom: '#f4eee0',
        shoes: '#ffffff',
        shades: true,
        hair: '#231711',
        skin: '#cf9b74',
        racket: '#c79a3b',
      },
    },
  },
  /** Was die eigene Figur hier trägt. */
  playerWear: {
    polo: { base: '#fbf8f0', trim: '#1c2c4f', sleeveless: true },
    skirt: { color: '#1c2c4f', trim: '#f6f1e4' },
    bottom: '#1c2c4f',
    shoes: '#ffffff',
    visor: '#fbf8f0',
    racket: '#d9b24c',
  },

  // interval: Sekunden zwischen zwei Salven, machines: Zahl der Ballmaschinen
  minigame: {
    id: 'multiball',
    operator: [
      // Fünf Maschinen, fünf Ober: Weste, Fliege und Bügelfalte
      { style: 'zurueck', ...OBER, hair: '#231711', skin: '#cf9b74' },
      { style: 'dutt', long: true, ...OBER, hair: '#5a3118', skin: '#e0b190' },
      { style: 'kurz', ...OBER, beard: true, hair: '#b9b4ac', skin: '#dba883' },
      { style: 'zopf', long: true, ...OBER, hair: '#1a1210', skin: '#a8714e' },
      { style: 'stoppel', ...OBER, hair: '#3a2418', skin: '#d2a07a' },
    ],
    goal: 5,
    seconds: 42,
    interval: 3,
    machines: 5,
    machineLook: ['#f3ecda', '#ffe81f', { clean: true }],
  },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    label: 'Notte di Fiaba',
    time: 'nacht',
    minigame: { goal: 8 },
    atmosphere: {
      azimuth: 200,
      cover: 0.3,
      fog: 0.0003,
      wind: 0.35,
      nacht: {
        sunPower: 0.5,
        zenith: '#0a1740',
        horizon: '#3d4673',
        cloudLight: '#5a5f8c',
        cloudDark: '#141b38',
        ambient: 0.75,
        exposure: 1.3,
      },
    },
    look: {
      water: '#06222e',
      shallow: '#0b3540',
      party: { lampions: ['#ffcf86', '#ff8f5a', '#ffe6bf', '#f2647c', '#ffb24a'], lights: 70 },
    },
    quirk: { asset: 'jet-waiter', at: [-2, -27], size: 1.4 },
    life: [
      {
        asset: 'moths',
        lamps: [
          [-8.65, 3.1, -8.3],
          [-8.65, 3.1, 0],
          [-8.65, 3.1, 8.4],
          [11.25, 3.1, -8.3],
          [11.25, 3.1, 0],
        ],
        reach: 0.7,
      },
      {
        asset: 'sails',
        lanes: [
          [-60, 110, -230],
          [-40, 180, -420],
        ],
      },
      {
        asset: 'fireworks',
        from: [
          [-66, -1, -330],
          [-44, -1, -345],
          [-22, -1, -330],
          [6, -1, -350],
        ],
        height: [33, 68],
        size: [20, 33],
      },
      {
        asset: 'waiter',
        from: [8, 25],
        lane: 7.95,
        tables: [
          [8.6, 5],
          [8.6, -8.7],
        ],
        cafe: [
          [9.75, 1.1],
          [9.75, -2.9],
          [9.75, -6.9],
        ],
        every: [5, 11],
      },
    ],
    sound: {
      beds: { lake: 0.45, crickets: 0.4, chatter: 0.26 },
      calls: [{ name: 'ferry', every: [50, 100], first: [18, 30], level: 0.3, far: 0.6, side: -0.4 }],
      ready: ['boom', 'crackle', 'rocket'],
    },
  },

  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 6.45,
    z: 2.2,
    mine: {
      seat: 'bench',
      wood: '#f6f3ea',
      metal: '#c9a553',
      bag: 'holdall',
      color: '#f3ede0',
      trim: '#1c2c4f',
      towel: { style: 'folded', colors: ['#ffffff', '#1c2c4f'] },
      bottle: 'glass',
      extras: ['carafe'],
    },
    theirs: {
      seat: 'bench',
      wood: '#f6f3ea',
      metal: '#c9a553',
      bag: 'holdall',
      color: '#1c2c4f',
      trim: '#c79a3b',
      towel: { style: 'folded', colors: ['#ffffff', '#c79a3b'] },
      bottle: 'glass',
      extras: ['hat'],
      straw: '#efe0b8',
      band: '#1c2c4f',
    },
  },

  sound: {
    ground: 'clay',
    wind: 0.1,
    tone: 500,
    beds: {
      lake: 0.5,
      cicadas: { level: 0.6, when: 'tag' },
      crickets: { level: 0.5, when: ['abend', 'nacht'] },
      chatter: 0.16,
    },
    calls: [
      { name: 'ferry', every: [50, 100], first: [12, 30], level: 0.36, far: 0.6, side: -0.4 },
      { name: 'sparrow', every: [9, 22], level: 0.3, far: 0.2, when: ['tag', 'abend'] },
    ],
  },
  atmosphere: {
    headwind: 0.59,
    pennant: '#59c7ba',
    grade: { saturation: 1.105, bloom: 0.055 },
    azimuth: 128,
    cover: 0.36,
    fog: 0.00057,
    wind: 0.62,
    tag: {
      elevation: 38,
      sun: '#ffe2b6',
      sunPower: 4.2,
      zenith: '#1f66b8',
      horizon: '#a9d0ea',
      ambient: 0.85,
      exposure: 0.84,
    },
    abend: { ambient: 0.9 },
    nacht: { sunPower: 1.3, ambient: 0.8, exposure: 1.45 },
  },
  camera: { pitch: 8, top: 0.1 },
  lookAround: { from: [-12, 6, 22], to: [4, 1, -14], far: 60 },

  /** Die kleine Verrücktheit dieses Orts. Runde 2 hat in `second` eine andere. */
  quirk: { asset: 'giant-duck', at: [13, -109], size: 5.6 },

  life: [
    {
      asset: 'sails',
      lanes: [
        [-60, 110, -260],
        [-40, 180, -420],
        [-120, 90, -640],
        [-30, 60, -190],
      ],
    },
    { asset: 'birds', kind: 'moewe', count: [1, 2], every: [20, 45] },
    {
      asset: 'waiter',
      from: [8, 25],
      lane: 7.95,
      tables: [
        [8.6, 5],
        [8.6, -8.7],
      ],
      // Tische für je zwei Gäste zwischen Platz und See
      cafe: [
        [9.75, 1.1],
        [9.75, -2.9],
        [9.75, -6.9],
      ],
      every: [5, 11],
    },
  ],

  look: {
    water: '#0c5f68',
    shallow: '#2b8a7c',
    waves: 0.55,
    clay: '#96573f',
    lines: '#f8f4ea',
    stone: '#d2c8b2',
    floor: '#dccfb7',
    cliff: { rock: '#bfae92', warm: '#b89468', dark: '#5b554c', green: '#5a6a2c', bush: '#33481f' },
    land: { grass: '#5f7a2c', dry: '#8b8a45', heather: '#6b7a3c', rock: '#a79d8c', forest: '#33501d' },
  },

  build(kit) {
    return buildGardasee(kit, this.look);
  },
};
