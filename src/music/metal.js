import { chain, frequency, perform, voice } from './notation.js';

/** Verzerrung wie bei einem voll aufgedrehten Röhrenverstärker. */
const CURVE = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 9) * 0.92 + 0.05 * (i / 512 - 1));

/** E-Gitarre durch Verzerrer und Lautsprecherbox: Alle Töne laufen gemeinsam durch die Verzerrung, erst das macht Powerchords dick. `mute`: abgestoppte Töne bis zu dieser Länge. */
class Amp {
  constructor(ctx, out, { pan = 0, level = 0.2, low = 90, high = 3400, mute = 0.2 } = {}) {
    this.ctx = ctx;
    this.mute = mute;
    this.input = ctx.createGain();
    this.input.gain.value = 0.5;
    const drive = ctx.createWaveShaper(),
      cut = ctx.createBiquadFilter(),
      box = ctx.createBiquadFilter(),
      mid = ctx.createBiquadFilter(),
      place = ctx.createStereoPanner(),
      vol = ctx.createGain();
    drive.curve = CURVE;
    cut.type = 'highpass';
    cut.frequency.value = low;
    box.type = 'lowpass';
    box.frequency.value = high;
    box.Q.value = 1.1;
    mid.type = 'peaking';
    mid.frequency.value = 750;
    mid.gain.value = -5;
    place.pan.value = pan;
    vol.gain.value = level;
    this.input.connect(drive).connect(cut).connect(mid).connect(box).connect(place).connect(vol).connect(out);
    this.live = new Set();
  }
  play({ midi, loud }, when, d) {
    const { ctx } = this,
      g = ctx.createGain(),
      short = d <= this.mute,
      o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = frequency(midi);
    if (d > 0.6) {
      // Lange Töne bekommen am Ende ein Vibrato
      const lfo = ctx.createOscillator(),
        deep = ctx.createGain();
      lfo.frequency.value = 5.8;
      deep.gain.setValueAtTime(0, when + 0.25);
      deep.gain.linearRampToValueAtTime(16, when + 0.6);
      lfo.connect(deep).connect(o.detune);
      lfo.start(when);
      lfo.stop(when + d + 0.1);
    }
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(loud, when + 0.004);
    g.gain.setTargetAtTime(short ? 0 : loud * 0.5, when + 0.01, short ? 0.045 : 0.7);
    g.gain.setTargetAtTime(0, when + d, 0.02);
    o.connect(g).connect(this.input);
    o.start(when);
    o.stop(when + d + 0.12);
    this.live.add(o);
    o.onended = () => this.live.delete(o);
  }
  silence() {
    for (const o of this.live) o.stop();
  }
}

/** Schlagzeug: C2 große Trommel, D2 kleine Trommel, F2 Tom, G2 Hi-Hat, A2 Becken. */
class Drums {
  constructor(ctx, out, noise, { level = 0.5 } = {}) {
    Object.assign(this, { ctx, noise, live: new Set() });
    this.out = ctx.createGain();
    this.out.gain.value = level;
    this.out.connect(out);
  }
  hiss(when, d, type, f, vol) {
    const { ctx } = this,
      n = ctx.createBufferSource(),
      b = ctx.createBiquadFilter(),
      g = ctx.createGain();
    n.buffer = this.noise;
    n.loop = true;
    b.type = type;
    b.frequency.value = f;
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + d);
    n.connect(b).connect(g).connect(this.out);
    n.start(when, Math.random());
    n.stop(when + d + 0.02);
    this.keep(n);
  }
  skin(when, d, from, to, vol) {
    const o = this.ctx.createOscillator(),
      g = this.ctx.createGain();
    o.frequency.setValueAtTime(from, when);
    o.frequency.exponentialRampToValueAtTime(to, when + d * 0.4);
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + d);
    o.connect(g).connect(this.out);
    o.start(when);
    o.stop(when + d + 0.02);
    this.keep(o);
  }
  keep(n) {
    this.live.add(n);
    n.onended = () => this.live.delete(n);
  }
  play({ midi, loud }, when) {
    if (midi === 36)
      (this.skin(when, 0.17, 135, 46, 0.95 * loud), this.hiss(when, 0.012, 'highpass', 2500, 0.3 * loud));
    else if (midi === 38)
      (this.skin(when, 0.12, 230, 165, 0.5 * loud), this.hiss(when, 0.17, 'highpass', 1400, 0.6 * loud)); // prettier-ignore
    else if (midi === 41) this.skin(when, 0.28, 170, 82, 0.8 * loud);
    else if (midi === 43) this.hiss(when, 0.045, 'highpass', 7800, 0.24 * loud);
    else this.hiss(when, 1.3, 'highpass', 5200, 0.34 * loud);
  }
  silence() {
    for (const n of this.live) n.stop();
  }
}

/** Metal-Band: zwei Gitarren, Bass und Schlagzeug. */
export const metalBand = ({ ctx, noise }, out) => ({
  lead: new Amp(ctx, out, { pan: 0.25, level: 0.13, low: 220, high: 4200, mute: 0.05 }),
  riff: new Amp(ctx, out, { pan: -0.3, level: 0.17 }),
  bass: new Amp(ctx, out, { pan: 0, level: 0.16, low: 40, high: 700, mute: 0 }),
  drums: new Drums(ctx, out, noise),
});

const beat = (bars, loud = 0.8) => voice(`C2+G2:.25 C2 G2+D2 C2 `.repeat(bars * 4), loud),
  roll = 'D2:.25 D2 D2 D2 F2 F2 F2 F2 C2+D2 F2 C2+D2 F2 C2+A2:1';

/** Eigenes Stück für dieses Spiel: schneller Galopp in e-Moll mit einer Melodie für zwei Takte Haareschütteln. */
const frost = () => {
  const gallop = (a, b) => `${a}:.5 ${a}:.25 ${a} `.repeat(3) + `${b}:1 `,
    riff = [['E2+B2', 'G2+D3'], ['E2+B2', 'A2+E3'], ['C2+G2', 'D2+A2'], ['E2+B2', 'B2+F#3']].map(([a, b]) => gallop(a, b)).join(''), // prettier-ignore
    low = [
      ['E1', 'G1'],
      ['E1', 'A1'],
      ['C1', 'D1'],
      ['E1', 'B1'],
    ]
      .map(([a, b]) => gallop(a, b))
      .join(''),
    song = `E5:.5 G5 B5:1 A5:.5 G5 F#5 G5 | E5:1.5 D5:.5 E5:2 | C5:.5 E5 G5:1 F#5:.5 E5 D5 F#5 | E5:3 r:1 |
      E5:.25 G5 B5 G5 E5 G5 B5 G5 A5 F#5 D5 F#5 A5 F#5 D5 F#5 | B5:.25 G5 E5 G5 B5 G5 E5 G5 C6 A5 E5 A5 C6 A5 E5 A5 |
      G5:.5 A5 B5:1 A5:.5 G5 F#5 D5 | E5:4 |`;
  return perform({
    title: 'Frost auf dem See',
    bpm: 164,
    calm: 1,
    parts: {
      lead: chain(16, voice(song, 0.75)),
      riff: chain(...[0, 1, 2].map(() => voice(riff, 0.8)), voice('E2+B2+E3:4', 0.9)),
      bass: chain(...[0, 1, 2].map(() => voice(low, 0.8)), voice('E1:4', 0.9)),
      drums: chain(beat(3), voice(roll), beat(4, 0.85), beat(3, 0.9), voice(roll), voice('C2+A2:4', 1)),
    },
  });
};
export const METAL = [frost];
