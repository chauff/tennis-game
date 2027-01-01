import { buildVerzasca } from './scene.js';

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'verzasca',
  name: 'Verzascatal',
  country: 'Schweiz',
  lonLat: [8.84, 46.26],
  mapOffset: [-34, 4],
  mapSide: 'left',
  intro:
    'Eine warme Sommernacht im Verzascatal. Der Platz liegt auf einer glatten Felsplatte mitten im Wasser, neben dir ziehen Forellen vorbei, und am Rand des Platzes sitzen Angler im Laternenlicht. Über der alten Steinbrücke steht ein blauer Mond, und die kleinen Lampen auf der Brücke leuchten bis zu dir herüber.',
  time: 'nacht',

  match: {
    opponent: {
      name: 'Chiara',
      speed: 5.5, // Meter pro Sekunde
      accuracy: 0.85, // 0 = macht viele Fehler, 1 = fast keine
      power: 0.66, // 0 = weich, 1 = hart
      look: {
        shirt: '#d5202c',
        collar: '#ffffff',
        skirt: { color: '#ffffff', trim: '#d5202c' },
        bottom: '#ffffff',
        shoes: '#ffffff',
        long: true,
        hair: '#4a2a18',
        skin: '#dba984',
        racket: '#f2f2ee',
      },
    },
  },
  /** Was die eigene Figur hier trägt. */
  playerWear: { shirt: '#f4f6fa', bottom: '#274a86', shoes: '#ffffff', visor: '#274a86' },

  // Es ist Nacht, darum leuchtet der Ball stärker
  ball: { shine: 0.75 },

  minigame: {
    id: 'wind',
    operator: {
      shirt: '#5f8fc4',
      collar: '#f4f1e8',
      trousers: true,
      bottom: '#4a3a2c',
      shoes: '#3a2a1e',
      straw: { color: '#e6cf98', band: '#d5202c' },
      beard: true,
      hair: '#6a4326',
      skin: '#dba883',
    },
    goal: 5,
    seconds: 60,
    interval: 2.9,
    feed: [1.2, 2.4],
    force: 6,
    every: [4, 6.5],
  },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    ceremony: { exposure: 1.15 },
    label: 'Badetag im Hochsommer',
    time: 'tag',
    minigame: {
      operator: {
        shirt: '#f0b43c',
        collar: '#ffffff',
        bottom: '#2f6f8a',
        shoes: '#efeade',
        straw: { color: '#efdcae', band: '#d5202c' },
        hair: '#6a4326',
        skin: '#c98f68',
      },
      goal: 6,
      force: 7.5,
    },
    atmosphere: {
      azimuth: 128,
      cover: 0.3,
      fog: 0.0004,
      tag: {
        elevation: 50,
        sun: '#fff0d2',
        sunPower: 4.4,
        zenith: '#1c62b8',
        horizon: '#b9d2de',
        ambient: 0.9,
        exposure: 0.82,
      },
    },
    look: {
      water: '#0b6a5a',
      shallow: '#1a8f76',
      pebbles: '#c9c8b4',
      trees: '#b9c4a4',
      birches: 'eiche',
      slab: '#9a9c9a',
      rock: '#a89880',
      rockWarm: '#a8703c',
      land: { grass: '#48602c', dry: '#6d6a3c', heather: '#4d5a34', rock: '#8d8a84', forest: '#2f5226' },
    },
    quirk: { asset: 'water-ballet', at: [8.4, -18.6] },
    life: [
      {
        asset: 'bridge-jumpers',
        line: [
          [25, 6.9, -39.6],
          [17.5, 9.1, -39.4],
          [12.6, 10.2, -38.75],
        ],
        out: [0, 1],
        swim: [
          [10.5, -31],
          [8, -37],
          [6.5, -45],
          [3, -52],
        ],
        count: 4,
      },
      {
        asset: 'bathers',
        from: 1,
        sit: [
          { at: [-6.2, 4.2], to: [-12, 3] },
          { at: [-6.25, 3.1], to: [-12, 3.6] },
          { at: [6.1, -6.4], to: [12, -5] },
        ],
        float: [
          { at: [-11, -2.5], ring: 'flamingo', drift: 1.6 },
          { at: [10.6, 8], ring: 'donut', drift: 1.2 },
          { at: [12.5, -5], ring: 'reifen', drift: 1.5 },
        ],
      },
      {
        asset: 'fish',
        count: 4,
        size: [0.55, 0.9],
        areas: [
          [-9.4, -6.8, 6, 13],
          [6.8, 9.2, 1, 6],
          [-10.5, -6.8, -12, -6],
        ],
      },
    ],
    sound: {
      beds: { river: 0.7, cicadas: 0.5, chatter: 0.08 },
      ready: ['whoop', 'splash'],
      calls: [
        { name: 'giggle', every: [9, 22], first: [3, 7], level: 0.22, far: 0.35, side: 0.5 },
        { name: 'sparrow', every: [11, 25], level: 0.25, far: 0.3 },
      ],
    },
  },

  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 5.3,
    y: -0.02,
    mine: {
      seat: 'log',
      bag: 'backpack',
      color: '#274a86',
      trim: '#f4f6fa',
      roll: '#d9a53c',
      towel: { colors: ['#f4f6fa', '#274a86'] },
      bottle: 'canteen',
      extras: ['lantern'],
    },
    theirs: {
      seat: 'log',
      bag: 'sport',
      color: '#d5202c',
      trim: '#ffffff',
      towel: { colors: ['#d5202c', '#ffffff'] },
      bottle: 'sport',
      extras: ['snack'],
    },
  },

  sound: {
    ground: 'stone',
    space: 'tal',
    wind: 0.15,
    beds: { river: 0.8, crickets: { level: 0.45, when: ['abend', 'nacht'] } },
    calls: [{ name: 'tawny', every: [22, 48], first: [6, 16], level: 0.36, far: 0.45, when: ['abend', 'nacht'] }],
  },
  atmosphere: {
    grade: { contrast: 1.04, saturation: 1.11, bloom: 0.105 },
    changing: [
      { last: 19, gust: 0.16 },
      { last: 12, gust: 0.42, mist: 0.62 },
      { last: 16, gust: 0.32, mist: 0.26, gloom: 0.09 },
      { last: 13, gust: 0.18 },
    ],
    azimuth: 24,
    cover: 0.24,
    fog: 0.00062,
    wind: 0.2,
    disc: false,
    nacht: {
      elevation: 38,
      sun: '#8bbffa',
      sunPower: 2.5,
      zenith: '#050d20',
      horizon: '#274468',
      cloudLight: '#5f7fae',
      cloudDark: '#0d1728',
      ambient: 0.77,
      exposure: 1.4,
    },
  },
  // Der Mond steht hinter den Spielern. Für die Ehrung kommt das Licht warm von vorn, wie von den Laternen am Fels
  ceremony: { exposure: 1.2 },
  camera: { pitch: 7, top: 0.02, upright: { pitch: 17, top: 0.24 } },
  lookAround: { from: [-6, 3.4, 20], to: [1, 3, -20], far: 60 },

  /** Die kleine Verrücktheit dieses Orts. Runde 2 hat in `second` eine andere. */
  quirk: { asset: 'bathtub', at: [-2, -25.2], range: [6, 1.2] },

  life: [
    // Vier Angler sitzen am Rand der Felsplatte, zwei links und zwei rechts vom Platz
    {
      asset: 'anglers',
      every: [22, 55],
      spots: [
        { at: [-6.05, 6.4], to: [-8.5, 5.4] },
        { at: [-6.1, -7.2], to: [-9.3, -6] },
        { at: [5.95, 5.6], to: [8.5, 4.6] },
        { at: [5.9, -5.4], to: [9, -4.4] },
      ],
    },
    // Forellen links und rechts neben der Felsplatte
    {
      asset: 'fish',
      count: 5,
      size: [0.55, 0.95],
      areas: [
        // dicht am Platz, dort sieht man sie auch im Hochformat auf dem Handy
        [-8.8, -6.4, 0, 11],
        [6.4, 8.8, 0, 11],
        [-10.5, -6.4, -11, 1],
        [6.4, 10.5, -11, 1],
        // weiter draußen für breite Bilder
        [-15, -9, -3, 14],
        [9, 15, -3, 14],
      ],
      light: '#a3b6d4',
    },
    {
      asset: 'fireflies',
      count: 34,
      areas: [
        [-14, 1.2, 2, 6],
        [15, 1.4, -4, 7],
        [-13, 1.2, -18, 5],
        [13, 1.5, -20, 6],
      ],
    },
  ],

  look: {
    water: '#06292c',
    shallow: '#0a3a33',
    pebbles: '#a3a293',
    lines: '#ffffff',
    slab: '#7c8288',
    rock: '#85837f',
    rockWarm: '#7a5f44',
    bridge: '#77736b',
    trees: '#74839a',
    birches: 'birke',
    /** Der Mond: Farbe, Lichthof, Größe in Grad und Platz am Himmel [seitlich, Höhe]. */
    moon: '#7fb0ff',
    halo: '#3a6fd0',
    moonSize: 4.4,
    moonAt: [0.012, 0.128],
    skyLight: '#6a8ed0',
    /** So hell scheinen die Brückenlampen auf den Platz. */
    bridgeLight: 190,
    land: { grass: '#2f4a26', dry: '#4a4c30', heather: '#33402a', rock: '#5b5a5c', forest: '#16281a' },
  },

  build(kit) {
    return buildVerzasca(kit, this.look);
  },
};
