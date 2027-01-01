import { GOLD, YELLOW } from '../../assets/ball-marker.js';
import { buildSkagen } from './scene.js';

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'skagen',
  name: 'Skagen',
  country: 'Dänemark',
  lonLat: [10.6, 57.74],
  mapSide: 'right',
  intro:
    'Hochsommer an der Nordspitze Dänemarks, wo Nordsee und Ostsee zusammentreffen. Das Feld ist in den Sand gezogen: Der Ball springt träge, das Laufen ist schwer, und der Wind bläst von links.',

  match: {
    opponent: {
      name: 'Mads',
      speed: 5.4, // Meter pro Sekunde auf festem Boden, im Sand weniger (siehe look.pace)
      accuracy: 0.8, // 0 = macht viele Fehler, 1 = fast keine
      power: 0.55, // 0 = weich, 1 = hart
      look: {
        knit: { base: '#8f2430', pattern: '#f1ebdd', accent: '#1d2c47' },
        bottom: '#5f6b47',
        barefoot: true,
        hair: '#a8713a',
        skin: '#e2b08d',
        beard: true,
        racket: '#e9e4d8',
      },
    },
  },
  /** Was die eigene Figur hier trägt. */
  playerWear: {
    knit: { base: '#20345a', pattern: '#f3ecdd', accent: '#c0392f' },
    bottom: '#3d5a75',
    barefoot: true,
    visor: null,
  },

  // Auf hellem Sand sieht man einen gelben Ball kaum. Dunkles Gold mit kräftigem Rand hebt sich ab
  ball: { color: GOLD, ring: '#b87a00', edge: 1 },

  // seconds: so lange hat man höchstens, um alle Paare zu finden
  minigame: {
    id: 'memory',
    operator: {
      knit: { base: '#efe7d3', pattern: '#24405f', accent: '#24405f' },
      trousers: true,
      bottom: '#24344a',
      shoes: '#6a4326',
      beanie: '#c8402f',
      band: '#a3322c',
      beard: true,
      hair: '#c9c4b8',
      skin: '#d9a27c',
    },
    seconds: 88,
    interval: 2.6,
    feed: [0.8, 2.2],
  },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    label: 'Lagerfeuer am Strand',
    ball: { color: YELLOW },
    time: 'abend',
    minigame: { seconds: 80 },
    atmosphere: {
      azimuth: 155,
      cover: 0.42,
      disc: false,
      fog: 0.0003,
      wind: 0.4,
      abend: {
        elevation: 24,
        sun: '#8f9fe0',
        sunPower: 1.35,
        zenith: '#0b1530',
        horizon: '#75606c',
        cloudLight: '#6c6480',
        cloudDark: '#121a30',
        ambient: 0.62,
        exposure: 1.2,
      },
    },
    look: {
      waves: 0.9,
      foam: 0.6,
      lightship: true,
      drift: 0,
      gusts: 0.12,
      push: 0.2,
      northSea: '#0b1c2c',
      balticSea: '#173848',
      surf: ['#22404e', '#3b6a74'],
    },
    quirk: { asset: 'saucer', at: [0.6, -28], height: 8 },
    life: [
      // fires: [x, z, Leute, Drehung der Runde], die ersten sechs beleuchten auch ihre Umgebung
      {
        asset: 'campfires',
        fires: [
          [11.3, -5.5, 4, -0.5],
          [-11.4, -7.5, 4, 0.5],
          [11.6, 6.4, 4, -0.6],
          [-12, 7.1, 4, 0.6],
          [-6.2, -23.5, 5, 0.2],
          [7.6, -21.5, 5, -0.2],
          [1.8, -32, 4, 0],
          [-5.2, -38, 4, 0.3],
          [9, -39, 4, -0.3],
          [3.8, -49, 3, 0],
        ],
      },
      {
        asset: 'onlookers',
        spots: [
          [9.4, -7.6],
          [13.2, -9.2, 2.6],
          [-13.6, -10.2, -2.4],
          [-9.5, -5.2],
          [-3.6, -26.4, 1.2],
          [10.2, -24, 0.6],
          [4.9, -23.2, -0.9],
          [13.8, 8.9, 2.4],
        ],
        hold: ['mug', null, 'mug'],
        wear: 'strand',
        from: 3,
        watch: 0.6,
      },
      {
        asset: 'seals',
        spots: [
          [5.8, -58, 1.2],
          [2.6, -61, -0.4],
        ],
      },
      { asset: 'birds', kind: 'moewe', count: [1, 2], every: [18, 40] },
    ],
    sound: {
      wind: 0.3,
      tone: 420,
      beds: { surf: 0.8, fire: 0.9, chatter: 0.4 },
      calls: [
        { name: 'giggle', every: [9, 22], first: [4, 9], level: 0.16, far: 0.3 },
        { name: 'crackle', every: [2, 6], level: 0.2, far: 0.2 },
        { name: 'shiphorn', every: [50, 90], first: [12, 20], level: 0.26, far: 0.8, side: -0.4 },
      ],
      ready: ['applause'],
    },
  },

  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 6.3,
    mine: { bag: 'basket', towel: { style: 'flat' }, bottle: 'glass', extras: ['shoes'], shoes: '#e9e4d8' },
    theirs: {
      bag: 'backpack',
      trim: '#6b4226',
      towel: { style: 'flat' },
      bottle: 'thermos',
      extras: ['shoes'],
      shoes: '#8a5a34',
    },
  },

  sound: {
    ground: 'sand',
    racket: { pitch: 0.86, soft: 0.7 }, // der Ball ist schwer von Sand
    wind: 0.6,
    tone: 480,
    beds: { surf: 1.1 },
    calls: [
      { name: 'gull', every: [9, 22], first: [2, 8], level: 0.42, far: 0.35, when: ['tag', 'abend'] },
      { name: 'flutter', every: [7, 17], level: 0.26, far: 0.3, side: 0.5 }, // die Drachen
    ],
  },
  // wind: So stark weht es hier mindestens. Der Ball driftet davon nach rechts, siehe `push`.
  atmosphere: {
    headwind: 0.94,
    pennant: '#e94c3e',
    banks: 0.64,
    pace: 1.54,
    grade: { saturation: 1.145, contrast: 1.095 },
    azimuth: 140,
    cover: 0.37,
    fog: 0.00022,
    wind: 0.8,
    shade: 0.5,
    tag: {
      elevation: 30,
      sun: '#fff0d6',
      sunPower: 4.1,
      zenith: '#0b5696',
      horizon: '#77bddb',
      ambient: 0.85,
      exposure: 0.86,
    },
    abend: { ambient: 0.95 },
    nacht: { sunPower: 1.5, ambient: 0.9, exposure: 1.5 },
  },
  camera: { pitch: 6, top: 0.03 },
  lookAround: { from: [-13, 5, 20], to: [2, 0.5, -14], far: 80 },

  /** Die kleine Verrücktheit dieses Orts. Runde 2 hat in `second` eine andere. */
  quirk: { asset: 'ball-artist', at: [-7.4, -11], face: -1.9 },

  life: [
    // Robben als [x, z, Drehung]
    {
      asset: 'seals',
      spots: [
        [9.2, -18, 1.2],
        [12, -21.5, -0.4],
        [-11.8, -19.5, -1.7],
      ],
    },
    // path: Rundweg der spielenden Hunde neben dem Feld
    {
      asset: 'dogs',
      path: [
        [8.2, -8],
        [9.6, -11.6],
        [12.4, -11],
        [12.8, -7],
        [11.2, -3.6],
        [12.2, 0.4],
        [10, 2.6],
        [8, -0.8],
        [9.4, -4.6],
      ],
    },
    // Kinder als [x, z], ihre Drachen stehen im Wind weiter rechts
    {
      asset: 'kite-children',
      spots: [
        [-6.5, -23],
        [2.5, -27],
      ],
    },
    { asset: 'birds', kind: 'moewe', count: [1, 3], every: [10, 24] },
  ],

  look: {
    northSea: '#0a2836',
    balticSea: '#2a7480',
    surf: ['#1c4c5a', '#4ba3a6'],
    waves: 1.5,
    sand: '#cdb68a',
    wetSand: '#84704f',
    lines: '#5f4a30',
    boat: '#2c5f7c',
    pace: 0.78, // Laufen im Sand: 1 = wie auf festem Boden
    lee: 0.8, // Der Wind kommt von links: Dort bricht die Brandung kräftig, rechts im Windschatten ist es ruhiger
    push: 1.25, // So stark schiebt der Wind den Ball nach rechts (Meter pro Sekunde, jede Sekunde)
    windSense: [0.4, 0.85], // wie viel davon man selbst und der Gegner beim Schlag von allein ausgleicht (0..1)
    drift: 0.4, // treibender Sand: 0 = keiner, 1 = Sandsturm
    gusts: 0.45, // Böen: So stark schwankt der Wind von Schlag zu Schlag
  },

  build(kit) {
    return buildSkagen(kit, this.look);
  },
};
