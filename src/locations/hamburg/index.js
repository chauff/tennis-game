import { buildHamburg } from './scene.js';

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'hamburg',
  name: 'Hamburg',
  country: 'Deutschland',
  lonLat: [9.99, 53.55],
  mapSide: 'right',
  /** Hier regnet es immer. */
  weather: 'regen',
  intro:
    'Der Innenhof des Rathauses im Regen, hinten der Brunnen mit den Bronzefiguren. Auf dem nassen Pflaster stehen Pfützen, beide Spieler tragen Regensachen. Ab und zu rennt jemand quer über den Platz. Wer die Person mit dem Ball trifft, verliert den Punkt.',

  match: {
    opponent: {
      name: 'Fiete',
      speed: 5.4, // Meter pro Sekunde
      accuracy: 0.85, // 0 = macht viele Fehler, 1 = fast keine
      power: 0.64, // 0 = weich, 1 = hart
      look: {
        style: 'stoppel',
        raincoat: { color: '#e6ae1b', trim: '#3a3428', hat: true },
        bottom: '#26303c',
        shoes: '#1d2a3a',
        beard: true,
        hair: '#b98a4a',
        skin: '#e2b18e',
        racket: '#d8d4c8',
      },
    },
  },
  // feed: so weit seitlich kommen die Bälle (Meter)
  minigame: {
    id: 'koerbe',
    operator: {
      raincoat: { color: '#1f4468', trim: '#e9e4d6', hat: true },
      bottom: '#22262e',
      shoes: '#e6ae1b',
      beard: true,
      hair: '#c9c4b8',
      skin: '#dba883',
    },
    goal: 10,
    seconds: 45,
    interval: 3,
    feed: [0.4, 1.5],
    machineLook: ['#1f5f7a'],
  },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    ceremony: { exposure: 1.05 },
    label: 'Weihnachtsmarkt im Schnee',
    time: 'nacht',
    weather: 'klar',
    minigame: {
      operator: {
        parka: '#b3222a',
        yoke: '#b3222a',
        fur: '#ffffff',
        bottom: '#8f1a22',
        shoes: '#1c1a19',
        beanie: '#b3222a',
        band: '#ffffff',
        gloves: '#ffffff',
        beard: true,
        hair: '#f4f2ec',
        skin: '#e6b99a',
      },
      goal: 14,
    },
    look: { winter: true, lamp: '#1f3a34' },
    opponent: {
      look: {
        style: 'stoppel',
        knit: { base: '#1f3550', pattern: '#f2ede0', accent: '#c9a03a' },
        warm: true,
        bottom: '#2a2622',
        shoes: '#f0ece2',
        gloves: '#c9a03a',
        beanie: '#c9a03a',
        band: '#1f3550',
        beard: true,
        hair: '#b98a4a',
        skin: '#e2b18e',
        racket: '#d8d4c8',
      },
    },
    playerWear: {
      knit: { base: '#a3262c', pattern: '#f4efe4', accent: '#2f5a46' },
      warm: true,
      bottom: '#22262e',
      shoes: '#ffffff',
      gloves: '#f4efe4',
      visor: null,
      beanie: '#f4efe4',
      band: '#a3262c',
      racket: '#e8e2d2',
    },
    gear: {
      x: 6,
      mine: { bag: 'sport', towel: { style: 'folded', colors: ['#a3262c', '#f4efe4'] }, bottle: 'thermos', extras: ['pretzel'] }, // prettier-ignore
      theirs: { bag: 'holdall', color: '#26364e', trim: '#c9a03a', towel: { style: 'folded' }, bottle: 'thermos' },
    },
    sound: {
      ground: 'stone',
      net: 'net',
      racket: { pitch: 0.96 },
      beds: { chatter: 0.5, traffic: 0.3 },
      ready: ['jingle', 'applause'],
      calls: [
        { name: 'shiphorn', every: [45, 90], first: [12, 25], level: 0.34, far: 0.6, side: 0.4 },
        { name: 'churchbells', every: [80, 140], first: [20, 40], level: 0.24, far: 0.7, side: -0.3 },
        { name: 'giggle', every: [12, 28], level: 0.18, far: 0.3, side: 0.6 },
        { name: 'clink', every: [6, 16], level: 0.13, far: 0.2, side: -0.5 },
      ],
    },
    atmosphere: {
      snowCover: 0.95,
      flurry: 0.8,
      cover: 0.85,
      fog: 0.0016,
      nacht: { sunPower: 0.9, ambient: 0.9, exposure: 1.45, zenith: '#0c1730', horizon: '#26324e' },
    },
    quirk: {
      asset: 'sneaky-tree',
      height: 3.2,
      path: [
        [-6.5, -16.4],
        [-2, -16.9],
        [3, -16.5],
        [6.6, -15.6],
      ],
    },
    life: [
      {
        asset: 'dashers',
        wear: 'winter',
        pause: [8, 16],
        paths: [
          [
            [-19.4, 4.2],
            [-12, 4.2],
            [6, 7.4],
            [13.5, 9.3],
            [40, 9.6],
          ],
          [
            [-19.8, 10.6],
            [-6, 8.2],
            [7, 4.5],
            [13.5, 3.9],
            [40, 3],
          ],
          [
            [-19, -6.1],
            [-9.5, -6.6],
            [8, -5.2],
            [13, -1.5],
            [42, -1],
          ],
        ],
      },
      {
        asset: 'crowd',
        count: 66,
        width: 1.45,
        // einmal um den Platz, der Weg schließt sich hinter der Kamera
        path: [
          [-11.2, 24],
          [-11.4, 12],
          [-11.6, 3],
          [-11.1, -5],
          [-10.5, -12],
          [-9.2, -17.4],
          [-3, -19.2],
          [4, -19.8],
          [9.4, -19.6],
          [12, -14.5],
          [13, -9],
          [12.2, -3],
          [11.6, 4],
          [11.4, 13],
          [11, 24],
          [0, 29],
        ],
        // Laternen, Brunnen, Straßenmusiker und Karussell
        avoid: [
          [-9.4, -14.5, 0.35],
          [-10.8, 6, 0.35],
          [10, 1.5, 0.35],
          [-7.4, -24.5, 3.5],
          [9.6, -13.6, 1.1],
          [15.6, -18.2, 3.6],
          [4.2, -27.2, 2.6],
          [8.4, -16.9, 0.9],
        ],
      },
      { asset: 'busker', at: [9.6, -13.6], face: -2.75, songs: 'advent', pause: 10, level: 0.62, roof: '#8c2f2a', wear: { cap: null, beanie: '#a3322c', band: '#efe7d8', gloves: '#3a2a20', coat: '#33402f' } }, // prettier-ignore
      {
        asset: 'onlookers',
        wear: 'winter',
        spots: [
          [8, -16.6, -0.5],
          [8.9, -17.2, -0.2],
          [15, -14.2, 0.1],
          [-3.9, -27.2, 1.2],
          [-3.1, -28.1, 2.6],
          [10.9, -23.9, -0.3],
        ],
        hold: ['mug', null, null, 'mug', 'mug', null],
        watch: 0.55,
        fine: 0.6,
      },
      {
        asset: 'flying-santa',
        // von hinter dem Rathausdach über den Markt bis hinter den rechten Flügel
        path: [
          [-30, 13, -17],
          [-24.5, 18, -15],
          [-19, 20.2, -12.5],
          [-8, 14, -14],
          [6, 11, -18],
          [20, 12.7, -22],
          [29, 13.6, -26],
          [37, 10.4, -31],
        ],
      },
    ],
  },
  /** Was die eigene Figur hier trägt. */
  playerWear: {
    raincoat: { color: '#b3282d', trim: '#e9e4d6' },
    bottom: '#22262e',
    shoes: '#d9a520',
    racket: '#e8e2d2',
  },

  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 6,
    mine: {
      seat: 'crate',
      bag: 'drybag',
      trim: '#d9a520',
      towel: { colors: ['#b3282d', '#e9e4d6'] },
      bottle: 'thermos',
      parasol: ['#b3282d', '#f1ead8'],
    },
    theirs: {
      seat: 'crate',
      bag: 'drybag',
      trim: '#26303c',
      towel: { colors: ['#e6ae1b', '#26303c'] },
      bottle: 'thermos',
      parasol: ['#26303c', '#e6ae1b'],
    },
  },

  sound: {
    ground: 'wet',
    net: 'net-wet',
    space: 'hof',
    racket: { pitch: 0.94, wet: 1 },
    wind: 0.1,
    // Regen nur leise, dahinter die Stadt
    beds: { rain: 0.28, traffic: 0.8, fountain: 0.3 },
    calls: [
      { name: 'shiphorn', every: [35, 75], first: [6, 16], level: 0.42, far: 0.5, side: 0.4 },
      { name: 'siren', every: [50, 110], first: [14, 30], level: 0.3, far: 0.75 },
      { name: 'carhorn', every: [22, 55], level: 0.26, far: 0.6 },
      { name: 'bike', every: [28, 60], level: 0.2, far: 0.3 },
      { name: 'gull', every: [15, 34], level: 0.34, far: 0.5 },
      { name: 'drip', every: [5, 12], level: 0.24, far: 0 },
    ],
  },
  atmosphere: {
    pace: 1.85,
    grade: { contrast: 1.12, saturation: 1.14, bloom: 0.09 },
    azimuth: 138,
    fog: 0.0012,
    tag: {
      elevation: 48,
      sun: '#ffce94',
      sunPower: 3.4,
      zenith: '#365273',
      horizon: '#91b2d8',
      cloudLight: '#e9ebea',
      cloudDark: '#374964',
      ambient: 1,
      exposure: 0.98,
    },
    abend: { ambient: 0.95, exposure: 1.1 },
    nacht: { sunPower: 1.2, ambient: 0.8, exposure: 1.5 },
  },
  camera: { pitch: 6, top: 0.02 },
  lookAround: { from: [6, 2.6, 15], to: [-5, 6, -24], far: 40 },

  quirk: { asset: 'periscope', at: [-6.2, 1.04, -22.9], size: 2.9 },
  life: [
    // Links kommen sie aus den Arkaden, zwischen Tischen, Kübeln und Laterne hindurch. Übers Netz läuft niemand
    {
      asset: 'dashers',
      pause: [6, 14],
      paths: [
        [
          [-19.4, 6.2],
          [-16, 6],
          [-9.5, 4.3],
          [6, 7.4],
          [40, 10.4],
        ],
        [
          [-19.8, 10.2],
          [-16, 10],
          [-6, 8.2],
          [7, 4.5],
          [40, 1.6],
        ],
        [
          [-18, -9.75],
          [-9.5, -9.95],
          [8, -5.4],
          [42, -6.4],
        ],
        [
          [-18, -9.75],
          [-9.5, -9.95],
          [7, -8.4],
          [42, -11.4],
        ],
      ],
    },
  ],

  look: {
    plaza: { stone: '#a8998a', band: '#87685a', line: '#f2efe6' },
    // linker Flügel und Eckbau: warmer Sandstein, rechter Flügel: heller
    rathaus: { color: '#b8925f', trim: '#c9a677', dark: '#8a6b4a', copper: '#74b39b' },
    corner: { color: '#be945c', trim: '#c9a677', dark: '#8a6b4a', copper: '#74b39b' },
    boerse: { color: '#cbb596', trim: '#d8c4a4', dark: '#8f7c66' },
    fountain: { stone: '#4a3f3b', step: '#83736a', bronze: '#4f8672' },
    lamp: '#1f3a34',
    plants: '#4c6b34',
    planter: '#2a2a2b',
    parasol: '#d9d2c0',
  },

  build(kit) {
    return buildHamburg(kit, this.look);
  },
};
