import { GOLD, YELLOW } from '../../assets/ball-marker.js';
import { buildAlm } from './scene.js';

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'alm',
  name: 'Hochkönig',
  country: 'Österreich',
  lonLat: [13.06, 47.42],
  mapOffset: [26, -14],
  mapSide: 'above',
  mapNudge: [32, 0],
  intro:
    'Eine verschneite Alm am Hochkönig, kurz bevor die Sonne untergeht. Der Rasenplatz ist freigeschaufelt, aber es schneit leicht, und der Schnee bleibt nach und nach liegen. Rundherum leuchten Lichterketten, und nebenan ziehen Langläufer ihre Spur. Von der Kapelle läuten die Glocken, eine Pistenraupe zieht ihre Runde, und zwei Kinder bauen einen Schneemann. Ganz selten kommt ein kleiner Vogel ans Futterhaus. Auf Rasen springt der Ball flach ab, im Schnee bleibt er stecken.',

  match: {
    opponent: {
      name: 'Franzi',
      speed: 5.3, // Meter pro Sekunde
      accuracy: 0.82, // 0 = macht viele Fehler, 1 = fast keine
      power: 0.6, // 0 = weich, 1 = hart
      look: {
        knit: { base: '#1f4a3a', pattern: '#f3ecdd', accent: '#c0392f' },
        warm: true,
        bottom: '#23262e',
        shoes: '#e9e4d8',
        gloves: '#c0392f',
        beanie: '#f3ecdd',
        band: '#c0392f',
        hair: '#8a5a32',
        skin: '#e6b795',
        long: true,
        racket: '#f3ecdd',
      },
    },
  },
  /** Was die eigene Figur hier trägt. */
  playerWear: {
    knit: { base: '#a3262b', pattern: '#f6efe0', accent: '#1f2f4d' },
    warm: true,
    bottom: '#27304a',
    shoes: '#f1ece0',
    gloves: '#f1ece0',
    visor: null,
    beanie: '#a3262b',
    band: '#f6efe0',
  },

  // goal: so viel Prozent der gegnerischen Hälfte müssen am Ende zugeschneit sein, size: Größe eines Kleckses in Metern (schlecht, gut getroffen)
  minigame: {
    id: 'zugeschneit',
    operator: {
      vest: { base: '#6a4d33', trim: '#2f6b3f', shirt: '#f7f3ea' },
      trousers: true,
      bottom: '#4a3a2c',
      shoes: '#4a3222',
      gloves: '#2f6b3f',
      beanie: '#2f6b3f',
      band: '#f3ecdd',
      beard: true,
      hair: '#a8713a',
      skin: '#e6b795',
    },
    goal: 52,
    seconds: 90,
    interval: 2.4,
    size: [0.7, 1.3],
    // etwas steiler als im Match, damit man die Lücken im Schnee gut sieht
    machineLook: ['#8f2a20', GOLD],
  },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    label: 'Almsommer',
    time: 'tag',
    minigame: {
      operator: {
        shirt: '#fbf8f0',
        collar: '#c0392f',
        bottom: '#6b4426',
        shoes: '#4a3222',
        socks: '#d9d2be',
        straw: { color: '#3f5a3c', band: '#c0392f' },
        beard: true,
        hair: '#a8713a',
        skin: '#dba883',
      },
      goal: 60,
      cover: 'blumen',
      title: 'Blumenwiese',
    },
    ball: { color: YELLOW },
    opponent: {
      look: {
        shirt: '#f7f3ea',
        collar: '#2f6b3f',
        skirt: { color: '#2f6b3f', trim: '#f7f3ea' },
        bottom: '#2f6b3f',
        shoes: '#ffffff',
        long: true,
        hair: '#8a5a32',
        skin: '#e0ab88',
        band: '#c0392f',
        racket: '#f3ecdd',
      },
    },
    playerWear: {
      shirt: '#a3262b',
      collar: '#f6efe0',
      bottom: '#e6dcc4',
      shoes: '#ffffff',
      visor: '#f6efe0',
    },
    gear: {
      x: 5.95,
      mine: {
        seat: 'log',
        bag: 'backpack',
        color: '#a3262b',
        trim: '#6b4226',
        roll: '#d9a53c',
        towel: { colors: ['#a3262b', '#f6efe0'] },
        bottle: 'canteen',
        extras: ['snack'],
      },
      theirs: {
        seat: 'log',
        bag: 'backpack',
        color: '#2f6b3f',
        trim: '#6b4226',
        roll: '#f3ecdd',
        towel: { colors: ['#2f6b3f', '#f7f3ea'] },
        bottle: 'canteen',
      },
    },
    atmosphere: {
      azimuth: 138,
      cover: 0.46,
      fog: 0.00026,
      snowCover: 0,
      flurry: 0,
      wind: 0.3,
      tag: {
        elevation: 40,
        sun: '#fff1d6',
        sunPower: 4.8,
        zenith: '#1a5cb8',
        horizon: '#b4d2ea',
        ambient: 0.85,
        exposure: 0.8,
      },
    },
    sound: {
      ground: 'lawn',
      tone: 1100,
      wind: 0.16,
      beds: { crickets: 0.5 },
      calls: [{ name: 'sparrow', every: [8, 20], level: 0.22, far: 0.3 }],
      ready: ['churchbells', 'cowbell', 'moo', 'crunch', 'buzz'],
    },
    quirk: { asset: 'cheese-roller', foot: [2, -25], top: [16, -46], radius: 1.45, size: 1.5 },
    life: [
      { asset: 'bells', every: [60, 100], first: [4, 8] },
      {
        asset: 'cows',
        spots: [
          [-14.5, -13, 1.9],
          [-19, -21, 0.6],
          [-12.6, -26.5, -1.7],
          [10.6, -29, 1.5],
          [21, -31, -0.8],
          [31, -34, 2.4],
        ],
      },
      { asset: 'hikers' },
      {
        asset: 'paragliders',
        rise: 3,
        flights: [
          { at: [-32, 25, -112], radius: 20, seconds: 40 },
          { at: [32, 34, -140], radius: 26, seconds: 38, kind: 'delta' },
          { at: [108, 50, -240], radius: 26, seconds: 52 },
        ],
      },
      {
        asset: 'butterflies',
        count: 46,
        close: 5,
        size: 0.14,
        areas: [
          [-10.5, -7, -14, 4],
          [7, 10.5, -14, 6],
          [-14, -7.2, 0, 13],
          [7.2, 13, 2, 14],
          [-8, 8, -27, -17],
          [12, 24, -20, -4],
          [-24, -12, -18, -2],
        ],
      },
      {
        asset: 'insects',
        bees: 56,
        bumblebees: 20,
        dragonflies: 14,
        hoppers: 26,
        areas: [
          [-13, -7, -16, 13],
          [7, 13, -16, 14],
          [-7, 7, -24, -16.6],
          [-20, -12, -18, 2],
          [13, 22, -18, 2],
        ],
        midges: [
          [-9.6, -9],
          [10.8, -14],
          [-13.5, 2],
          [12, 3],
          [3.5, -23],
          [-20, -17],
        ],
      },
      { asset: 'birds', kind: 'adler', count: [1, 1], every: [25, 50] },
    ],
    look: {
      settle: { from: 0, to: 0, seconds: 1 },
      lawn: { grass: '#3a6130', light: '#658746', worn: '#8a8248', line: '#fbfaf4' },
      summer: {
        meadow: { grass: '#40642a', light: '#6c8a3c', dry: '#a2954e' },
        tufts: 4200,
        blooms: 5200,
        flowers: ['margerite', 'hahnenfuss', 'klee', 'margerite', 'glockenblume', 'hahnenfuss', 'salbei'],
        // Mischung dicht am Platz und im Minispiel: vor allem Margeriten und Hahnenfuß
        lawn: ['margerite', 'hahnenfuss', 'margerite', 'klee', 'hahnenfuss', 'margerite', 'margerite', 'hahnenfuss', 'glockenblume', 'margerite', 'klee', 'hahnenfuss', 'margerite', 'salbei'], // prettier-ignore
        fence: [
          [
            [-9.4, 12],
            [-9.4, -19],
            [-3.5, -19.6],
          ],
          [
            [3, -19.6],
            [9.4, -19],
          ],
        ],
      },
      massif: {
        z: -2500,
        depth: 1250,
        base: -130,
        rock: '#6f6a62',
        haze: { color: '#9db8d6', low: 0.34, all: 0.12 },
        meadow: { color: '#6a8a3c', forest: '#24401f', line: 290 },
        skyline: [
          [-2600, 260],
          [-1950, 360],
          [-1500, 440],
          [-1150, 430],
          [-800, 500],
          [-480, 470],
          [-150, 540],
          [260, 650],
          [560, 590],
          [900, 500],
          [1250, 360],
          [1700, 220],
          [2600, 140],
        ],
      },
    },
  },

  // Der dunkle Rand trennt den Ball vom weißen Schnee, das Gelb vom grünen Rasen
  ball: { color: YELLOW, edge: 1 },

  time: 'abend', // hier ist immer Abend, sonst leuchten die Lichterketten nicht
  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 5.95,
    mine: {
      seat: 'log',
      bag: 'backpack',
      trim: '#6b4226',
      roll: '#1f2f4d',
      towel: { colors: ['#a3262b', '#f6efe0'] },
      bottle: 'thermos',
      extras: ['woolly'],
    },
    theirs: {
      seat: 'log',
      bag: 'backpack',
      trim: '#6b4226',
      roll: '#c0392f',
      towel: { colors: ['#1f4a3a', '#f3ecdd'] },
      bottle: 'thermos',
      extras: ['snack'],
    },
  },

  sound: {
    ground: 'snow',
    racket: { soft: 0.35 },
    // Im Schnee ist es still, umso deutlicher sind die einzelnen Geräusche
    wind: 0.2,
    tone: 700,
    calls: [{ name: 'whump', every: [18, 40], level: 0.34, far: 0.15 }],
    // Glocken, Raupe und Kinder klingen dort, wo sie sind, siehe `life`
    ready: ['churchbells', 'groomer', 'giggle', 'crunch'],
  },
  atmosphere: {
    grade: { saturation: 1.105, contrast: 1.07, bloom: 0.075 },
    azimuth: 128,
    cover: 0.5,
    fog: 0.00012,
    snowCover: 1,
    flurry: 0.75, // leichter Schneefall
    abend: {
      elevation: 16,
      sun: '#ffc58c',
      sunPower: 5.6,
      zenith: '#293f8e',
      horizon: '#bccbdc',
      cloudLight: '#ffc7a4',
      cloudDark: '#7d7597',
      ambient: 0.75,
      exposure: 0.8,
    },
  },
  camera: { pitch: 6, top: 0.04, upright: { pitch: 16, top: 0.24 } },
  lookAround: { from: [-13, 5, 20], to: [2, 1, -16], far: 80 },

  // Im Winter ist es fast vogelfrei: Nur selten kommt ein einzelner Gast ans Futterhaus
  quirk: { asset: 'cow-glider', at: [3, 11, -72], radius: [15, 10], seconds: 48 },
  life: [
    { asset: 'bells', every: [35, 60], first: [3, 6] },
    { asset: 'groomer' },
    { asset: 'snowman-builders', at: [-9.8, -3.2] },
    {
      asset: 'birdfeeder',
      at: [6.8, 4.7],
      turn: -0.35,
      count: [1, 1],
      every: [50, 90],
      first: [15, 30],
      song: 0.3,
      trees: [
        [21, 4, -24],
        [35, 8, -25],
      ],
    },
    { asset: 'skiers', count: [1, 3], every: [6, 14] },
  ],

  look: {
    snow: '#dbe0e4',
    lamps: 16,
    // so viel Schnee liegt am Anfang und am Ende auf dem Rasen (0..1), und so viele Sekunden dauert es dazwischen
    settle: { from: 0.4, to: 0.8, seconds: 180 },
    lawn: { grass: '#2f6b26', light: '#4f8f34', worn: '#7d7440', line: '#f7f6ee' },
    massif: {
      z: -2500,
      depth: 1250,
      base: -130,
      rock: '#6e6f7a',
      haze: { color: '#a9c3e4', low: 0.62, all: 0.2 },
      skyline: [
        [-2600, 260],
        [-1950, 360],
        [-1500, 440],
        [-1150, 430],
        [-800, 500],
        [-480, 470],
        [-150, 540],
        [260, 650],
        [560, 590],
        [900, 500],
        [1250, 360],
        [1700, 220],
        [2600, 140],
      ],
    },
  },

  build(kit) {
    return buildAlm(kit, this.look);
  },
};
