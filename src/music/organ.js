import { frequency, chain, perform, shift, stack, voice } from './notation.js';

/** Obertöne eines Prinzipalchors: Achtfuß, Vierfuß, Quinte, Zweifuß und die Mixtur darüber. */
const CHORUS = [0, 1, 0.75, 0.42, 0.5, 0.12, 0.26, 0.05, 0.3, 0.03, 0.06, 0.02, 0.14, 0, 0.02, 0, 0.1];

/** Pfeifenorgel: Jeder Ton steht gleich laut, solange die Taste unten ist. `sub`: Anteil des Sechzehnfußes, eine Oktave tiefer. */
export class Organ {
  constructor(ctx, out, { sub = 0.25, pan = 0, vol = 0.1 } = {}) {
    Object.assign(this, { ctx, sub, vol });
    this.wave = ctx.createPeriodicWave(new Float32Array(CHORUS.length), Float32Array.from(CHORUS));
    const soft = ctx.createBiquadFilter(),
      place = ctx.createStereoPanner();
    soft.type = 'lowpass';
    soft.frequency.value = 5200;
    place.pan.value = pan;
    this.out = soft;
    soft.connect(place).connect(out);
  }
  play({ midi, loud }, when, hold) {
    const c = this.ctx,
      f = frequency(midi),
      g = c.createGain(),
      off = when + Math.max(0.05, hold - 0.03),
      // Hohe Pfeifen klingen sonst schriller als tiefe
      vol = this.vol * loud * Math.min(1, (440 / f) ** 0.35);
    g.gain.setValueAtTime(0, when);
    g.gain.setTargetAtTime(vol, when, 0.018);
    g.gain.setTargetAtTime(0, off, 0.05);
    for (const [ratio, share, cents] of [
      [1, 0.7, -2.5],
      [1, 0.5, 3],
      [0.5, this.sub, 0],
    ]) {
      const o = c.createOscillator(),
        part = c.createGain();
      if (ratio === 1) o.setPeriodicWave(this.wave);
      o.frequency.value = f * ratio;
      o.detune.value = cents;
      part.gain.value = share;
      o.connect(part).connect(g);
      o.start(when);
      o.stop(off + 0.4);
    }
    g.connect(this.out);
  }
  silence() {}
}

/** Beide Hände und das Pedal. */
export const organBand = ({ ctx }, out) => ({
  right: new Organ(ctx, out, { sub: 0.12, pan: 0.12 }),
  left: new Organ(ctx, out, { sub: 0.2, pan: -0.12 }),
  pedal: new Organ(ctx, out, { sub: 0.9, vol: 0.13 }),
});

/** Johann Sebastian Bach, Anfang der Toccata d-Moll, dazu das Thema der Fuge und ein Schluss. Das Werk ist gemeinfrei. */
function toccata() {
  const loud = 0.85,
    call = voice('A5:.1 G5 A5:1.9 r:.35 G5:.13 F5 E5 D5 C#5:.35 D5:1.3 r:.75', loud),
    reply = voice('A4:.1 G4 A4:1.6 r:.35 E4:.32 F4 C#4 D4:1.3 r:.75', loud),
    /** Der verminderte Akkord baut sich Ton für Ton auf und löst sich in D-Dur. */
    build = (names, first) => stack(...names.map((n, i) => chain(first + i * 0.32, voice(`${n}:${5.2 - first - i * 0.32}`, loud)))), // prettier-ignore
    theme = voice(
      `A4:.17 G4 A4 F4 A4 E4 A4 D4 A4 C#4 A4 D4 A4 E4 A4 F4 | A4 A3 A4 B3 A4 C#4 A4 D4 A4 C#4 A4 D4 A4 E4 A4 F4`,
      0.7,
    ),
    under = voice('D3+F3:1.36 C#3+E3:.68 D3+F3 C#3+E3:1.36 D3+F3', 0.6);
  return perform({
    title: 'Toccata d-Moll',
    bpm: 60,
    calm: 3,
    parts: {
      right: chain(call, reply, shift(call, -24), build(['Bb3', 'C#4', 'E4'], 1.76), voice('D4+F#4:3.2', loud), theme, theme, voice('D4+G4+Bb4:1.4 C#4+G4+A4 D4+F#4+A4:4', loud)), // prettier-ignore
      left: chain(shift(call, -12), shift(reply, -12), shift(call, -36), build(['C#3', 'E3', 'G3'], 0.8), voice('D3+A3:3.2', loud), theme.beats, under, voice('G3+Bb3:1.4 E3+A3 D3+A3:4', loud)), // prettier-ignore
      pedal: chain(call.beats * 2 + reply.beats, voice('D2:8.4', 0.9), theme.beats * 2, voice('G2:1.4 A2 D2:4', 0.9)),
    },
  });
}

/** Johann Sebastian Bach, Jesus bleibet meine Freude: die laufenden Triolen über ruhigen Akkorden, zweimal. */
function joy() {
  const run = voice(
      `r:1 G4 A4 | B4 D5 C5 C5 E5 D5 D5 G5 F#5 | G5 D5 B4 G4 A4 B4 C5 D5 E5 | D5 C5 B4 A4 B4 G4 F#4 G4 A4 | D4 F#4 A4 C5 B4 A4 B4 G4 A4 |
      B4 D5 C5 C5 E5 D5 D5 G5 F#5 | G5 D5 B4 G4 A4 B4 E4 D5 C5 | B4 A4 G4 D4 G4 F#4 | G4:6`,
      0.62,
    ),
    G = 'G3+B3+D4',
    C = 'G3+C4+E4',
    D = 'F#3+A3+D4',
    E = 'G3+B3+E4',
    chords = voice(`${[G, G, C, G, E, E, C, G, C, D, D, D, G, G, C, G, E, E, C, G, D].join(':3 ')}:3 ${G}:6`, 0.32),
    bass = voice('G2:3 G2 C3 B2 E3 E3 C3 G2 C3 D3 D3 D3 G2 G2 C3 B2 E3 E3 C3 D3 D3 G2:6', 0.55);
  return perform({
    title: 'Jesus bleibet meine Freude',
    bpm: 200,
    calm: 9,
    parts: { right: chain(run, run), left: chain(chords, chords), pedal: chain(bass, bass) },
  });
}

/** Was der Organist spielt, wenn das Ensemble Pause macht. */
export const ORGAN = [toccata, joy];
