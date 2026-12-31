import { chain, perform, shift, voice } from './notation.js';

/** Musik für die Siegerehrung: eine Fanfare, die in einen Triumphmarsch übergeht. `peak`: ihr höchster Ton, `chord`: der große Akkord danach, in Schlägen. */
export const FANFARE = { bpm: 132, peak: 5, chord: 9 };
export const fanfare = () =>
  perform({
    title: 'Fanfare',
    bpm: FANFARE.bpm,
    calm: 2,
    parts: {
      trumpet1: voice(
        `G4:.5 G4:.25 G4 C5:1 G4:.5 C5 E5:1 C5:.5 E5 G5:3 | E5:.5 G5 C6:3 |
         G5:1.5 E5:.5 C5:1 G5 | A5:1.5 G5:.5 F5:1 A5 | G5:1 F5:.5 E5 D5:1 G5 | E5:3 G4:.5 G4 |
         C5:1 E5 A5:1.5 G5:.5 | F5:1 A5 C6:2 | B5:1 A5:.5 G5 F5 E5 D5:1 | C5:.5 E5 G5 C6 C6:4`,
        0.85,
      ),
      trumpet2: voice(
        `G4:.5 G4:.25 G4 G4:1 E4:.5 G4 C5:1 G4:.5 C5 E5:3 | C5:.5 D5 E5:3 |
         E5:1.5 C5:.5 G4:1 E5 | F5:1.5 E5:.5 C5:1 F5 | D5:1 D5:.5 C5 B4:1 D5 | C5:3 E4:.5 E4 |
         A4:1 C5 E5:1.5 E5:.5 | C5:1 F5 A5:2 | G5:1 F5:.5 D5 D5 C5 B4:1 | G4:.5 C5 E5 G5 E5:4`,
        0.75,
      ),
      horns: voice(
        `r:1 E4:1 C4:1 G4:1 E4:.5 G4 C4+G4:3 | A3+F4:.5 B3+G4 G4+C5:3 |
         E4+G4:2 C4+G4 | F4+A4 C4+F4 | G4+B4 D4+G4 | C4+G4:4 |
         A3+E4:2 C4+E4 | F4+A4:4 | D4+G4:2 B3+G4 | C4+G4 C4+E4+G4:4`,
        0.75,
      ),
      tuba: voice(
        `r:1 C3:1 C3 C3 G2 | C3:3 | F2:.5 G2 C2+C3:3 |
         C3:1 G2 C3 G2 | F2 C3 F2 C3 | G2 D3 G2 D3 | C3 G2 C3:2 |
         A2:1 E2 A2 E2 | F2 C3 F2 C3 | G2 D3 G2 G2 | C3:2 C2+C3:4`,
        0.8,
      ),
      timpani: voice(
        `r:1 C3:1 r:2 G2:.25 G2 G2 G2 C3:1 r:2 G2:.25 G2 G2 G2 C3:3 |
         C3:1 r G2 r | F2 r F2 r | G2 r G2 r | C3 r C3:.25 C3 C3 C3 C3:1 |
         A2 r A2 r | F2 r F2 r | G2 r G2:.25 G2 G2 G2 G2 G2 G2 G2 | C3:2 C3:4`,
        0.75,
      ),
      cymbal: voice('r:5 C5:3 r:1 C5:3 | C5:4 r:4 r:4 C5:4 | C5:4 r:4 r:4 r:2 C5:4', 0.65),
    },
  });

/**
 * Musik für das Ende der Reise: „Ode an die Freude“ von Beethoven, die Hymne Europas, in D-Dur.
 * Nach `INTRO` Schlägen beginnt die Melodie. Ihre ersten zwölf Töne sind lauter Viertel, zu jedem geht ein Ort auf, weitere Orte schlüpfen auf Achtel dazwischen.
 */
export const ODE = { bpm: 80, intro: 8, phrase: 16 };
export const ode = () => {
  const first = 'F#5:1 F#5 G5 A5 | A5 G5 F#5 E5 | D5 D5 E5 F#5 | F#5:1.5 E5:.5 E5:2 |',
    second = 'F#5:1 F#5 G5 A5 | A5 G5 F#5 E5 | D5 D5 E5 F#5 | E5:1.5 D5:.5 D5:2 |',
    bridge = 'E5:1 E5 F#5 D5 | E5 F#5:.5 G5 F#5:1 D5 | E5 F#5:.5 G5 F#5:1 E5 | D5 E5 A4:2 |',
    waves = {
      D: 'D3:.5 A3 D4 F#4 A4 F#4 D4 A3',
      A: 'A2:.5 E3 A3 C#4 E4 C#4 A3 E3',
      B: 'B2:.5 F#3 B3 D4 F#4 D4 B3 F#3',
      G: 'G2:.5 D3 G3 B3 D4 B3 G3 D3',
    },
    harp = (chords, loud) => voice([...chords].map((c) => waves[c]).join(' | '), loud),
    intro = 'D3:.5 A3 D4 F#4 A4 D5 F#5 A5 | G3 B3 D4 G4 A3 E4 A4 C#5',
    chords = { D: 'D4+F#4+A4:4', A: 'C#4+E4+A4:4', B: 'D4+F#4+B4:4', G: 'D4+G4+B4:4' },
    hum = (list, loud) => voice([...list].map((c) => chords[c]).join(' | '), loud),
    bass = (list, loud) =>
      voice([...list].map((c) => ({ D: 'D3:4', A: 'A2:4', B: 'B2:4', G: 'G2:4' })[c]).join(' | '), loud),
    end = 'D5+F#5+A5:6';
  return perform({
    title: 'Ode an die Freude',
    bpm: ODE.bpm,
    calm: 3,
    parts: {
      celesta: chain(ODE.intro, shift(voice(first, 0.9), 12), voice('F#6:.5 A6 D7 A6 r:14', 0.25), shift(voice(bridge, 0.4), 12), shift(voice(second, 0.6), 12), voice('A5:.5 D6 F#6 A6 D7 F#7:3', 0.5)), // prettier-ignore
      harp: chain(voice(intro, 0.5), harp('DADA', 0.42), harp('DABD', 0.5), harp('ADAA', 0.5), harp('DAGD', 0.55), voice('D3:.25 A3 D4 F#4 A4 D5 F#5 A5:4', 0.6)), // prettier-ignore
      violins: chain(ODE.intro + 16, voice(second, 0.7), voice(bridge, 0.75), voice(second, 0.9), voice(end, 0.8)),
      cellos: chain(voice('D3:4 G2:2 A2', 0.35), bass('DADA', 0.4), bass('DABD', 0.6), bass('ADAA', 0.65), bass('DAGD', 0.8), voice('D2+D3:6', 0.8)), // prettier-ignore
      choir: chain(4, voice('D4+G4:2 C#4+E4', 0.3), hum('DADA', 0.3), hum('DABD', 0.6), hum('ADAA', 0.6), hum('DAGD', 0.85), voice('D4+F#4+A4+D5:6', 0.85)), // prettier-ignore
      horns: chain(ODE.intro + 48, shift(voice(second, 0.6), -12), voice('F#4+A4:6', 0.6)),
      timpani: chain(ODE.intro + 29.5, voice('A2:.125 A2 A2 A2 D3:2', 0.45), 15, voice('A2:.25 A2 A2 A2 D3:4', 0.5), 11, voice('A2:.25 A2 A2 A2 D3:4', 0.7)), // prettier-ignore
      cymbal: chain(ODE.intro + 30, voice('C5:4', 0.35), 14, voice('C5:4', 0.4), 12, voice('C5:6', 0.6)),
    },
  });
};
