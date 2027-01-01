import { YELLOW } from '../../assets/ball-marker.js';
import { buildSevilla } from './scene.js';

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'sevilla',
  name: 'Sevilla',
  country: 'Spanien',
  lonLat: [-5.99, 37.38],
  mapSide: 'right',
  intro:
    'Ein Platz aus Glas schwebt über dem Kanal der Plaza de España. Unter deinen Füßen das grüne Wasser, um dich herum Ruderboote, blühender Oleander und der große Backsteinpalast mit seinem Turm. Feiner geht es nicht.',

  match: {
    opponent: {
      name: 'Carmen',
      speed: 5.4, // Meter pro Sekunde
      accuracy: 0.84, // 0 = macht viele Fehler, 1 = fast keine
      power: 0.62, // 0 = weich, 1 = hart
      look: {
        style: 'dutt',
        polo: { base: '#ffffff', trim: '#c9a24a', sleeveless: true },
        skirt: { color: '#ffffff', trim: '#c9a24a' },
        shoes: '#ffffff',
        shades: true,
        long: true,
        hair: '#1d120d',
        skin: '#c98f68',
        racket: '#d3a85a',
      },
    },
  },
  /** Was die eigene Figur hier trägt. */
  playerWear: {
    polo: { base: '#007575', trim: '#fcf4da', sleeveless: true },
    skirt: { color: '#fbf7ec', trim: '#007575' },
    bottom: '#fbf7ec',
    shoes: '#ffffff',
    visor: null,
    racket: '#8c1f35',
  },

  ball: { color: YELLOW, edge: 1 },

  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 6.2,
    mine: {
      seat: 'velvet',
      color: '#8c1f35',
      trim: '#d3a85a',
      bag: 'holdall',
      towel: { style: 'folded', colors: ['#ffffff', '#8c1f35'] },
      bottle: 'glass',
      extras: ['carafe'],
    },
    theirs: {
      seat: 'velvet',
      color: '#f6efe0',
      trim: '#d3a85a',
      bag: 'holdall',
      towel: { style: 'folded', colors: ['#ffffff', '#d3a85a'] },
      bottle: 'glass',
      extras: ['hat'],
      straw: '#efe0b8',
      band: '#1d120d',
    },
  },

  // life: so lange leuchtet ein Feld am Anfang und am Ende (Sekunden)
  minigame: {
    id: 'farbfelder',
    operator: {
      style: 'zurueck',
      shirt: '#ffffff',
      waistcoat: { color: '#17131a', bow: '#c4141f' },
      trousers: true,
      bottom: '#17131a',
      shoes: '#0e0d0f',
      straw: { color: '#17131a', band: '#c4141f' },
      hair: '#17100c',
      skin: '#c98f68',
    },
    goal: 20,
    seconds: 48,
    interval: 2.4,
    feed: [0.6, 2],
    life: [5, 4],
  },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    label: 'Feria mit Flamenco',
    time: 'abend',
    minigame: {
      operator: {
        style: 'dutt',
        long: true,
        shirt: '#c4141f',
        skirt: { color: '#c4141f', trim: '#17131a' },
        bottom: '#c4141f',
        shoes: '#17131a',
        hair: '#17100c',
        skin: '#c98f68',
      },
      goal: 26,
      life: [4.6, 3.9],
    },
    look: { fair: true, water: '#1a3230', night: 0.95 },
    ball: { color: YELLOW },
    opponent: {
      look: {
        style: 'dutt',
        polo: { base: '#fbf4e6', trim: '#d8182a', sleeveless: true },
        skirt: { color: '#fbf4e6', trim: '#d8182a' },
        shoes: '#ffffff',
        long: true,
        hair: '#1d120d',
        skin: '#c98f68',
        racket: '#d3a85a',
      },
    },
    playerWear: {
      polo: { base: '#b02042', trim: '#ffe4a8', sleeveless: true },
      bottom: '#1a171b',
      shoes: '#ffffff',
      visor: null,
      racket: '#d9a53c',
    },
    sound: {
      beds: { lap: 0.4, chatter: 0.45, crickets: 0.25 },
      ready: ['applause'],
      calls: [
        { name: 'carriage', every: [40, 80], first: [22, 40], level: 0.3, far: 0.5, side: -0.6 },
        { name: 'oars', every: [12, 24], first: [6, 12], level: 0.26, far: 0.2 },
        { name: 'giggle', every: [18, 40], level: 0.14, far: 0.4, side: -0.4 },
      ],
    },
    atmosphere: {
      cover: 0.42,
      banks: 0.7,
      wind: 0.35,
      abend: {
        // Blaue Stunde: Die Sonne ist gerade weg, die Laternen brennen
        elevation: 4,
        band: 8,
        sun: '#ff9f86',
        sunPower: 0.5,
        zenith: '#101f4a',
        horizon: '#c47a5c',
        cloudLight: '#dc9a84',
        cloudDark: '#262c55',
        ambient: 0.5,
        exposure: 1.16,
      },
    },
    quirk: {
      asset: 'bull-boat',
      path: [
        [-1, -22.6],
        [3.4, -22.8],
        [5, -25],
        [2, -27.4],
        [-1.8, -26.4],
      ],
    },
    life: [
      { asset: 'flamenco', at: [-6.6, -22.4], turn: 0.16, level: 0.95, float: true },
      {
        asset: 'onlookers',
        wear: 'sommer',
        spots: [
          [-13.9, -17.2, -1.9],
          [-14.1, -18.6, -1.8],
          [-13.7, -20.4, -1.6],
          [-13.8, -22.6, -1.5],
          [-13.6, -23.7, -1.4],
          [-13.3, -26.2, -1.2],
        ],
        watch: 0.15,
        fine: 0.6,
      },
      {
        asset: 'rowers',
        path: [
          [-4, -33],
          [6, -32],
          [10.5, -38],
          [13.5, -47],
          [15, -58],
          [8, -62],
          [3, -50],
          [-1, -41],
        ],
        count: 2,
      },
      // Abends flanieren die Familien: rechts am Kanal hinunter und wieder zurück, links über den Platz
      {
        asset: 'families',
        bend: true,
        path: [
          [14.9, 9],
          [14.9, -8],
          [15.1, -30],
          [15.4, -58],
          [17.8, -62],
          [18.4, -56],
          [18.2, -30],
          [18, -8],
          [18, 9],
          [16.5, 12],
        ],
        groups: [
          { who: 'mfkk', dog: { coat: 'gold', size: 1.05 } },
          { who: 'fk', balloon: '#f2b21c' },
          { who: 'mf' },
          { who: 'mf', dog: { coat: 'dackel', size: 0.55, leash: '#d9a53c' } },
          { who: 'mfk', balloon: '#d8182a' },
          { who: 'fkk', dog: { coat: 'podenco', size: 1.05 } },
          { who: 'mfk' },
          { who: 'mkk', balloon: '#2f9a8f' },
        ],
      },
      {
        asset: 'families',
        path: [
          [-16.6, -4],
          [-16.4, -14],
          [-16.6, -30],
          [-18, -44],
          [-23, -48],
          [-27, -42],
          [-27, -24],
          [-25, -8],
          [-21, 0],
        ],
        watch: [-24, -6],
        groups: [
          { who: 'mfkk', balloon: '#d8182a' },
          { who: 'fk' },
          { who: 'mfk', dog: { coat: 'westie', size: 0.6, leash: '#2f5a9a' } },
          { who: 'mf' },
        ],
      },
      { asset: 'passers-by', wear: 'abend', count: 3, lanes: [27, 31], z: [-90, -16], watch: [-80, -30] },
    ],
  },

  sound: {
    ground: 'glass',
    space: 'platz',
    wind: 0.08,
    beds: { lap: 0.5, chatter: { level: 0.3, when: ['tag', 'abend'] }, crickets: { level: 0.4, when: 'nacht' } },
    calls: [
      { name: 'guitar', every: [16, 32], first: [2, 5], level: 0.42, far: 0.4, side: -0.4 },
      { name: 'carriage', every: [26, 55], first: [12, 22], level: 0.4, far: 0.45, side: -0.6 },
      { name: 'parakeet', every: [11, 26], level: 0.26, far: 0.3, when: ['tag', 'abend'] },
      { name: 'oars', every: [9, 18], first: [4, 9], level: 0.3, far: 0.2 },
    ],
  },
  atmosphere: {
    grade: { contrast: 1.105, saturation: 1.095, bloom: 0.059 },
    azimuth: 222,
    cover: 0.3,
    fog: 0.0002,
    wind: 0.16,
    tag: {
      elevation: 26,
      sun: '#ffd098',
      sunPower: 4.8,
      zenith: '#1a57b4',
      horizon: '#7ebceb',
      ambient: 0.8,
      exposure: 0.88,
    },
    abend: { ambient: 0.9 },
    nacht: { sunPower: 1.2, ambient: 0.75, exposure: 1.45 },
  },
  camera: { pitch: 7, top: 0.06, upright: { pitch: 13, top: 0.24 } },
  lookAround: { from: [-6, 4, 22], to: [2, 2, -40], far: 60 },

  quirk: {
    asset: 'flamingos',
    spots: [
      [-10.6, -15.4],
      [-9.2, -16.6],
      [-10.7, -18],
    ],
    face: 2.6,
    size: 1.7,
  },
  life: [
    // Blütenblätter vom Oleander treiben auf dem Kanal
    {
      asset: 'falling',
      petal: true,
      floats: true,
      y: -0.73,
      size: 0.07,
      area: [-12, -7.2, -22, 8],
      count: 12,
      colors: ['#e79ab8', '#f3c3d4', '#d9749c'],
    },
    {
      asset: 'falling',
      petal: true,
      floats: true,
      y: -0.73,
      size: 0.07,
      area: [6.6, 11, -22, 8],
      count: 12,
      colors: ['#e79ab8', '#f3c3d4', '#d9749c'],
    },
    { asset: 'birds', kind: 'taube', count: [1, 3], every: [14, 30] },
    // Leute rudern hinter dem Platz ihre Runden bis zur Brücke, Punkte der Runde als [x, z]
    {
      asset: 'rowers',
      path: [
        [-6, -23],
        [5.5, -23.5],
        [9.5, -33],
        [13.5, -47],
        [15, -58],
        [8, -62],
        [2.5, -50],
        [-3, -36],
      ],
      count: 3,
    },
    // Kutsche auf dem Platz links, sie kommt nah am Kanal vorbei
    {
      asset: 'carriage',
      path: [
        [-19, 4],
        [-18.5, -12],
        [-17.5, -30],
        [-17, -46],
        [-21, -60],
        [-31, -62],
        [-32, -48],
        [-31, -28],
        [-31, -8],
        [-29, 6],
      ],
      start: 0.17,
    },
    // Spaziergänger auf beiden Ufern
    { asset: 'passers-by', wear: 'sommer', count: 8, lanes: [16, 17.6], z: [-64, 30], watch: [-16, 6] },
    { asset: 'passers-by', wear: 'sommer', count: 6, lanes: [27, 31], z: [-90, -16], watch: [-80, -30] },
  ],

  look: {
    water: '#3c5236',
    waves: 0.35,
    stone: '#dccaa6',
    path: '#c98f68',
    plaza: { pale: '#d8c29c', red: '#b98a64' },
    square: { color: '#a9a49a', dark: '#7f7b74' },
    glass: { glass: '#2f9fa6', clear: '#9fd8d2', trim: '#d3a85a' },
    /** So weit rückt der Palast im schmalen Handybild weg [x, z]. */
    back: [-20, -110],
    /** Winkel wie bei `Ring`: 270 = links, 360 = hinten, darüber rechts. */
    palace: {
      rx: 106,
      rz: 108,
      wings: [
        [256, 309],
        [321, 371],
      ],
      pavilions: [
        { deg: 315, d: -1, w: 23 },
        { deg: 374, d: 2, w: 20, n: 3, H: [8.8, 5.6, 3.2], turrets: 9, roof: 3 },
      ],
      spire: { deg: 382, d: 2, size: 0.72 },
    },
  },

  build(kit) {
    return buildSevilla(kit, this.look);
  },
};
