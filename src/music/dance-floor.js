import { chain, frequency, perform, shift, voice } from './notation.js';

/** Obertöne einer Stimmzunge: hell, etwas näselnd. */
const REED = [0, 1, 0.62, 0.5, 0.42, 0.3, 0.26, 0.2, 0.15, 0.11, 0.08, 0.06];

/** Akkordeon: Jeder Ton klingt auf drei leicht verstimmten Zungen, der Balg gibt den Druck. `reeds`: Verstimmung in Cent. */
class Accordion {
  constructor(ctx, out, { pan = 0, reeds = [-9, 0, 9], bright = 3600, level = 0.11 } = {}) {
    this.ctx = ctx;
    this.reeds = reeds;
    this.level = level / reeds.length;
    this.wave = ctx.createPeriodicWave(new Float32Array(REED.length), new Float32Array(REED));
    this.box = ctx.createBiquadFilter();
    this.box.type = 'lowpass';
    this.box.frequency.value = bright;
    const place = ctx.createStereoPanner();
    place.pan.value = pan;
    this.box.connect(place).connect(out);
    this.live = new Set();
  }
  play({ midi, loud }, when, d) {
    const { ctx } = this,
      g = ctx.createGain(),
      v = this.level * loud ** 1.2 * (midi > 76 ? 0.75 : 1);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(v, when + 0.022);
    if (d > 0.5) g.gain.linearRampToValueAtTime(v * 1.25, when + d * 0.6);
    g.gain.setTargetAtTime(0, when + Math.max(0.05, d - 0.05), 0.028);
    g.connect(this.box);
    for (const cents of this.reeds) {
      const o = ctx.createOscillator();
      o.setPeriodicWave(this.wave);
      o.frequency.value = frequency(midi);
      o.detune.value = cents;
      o.connect(g);
      o.start(when);
      o.stop(when + d + 0.25);
      this.live.add(o);
      o.onended = () => this.live.delete(o);
    }
  }
  silence() {
    for (const o of this.live) o.stop();
  }
}

/** Gezupfter Kontrabass. */
class Bass {
  constructor(ctx, out, { pan = 0.2, level = 0.42 } = {}) {
    this.ctx = ctx;
    this.level = level;
    this.box = ctx.createBiquadFilter();
    this.box.type = 'lowpass';
    this.box.frequency.value = 900;
    const place = ctx.createStereoPanner();
    place.pan.value = pan;
    this.box.connect(place).connect(out);
    this.live = new Set();
  }
  play({ midi, loud }, when, d) {
    const { ctx } = this,
      hold = Math.min(0.5, d);
    for (const [ratio, vol, type] of [
      [1, 1, 'triangle'],
      [2, 0.25, 'sine'],
    ]) {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        f = frequency(midi) * ratio;
      o.type = type;
      o.frequency.setValueAtTime(f * 1.03, when);
      o.frequency.exponentialRampToValueAtTime(f, when + 0.03);
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(this.level * loud * vol, when + 0.008);
      g.gain.setTargetAtTime(0, when + 0.03, hold * 0.5);
      o.connect(g).connect(this.box);
      o.start(when);
      o.stop(when + hold * 3.5 + 0.1);
      this.live.add(o);
      o.onended = () => this.live.delete(o);
    }
  }
  silence() {
    for (const o of this.live) o.stop();
  }
}

/** Kapelle auf dem Tanzboden: Akkordeon mit Melodie und Begleitung, dazu der Bass. */
export const danceBand = ({ ctx }, out) => ({
  melody: new Accordion(ctx, out, { pan: -0.1 }),
  chords: new Accordion(ctx, out, { pan: -0.2, reeds: [0, 6], bright: 2200, level: 0.05 }),
  bass: new Bass(ctx, out),
});

const CHORDS = {
  Am: ['A3+C4+E4', 'A2', 'E2'],
  Dm: ['A3+D4+F4', 'D3', 'A2'],
  E7: ['G#3+D4+E4', 'E2', 'B2'],
  A7: ['A3+C#4+G4', 'A2', 'E2'],
  G7: ['G3+B3+F4', 'G2', 'D3'],
  C: ['G3+C4+E4', 'C3', 'G2'],
  F: ['A3+C4+F4', 'F2', 'C3'],
};
/** Tango: Akkorde auf jedem Schlag kurz angetippt, vor dem nächsten Takt ein Vorschlag. */
const tango = (bars) => ({
  chords: chain(...bars.split(' ').map((c) => voice(`r:.5 ${CHORDS[c][0]}:.25 r:.75 ${CHORDS[c][0]}:.25 r:.75 ${CHORDS[c][0]}:.25 r:.75 ${CHORDS[c][0]}:.25 r:.25`, 0.5))), // prettier-ignore
  bass: chain(...bars.split(' ').map((c) => voice(`${CHORDS[c][1]}:1.5 ${CHORDS[c][1]}:.5 ${CHORDS[c][2]}:1 ${CHORDS[c][1]}:1`, 0.7))), // prettier-ignore
});
/** Humppa: Bass und Akkord im Wechsel, schnell und fröhlich. */
const humppa = (bars) => ({
  chords: chain(...bars.split(' ').map((c) => voice(`r:.5 ${CHORDS[c][0]}:.3 r:.7 ${CHORDS[c][0]}:.3 r:.2`, 0.55))),
  bass: chain(...bars.split(' ').map((c) => voice(`${CHORDS[c][1]}:1 ${CHORDS[c][2]}:1`, 0.75))),
});

/** Eigene Stücke für dieses Spiel, im Stil der finnischen Tanzböden. */
const midsummer = () => {
  const a = `E4:.5 A4 C5 E5:1.5 D5:.5 C5 | C5:.5 B4 A4:3 | D4:.5 F4 A4 F5:1.5 E5:.5 D5 | D5:.5 C5 A4:3 |
      E5:.5 D5 B4 G#4:1.5 B4:.5 D5 | F5:.5 E5 D5:3 | C5:.5 D5 E5 A5:1.5 G5:.5 E5 | E5:3 r:1 |`,
    b = `C#5:.5 E5 G5 A5:1.5 G5:.5 E5 | F5:.5 E5 D5:3 | B4:.5 D5 F5 G5:1.5 F5:.5 D5 | E5:.5 D5 C5:3 |
      A4:.5 D5 F5 A5:1.5 F5:.5 D5 | C5:.5 E5 A4:3 | B4:.5 E5 G#4 B4:1.5 D5:.5 C5 | A4:3 r:1 |`,
    c = 'Am Am Dm Dm E7 E7 Am Am',
    d = 'A7 Dm G7 C Dm Am E7 Am';
  return perform({ title: 'Mittsommertango', bpm: 122, calm: 3, parts: { melody: chain(voice(a, 0.6), voice(b, 0.68), voice(a, 0.6), voice(b, 0.75)), ...tango(`${c} ${d} ${c} ${d}`) } }); // prettier-ignore
};
const sauna = () => {
  const a = `G4:.5 C5 E5 C5 | G5:1 E5 | F5:.5 E5 D5 C5 | B4:1 G4 | G4:.5 B4 D5 B4 | F5:1 D5 | E5:.5 F5 E5 D5 | C5:1 G4 |`,
    b = `A4:.5 C5 F5 C5 | A5:1 F5 | G5:.5 F5 E5 D5 | E5:1 C5 | D5:.5 E5 F5 D5 | G5:1 B4 | C5:.5 E5 D5 B4 | C5:1 C5 |`,
    c = 'C C G7 G7 G7 G7 G7 C',
    d = 'F F C C G7 G7 G7 C';
  return perform({ title: 'Saunahumppa', bpm: 196, calm: 2, parts: { melody: chain(...[a, b, a, b, a, b].map((t, i) => voice(t, 0.58 + 0.03 * i))), ...humppa([c, d, c, d, c, d].join(' ')) } }); // prettier-ignore
};
const lakeTango = () => {
  const a = `A5:2 G5:.5 F5 E5 D5 | F5:.5 E5 D5:3 | G5:2 F5:.5 E5 D5 C#5 | E5:.5 D5 A4:3 |
      A5:2 G5:.5 F5 E5 D5 | C5:.5 D5 E5:3 | D5:.5 C5 B4 G#4:1.5 E5:.5 D5 | C5:1 B4 A4:2 |`,
    c = 'Dm Dm A7 Dm Dm Am E7 Am',
    b = shift(voice(`E4:.5 A4 C5 E5:1.5 D5:.5 C5 | C5:.5 B4 A4:3 | B4:.5 E5 G#4 B4:1.5 D5:.5 C5 | A4:3 r:1 |`, 0.6), 0);
  return perform({ title: 'Tango am See', bpm: 112, calm: 4, parts: { melody: chain(voice(a, 0.62), b, b, voice(a, 0.72)), ...tango(`${c} Am Am E7 Am Am Am E7 Am ${c}`) } }); // prettier-ignore
};
export const DANCES = [midsummer, sauna, lakeTango];
