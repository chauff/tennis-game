import { Guitar, Palmas } from './instruments.js';
import { perform, pitch } from './notation.js';

/** Zwei eigene Stücke für Gitarre, Händeklatschen und Absätze: Tangos im Viererschlag und Sevillanas im Dreier, beide über die andalusische Kadenz Am, G, F, E. */
const CHORDS = {
  Am: 'A2 E3 A3 C4 E4 A4',
  G: 'G2 D3 G3 B3 D4 G4',
  F: 'F2 C3 F3 A3 C4 F4',
  E: 'E2 B2 E3 G#3 B3 E4',
  Eb9: 'E2 B2 F3 G#3 D4 E4',
  C: 'C3 E3 G3 C4 E4 G4',
  E7: 'E2 B2 E3 G#3 D4 E4',
};
for (const k in CHORDS) CHORDS[k] = CHORDS[k].split(' ').map(pitch);

/** Schreibt Töne in eine Stimme: `strum` schlägt über alle Saiten, `roll` fächert vier Finger auf (Rasgueado), `run` spielt eine Reihe einzelner Töne. */
function writer() {
  const notes = [],
    add = (at, len, midi, loud) => notes.push({ at, len, midi, loud });
  return {
    notes,
    add,
    strum(at, name, { len = 0.9, loud = 0.5, up = false, from = 0 } = {}) {
      const c = CHORDS[name].slice(from);
      (up ? [...c].reverse() : c).forEach((m, i) => add(at + i * 0.018, len, m, loud * (0.82 + 0.05 * i)));
    },
    roll(at, name, loud = 0.5) {
      for (let k = 0; k < 4; k++) this.strum(at + k * 0.125, name, { len: k < 3 ? 0.11 : 0.6, loud: loud * (0.6 + 0.13 * k), from: 1 }); // prettier-ignore
    },
    run(at, step, names, loud = 0.62) {
      names
        .split(' ')
        .forEach((n, i) => n !== '-' && add(at + i * step, step * 1.6, pitch(n), loud * (i % 4 ? 0.86 : 1)));
    },
    /** Bass mit dem Daumen, darüber gebrochener Akkord. */
    pick(at, name, order = [0, 3, 4, 5, 4, 3], step = 0.5, loud = 0.5) {
      const c = CHORDS[name];
      order.forEach((i, k) => add(at + k * step, k ? step * 2 : order.length * step, c[i], loud * (k ? 0.8 : 1.15)));
    },
  };
}
const finish = (g, beats) => ({ notes: g.notes.sort((a, b) => a.at - b.at), beats });

const tangos = () => {
  const g = writer(),
    p = writer(),
    h = writer(),
    round = ['Am', 'G', 'F', 'E'];
  let at = 0;
  // Vorspiel: gebrochene Akkorde
  for (const c of round) {
    g.pick(at, c, [0, 2, 3, 4, 5, 4, 3, 2]);
    at += 4;
  }
  const falsetas = [
    ['E4 F4 E4 D4 C4 D4 C4 B3', 'D4 E4 D4 C4 B3 C4 B3 A3', 'C4 D4 C4 B3 A3 B3 A3 G#3', 'F3 G#3 A3 B3 A3 G#3 F3 E3'],
    ['A4 G4 F4 E4 F4 E4 D4 C4', 'G4 F4 E4 D4 E4 D4 C4 B3', 'F4 E4 D4 C4 D4 C4 B3 A3', 'E4 - B3 - G#3 - E3 -'],
  ];
  for (let turn = 0; turn < 7; turn++)
    round.forEach((c, k) => {
      if (turn % 3 === 2) {
        g.add(at, 3, CHORDS[c][0], 0.6);
        g.run(at, 0.5, falsetas[(turn / 3) & 1][k], 0.66);
      } else {
        g.strum(at + 0.5, c, { loud: 0.42 });
        g.strum(at + 1, c, { loud: 0.58, len: 0.45 });
        g.strum(at + 1.5, c, { loud: 0.36, up: true, len: 0.4 });
        if (k === 3) g.roll(at + 2, 'E', 0.62);
        else g.strum(at + 2, c, { loud: 0.52, len: 0.5 });
        g.strum(at + 3, k === 3 ? 'Eb9' : c, { loud: 0.55, len: 0.7 });
      }
      // Klatschen auf 2, 3, 4, dazwischen leise Gegenschläge
      for (const [b, m, l] of [
        [1, 2, 0.5],
        [1.5, 1, 0.22],
        [2, 2, 0.42],
        [2.5, 1, 0.2],
        [3, 2, 0.52],
        [3.5, 1, 0.24],
      ])
        p.add(at + b, 0.2, m, l * (turn < 1 ? 0.6 : 1));
      if (turn % 2 === 1)
        for (let i = 0; i < (k === 3 ? 8 : 4); i++) h.add(at + (k === 3 ? i * 0.5 : i), 0.2, 3, i % 2 ? 0.3 : 0.48);
      at += 4;
    });
  g.roll(at, 'E', 0.7);
  g.strum(at + 1, 'E', { loud: 0.85, len: 3 });
  p.add(at + 1, 0.2, 2, 0.7);
  h.add(at + 1, 0.2, 3, 0.75);
  at += 4;
  return perform({ title: 'Tangos', bpm: 126, beat: 60 / 126, calm: 0.5, bar: 4, parts: { guitar: finish(g, at), palmas: finish(p, at), heels: finish(h, at) } }); // prettier-ignore
};

const sevillanas = () => {
  const g = writer(),
    p = writer(),
    h = writer();
  let at = 0;
  const bar = (c, k) => {
      g.strum(at, c, { loud: 0.6, len: 0.9 });
      if (k % 4 === 3) g.roll(at + 1, c, 0.55);
      else g.strum(at + 1, c, { loud: 0.4, len: 0.5 });
      g.strum(at + 1.5, c, { loud: 0.3, up: true, len: 0.4 });
      g.strum(at + 2, c, { loud: 0.46, len: 0.8 });
      for (const [b, m, l] of [
        [0, 2, 0.5],
        [1, 1, 0.26],
        [1.5, 1, 0.2],
        [2, 2, 0.36],
      ])
        p.add(at + b, 0.2, m, l);
    },
    tune = [
      ['Am', 'E4 A4 G4 F4 E4 -'],
      ['G', 'D4 G4 F4 E4 D4 -'],
      ['F', 'C4 F4 E4 D4 C4 B3'],
      ['E', 'B3 - G#3 - E4 -'],
      ['C', 'G4 E4 C4 E4 G4 -'],
      ['G', 'F4 D4 B3 D4 F4 -'],
      ['F', 'E4 C4 A3 C4 D4 C4'],
      ['E', 'B3 C4 B3 A3 G#3 -'],
    ];
  for (let copla = 0; copla < 3; copla++) {
    ['Am', 'E7', 'Am', 'E7'].forEach((c, k) => {
      bar(c, k);
      at += 3;
    });
    tune.forEach(([c, line], k) => {
      g.add(at, 2.6, CHORDS[c][0], 0.6);
      g.add(at + 1, 1.4, CHORDS[c][2], 0.36);
      g.run(at, 0.5, line, 0.64);
      p.add(at, 0.2, 2, 0.46);
      p.add(at + 1, 0.2, 1, 0.24);
      p.add(at + 2, 0.2, 2, 0.34);
      if (k > 3) for (let i = 0; i < 6; i++) h.add(at + i * 0.5, 0.2, 3, i % 3 ? 0.26 : 0.46);
      at += 3;
    });
    ['F', 'E', 'F', 'E'].forEach((c, k) => {
      bar(c, k);
      at += 3;
    });
    // Schluss jeder Strophe: ein Schlag, dann steht alles still
    g.strum(at, 'Am', { loud: 0.85, len: 2 });
    p.add(at, 0.2, 2, 0.7);
    h.add(at, 0.2, 3, 0.8);
    at += 6;
  }
  return perform({ title: 'Sevillanas', bpm: 168, beat: 60 / 168, calm: 0.5, bar: 3, parts: { guitar: finish(g, at), palmas: finish(p, at), heels: finish(h, at) } }); // prettier-ignore
};
export const FLAMENCO = [tangos, sevillanas];

/** Gitarre, Klatschen und Absätze. */
export const tablao = ({ ctx, noise }, out) => {
  const hands = new Palmas(ctx, out, noise, { pan: 0.25 });
  return { guitar: new Guitar(ctx, out, { pan: -0.15 }), palmas: hands, heels: hands };
};
