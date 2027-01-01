import { YELLOW } from '../../assets/ball-marker.js';
import { CHOIR, buildAthen } from './scene.js';

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: 'athen',
  name: 'Athen',
  country: 'Griechenland',
  lonLat: [23.75, 37.98],
  mapSide: 'left',
  intro:
    'Auf der Bühne des großen Konzertsaals in Athen. Holz bis unter die Decke, hinten die Orgel, ringsum leere rote Sessel. Der Ball springt auf den Dielen schnell und hoch.',
  time: 'tag',
  /** Drinnen: kein Wetter. */
  indoor: true,
  // Unter der Saaldecke ist kein Platz für Ballons
  ceremony: { acts: ['trophy', 'balls', 'flight'] },

  match: {
    opponent: {
      name: 'Nikos',
      speed: 5.4, // Meter pro Sekunde
      accuracy: 0.84, // 0 = macht viele Fehler, 1 = fast keine
      power: 0.65, // 0 = weich, 1 = hart
      look: {
        style: 'zurueck',
        polo: { base: '#fbfaf5', trim: '#372044' },
        bottom: '#17161a',
        shoes: '#f8f2ed',
        beard: true,
        hair: '#2a2320',
        skin: '#c9966f',
        racket: '#b8892f',
      },
    },
  },
  /** Was die eigene Figur hier trägt. */
  playerWear: {
    polo: { base: '#942944', trim: '#fff4cd', sleeveless: true },
    skirt: { color: '#1b1a20', trim: '#b8892f' },
    bottom: '#1b1a20',
    shoes: '#f4f0e6',
    visor: null,
    racket: '#b8892f',
  },

  // seconds: Dauer, speed und spread: Tempo (m/s) und Breite (m) seiner Schüsse, pause: Sekunden zwischen zwei Bällen, defense 0..1: wie oft der Gegner deine Bälle abfängt
  minigame: { id: 'burgen', seconds: 60, speed: 13.5, spread: 3.8, true: 0.8, pause: 1, defense: 0.62 },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    label: 'Gewitter und Stromausfall',
    time: 'nacht',
    minigame: { speed: 15.5, true: 0.9, pause: 0.7, defense: 0.72 },
    atmosphere: {
      nacht: {
        elevation: 66,
        sun: '#ffb676',
        sunPower: 0.5,
        zenith: '#2a1408',
        horizon: '#3a1e0e',
        cloudLight: '#4a2c18',
        cloudDark: '#1c0f08',
        ambient: 0.35,
        stars: 0,
        exposure: 1.15,
      },
    },
    look: { candles: true },
    // Der Saal ist voll, da kommt keiner mehr herein
    quirk: { asset: 'zeus-cloud', at: [-5.4, 6.6, -10], strike: [-9, 0.4, -13] },
    life: [{ asset: 'motes', box: [-9, 9, 0.6, 7, -13, 12], count: 170 }],
    sound: {
      beds: { hall: 0.3, rain: { level: 0.5, dull: 900 } },
      ready: ['thunder', 'applause'],
    },
  },

  /** Heller, leuchtender Ball auf dunklem Holz. */
  ball: { color: YELLOW, shine: 0.5 },

  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 6,
    mine: {
      seat: 'velvet',
      bag: 'violin',
      color: '#3a1218',
      trim: '#c9a553',
      towel: { style: 'folded', colors: ['#fbfaf5', '#5e1220'] },
      bottle: 'glass',
    },
    theirs: {
      seat: 'velvet',
      bag: 'violin',
      color: '#17161a',
      trim: '#c9a553',
      towel: { style: 'folded', colors: ['#fbfaf5', '#17161a'] },
      bottle: 'glass',
      extras: ['score'],
    },
  },

  sound: {
    ground: 'parquet',
    space: 'saal',
    beds: { hall: 0.4 },
    calls: [{ name: 'seat', every: [16, 40], level: 0.22, far: 0.3 }],
  },
  /** pause: Sekunden Stille zwischen zwei Stücken, level: Lautstärke. Das Programm steht in src/music/pieces.js. */
  concert: { pause: 120, level: 1.05 },
  atmosphere: {
    grade: { saturation: 1.025, contrast: 1.06, bloom: 0.091, vignette: 0.31 },
    azimuth: 28,
    cover: 0.95,
    fog: 0.0012,
    wind: 0,
    tag: {
      elevation: 66,
      sun: '#f0efff',
      sunPower: 2.3,
      zenith: '#5a2c12',
      horizon: '#80502c',
      cloudLight: '#9a6a40',
      cloudDark: '#46281a',
      ambient: 0.55,
      exposure: 0.95,
    },
  },
  /** Die kleine Verrücktheit dieses Orts. Runde 2 hat in `second` eine andere. */
  quirk: { asset: 'organ-bubbles', from: [0, 5.2, -21, 4.8, 2.4] },

  life: [
    // Staub im Licht der Strahler
    { asset: 'motes', box: [-9, 9, 0.6, 7, -13, 12], count: 170 },
    // Ab und zu kommt jemand über die Treppe auf die Chorempore, schaut eine Weile zu und geht wieder
    {
      asset: 'latecomers',
      way: [
        [16, -18.8],
        [CHOIR.stairs[1], -18],
        [CHOIR.stairs[0] - 0.3, -17.82],
      ],
      seats: [3, 9],
      lane: -17.8,
      row: -18.33,
      floor: CHOIR.floor,
    },
  ],
  camera: { pitch: 8, top: 0.02 },
  lookAround: { from: [-7, 5, 24], to: [1, 3, -14], far: 40 },

  look: {
    wood: '#ad7236',
    edge: '#e2b978',
    ceiling: '#7c3c1c',
    /** Dunkles Parkett, damit sich der helle Ball abhebt. */
    floor: '#38200f',
    lines: '#f1e6d2',
    seat: '#2c2127',
    seatSide: '#b0402a',
  },

  build(kit) {
    return buildAthen(kit, this.look, this.concert);
  },
};
