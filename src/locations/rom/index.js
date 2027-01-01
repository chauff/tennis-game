import { buildRom } from './scene.js';

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'rom',
  name: 'Rom',
  country: 'Italien',
  lonLat: [12.49, 41.89],
  mapOffset: [-8, -12],
  mapSide: 'left',
  intro:
    'Auf einer Terrasse aus großen Steinplatten an der Via Sacra, direkt vor dem Kolosseum. Die tiefe Sonne steht neben den Zypressen und taucht alles in Gold. Am Rand werfen Touristen den Tauben Brot hin, und ein Weg führt vom Platz bis vor die Bögen.',

  match: {
    opponent: {
      name: 'Livia',
      speed: 5.3, // Meter pro Sekunde
      accuracy: 0.8, // 0 = macht viele Fehler, 1 = fast keine
      power: 0.55, // 0 = weich, 1 = hart
      look: {
        polo: { base: '#2f78c8', trim: '#ffffff', sleeveless: true },
        skirt: { color: '#ffffff', trim: '#2f78c8' },
        bottom: '#ffffff',
        shoes: '#ffffff',
        shades: true,
        long: true,
        hair: '#2a1810',
        skin: '#c99470',
        racket: '#2f78c8',
      },
    },
  },
  /** Was die eigene Figur hier trägt. */
  playerWear: {
    polo: { base: '#8f1d2c', trim: '#f2a93b', sleeveless: true },
    skirt: { color: '#fbf7ee', trim: '#8f1d2c' },
    bottom: '#8f1d2c',
    shoes: '#ffffff',
    visor: '#fbf7ee',
    racket: '#f2a93b',
  },

  // warn: so lange glüht ein Stein vorher, burn: so lange bleibt er Lava, every: Pause zwischen zwei Gruppen am Anfang und am Ende (Sekunden)
  // Tiefe Sonne: Der Ball leuchtet etwas stärker
  // Die Sonne steht links außen, nicht vor den Spielern
  ball: { shine: 0.85, edge: 1 },

  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 6,
    mine: {
      seat: 'block',
      bag: 'sport',
      color: '#8f1d2c',
      trim: '#f2a93b',
      towel: { colors: ['#fbf7ee', '#8f1d2c'] },
      bottle: 'sport',
    },
    theirs: {
      seat: 'block',
      bag: 'sport',
      color: '#2f78c8',
      trim: '#ffffff',
      towel: { colors: ['#ffffff', '#2f78c8'] },
      bottle: 'glass',
      extras: ['helmet'],
    },
  },

  minigame: { id: 'lava', seconds: 30, warn: 2.5, burn: 1.7, every: [2.2, 1.4] },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    label: 'Nacht nach dem Regen',
    time: 'nacht',
    minigame: { seconds: 35, warn: 2.3 },
    atmosphere: {
      azimuth: -40,
      cover: 0.42,
      wet: 1,
      nacht: {
        elevation: 30,
        sunPower: 1,
        zenith: '#0a1230',
        horizon: '#4a3b58',
        cloudLight: '#6b5f7c',
        cloudDark: '#151528',
        ambient: 0.7,
        exposure: 1.3,
      },
    },
    quirk: { asset: 'lion-salon', at: [11.2, -20.5], face: 2.9 },
    life: [
      {
        asset: 'vespas',
        path: [
          [112, -92], // auf der Straße vor dem Kolosseum, von rechts außerhalb des Bilds
          [60, -93],
          [16, -93],
          [3, -87],
          [0.4, -64],
          [0.2, -36],
          [-2.5, -24.5],
          [-11, -20.6],
          [-15, -21.8],
          [-34, -30],
          [-62, -44],
        ],
        every: [11, 22],
      },
      { asset: 'passers-by', count: 5, lanes: [1.6, 2.7], z: [-82, -21], watch: [-60, -24] },
      // Fackelumzug: vom Kolosseum rechts am Platz vorbei, hinter der Kamera herum und links zurück
      {
        asset: 'torch-procession',
        from: [4.6, -36],
        path: [
          [4.6, -80],
          [4.6, -50],
          [4.6, -22],
          [5.6, -16.6],
          [8, -12.5],
          [8.35, -4],
          [8.35, 8],
          [8.4, 18],
          [6, 21.5],
          [0, 22.5],
          [-6, 21.5],
          [-8.4, 18],
          [-8.35, 8],
          [-8.35, -4],
          [-8, -12.5],
          [-5.6, -16.6],
          [-4.6, -22],
          [-4.6, -50],
          [-4.6, -80],
          [0, -85],
        ],
      },
      {
        asset: 'onlookers',
        spots: [
          [-11.2, -5.4],
          [-11.6, -4.5],
          [-11.3, -1],
          [11.2, -7.4],
          [11.4, -6.4],
        ],
        wear: 'abend',
        watch: 0.8,
      },
    ],
    sound: {
      beds: { city: 0.7, crickets: 0.3, chatter: 0.1 },
      ready: ['scooter', 'applause'],
      calls: [{ name: 'drip', every: [3, 8], level: 0.2 }],
    },
  },

  sound: {
    ground: 'basalt',
    space: 'platz',
    wind: 0.15,
    beds: { city: 0.7, crickets: { level: 0.4, when: 'nacht' } },
    ready: ['flutter'],
    calls: [
      { name: 'swift', every: [7, 18], first: [2, 6], level: 0.3, far: 0.25, when: ['tag', 'abend'] },
      { name: 'scooter', every: [18, 42], first: [8, 18], level: 0.34, far: 0.45 },
      { name: 'coo', every: [12, 28], level: 0.34, far: 0.1, when: ['tag', 'abend'] },
    ],
  },
  atmosphere: {
    grade: { saturation: 1.07, contrast: 1.09, bloom: 0.046 },
    azimuth: 13, // links neben dem Kolosseum, wie im Foto
    cover: 0.02,
    fleece: 1,
    glare: 0.56,
    halo: 1.25,
    beams: 0.4,
    shade: 0.76,
    fog: 0.0007,
    wind: 0.3,
    tag: {
      elevation: 1.7,
      light: 9, // das Licht fällt etwas steiler ein, sonst lägen überall endlose Schatten
      sun: '#ffb765',
      sunPower: 6.9,
      zenith: '#005ec4',
      horizon: '#a9cbea',
      cloudLight: '#fff3e0',
      cloudDark: '#9aa4b4',
      ambient: 0.5,
      exposure: 0.95,
    },
    abend: { elevation: 3, ambient: 0.9 },
    nacht: { sunPower: 1.2, ambient: 0.7, exposure: 1.4 },
  },
  camera: { pitch: 7, top: 0.14, upright: { pitch: 10, top: 0.03 } },
  lookAround: { from: [-6, 4, 21], to: [4, 5, -60], far: 60 },

  /** Die kleine Verrücktheit dieses Orts. Runde 2 hat in `second` eine andere. */
  quirk: {
    asset: 'chariot-taxi',
    path: [
      [112, -92],
      [60, -93],
      [16, -93],
      [3, -87],
      [0.4, -64],
      [0.2, -36],
      [-2.5, -24.5],
      [-11, -20.6],
      [-15, -21.8],
      [-34, -30],
      [-62, -44],
    ],
  },

  life: [
    // Staub im Gegenlicht
    { asset: 'motes', box: [-16, 6, 0.3, 4.5, -22, 9], count: 150, light: '#ffc070' },
    { asset: 'birds', kind: 'taube', count: [2, 4], every: [16, 36] },
    // Touristen links neben dem Platz werfen Brot hin, die Tauben picken es auf
    {
      asset: 'pigeon-feeding',
      crumbs: [-10.7, -5.4],
      spots: [
        [-12.1, -7],
        [-11.6, -3],
      ],
      from: [-38, -4], // außerhalb des Bilds
    },
    // Leute auf dem Weg zum Kolosseum
    { asset: 'passers-by', count: 5, lanes: [2.2, 3.6], sides: [-1], z: [-82, -21], watch: [-60, -24] },
    // Reisegruppen kommen vom Kolosseum bis an den Platz, der Führer mit dem Fähnchen vorneweg
    {
      asset: 'tour-group',
      from: [4.9, -34],
      path: [
        [4.9, -78],
        [4.9, -50],
        [4.9, -21],
        [5.8, -16.4],
        [8.1, -12.5],
        [8.4, -8],
        [8.3, -4],
        [7.4, -2.9],
        [6.8, -4.4],
        [6.9, -9],
        [6.2, -13.6],
        [4, -17.5],
        [3, -23],
        [3, -50],
        [3, -78],
        [4, -82],
      ],
      stops: [
        { at: [8.3, -4], seconds: [15, 21], sight: [14, -125] },
        { at: [4.9, -52], seconds: [8, 14], sight: [14, -125] },
      ],
    },
  ],

  look: {
    /** Terrassenplatten unter dem Platz und auf dem Weg, ihre mittlere Größe in Metern und der Staub in ihren Fugen. */
    stone: '#a8967c',
    slabs: [2.1, 1.5],
    dust: '#a98a66',
    lines: '#ffffff',
    wear: 0.02,
    kerb: ['#c9b394', '#b7a184', '#d6c4a6', '#a8937a'],
    ground: { dirt: '#a87a50', grass: '#5d8a2c' },
    tufts: '#7f9244',
    /** Außenring und innerer Ring, dazu das warme Licht, das vom Boden auf die Schattenseite fällt. */
    colosseum: { pale: '#dcb48a', warm: '#cfa07a', brick: '#b98560' },
    fill: '.42, .29, .17',
    /** Nachts strahlen Scheinwerfer das Kolosseum von unten an, als GLSL-Farbe. */
    flood: 'vec3(1., .56, .24) * (.16 + 1.5 * exp(-vWPos.y * .05)) * mix(.14, 1., step(vWPos.z, -130.))',
    /** Pfützen auf den Platten, wenn es geregnet hat, 0..1. */
    puddles: 0.78,
    /** Warmes Licht, das vom hellen Dunst und von der Erde auf alle Schattenseiten fällt. */
    haze: ['#ffe0b4', '#c08850', 1.5],
    /** Größe des Kolosseums im schmalen Handybild. */
    small: 0.74,
    /** Wie stark Bälle auf den Steinen verspringen: 0 = gar nicht, 1 = stark. */
    rough: 0,
  },

  build(kit) {
    return buildRom(kit, this.look);
  },
};
