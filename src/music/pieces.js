import { chain, perform, shift, stack, tie, voice } from './notation.js';

/**
 * Das Programm im Konzertsaal: vier Stücke von Ludwig van Beethoven, für Klavier und drei Geigen gesetzt. Die Werke sind gemeinfrei.
 * Die Geigen sind in jedem Stück vom ersten Takt an dabei, sonst hört man in einem kurzen Match nur das Klavier.
 * Jedes Stück hat die Stimmen `violin1` bis `violin3` und die Hände `left` und `right`.
 */

/** Dieselbe Stimme in anderer Lautstärke. */
const at = (loud, p) => ({ ...p, notes: p.notes.map((n) => ({ ...n, loud })) });

/** Akkordflächen für zwei oder drei Geigen: "G:3 D:3" mit Namen aus `chords`, je Akkord die Töne von oben nach unten. */
function pads(text, chords, loud = 0.35) {
  return Object.values(chords)[0].map((_, i) =>
    tie(
      voice(
        text.replace(/[A-Z][\w#]*(?=[\s:]|$)/g, (name) => chords[name][i]),
        loud,
      ),
    ),
  );
}

/** Gebrochene Akkorde: jede Gruppe "G#3 C#4 E4" klingt `times` mal, jeder Ton `len` Schläge. */
const broken = (groups, times, len, loud) =>
  voice(
    groups
      .map((g) => Array.from({ length: times }, () => g).join(' '))
      .join(' ')
      .replace(/^(\S+)/, `$1:${len}`),
    loud,
  );

/** Ode an die Freude aus der neunten Sinfonie, vierstimmig. Erst singen die Geigen, dann das Klavier zu leisen Geigen, zum Schluss alle. */
function ode() {
  const soprano = voice(
      `B4:1 B4 C5 D5 | D5 C5 B4 A4 | G4 G4 A4 B4 | B4:1.5 A4:.5 A4:2 | B4:1 B4 C5 D5 | D5 C5 B4 A4 | G4 G4 A4 B4 | A4:1.5 G4:.5 G4:2 |
      A4:1 A4 B4 G4 | A4 B4:.5 C5 B4:1 G4 | A4 B4:.5 C5 B4:1 A4 | G4 A4 D5:2 | B4:1 B4 C5 D5 | D5 C5 B4 A4 | G4 G4 A4 B4 | A4:1.5 G4:.5 G4:2`,
      0.62,
    ),
    alto = voice(
      `G4:1 G4 A4 G4 | G4:1.5 A4:.5 G4:1 F#4 | D4 D4 F#4 G4 | G4:1.5 F#4:.5 F#4:2 | G4:1 G4 A4 G4 | G4:1.5 A4:.5 G4:1 F#4 | D4 D4 F#4 G4 | G4 F#4 D4:2 |
      D4:1 D4 D4 D4 | D4 D4 D4 D4 | D4 D4 F#4 F#4 | E4 C#4 D4:2 | D4:1 G4 A4 A4 | B4 G4:.5 A4 G4:1 E4 | E4 D4 F#4 G4 | G4 F#4 G4:2`,
      0.4,
    ),
    tenor = voice(
      `D4:1 D4 C4 B3 | E4:1.5 D4:.5 D4:1 D4 | B3 B3 D4 D4 | D4:1.5 D4:.5 D4:2 | D4:1 D4 C4 B3 | E4:1.5 D4:.5 D4:1 D4 | B3 B3 D4 D4 | D4 D4 B3:2 |
      F#3:1 F#3 G3 E3 | F#3 G3:.5 A3 G3:1 E3 | F#3 F#3 F#3 B3 | B3 A3 G3 F#3 | G3 D4 F4 F4 | G4:1.5 D4:.5 D4:1 C4 | G3 G3 C4 D4 | D4 D4 B3:2`,
      0.38,
    ),
    bass = voice(
      `G3:1 G3 G3 G3 | E3:1.5 F#3:.5 G3:1 D3 | B3 B3 A3 G3 | D3:1.5 D3:.5 D3:2 | G3:1 G3 G3 G3 | E3:1.5 F#3:.5 G3:1 D3 | B3 B3 A3 G3 | D3 D3 G2:2 |
      D3:1 D3 D3 D3 | D3 D3 D3 D3 | D3 D3 D#3 D#3 | E3 A2 D3:2 | G3:1 G3 F3 F3 | E3:1.5 F#3:.5 G3:1 C3 | C3 B2 A2 G2 | D3 D3 G2:2`,
      0.45,
    ),
    deep = stack(bass, at(0.32, shift(bass, -12))),
    // Unter dem G hat die Geige keinen Ton mehr, dort geht es eine Oktave höher weiter
    third = { ...tenor, notes: tenor.notes.map((n) => (n.midi < 55 ? { ...n, midi: n.midi + 12 } : n)) };
  return perform({
    title: 'Ode an die Freude',
    bpm: 112,
    calm: 6,
    parts: {
      violin1: chain(at(0.68, soprano), at(0.44, shift(alto, 12)), at(0.74, soprano)),
      violin2: chain(at(0.48, alto), at(0.38, third), at(0.52, alto)),
      violin3: chain(at(0.45, third), at(0.4, soprano), at(0.47, third)),
      right: chain(
        stack(at(0.3, alto), at(0.26, tenor)),
        stack(at(0.55, soprano), at(0.36, alto)),
        stack(at(0.5, shift(soprano, 12)), at(0.5, soprano), alto),
      ),
      left: chain(at(0.38, bass), stack(at(0.42, bass), at(0.32, tenor)), deep),
    },
  });
}

/** Mondscheinsonate, Anfang des ersten Satzes. Die erste Geige singt die Melodie, beim zweiten Mal eine Oktave höher, der Schluss ist hier ergänzt. */
function moonlight() {
  const bar = (...groups) => broken(groups, 4 / groups.length, '.33333333', 0.32),
    home = 'G#3 C#4 E4',
    intro = chain(
      bar(home),
      bar(home),
      bar('A3 C#4 E4', 'A3 D4 F#4'),
      bar('G#3 C4 F#4', home, 'G#3 C#4 D#4', 'F#3 C4 D#4'),
    ),
    theme = chain(bar('G#3 D#4 F#4'), bar(home, 'A3 C#4 F#4'), bar('G#3 B3 E4', 'A3 B3 D#4'), bar('G#3 B3 E4')),
    opening = chain(voice('E3:.33333333 G#3 C#4', 0.32), broken([home], 3, '.33333333', 0.32)),
    back = chain(bar(home), bar('G#3 C4 F#4', home, 'G#3 C#4 D#4', 'F#3 C4 D#4')),
    close = chain(
      bar('A3 C#4 F#4', 'A3 D4 F#4'),
      bar('G#3 C#4 E4', 'F#3 C4 D#4'),
      bar(home),
      voice('G#3+C#4+E4:4', 0.3),
    ),
    song = 'r:3 G#4:.75 G#4:.25 | G#4:3 G#4:.75 G#4:.25 | G#4:2 A4 | G#4:2 F#4:1 B4',
    bassIntro = 'C#2+C#3:4 | B1+B2 | A1+A2:2 F#1+F#2 | G#1+G#2:4',
    bassTheme = 'C#2+G#2+C#3:4 | C2+G#2+C3 | C#2+C#3:2 F#1+F#2 | B1+B2:4 | E2+E3',
    bassClose = 'F#1+F#2:4 | G#1+G#2 | C#2+C#3 | C#2+G#2+C#3',
    held = {
      C: ['E4', 'C#4'],
      Gs: ['F#4', 'D#4'],
      F: ['F#4', 'C#4'],
      E: ['E4', 'B3'],
      B: ['D#4', 'A3'],
      D: ['F#4', 'D4'],
      G7: ['D#4', 'C4'],
      A: ['E4', 'C#4'],
      S: ['D#4', 'C#4'],
    },
    warm = pads(
      'C:8 A:2 D G7:1 C S G7 | C:4 Gs C:2 F E B E:4 | C G7:1 C S G7 | C:4 Gs C:2 F E B E:4 | F:2 D C G7 C:8',
      held,
      0.36,
    );
  return perform({
    title: 'Mondscheinsonate',
    bpm: 54,
    calm: 6,
    pedal: 2,
    parts: {
      right: chain(intro, stack(chain(opening, theme), voice(`${song} | E4:4`, 0.42)), back, opening, theme, close),
      left: voice([bassIntro, bassTheme, 'C#2+C#3:4 | G#1+G#2', bassTheme, bassClose].join(' | '), 0.4),
      violin1: chain(
        voice('G#4:8 | A4:4 | F#4:1 E4 D#4:2', 0.36),
        voice(`${song} | E4:4 | G#4:4 | F#4:1 E4 D#4:2`, 0.55),
        shift(voice(song, 0.55), 12),
        voice('E5:3 G#4:1 | A4:2 F#4 | E4 D#4 | C#4:8', 0.5),
      ),
      violin2: warm[0],
      violin3: warm[1],
    },
  });
}

/** Für Elise, erster Teil. Die erste Geige beginnt mit der Melodie, dann antwortet das Klavier. Gezählt wird in Sechzehnteln. */
function elise() {
  const start = voice('E5:1 D#5', 0.5),
    theme = voice(
      'E5:1 D#5 E5 B4 D5 C5 | A4:2 r:1 C4 E4 A4 | B4:2 r:1 E4 G#4 B4 | C5:2 r:1 E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4:2 r:1 C4 E4 A4 | B4:2 r:1 E4 C5 B4',
      0.55,
    ),
    a = 'A2:1 E3 A3 r:3 |',
    e = 'E2:1 E3 G#3 r:3 |',
    low = voice(`r:6 | ${a} ${e} ${a} r:6 | ${a} ${e}`, 0.4),
    close = voice('A2:1 E3 A3 r:1', 0.4),
    onward = voice('A4:2 r:1 B4 C5 D5', 0.55),
    middle = voice(
      'E5:3 G4:1 F5 E5 | D5:3 F4:1 E5 D5 | C5:3 E4:1 D5 C5 | B4:2 r:1 E4 E5 r | r E5 E6 r:2 D#5:1 | E5 r:2 D#5:1 E5 D#5',
      0.6,
    ),
    under = voice(`C3:1 G3 C4 r:3 | G2:1 G3 B3 r:3 | ${a} E2:1 E3 r:4 | r:12`, 0.42),
    chords = {
      Am: ['E4', 'C4', 'A3'],
      E: ['E4', 'B3', 'G#3'],
      C: ['G4', 'E4', 'C4'],
      G: ['G4', 'D4', 'B3'],
    },
    calmTheme = pads('r:6 Am E Am r Am E', chords, 0.36),
    bright = pads('C:6 G Am E:12 r:6', chords, 0.42),
    /** Zweite und dritte Geige unter dem ersten Thema. */
    under1 = (i, last) => chain(2, calmTheme[i], voice(`${last}:4`, 0.34), 2);
  return perform({
    title: 'Für Elise',
    bpm: 236,
    calm: 12,
    pedal: 6,
    // Der Auftakt ist kurz: `lead` schiebt die Taktgrenzen für das Pedal zurecht
    parts: Object.fromEntries(
      Object.entries({
        right: chain(
          at(0.3, start),
          at(0.32, theme),
          voice('A4:4', 0.32),
          start,
          theme,
          onward,
          middle,
          theme,
          onward,
          middle,
          theme,
          voice('A4:6', 0.45),
        ),
        left: chain(2, low, close, 2, low, close, 2, under, low, close, 2, under, low, voice('A2:1 E3 A3:4', 0.4)),
        violin1: chain(
          at(0.6, start),
          at(0.6, theme),
          voice('A4:4', 0.5),
          2 + 42 + 6,
          bright[0],
          at(0.5, theme),
          6,
          bright[0],
          at(0.58, theme),
          voice('A4:6', 0.45),
        ),
        violin2: chain(
          under1(0, 'E4'),
          calmTheme[0],
          voice('E4:6', 0.3),
          bright[1],
          calmTheme[0],
          voice('E4:6', 0.3),
          bright[1],
          calmTheme[0],
          voice('E4:6', 0.3),
        ),
        violin3: chain(
          under1(1, 'C4'),
          calmTheme[1],
          voice('C4:6', 0.3),
          bright[2],
          calmTheme[1],
          voice('C4:6', 0.3),
          bright[2],
          calmTheme[1],
          voice('C4:6', 0.3),
        ),
      }).map(([k, p]) => [k, chain(4, p)]),
    ),
  });
}

/** Pathétique, Thema des langsamen Satzes. Dreimal: alle Geigen einstimmig auf den tiefen Saiten, dann die erste Geige hoch darüber, dann alle zusammen. */
function pathetique() {
  const melody = voice(
      'C4:1 Bb3 | Eb4:1.5 Db4:.5 | C4 Eb4 Ab4 Bb4 | Eb4:1.5 E4:.5 | F4:1 Bb3:.75 C4:.125 Db4 | Eb4:1 A3 | Db4 C4:.25 Bb3 Ab3 G3 | Bb3:1 Ab3',
      0.6,
    ),
    inner = voice(
      `Ab3:.25 Eb3 Ab3 Eb3 G3 Eb3 G3 Eb3 | Ab3 Eb3 Ab3 Eb3 Bb3 Eb3 Bb3 Eb3 | Ab3 Eb3 Bb3 Eb3 C4 Ab3 D4 Ab3 | G3 Bb3 G3 Bb3 G3 Bb3 G3 Bb3 |
      G3 Bb3 G3 Bb3 G3 Eb3 G3 Eb3 | Ab3 Eb3 Ab3 Eb3 Eb3 C3 Eb3 C3 | F3 Db3 F3 Db3 Db3 Eb3 Db3 Eb3 | Db3 Eb3 Db3 Eb3 C3 Eb3 C3 Eb3`,
      0.27,
    ),
    bass = voice(
      'Ab2:1 Db3 | C3 G2 | Ab2:.5 G2 F2 F3 | Eb3:1 Eb2 | Db2 Db3 | C3 F2 | Bb1 Eb2 | Ab1:.5 Ab2 Ab1:1',
      0.42,
    ),
    second = voice('Ab4:1 G4 | Ab4 G4 | Ab4:.5 G4 F4 F4 | Eb4:1 G4 | F4 G4 | Ab4 Eb4 | F4 Eb4:.5 Db4 | Db4:1 C4', 0.36),
    third = voice(
      'Eb4:1 Db4 | Eb4 Bb3 | C4:.5 Bb3 Ab3 D4 | Bb3:2 | Db4:2 | C4:1 A3 | Bb3 Db4:.5 Bb3 | Bb3:1 Ab3',
      0.34,
    ),
    high = shift(melody, 12);
  return perform({
    title: 'Pathétique',
    bpm: 40,
    calm: 4,
    pedal: 0.5,
    parts: {
      right: chain(stack(at(0.3, melody), inner), inner, stack(at(0.4, melody), inner), voice('C4+Eb4+Ab4:2', 0.35)),
      left: chain(bass, bass, bass, voice('Ab1+Ab2:2', 0.4)),
      violin1: chain(at(0.62, melody), high, at(0.66, high), voice('Ab4:2', 0.45)),
      violin2: chain(at(0.45, melody), at(0.3, second), second, voice('Eb4:2', 0.35)),
      violin3: chain(at(0.45, melody), at(0.28, third), third, voice('C4:2', 0.35)),
    },
  });
}

/** Reihenfolge im Konzert. Ein neues Stück ist eine weitere Funktion in dieser Liste, berechnet wird es erst, wenn es dran ist. */
export const PROGRAM = [ode, moonlight, elise, pathetique];
