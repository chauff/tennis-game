import { buildLapland } from './scene.js';

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'lapland',
  name: 'Lappland',
  country: 'Finnland',
  lonLat: [27.2, 68.5],
  mapOffset: [0, 46],
  mapSide: 'left',
  intro:
    'Polarnacht auf einem zugefrorenen See. Der Platz ist lila Eis mit ein paar Schneeflecken, im Wald hängt Nebel, darüber tanzen die Nordlichter. Hinter dem Platz fressen drei Rentiere ihr Heu. Bälle im Aus bleiben im Schnee stecken.',

  match: {
    opponent: {
      name: 'Aino',
      speed: 5, // Meter pro Sekunde
      accuracy: 0.8, // 0 = macht viele Fehler, 1 = fast keine
      power: 0.6, // 0 = weich, 1 = hart
      look: {
        style: 'flechte',
        parka: '#b32430',
        yoke: '#7d1720',
        fur: '#d9cbb4',
        bottom: '#2b3038',
        shoes: '#c9bda8',
        beanie: '#e9e4d8',
        band: '#b32430',
        gloves: '#e9e4d8',
        hair: '#d9b36a',
        skin: '#ecc7ad',
        long: true,
        racket: '#f2c53d',
      },
    },
  },
  /** Was die eigene Figur hier trägt. */
  playerWear: {
    parka: '#d08a1c',
    yoke: '#3a3f47',
    fur: '#cdbb9e',
    visor: null,
    bottom: '#34455c',
    shoes: '#4a3526',
    beanie: '#2f5f7d',
    band: '#f3ece0',
    gloves: '#2a2c33',
  },

  minigame: {
    id: 'schneemann',
    operator: {
      parka: '#24507c',
      yoke: '#17304c',
      fur: '#e4d6bd',
      bottom: '#2b3038',
      shoes: '#4a3526',
      beanie: '#c8402f',
      band: '#f3ece0',
      gloves: '#c8402f',
      beard: true,
      hair: '#a8713a',
      skin: '#e6b99a',
    },
    seconds: 45,
    interval: 2.6,
  },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    label: 'Wintermorgen mit Huskys',
    time: 'tag',
    minigame: { interval: 2.4 },
    atmosphere: {
      azimuth: 13, // tief über dem Wald, auch auf dem Handy im Bild
      cover: 0.3,
      banks: 0.5,
      fleece: 0.7,
      fog: 0.0016,
      haze: 0.25,
      glare: 0.55,
      halo: 1.3,
      beams: 0.4,
      flurry: 0.05, // Eiskristalle in der Luft
      tag: {
        elevation: 6.5,
        light: 11,
        sun: '#ffc48a',
        sunPower: 4.6,
        zenith: '#2f6cb4',
        horizon: '#f3cdb4',
        cloudLight: '#ffd9c0',
        cloudDark: '#8d95b8',
        ambient: 0.62,
        exposure: 0.82,
      },
    },
    look: { mist: '#ffdcc4', mistiness: 0.28, ice: '#3a4a78', deep: '#6f93bc' },
    quirk: { asset: 'ice-bear', at: [6, -24.6], range: [2.7, 1.5], size: 1.35 },
    life: [
      // Der Schlitten kommt weit hinten aus dem Wald, fährt hinter dem Platz vorbei und links hinaus
      {
        asset: 'husky-sled',
        path: [
          [32, -66], // hinter dem Haus
          [22, -78],
          [6, -88],
          [-5, -74],
          [-2, -52],
          [2, -34],
          [-1, -24.5],
          [-9, -20.5],
          [-15, -13],
          [-22, -4],
          [-34, 6],
        ],
      },
    ],
    sound: {
      beds: { whistle: 0.3 },
      calls: [
        { name: 'ice', every: [13, 30], first: [4, 10], level: 0.42, far: 0.45 },
        { name: 'tit', every: [6, 15], first: [2, 6], level: 0.26, far: 0.35 },
        { name: 'crow', every: [22, 45], level: 0.24, far: 0.6 },
      ],
    },
  },

  // leuchtet, damit man ihn im Nebel sieht
  ball: { shine: 0.85 },

  time: 'nacht', // hier ist immer Nacht
  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 5.85,
    mine: {
      seat: 'sled',
      bag: 'backpack',
      roll: '#cdbb9e',
      towel: { colors: ['#2f5f7d', '#f3ece0'] },
      bottle: 'thermos',
      extras: ['lantern'],
    },
    theirs: {
      seat: 'sled',
      bag: 'backpack',
      roll: '#d9cbb4',
      towel: { colors: ['#e9e4d8', '#b32430'] },
      bottle: 'thermos',
      extras: ['woolly'],
    },
  },

  sound: {
    ground: 'ice',
    net: 'net-frost',
    racket: { pitch: 1.2 }, // in der Kälte ist die Bespannung hart
    beds: { whistle: 0.8 },
    calls: [
      { name: 'ice', every: [13, 30], first: [4, 10], level: 0.42, far: 0.45 },
      { name: 'owl', every: [25, 55], first: [10, 22], level: 0.34, far: 0.5 },
      // Die Glöckchen der Rentiere
      { name: 'jingle', every: [6, 16], level: 0.24, far: 0.35, side: 0 },
    ],
  },
  atmosphere: {
    flurry: 0.26,
    grade: { saturation: 1.13, contrast: 1.09, bloom: 0.09 },
    banks: 0, // hier gehört der Himmel den Nordlichtern
    azimuth: 205,
    cover: 0.2,
    fog: 0.0105, // Nebel: So dicht, dass die Berge verschwinden, der Platz aber klar bleibt
    haze: 1,
    snowCover: 1,
    aurora: 1,
    nacht: {
      elevation: 36,
      sun: '#b4cdf5',
      sunPower: 1.36,
      zenith: '#050d20',
      horizon: '#285679',
      ambient: 0.85,
      exposure: 1.2,
    },
  },
  camera: { pitch: 5, top: 0.02 },

  // drei Rentiere fressen hinter dem Platz Heu, ab und zu bringt ein Junge Möhren aus dem Haus
  /** Die kleine Verrücktheit dieses Orts. Runde 2 hat in `second` eine andere. */
  quirk: {
    asset: 'penguins',
    spots: [
      [8.5, -11.4],
      [8.35, -10.3],
      [8.6, -9.3],
      [8.4, -8.2],
      [8.7, -6.2],
    ],
    face: 1.57,
    luggage: [8.9, -5.3, -0.9],
  },

  life: [{ asset: 'reindeer-feeding', at: [-0.2, -22.9], every: [30, 55], first: [6, 10] }],

  look: {
    mist: '#7fa6b4',
    ice: '#1a1230',
    deep: '#33265c',
    court: '#621a80',
    courtDeep: '#9a3cba',
    courtSnow: 0.5,
    lines: '#f2f6f6',
    house: { clad: '#2d2926', warm: '#a87848' },
    land: { grass: '#8f9aa6', dry: '#98a2ad', heather: '#8a96a3', rock: '#a3adb9', forest: '#55636b' },
  },

  build(kit) {
    return buildLapland(kit, this.look);
  },
};
