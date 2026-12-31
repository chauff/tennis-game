import { YELLOW } from '../../assets/ball-marker.js';
import { buildMeteora } from './scene.js';

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'meteora',
  name: 'Meteora',
  country: 'Griechenland',
  lonLat: [21.63, 39.72],
  mapOffset: [-14, -30],
  mapSide: 'above',
  intro:
    'Dein Platz hängt an vier Heißluftballons hoch über den Klosterfelsen von Meteora. Unter dir liegt ein Meer aus Wolken. Was ins Aus geht, kommt nicht wieder.',

  match: {
    opponent: {
      name: 'Amelia',
      speed: 5.3, // Meter pro Sekunde
      accuracy: 0.83, // 0 = macht viele Fehler, 1 = fast keine
      power: 0.6, // 0 = weich, 1 = hart
      look: {
        jacket: { color: '#6b3a1f', collar: '#efe3c8', plush: true },
        flyer: { color: '#54301b' },
        scarf: '#f4ecd8',
        trousers: true,
        bottom: '#c9b083',
        shoes: '#4a2a18',
        long: true,
        style: 'zopf',
        hair: '#a4572a',
        skin: '#e3b596',
        racket: '#d9a53c',
      },
    },
  },
  playerWear: {
    jacket: { color: '#23405c', collar: '#f3ead6', plush: true },
    flyer: { color: '#3a2418', glass: '#c9b27a' },
    scarf: '#c4302b',
    trousers: true,
    bottom: '#e9dfc6',
    shoes: '#4a2a18',
    visor: null,
    racket: '#e2a62a',
  },

  ball: { color: YELLOW, edge: 1 },

  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 5.6,
    mine: { seat: 'crate', bag: 'holdall', color: '#23405c', trim: '#d9a84a', wood: '#a87a45', towel: { colors: ['#f4efe2', '#c4302b'] }, bottle: 'thermos' }, // prettier-ignore
    theirs: { seat: 'crate', bag: 'backpack', color: '#6b3a1f', trim: '#d9a84a', roll: '#efe3c8', wood: '#a87a45', bottle: 'canteen' }, // prettier-ignore
  },

  minigame: {
    id: 'sandsaecke',
    operator: {
      jacket: { color: '#2b2a2c', rough: 0.9, button: '#2b2a2c' },
      trousers: true,
      bottom: '#1f1e20',
      shoes: '#17130f',
      kepi: { color: '#1c1b1d', band: '#1c1b1d', badge: '#1c1b1d' },
      beard: true,
      hair: '#cfcac0',
      skin: '#d3a37f',
    },
    goal: 10,
    seconds: 45,
    interval: 2.5,
    look: { cloth: '#14606b' },
  },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    label: 'Gewitter unter den Füßen',
    time: 'nacht',
    ball: { color: YELLOW },
    minigame: { goal: 12, seconds: 45 },
    atmosphere: {
      azimuth: -46,
      cover: 0.12,
      banks: 0,
      fog: 0.00012,
      nacht: {
        elevation: 26,
        sun: '#b4c8ff',
        sunPower: 1.35,
        zenith: '#060b22',
        horizon: '#2b3a63',
        cloudLight: '#8d9cc6',
        cloudDark: '#1a2140',
        ambient: 0.5,
        exposure: 1.3,
      },
    },
    look: {
      storm: true,
      cloud: '#7f8dba',
      furrow: '#141a35',
      mist: 0.4,
      deck: {
        cloth: '#5a1424',
        other: '#470f1d',
        seam: '#e6b65a',
        lines: '#fff3da',
        leather: '#4a2616',
        cane: '#8a5a30',
      },
      carriers: [
        { pattern: 'streifen', colors: ['#d9402f', '#f0a83a', '#7a1420'] },
        { pattern: 'streifen', colors: ['#1f5f8b', '#f0b84a', '#143a5c'] },
      ],
    },
    opponent: {
      look: {
        jacket: { color: '#2f2a28', collar: '#d9c8a4', plush: true },
        flyer: { color: '#26201d', glass: '#e2a62a' },
        scarf: '#e2a62a',
        trousers: true,
        bottom: '#8a7f6a',
        shoes: '#2a1c14',
        long: true,
        style: 'zopf',
        hair: '#a4572a',
        skin: '#e3b596',
        racket: '#e2a62a',
      },
    },
    playerWear: {
      jacket: { color: '#b9c3cc', collar: '#ffffff', plush: true },
      flyer: { color: '#e9e2d2', glass: '#6fa7c9' },
      scarf: '#2f7fa8',
      trousers: true,
      bottom: '#2f4460',
      shoes: '#e9e2d2',
      visor: null,
      racket: '#6fc0e0',
    },
    sound: {
      wind: 0.35,
      ready: ['thunder', 'whale'],
      calls: [{ name: 'burner', every: [9, 16], first: [3, 5], level: 0.34, far: 0.15 }],
    },
    quirk: { asset: 'cloud-whale', at: [6, -86] },
    life: [
      {
        asset: 'balloon-fleet',
        glow: 0.32,
        fire: 1.5,
        spots: [
          [-20, 12, -84, 6.5],
          [27, 16, -112, 7],
          [-60, 34, -190, 8],
          [16, 40, -230, 8],
          [58, 22, -200, 8],
          [-8, 26, -290, 8],
          [96, 60, -330, 9],
          [-120, 70, -380, 9],
          [40, 74, -430, 9],
          [-46, 60, -460, 9],
        ],
      },
    ],
  },

  sound: {
    ground: 'silk',
    wind: 0.3,
    tone: 240,
    beds: { heights: 0.5 },
    calls: [
      { name: 'burner', every: [11, 20], first: [4, 7], level: 0.32, far: 0.15 },
      { name: 'semantron', every: [38, 70], first: [10, 16], level: 0.34, far: 0.75, side: -0.3 },
      { name: 'chapel', every: [45, 90], first: [24, 40], level: 0.22, far: 0.8, side: 0.4 },
      { name: 'swift', every: [14, 30], level: 0.16, far: 0.4 },
    ],
  },
  time: 'abend',
  atmosphere: {
    azimuth: -39,
    cover: 0.28,
    banks: 0.25,
    fleece: 0.7,
    fog: 0.00016,
    wind: 0.2,
    shade: 0,
    halo: 1.3,
    abend: {
      // Kurz nach Sonnenaufgang
      elevation: 13,
      light: 24,
      sun: '#ffcf94',
      sunPower: 4.3,
      zenith: '#3f78b8',
      horizon: '#f3cfae',
      cloudLight: '#fff1e0',
      cloudDark: '#8b93bd',
      ambient: 0.85,
      exposure: 0.86,
      band: 4.2,
    },
  },
  camera: { pitch: 9, top: 0.12, upright: { pitch: 15, top: 0.28 } },
  lookAround: { from: [-7, 5, 24], to: [4, 2, -40], far: 60 },

  quirk: { asset: 'monk-angler', at: [-12.4, -19.5] },
  life: [
    {
      asset: 'balloon-fleet',
      spots: [
        [21, 10, -92, 6.5],
        [-22, 26, -120, 7],
        [8, 30, -178, 8],
        [60, 34, -210, 8],
        [-70, 30, -190, 8],
        [-6, 44, -300, 9],
        [100, 62, -360, 9],
        [34, 58, -400, 9],
        [-120, 80, -420, 10],
        [-50, 76, -480, 10],
        [150, 40, -300, 9],
      ],
    },
    { asset: 'birds', kind: 'adler', count: [1, 2], every: [16, 34] },
  ],

  look: {
    rock: '#9a8a76',
    cloud: '#ffffff',
    furrow: '#8d97c4',
    mist: 0.55,
    deck: {},
    carriers: [
      { pattern: 'krone', colors: ['#e2a62a', '#c4302b', '#fbf3df'] },
      { pattern: 'krone', colors: ['#14606b', '#e2a62a', '#fbf3df'] },
    ],
  },

  build(kit) {
    return buildMeteora(kit, this.look);
  },
};
