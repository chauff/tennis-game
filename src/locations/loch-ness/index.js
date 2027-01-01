import { buildLochNess } from './scene.js';

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'loch-ness',
  name: 'Loch Ness',
  country: 'Schottland',
  lonLat: [-4.45, 57.32],
  mapOffset: [-12, -26],
  mapSide: 'above',
  intro: 'Gespielt wird auf einem schwimmenden Ponton. Geht der Ball ins Aus, landet er im See.',

  match: {
    opponent: {
      name: 'Hamish',
      speed: 4.5, // Meter pro Sekunde
      accuracy: 0.72, // 0 = macht viele Fehler, 1 = fast keine
      power: 0.5, // 0 = weich, 1 = hart
      look: {
        polo: { base: '#206357', trim: '#ffcb68' },
        bottom: '#eef3ed',
        shoes: '#f6f7f3',
        hair: '#a4461f',
        skin: '#e3b596',
        beard: true,
      },
    },
  },

  minigame: {
    id: 'dosen',
    operator: {
      jacket: { color: '#994337', collar: '#1f2c42' },
      trousers: true,
      bottom: '#243444',
      shoes: '#2a1c14',
      beanie: '#1f2c42',
      band: '#8c1f2c',
      beard: true,
      hair: '#b3aea4',
      skin: '#e6b99a',
    },
    goal: 8,
    seconds: 46,
    interval: 2.5,
  },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    label: 'Stürmische Nacht',
    time: 'nacht',
    weather: 'sturm',
    playerWear: { raincoat: { color: '#f0a535', trim: '#28374f' }, visor: null, bottom: '#28374f', shoes: '#263440' },
    opponent: {
      look: {
        raincoat: { color: '#528c88', trim: '#fbf7da' },
        bottom: '#202c36',
        shoes: '#202c36',
        hair: '#a4461f',
        skin: '#e3b596',
        beard: true,
      },
    },
    minigame: { seconds: 44 },
    atmosphere: {
      azimuth: 168,
      wet: 0.6,
      nacht: {
        elevation: 24,
        horizon: '#3a5068',
        zenith: '#0b1731',
        cloudLight: '#8fa9cc',
        cloudDark: '#0f1a2c',
        sunPower: 1.7,
        ambient: 0.46,
      },
    },
    look: { waves: 1.5, foam: 0.8, lamps: 8, mist: 1.4, spray: true },
    quirk: { asset: 'bed-boat', at: [-11, -20], range: [1.6, 2] },
    life: [
      { asset: 'moths' },
      // Ruderer mit Laternen, die das Wasser absuchen
      {
        asset: 'rowers',
        count: 4,
        speed: 0.95,
        lamps: true,
        crew: 'oilskins',
        path: [
          [-17, -6],
          [-19, -27],
          [-3, -33],
          [7, -41],
          [22, -50],
          [20, -72],
          [-10, -80],
          [-36, -62],
          [-38, -30],
          [-29, -8],
        ],
      },
      { asset: 'piper', at: [11.4, -27.2], face: 2.75, level: 0.4, pause: 40 },
    ],
    sound: {
      wind: 0.95,
      tone: 260,
      beds: { lap: 1.15, surf: 0.22, whistle: 0.18 },
      calls: [
        { name: 'creak', every: [3, 8], level: 0.22, far: 0 },
        { name: 'oars', every: [4, 9], level: 0.2, far: 0.35, side: 0.6 },
        { name: 'tawny', every: [25, 50], level: 0.26, far: 0.6 },
      ],
    },
  },

  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 5.72,
    mine: {
      seat: 'crate',
      bag: 'sport',
      color: '#27405a',
      trim: '#d5e04a',
      towel: { colors: ['#f4f2ec', '#27405a'] },
      bottle: 'sport',
    },
    theirs: { seat: 'crate', bag: 'backpack', color: '#6f6a48', trim: '#8a5a30', roll: '#2f7a58', bottle: 'canteen' },
  },

  sound: {
    ground: 'wood',
    wind: 0.55,
    tone: 320,
    beds: { lap: 0.75 },
    calls: [
      { name: 'curlew', every: [22, 45], first: [6, 14], level: 0.32, far: 0.5, when: ['tag', 'abend'] },
      { name: 'sheep', every: [16, 38], first: [12, 24], level: 0.3, far: 0.55, side: 0.7, when: ['tag', 'abend'] },
      { name: 'creak', every: [9, 22], level: 0.13, far: 0 },
      { name: 'tawny', every: [25, 50], level: 0.3, far: 0.6, when: 'nacht' },
    ],
  },
  atmosphere: {
    azimuth: -4.5,
    cover: 0.28,
    banks: 0.26,
    fog: 0.00048,
    wind: 0.37,
    pace: 1.4,
    glare: 0.38,
    halo: 0.75,
    beams: 0.38,
    headwind: 0.66,
    pennant: '#e77b46',
    changing: [
      { last: 14, gust: 0.24, mist: 0.12 },
      { last: 11, gust: 0.81, mist: 0.38, gloom: 0.28 },
      { last: 9, gust: 0.55, mist: 0.58, gloom: 0.47, rain: 0.42 },
      { last: 16, gust: 0.18, mist: 0.46 },
      { last: 12, gust: 0.4 },
    ],
    tag: {
      elevation: 5.2,
      light: 32,
      sun: '#ffcd91',
      sunPower: 4.25,
      zenith: '#274c86',
      horizon: '#efb9a2',
      cloudLight: '#ffe0bd',
      cloudDark: '#817c99',
      ambient: 0.87,
      exposure: 0.835,
      grade: { bloom: 0.084, saturation: 1.1 },
    },
  },

  // Bausteine aus src/assets, die ab und zu auftauchen. Zeiten in Sekunden, [mindestens, höchstens].
  /** Die kleine Verrücktheit dieses Orts. Runde 2 hat in `second` eine andere. */
  quirk: { asset: 'phone-boat', at: [-13, -34] },

  life: [
    // Herbstlaub weht von den Hängen auf den See, links und rechts vom Steg
    { asset: 'falling', area: [-24, -8, -30, 6], y: -0.6, floats: true, count: 14 },
    { asset: 'falling', area: [8, 20, -30, 4], y: -0.6, floats: true, count: 10 },
    // Ein kleines Segelboot weit hinten: [x von, x bis, z]
    { asset: 'sails', lanes: [[-70, 60, -210]], speed: [1.2, 1.8], size: 1.1 },
    { asset: 'birds', kind: 'moewe', count: [1, 2], every: [14, 32] },
    // Er spielt am Ufer, und wenn draußen das Telefon klingelt, rudert er hin
    {
      asset: 'piper',
      at: [11.4, -27.2],
      face: 2.75,
      level: 0.4,
      pause: 40,
      phone: {
        mooring: [7.1, -27.2],
        shore: [8.9, -27.1],
        loop: [
          [-17.6, -29.6],
          [-15.8, -26],
          [-10, -24.8],
          [-2, -23.8],
          [4, -23],
          [6.6, -24.4],
        ],
      },
    },
    { asset: 'stone-thrower', at: [14.6, -24.3], aim: [9.5, 18, -20.5, -15] },
  ],

  look: {
    water: '#0d1413', // Torf färbt den See fast schwarz
    waves: 1,
    mist: 0.6,
    boat: '#2f5d6b',
    land: { grass: '#525730', dry: '#7d6a35', heather: '#5a3a3c', rock: '#5f5a52', forest: '#232f16' },
    deck: {
      wood: '#a78867',
      paint: '#a84e37',
      edgePaint: '#256361',
      lines: '#fff7dd',
      wear: 0.52,
      floats: '#22303a',
    },
  },

  build(kit) {
    return buildLochNess(kit, this.look);
  },
};
