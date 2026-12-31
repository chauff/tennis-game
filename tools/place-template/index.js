import { build } from './scene.js';

/** Alles, was man an diesem Ort leicht ändern kann, steht in dieser Datei. */
export default {
  id: '__ID__',
  name: '__NAME__',
  country: '__COUNTRY__',
  lonLat: [0, 0], // __LONLAT__
  intro: '',

  match: {
    opponent: {
      name: 'Alex',
      speed: 4.6, // Meter pro Sekunde
      accuracy: 0.75, // 0 = macht viele Fehler, 1 = fast keine
      power: 0.55, // 0 = weich, 1 = hart
      look: { shirt: '#e8e4d8', bottom: '#27364a', hair: '#3a2618', skin: '#d9a684' },
    },
  },
  /** Was die eigene Figur hier trägt. */
  playerWear: { shirt: '#f4f2ec', bottom: '#27405a' },

  // Weglassen, solange es noch kein Minispiel gibt. Auswahl: src/minigames/index.js
  minigame: { id: 'dosen', goal: 8, seconds: 30, interval: 2 },

  // Untergrund, Hintergrund und einzelne Rufe, Auswahl in src/audio/. Die Mischung muss sich von allen anderen Orten unterscheiden
  sound: { ground: 'stone', wind: 0.4, beds: { city: 0.3 }, calls: [{ name: 'coo', every: [12, 30], level: 0.3 }] },
  atmosphere: { azimuth: 130, cover: 0.4, fog: 0.0003 },

  // Lebendige Extras aus src/assets/index.js
  life: [{ asset: 'birds', kind: 'taube', count: [1, 3], every: [14, 30] }],

  look: {
    clay: '#96492f',
    lines: '#f8f4ea',
    land: { grass: '#525730', dry: '#7d6a35', heather: '#5a4a34', rock: '#5f5a52', forest: '#2c3d1e' },
  },

  build(kit) {
    return build(kit, this.look);
  },
};
