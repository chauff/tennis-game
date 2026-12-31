import { Violin } from './instruments.js';
import { chain, perform, shift, voice } from './notation.js';

/** Lieder für die Geige auf der Straße: überlieferte schottische Melodien, alle gemeinfrei. Eine Stimme `violin1`. */
const lang = () =>
  perform({
    title: 'Auld Lang Syne',
    bpm: 82,
    calm: 3,
    parts: {
      violin1: chain(
        voice(
          `D4:1 | G4:1.5 G4:.5 G4:1 B4 | A4:1.5 G4:.5 A4:1 B4 | G4:1.5 G4:.5 B4:1 D5 | E5:3 E5:1 |
           D5:1.5 B4:.5 B4:1 G4 | A4:1.5 G4:.5 A4:1 B4 | G4:1.5 E4:.5 E4:1 D4 | G4:3 E5:1 |`,
          0.55,
        ),
        voice(
          `D5:1.5 B4:.5 B4:1 G4 | A4:1.5 G4:.5 A4:1 E5 | D5:1.5 B4:.5 B4:1 D5 | E5:3 G5:1 |
           D5:1.5 B4:.5 B4:1 G4 | A4:1.5 G4:.5 A4:1 B4 | G4:1.5 E4:.5 E4:1 D4 | G4:3`,
          0.68,
        ),
      ),
    },
  });
const lomond = () =>
  perform({
    title: 'Loch Lomond',
    bpm: 76,
    calm: 3,
    parts: {
      violin1: chain(
        voice(
          `D4:.5 E4 | G4:1.5 A4:.5 B4:.75 A4:.25 G4:.5 E4 | D4:1 B3:.5 D4 E4:2 | r:.5 D4 G4:1 A4:.5 B4 D5 B4 | A4:3 D5:1 |
           E5:1.5 D5:.5 B4:.75 D5:.25 B4:.5 A4 | G4:1 E4:.5 G4 D4:1 E4:.5 G4 | A4:1 G4:.5 E4 G4:1 E4:.5 D4 | G4:3 |`,
          0.55,
        ),
        voice(
          `D5:.5 D5 | D5:1 B4:.5 A4 G4:1 B4:.5 A4 | G4 E4 D4:1 E4 D4:.5 E4 | G4:1.5 A4:.5 B4:1 D5:.5 B4 | A4:3 D5:1 |
           E5:1.5 D5:.5 B4:.75 D5:.25 B4:.5 A4 | G4:1 E4:.5 G4 D4:1 E4:.5 G4 | A4:1 G4:.5 E4 G4:1 E4:.5 D4 | G4:3`,
          0.68,
        ),
      ),
    },
  });
/** Schneller Reel aus gebrochenen Akkorden, damit auch einmal Schwung hineinkommt. */
const reel = () => {
  const a = `D5:.25 F#5 A5 F#5 D5 F#5 A5 F#5 | E5 G5 B5 G5 E5 G5 B5 G5 | D5 F#5 A5 F#5 D5 F#5 A5 B5 | A5 F#5 E5 F#5 D5:.5 D5 |`,
    b = `B5:.25 A5 F#5 A5 B5 D6 B5 A5 | F#5 A5 F#5 E5 D5 E5 F#5 A5 | B5 A5 F#5 A5 B5 D6 B5 A5 | F#5 E5 D5 E5 D5:.5 D5 |`;
  return perform({
    title: 'Reel',
    bpm: 104,
    calm: 2,
    parts: { violin1: voice(a + a + b + b + a, 0.6) },
  });
};
const FIDDLE = [lang, reel, lomond];

/** Eine einzelne Geige. */
export const fiddle = ({ ctx, noise }, out) => ({
  violin1: new Violin(ctx, out, noise, { pan: 0.15, rate: 5.5 }),
});

/** Weihnachtslieder, alle längst gemeinfrei: Gruber 1818, Volksweise, Pierpont 1857, Schulz 1794. */
const silent = () => {
  const a = `G4:1.5 A4:.5 G4:1 | E4:3 | G4:1.5 A4:.5 G4:1 | E4:3 | D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3 |`,
    b = `A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3 |`,
    c = `D5:2 D5:1 | F5:1.5 D5:.5 B4:1 | C5:3 | E5:3 | C5:1 G4 E4 | G4:1.5 F4:.5 D4:1 | C4:4`;
  return perform({ title: 'Stille Nacht', bpm: 84, calm: 3, parts: { violin1: chain(voice(a + b + b, 0.5), voice(c, 0.6), 2, voice(a, 0.55), voice(b + b + c, 0.65)) } }); // prettier-ignore
};
const firTree = () => {
  const a = `D4:.75 D4:.25 | G4:.75 G4:.25 G4:1.5 A4:.5 | B4:.75 B4:.25 B4:1.5 B4:.5 | A4:.5 B4 C5:1 F#4 | A4 G4 `,
    b = `r:.5 D5 | D5 B4 E5:1.5 D5:.5 | D5 C5 C5:1.5 C5:.5 | C5 A4 D5:1.5 C5:.5 | C5 B4 B4:1 `;
  return perform({ title: 'O Tannenbaum', bpm: 88, calm: 2, parts: { violin1: chain(voice(a + b + a, 0.55), 1, voice(a + b + a, 0.68)) } }); // prettier-ignore
};
const sleighRide = () => {
  const verse = `D4:1 B4 A4 G4 | D4:3 D4:.5 D4 | D4:1 B4 A4 G4 | E4:4 | E4:1 C5 B4 A4 | F#4:4 | D5:1 D5 C5 A4 | B4:4 |
      D4:1 B4 A4 G4 | D4:4 | D4:1 B4 A4 G4 | E4:3 E4:1 | E4 C5 B4 A4 | D5 D5 D5 D5 | E5 D5 C5 A4 | G4:2 D5:2 |`,
    bells = `B4:1 B4 B4:2 | B4:1 B4 B4:2 | B4:1 D5 G4:1.5 A4:.5 | B4:4 | C5:1 C5 C5:1.5 C5:.5 | C5:1 B4 B4 B4:.5 B4 | `;
  return perform({
    title: 'Jingle Bells',
    bpm: 176,
    calm: 2,
    parts: { violin1: voice(`${verse}${bells} B4:1 A4 A4 B4 | A4:2 D5 | ${bells} D5:1 D5 C5 A4 | G4:4`, 0.62) },
  });
};
const children = () => {
  const a = `G4:.5 | G4:1 E4:.5 G4 | G4:1 E4:.5 G4 | F4:1 D4:.5 F4 | E4:1.5 `,
    b = `E4:.5 | D4:1 D4:.5 D4 | F4:1 F4:.5 F4 | E4:1 E4:.5 E4 | A4:1.5 A4:.5 | G4:1 G4:.5 G4 | C5:1 G4:.5 E4 | G4:1 F4:.5 D4 | C4:1.5 `;
  return perform({ title: 'Ihr Kinderlein, kommet', bpm: 92, calm: 2, parts: { violin1: chain(shift(voice(a + a + b, 0.55), 5), shift(voice(a + a + b, 0.68), 5)) } }); // prettier-ignore
};
/** Programme für den Straßenmusikanten. */
export const SONGS = { schottland: FIDDLE, advent: [silent, firTree, sleighRide, children] };
