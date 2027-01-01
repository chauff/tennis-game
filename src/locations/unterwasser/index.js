import { build } from './scene.js';

const CORAL = { pink: '#ff5f8f', orange: '#ff7d3a', violet: '#a45cff', blue: '#3f8bff', mint: '#3fe0b4', yellow: '#ffc93f', red: '#e8344a' }; // prettier-ignore

/** Letzte Station: Baiae, die versunkene römische Stadt bei Neapel, als verzauberte Unterwasserwelt. */
export default {
  id: 'unterwasser',
  name: 'Baiae',
  country: 'Italien',
  lonLat: [14.07, 40.82],
  mapOffset: [16, 30],
  mapNudge: [-24, 0],
  mapSide: 'below',
  intro:
    'Vor Neapel liegt Baiae, die Stadt der römischen Kaiser, auf dem Grund des Meeres. Heute Nacht erwacht sie: Perlen leuchten, und auf dem alten Mosaik wartet Nerea.',

  // Unter Wasser ist immer dasselbe Licht
  time: 'tag',
  weather: 'klar',

  match: {
    opponent: {
      name: 'Nerea',
      speed: 5,
      accuracy: 0.84,
      power: 0.6,
      look: {
        style: 'flechte',
        scales: { base: '#5a35d8', shine: '#5ff0e2' },
        veil: { color: '#6b48e8', trim: '#7ff0ff' },
        crown: { color: '#ffc24a', pearl: '#f2fbff' },
        bottom: '#4a2f9a',
        hair: '#c4401f',
        skin: '#e9b99a',
        long: true,
        barefoot: true,
        racket: '#ffc24a',
      },
    },
  },
  // Perlenfang: `life` sind die Sekunden, die eine Muschel am Anfang und am Ende offen bleibt
  minigame: {
    id: 'perlen',
    operator: {
      style: 'dutt',
      scales: { base: '#e0461f', shine: '#ffd76a' },
      veil: { color: '#ff7a2e', trim: '#ffe9a0' },
      crown: { color: '#ffc24a', pearl: '#ffffff' },
      bottom: '#a34a12',
      barefoot: true,
      long: true,
      hair: '#efe3c8',
      skin: '#dba883',
    },
    goal: 12,
    seconds: 45,
    interval: 2.5,
    feed: [0.6, 2],
    life: [6, 4.6],
  },
  playerWear: {
    scales: { base: '#b3126e', shine: '#ff8fe0' },
    veil: { color: '#e02a92', trim: '#ffc4ec' },
    crown: { color: '#ff8a5c', pearl: '#fff4ea' },
    bottom: '#8f1060',
    visor: null,
    barefoot: true,
    racket: '#ffc9f0',
  },
  ball: { shine: 0.95, ring: '#fff2a0' },

  // Beide sitzen auf Muscheln, ihre Sachen liegen in Netzen und Truhen der alten Stadt
  gear: {
    x: 6.4,
    mine: {
      seat: 'shell',
      seatColor: '#f7b8b4',
      bag: 'chest',
      towel: { style: 'folded', colors: ['#ffe0f2', '#c21a7a'] },
      bottle: 'amphora',
      extras: ['pearls'],
      color: '#c21a7a',
      trim: '#e0ad4c',
    },
    theirs: {
      seat: 'shell',
      seatColor: '#b9b4f2',
      bag: 'chest',
      towel: { style: 'folded', colors: ['#d5fff8', '#5a35d8'] },
      bottle: 'amphora',
      extras: ['pearls'],
      color: '#5a35d8',
      trim: '#e0ad4c',
    },
  },

  sound: {
    ground: 'sunken',
    net: 'net-sea',
    space: 'tiefsee',
    wind: 0.15,
    tone: 160,
    beds: { deep: 0.9 },
    calls: [
      { name: 'whale', every: [18, 36], first: [4, 9], level: 0.34, far: 0.55 },
      { name: 'chimes', every: [11, 24], first: [2, 5], level: 0.16, far: 0.3 },
      { name: 'dolphin', every: [24, 50], level: 0.12, far: 0.6 },
    ],
    racket: { pitch: 0.72, soft: 0.55 },
  },
  atmosphere: {
    grade: { contrast: 1.095, saturation: 1.055, bloom: 0.087, vignette: 0.39 },
    azimuth: 200,
    cover: 0,
    shade: 0, // hier unten sieht man keine Wolken, das Licht bewegen die Wellen
    fog: 0.012,
    wind: 0,
    tag: {
      elevation: 74,
      sun: '#d7faff',
      sunPower: 1.5,
      zenith: '#6fcfe0',
      horizon: '#095384',
      cloudLight: '#8fe9e6',
      cloudDark: '#2a90a8',
      ambient: 0.6,
      exposure: 0.95,
    },
  },

  // Unter Wasser fliegt kein Papier: Bei der Siegerehrung sprudeln Perlen
  // Unter Wasser steigen Perlen statt Funken, und ein Rochen aus Licht schwimmt über den Platz
  ceremony: { water: true, acts: ['flight'], creature: 'manta' },
  camera: { pitch: 7, top: 0.06, upright: { pitch: 15, top: 0.28 } },
  lookAround: { from: [-7, 5, 20], to: [3, 3, -30], far: 60 },

  quirk: {
    asset: 'octopus-rider',
    path: [
      [-20, -19],
      [0, -18.6],
      [20, -19],
      [30, -30],
      [26, -46],
      [0, -52],
      [-26, -46],
      [-30, -30],
    ],
  },
  life: [
    {
      asset: 'jellyfish',
      count: 30,
      size: [0.35, 1.1],
      areas: [
        [-13, 4.5, -14, 5, 5],
        [13.5, 4.5, -15, 5, 5],
        [-18, 6, -30, 7, 8],
        [18, 6, -32, 7, 8],
        [0, 12, -40, 12, 5],
      ],
    },
    {
      asset: 'fish-schools',
      schools: [
        // Goldstriemen ziehen durch den Bogen der Festhalle
        { path: [[-14, 5, -20], [-4, 9, -23], [0, 10.5, -28], [8, 11, -36], [24, 9, -34], [22, 5, -18], [13, 4, -13], [15, 8, -24], [0, 13, -34], [-16, 8, -34]], count: 110, size: 0.62, color: '#ffd95a', back: '#1f6fe0', stripe: '#ff8a1f', speed: 2.2, spread: [1.5, 1, 4.5] }, // prettier-ignore
        // Orangerote Fahnenbarsche über den Riffen
        { path: [[-10.5, 2.6, -8], [-12, 3.6, -14], [-17, 5, -18], [-17, 5.4, -10], [-13, 3.4, -4]], count: 46, size: 0.4, color: '#ff8a4a', back: '#e2407a', stripe: '#ffd0e4', high: 0.44, speed: 0.8, spread: [1.2, 0.7, 2.4], glow: 0.5 }, // prettier-ignore
        { path: [[10.5, 2.6, -9], [13, 3.4, -5], [17, 5.4, -11], [17, 5, -19], [12, 3.6, -15]], count: 46, size: 0.4, color: '#7ad8ff', back: '#3a5bff', stripe: '#ffe25a', high: 0.5, speed: 0.8, spread: [1.2, 0.7, 2.4], glow: 0.5 }, // prettier-ignore
      ],
    },
    {
      asset: 'gliders',
      list: [
        { kind: 'manta', size: 7, speed: 2, start: 0.1, path: [[-30, 13, -34], [-8, 15, -44], [16, 14, -46], [36, 12, -36], [30, 15, -62], [0, 17, -66], [-32, 15, -58]] }, // prettier-ignore
        { kind: 'manta', size: 4.5, speed: 1.7, start: 0.62, path: [[-34, 10, -48], [-10, 13, -52], [18, 11, -40], [30, 12, -56], [0, 14, -72]] }, // prettier-ignore
        { kind: 'turtle', size: 1.9, speed: 0.8, start: 0.2, path: [[-12, 5, -20], [-7, 8, -24], [4, 9.6, -24], [13, 6.5, -20], [18, 6, -26], [6, 11, -40], [-14, 8, -36]] }, // prettier-ignore
      ],
    },
    // Neugierige Fische, die ganz nah an der Kamera vorbeischwimmen
    {
      asset: 'visitors',
      species: [
        { count: 16, size: 0.42, color: '#ffd95a', back: '#1f6fe0', stripe: '#ff8a1f', high: 0.44, speed: 2.4, spread: [0.5, 0.6, 1.7], glow: 0.3 }, // prettier-ignore
        { count: 1, size: 0.95, color: '#ff9ad8', back: '#6a3df0', stripe: '#ffcf6a', high: 0.46, speed: 1.7, veil: 2.4, glow: 0.35 }, // prettier-ignore
        { count: 12, size: 0.36, color: '#7ff0ff', back: '#5a35d8', stripe: '#ff7ad0', high: 0.52, speed: 2.1, spread: [0.5, 0.6, 1.5], glow: 0.4 }, // prettier-ignore
        { count: 2, size: 0.75, color: '#fff2e0', back: '#ff6a2a', stripe: '#ffffff', high: 0.5, speed: 1.8, spread: [0.3, 0.5, 0.9], veil: 1.7, glow: 0.3 }, // prettier-ignore
      ],
    },
    // Aus dem vulkanischen Boden perlt überall Gas
    { asset: 'bubbles', vents: [[-9.4, -0.5, -9.5, 7], [9.6, -0.5, -10, 7], [-9.2, -0.5, 5, 4], [9.4, -0.5, 6, 4], [-14, 0.5, -22, 6], [14, 0.5, -23, 6], [4.6, 0, -20.4, 3]] }, // prettier-ignore
    { asset: 'fireflies', areas: [[-9, 0.6, -8, 6], [9, 0.6, -8, 6], [0, 1, -21, 8], [-12, 2, -20, 8], [12, 2, -20, 8]], count: 90, color: '#7affe8', size: 0.05 }, // prettier-ignore
  ],

  look: {
    gold: '#d9a648',
    water: { deep: '#0a3563', far: '#0f5c8a', near: '#1f93b4', top: '#9df5ea' },
    /** Zaubernacht im Finale: Farben des Wassers, Anteil von Sonne und Lichtnetz, die übrig bleiben. */
    night: { water: { deep: '#02051c', far: '#081446', near: '#0d1b5e', top: '#1a2f7c' }, moon: '#a9c4ff', light: 0.3, net: 0.3, beams: 0.1 }, // prettier-ignore
    sunFrom: [10, 74, 22],
    caustics: { at: [6, 46, 10], to: [0, 0, -7], radius: 34, color: '#f4fbe8', power: 4.4 },
    /** Weiches, warmes Licht von vorn, damit die Haut der Spieler nicht grün wirkt. */
    fill: { color: '#ffc9a8', power: 0.75, from: [-6, 9, 22] },
    beam: '#a8fff0',
    beamStrength: 0.3,
    /** [x, z, Breite, Stärke] */
    beams: [
      [-16, -14, 5, 0.8],
      [-9, -26, 4, 1],
      [-3, -36, 6, 0.9],
      [5, -24, 3.4, 0.8],
      [12, -30, 6, 1],
      [19, -16, 5, 0.8],
      [-24, -36, 8, 0.9],
      [26, -44, 9, 0.9],
      [2, -60, 12, 0.8],
      [-14, -4, 3, 0.45],
      [13, -6, 3, 0.45],
    ],
    sand: '#b9a983',
    rock: '#6f6a78',
    crust: '#a8557a',
    court: {},
    villa: {},
    villaAt: [0, -0.7, -27],
    shell: { size: 4.2 },
    shellAt: [0, 0, -30.2],
    statues: [
      { who: 'baios', at: [-9.6, -4.5], yaw: 0.9 },
      { who: 'octavia', at: [9.6, -4.5], yaw: -0.9 },
      { who: 'bacchus', at: [9.7, -14.5], yaw: -0.6 },
      { who: 'antonia', at: [-9.7, -14.5], yaw: 0.6 },
    ],
    city: {
      domes: [
        [-31, -84, 9, 17],
        [37, -96, 12, 20],
        [15, -112, 8, 24],
        [-62, -100, 12, 24],
      ],
      arcades: [
        [-6, -92, 9, 13, 0.1],
        [-60, -70, 7, 15, 0.7],
        [62, -72, 7, 14, -0.6],
      ],
      towers: [
        [-18, -104, 34, 4],
        [24, -84, 26, 3.4],
        [-48, -104, 38, 5],
        [58, -110, 36, 5],
      ],
    },
    reef: {
      glow: 1.15,
      avoid: 2.3,
      patches: [
        ...[-1, 1].flatMap((s) => [
          {
            kind: 'geweih',
            colors: [CORAL.pink, CORAL.orange, CORAL.violet],
            at: [s * 13, -8],
            r: 5,
            count: 16,
            size: [0.8, 1.5],
          },
          {
            kind: 'geweih',
            colors: [CORAL.blue, CORAL.violet, CORAL.mint],
            at: [s * 16, -20],
            r: 6,
            count: 16,
            size: [1.1, 2.2],
          },
          {
            kind: 'faecher',
            colors: [CORAL.violet, CORAL.red, CORAL.yellow],
            at: [s * 12.5, -12],
            r: 5,
            count: 9,
            size: [0.9, 1.7],
          },
          { kind: 'faecher', colors: [CORAL.pink, CORAL.orange], at: [s * 18, -28], r: 6, count: 9, size: [1.4, 2.6] },
          {
            kind: 'hirn',
            colors: [CORAL.mint, CORAL.yellow, CORAL.pink],
            at: [s * 11.8, -6],
            r: 6,
            count: 12,
            size: [0.6, 1.5],
          },
          {
            kind: 'roehren',
            colors: [CORAL.yellow, CORAL.orange, CORAL.blue],
            at: [s * 12.8, -14],
            r: 6,
            count: 11,
            size: [0.8, 1.5],
          },
          {
            kind: 'tisch',
            colors: [CORAL.mint, CORAL.blue, CORAL.pink],
            at: [s * 15.5, -15],
            r: 5,
            count: 9,
            size: [1, 2],
          },
          {
            kind: 'anemone',
            colors: [CORAL.pink, CORAL.mint, CORAL.violet, CORAL.orange],
            at: [s * 10.6, -4],
            r: 6,
            count: 16,
            size: [0.7, 1.3],
          },
          {
            kind: 'gras',
            colors: ['#3f9a4a', '#5fb44e', '#2c7d55'],
            at: [s * 13, 1, 1.5],
            r: 6,
            count: 650,
            size: [0.45, 1],
          },
          {
            kind: 'gras',
            colors: ['#3f9a4a', '#4fae62', '#2c7d55'],
            at: [s * 18, -34],
            r: 11,
            count: 420,
            size: [0.9, 1.7],
          },
        ]),
      ],
    },
  },

  build(kit) {
    return build(kit, this.look);
  },
};
