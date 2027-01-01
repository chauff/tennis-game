import { buildVictoriaStreet } from './scene.js';

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. Die Häuser stehen in houses.js. */
/** Wege der Katzen: aus einer Tür, ein Stück über den Gehweg, hinsetzen, in die nächste Tür. sit: an dieser Stelle (0..1) */
const CAT_WAYS = [
    {
      path: [
        [10.4, 12.5],
        [8.6, 12.4],
        [7.5, 11],
        [7.3, 4],
        [7.4, -3],
        [8.4, -5],
        [10.4, -5.1],
      ],
      sit: 0.5,
    }, // Gehweg rechts
    {
      path: [
        [-10.4, 5.5],
        [-8.6, 5.4],
        [-7.5, 4],
        [-7.3, -3],
        [-7.5, -8.8],
        [-8.6, -10.2],
        [-10.4, -10.3],
      ],
      sit: 0.45,
    }, // Gehweg links
    {
      path: [
        [10.4, -11.5],
        [8.4, -11.7],
        [6.9, -15],
        [3, -17.2],
        [-2, -17.6],
        [-6.6, -15],
        [-8.2, -10.6],
        [-10.4, -10.3],
      ],
      sit: 0.42,
    }, // hinter dem Platz über die Straße
  ],
  /** Wege der Maus, dicht am Bordstein und an der Hauswand. */
  MOUSE_WAYS = [
    [
      [10.3, 8.4],
      [8.9, 8.2],
      [7.05, 7],
      [6.95, 2],
      [6.95, -4],
      [8.2, -6.4],
      [10.3, -6.6],
    ],
    [
      [-10.3, 7.2],
      [-8.8, 7],
      [-7.05, 5.6],
      [-6.95, 0],
      [-7.05, -5],
      [-8.6, -6.8],
      [-10.3, -7],
    ],
  ];

export default {
  id: 'edinburgh',
  name: 'Edinburgh',
  country: 'Schottland',
  lonLat: [-3.19, 55.95],
  mapOffset: [10, 26],
  mapSide: 'right',
  intro:
    'Victoria Street: Der Platz ist nur mit Farbe auf das Kopfsteinpflaster gemalt. Direkt daneben bummeln die Leute an den Schaufenstern vorbei, verschwinden in den Läden und kommen mit Tüten wieder heraus. Bälle im Aus prallen von den Häusern ab.',

  match: {
    opponent: {
      name: 'Isla',
      speed: 4.8, // Meter pro Sekunde
      accuracy: 0.77, // 0 = macht viele Fehler, 1 = fast keine
      power: 0.56, // 0 = weich, 1 = hart
      look: {
        style: 'dutt',
        shirt: '#24406e',
        bottom: '#e9e6dc',
        hair: '#8c3f1c',
        skin: '#ecc4a6',
        long: true,
        racket: '#e0703a',
      },
    },
  },

  // interval: Sekunden zwischen zwei Bällen, speed: Tempo der Scheibe am Anfang und am Ende (Meter pro Sekunde),
  // turn: so viele Sekunden fährt sie höchstens in eine Richtung, am Anfang und am Ende
  minigame: {
    id: 'bullseye',
    operator: {
      style: 'zurueck',
      shirt: '#f4efe2',
      waistcoat: { color: '#6b4a2c', bow: '#2f5a46' },
      trousers: true,
      bottom: '#4a4236',
      shoes: '#3a2418',
      beard: true,
      hair: '#7a4326',
      skin: '#e6b99a',
    },
    goal: 50,
    seconds: 44,
    interval: 2.7,
    speed: [1, 3],
    turn: [3, 1.5],
  },

  /** Runde 2, siehe src/campaign/rounds.js: Licht, Wetter und was sonst anders ist. */
  second: {
    label: 'Regennacht mit Straßenmusik',
    time: 'nacht',
    weather: 'regen',
    playerWear: { raincoat: { color: '#0f7973', trim: '#e9e4d6' }, bottom: '#162842', shoes: '#f4e3ba', visor: null },
    opponent: {
      look: {
        style: 'dutt',
        raincoat: { color: '#db5e42', trim: '#e9e4d6' },
        bottom: '#242946',
        shoes: '#fef1d4',
        hair: '#8c3f1c',
        skin: '#ecc4a6',
        long: true,
        racket: '#e0703a',
      },
    },
    minigame: {
      operator: {
        raincoat: { color: '#2f5a46', trim: '#e9e4d6' },
        bottom: '#2b2a2e',
        shoes: '#3a2418',
        beard: true,
        hair: '#7a4326',
        skin: '#e6b99a',
      },
      goal: 55,
      speed: [1.2, 3.2],
      turn: [2.6, 1.3],
    },
    atmosphere: { haze: 0.6, nacht: { ambient: 0.42, horizon: '#2b3a52', cloudLight: '#5d6f8c' } },
    // Zwei Pfützen, eine je Seite, hinter den Aufschlagfeldern. Darin springt der Ball kaum noch ab
    look: {
      festoon: true,
      puddles: [
        [1.75, 9.1, 1.35, 1],
        [-1.9, -8.2, 1.3, 1.25],
      ],
    },
    quirk: { asset: 'giraffe', at: [9.9, 10.2, -17], face: 1.75, reach: [1.1, 3], size: 1.5 },
    life: [
      {
        asset: 'shoppers',
        count: 30,
        range: [9, 72],
        umbrellas: 0.75,
        dogs: [
          { coat: 'gold', size: 1 },
          { coat: 'westie', size: 0.6, leash: '#2f5a9a' },
        ],
      },
      { asset: 'cat', coat: 'schwarz', every: [14, 30], first: [4, 9], routes: CAT_WAYS },
      { asset: 'mouse', routes: MOUSE_WAYS },
      // Geiger hinter dem Platz, davor ein Halbkreis aus Zuhörern
      { asset: 'busker', at: [3.4, -22.4], face: 2.85 },
      {
        asset: 'onlookers',
        spots: [
          [0.5, -20.6],
          [1.7, -19.4],
          [5.6, -19.5],
          [6.2, -21.2],
          [0.2, -22.4],
        ],
        face: [3.4, -22.4],
        wear: 'winter',
        hold: ['umbrella', 'umbrella', null, 'umbrella', 'umbrella'],
        watch: 0.2,
        bounce: 0.5,
      },
    ],
    sound: {
      beds: { rain: 0.5, alley: 0.45, chatter: 0.35 },
      calls: [
        { name: 'tower', every: [45, 90], first: [8, 20], level: 0.36, far: 0.5, side: -0.3 },
        { name: 'sign', every: [8, 20], level: 0.14, far: 0.1, side: 0.6 },
        { name: 'drip', every: [4, 10], level: 0.24, far: 0 },
      ],
    },
  },

  /** Sportsachen neben dem Netz, Bausteine in src/assets/gear.js. */
  gear: {
    x: 5.75,
    mine: {
      seat: 'bench',
      bag: 'sport',
      color: '#27405a',
      trim: '#d5e04a',
      towel: { colors: ['#f4f2ec', '#27405a'] },
      bottle: 'sport',
    },
    theirs: {
      seat: 'bench',
      bag: 'holdall',
      color: '#6b3f24',
      trim: '#24406e',
      bottle: 'thermos',
      extras: ['umbrella'],
    },
  },

  sound: {
    ground: 'cobble',
    space: 'gasse',
    wind: 0.15,
    tone: 420,
    beds: { alley: 0.6, chatter: { level: 0.5, when: ['tag', 'abend'] } },
    calls: [
      { name: 'tower', every: [45, 90], first: [8, 20], level: 0.36, far: 0.5, side: -0.3 },
      { name: 'sign', every: [8, 20], level: 0.14, far: 0.1, side: 0.6 },
      { name: 'jackdaw', every: [9, 24], level: 0.38, far: 0.3, when: ['tag', 'abend'] },
    ],
  },
  atmosphere: {
    azimuth: 158,
    cover: 0.42,
    fog: 0.0009,
    pace: 1.6,
    changing: [
      { last: 19, gust: 0.24 },
      { last: 9, gust: 0.65, gloom: 0.56, mist: 0.1 },
      { last: 10, rain: 0.68, gust: 0.85, gloom: 0.72, mist: 0.26 },
      { last: 8, rain: 0.14, gust: 0.2, bow: 0.7 },
      { last: 17, gust: 0.22, bow: 1 },
    ],
    tag: {
      elevation: 31,
      sun: '#ffce8f',
      sunPower: 4.65,
      ambient: 0.92,
      horizon: '#a7cde4',
      zenith: '#17518d',
      cloudDark: '#6f83a0',
    },
    abend: { elevation: 20, ambient: 1, exposure: 1.15 },
    nacht: { ambient: 0.42 },
  },
  camera: { pitch: 8, top: 0.02 },
  lookAround: { from: [-5.5, 3.2, 15], to: [2, 3, -8], far: 26 },

  /** Die kleine Verrücktheit dieses Orts. Runde 2 hat in `second` eine andere. */
  quirk: {
    asset: 'umbrella-flight',
    path: [
      [26, 27, -72],
      [10, 21, -58],
      [3, 12, -42],
      [1.5, 8.7, -29],
      [-3.5, 8.4, -23],
      [-6.4, 11.5, -19],
      [-9, 20, -16],
      [-19, 25, -11],
    ],
  },

  life: [
    // Leute beim Einkaufen auf beiden Gehwegen, nie auf dem Platz. range: Strecke in Metern vom Anfang der Straße
    {
      asset: 'shoppers',
      count: 34,
      range: [9, 72],
      dogs: [
        { coat: 'collie', size: 0.95 },
        { coat: 'westie', size: 0.6, leash: '#2f5a9a' },
        { coat: 'gold', size: 1.05, leash: '#2c3a34' },
        { coat: 'dackel', size: 0.55, leash: '#d9a53c' },
      ],
    },
    { asset: 'mouse', routes: MOUSE_WAYS },
    // die Möwen fliegen über der Straße, nicht durch die Häuser
    {
      asset: 'birds',
      kind: 'moewe',
      count: [1, 2],
      every: [14, 32],
      routes: [
        [
          [-34, 21, -70],
          [2, 15.5, 30],
        ],
        [
          [2, 15, 30],
          [-30, 22, -72],
        ],
        [
          [46, 23, -66],
          [-3, 15, 30],
        ],
      ],
    },
    // die Katze kommt aus einer Ladentür und verschwindet in einer anderen; Wege als [x, z]
    {
      asset: 'cat',
      coat: 'rot',
      every: [12, 26],
      first: [2, 5],
      routes: CAT_WAYS,
    },
  ],

  look: {
    cobbles: '#a39a92',
    lines: '#fbf8ee',
    wear: 0.3, // 0 = frisch gemalt, 1 = fast abgefahren
    bunting: ['#f2c230', '#f08a2c', '#5fb548', '#3f8fd0', '#f4efe2', '#e2533c'],
  },

  build(kit) {
    return buildVictoriaStreet(kit, this.look);
  },
};
