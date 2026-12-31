import { chain, perform, shift, voice } from './notation.js';

/**
 * Was ein Dudelsackspieler übt: Tonleiter, dazu überlieferte, gemeinfreie Melodien. Er verspielt sich, setzt ab und fängt die Stelle noch einmal an.
 * Der Dudelsack hat nur neun Töne von G4 bis A5 und klingt einen halben Ton höher als notiert.
 */
const SCALE = 'A4:.5 B4 C#5 D5 E5 F#5 G5 A5:1 G5:.5 F#5 E5 D5 C#5 B4 A4:1.5';

/** Jeder Abschnitt wird mit einem Atemzug gespielt, dazwischen `rest` Schläge Pause. Die Brummer setzen etwas früher ein und klingen länger. */
function breaths(title, bpm, parts) {
  const LEAD = 2,
    TAIL = 0.5,
    tune = [],
    hum = [];
  for (const [text, rest = 3] of parts) {
    const v = shift(voice(text, 1), 1);
    tune.push(LEAD, v, TAIL + rest);
    hum.push(voice(`Bb3:${LEAD + v.beats + TAIL}`, 1), rest);
  }
  return perform({ title, bpm, calm: 1, parts: { chanter: chain(...tune), drones: chain(...hum) } });
}

/** Scotland the Brave: der zweite Anlauf klappt. */
const brave = () => {
  const start = `A4:1 A4:.75 B4:.25 C#5:.75 A4:.25 C#5:.75 E5:.25 | A5:1 A5:.75 A5:.25 A5:.75 E5:.25 C#5:.75 A4:.25 |`,
    slip = `D5:1 F#5:.75 D5:.25 C#5:.75 G5:.25 G5:.4`,
    middle = `D5:1 F#5:.75 D5:.25 C#5:.75 E5:.25 C#5:.75 A4:.25 |`,
    turn = `B4:1 E5:.75 F#5:.25 E5:.75 D5:.25 C#5:.75 B4:.25 |`,
    end = `B4:.75 A4:.25 B4:.75 C#5:.25 A4:2`;
  return breaths('Scotland the Brave', 88, [
    [SCALE, 4],
    [start + slip, 4],
    [start + middle + turn + start + middle + end, 1],
  ]);
};

/** Amazing Grace, langsam. */
const grace = () => {
  const first = `A4:1 D5:2 F#5:.5 D5 F#5:2 E5:1 D5:2 B4:1 A4:2`,
    second = `A4:1 D5:2 F#5:.5 D5 F#5:2 E5:1 A5:4`;
  return breaths('Amazing Grace', 84, [
    [`${first} A4:1 D5:2 F#5:.5 D5 F#5:2 G5:.6`, 4],
    [
      `${first} ${second} F#5:1 A5:1.5 F#5:.5 A5 F#5 D5:2 A4:1 B4:1.5 D5:.5 D5 B4 A4:2 A4:1 D5:2 F#5:.5 D5 F#5:2 E5:1 D5:4`,
      1,
    ],
  ]);
};

export const PRACTICE = [brave, grace];
