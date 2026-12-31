import { Guitar } from './instruments.js';
import { frequency } from './notation.js';

/** Hängt Knoten hintereinander und liefert den letzten. */
const chain = (...nodes) => nodes.reduce((a, b) => a.connect(b));

/**
 * Mehrstimmiges Instrument, das jeden Ton eigens aufbaut: verstimmte Sägezähne durch ein Filter, das sich beim Anblasen oder Anstreichen öffnet.
 *   detune: Verstimmung je Stimme in Cent, attack / release: Ein- und Ausschwingen in Sekunden, bright: [offen, gehalten] als Vielfaches des Grundtons,
 *   vowel: Resonanzen [Frequenz, Güte, Anteil] statt des Filters, damit klingt es wie ein Chor, vibrato: [Schwingungen je Sekunde, Cent]
 */
class Section {
  constructor(ctx, out, o) {
    Object.assign(this, {
      detune: [-6, 6],
      attack: 0.03,
      release: 0.12,
      bright: [7, 4],
      vibrato: [5, 6],
      level: 0.1,
      ...o,
    });
    this.ctx = ctx;
    this.place = ctx.createStereoPanner();
    this.place.pan.value = o.pan ?? 0;
    this.place.connect(out);
  }
  play({ midi, loud }, when, hold) {
    const c = this.ctx,
      f = frequency(midi),
      env = c.createGain(),
      end = when + hold,
      vol = this.level * loud ** 1.2,
      shake = c.createOscillator(),
      depth = c.createGain(),
      sources = [shake];
    shake.frequency.value = this.vibrato[0];
    depth.gain.setValueAtTime(0, when);
    depth.gain.setTargetAtTime(hold > 0.5 ? this.vibrato[1] : 0, when + 0.25, 0.2);
    shake.connect(depth);
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(vol, when + this.attack);
    env.gain.setTargetAtTime(vol * 0.78, when + this.attack, 0.18);
    env.gain.setTargetAtTime(0, end, this.release);
    const inputs = this.vowel
      ? this.vowel.map(([freq, q, share]) => {
          const b = c.createBiquadFilter(),
            g = c.createGain();
          b.type = 'bandpass';
          b.frequency.value = freq;
          b.Q.value = q;
          g.gain.value = share;
          chain(b, g, env);
          return b;
        })
      : [c.createBiquadFilter()].map((b) => {
          b.type = 'lowpass';
          b.Q.value = 0.8;
          b.frequency.setValueAtTime(f * 1.5, when);
          b.frequency.linearRampToValueAtTime(
            Math.min(9000, f * this.bright[0] * (0.5 + loud * 0.7)),
            when + this.attack * 1.6,
          );
          b.frequency.setTargetAtTime(Math.min(7000, f * this.bright[1]), when + this.attack * 2, 0.22);
          b.connect(env);
          return b;
        });
    for (const cents of this.detune) {
      const s = c.createOscillator();
      s.type = 'sawtooth';
      s.frequency.value = f;
      s.detune.value = cents;
      depth.connect(s.detune);
      for (const i of inputs) s.connect(i);
      sources.push(s);
    }
    env.connect(this.place);
    for (const s of sources) {
      s.start(when);
      s.stop(end + this.release * 6);
    }
  }
  silence() {}
}

/** Angeschlagenes Metall, Glas oder Fell: reine Teiltöne `[Vielfaches, Anteil, Nachklang in Sekunden]`, `slide`: so weit sackt der Ton ab. */
class Struck {
  constructor(ctx, out, { partials, level = 0.2, pan = 0, slide = 1 }) {
    Object.assign(this, { ctx, partials, level, slide });
    this.place = ctx.createStereoPanner();
    this.place.pan.value = pan;
    this.place.connect(out);
  }
  play({ midi, loud }, when) {
    const c = this.ctx,
      f = frequency(midi);
    for (const [ratio, share, ring] of this.partials) {
      const o = c.createOscillator(),
        g = c.createGain();
      o.frequency.setValueAtTime(f * ratio * this.slide, when);
      o.frequency.exponentialRampToValueAtTime(f * ratio, when + 0.05);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(this.level * share * loud, when + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, when + ring);
      chain(o, g, this.place);
      o.start(when);
      o.stop(when + ring + 0.02);
    }
  }
  silence() {}
}

/** Becken: Rauschen, das hell aufgeht und lange verzischt. Die Tonhöhe spielt keine Rolle. */
class Cymbal {
  constructor(ctx, out, noise, { level = 0.2 } = {}) {
    Object.assign(this, { ctx, out, noise, level });
  }
  play({ loud }, when, hold) {
    const c = this.ctx,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      ring = Math.max(1.2, hold);
    s.buffer = this.noise;
    f.type = 'highpass';
    f.frequency.setValueAtTime(3200, when);
    f.frequency.linearRampToValueAtTime(6500, when + ring);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(this.level * loud, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + ring);
    chain(s, f, g, this.out);
    s.start(when, Math.random());
    s.stop(when + ring + 0.02);
  }
  silence() {}
}

const TIMPANI = { partials: [[1, 1, 1], [1.5, 0.45, 0.6], [1.98, 0.3, 0.45], [2.44, 0.18, 0.3]], level: 0.42, slide: 1.12 }, // prettier-ignore
  CELESTA = { partials: [[1, 1, 2.4], [2, 0.16, 1.1], [4, 0.22, 0.6], [6.8, 0.06, 0.22]], level: 0.2 }; // prettier-ignore

/** Blechbläser mit Pauke und Becken. */
export const brass = ({ ctx, noise }, out) => ({
  trumpet1: new Section(ctx, out, { pan: -0.25, level: 0.13, bright: [8, 5] }),
  trumpet2: new Section(ctx, out, { pan: 0.05, level: 0.1, bright: [7, 4.4] }),
  horns: new Section(ctx, out, { pan: 0.3, level: 0.12, bright: [6, 3.4], attack: 0.045 }),
  tuba: new Section(ctx, out, { pan: 0.1, level: 0.17, bright: [6, 3.6], attack: 0.045 }),
  timpani: new Struck(ctx, out, TIMPANI),
  cymbal: new Cymbal(ctx, out, noise),
});

/** Zauberorchester: Celesta und Harfe, darunter Streicher und ein Chor ohne Worte, am Ende die Bläser. */
export const dream = (sound, out) => {
  const { ctx } = sound,
    { horns, tuba, timpani, cymbal } = brass(sound, out);
  return {
    celesta: new Struck(ctx, out, { ...CELESTA, pan: 0.2 }),
    harp: new Guitar(ctx, out, { pan: -0.35 }),
    violins: new Section(ctx, out, { detune: [-9, -2, 5, 11], attack: 0.14, release: 0.2, bright: [6, 5], vibrato: [5.4, 9], level: 0.055, pan: -0.2 }), // prettier-ignore
    cellos: new Section(ctx, out, { detune: [-7, 0, 6], attack: 0.12, release: 0.22, bright: [7, 5], vibrato: [5, 7], level: 0.085, pan: 0.3 }), // prettier-ignore
    choir: new Section(ctx, out, { detune: [-11, -3, 4, 12], attack: 0.32, release: 0.35, vibrato: [4.7, 12], level: 0.2, vowel: [[620, 7, 1], [1080, 9, 0.55], [2650, 11, 0.2]] }), // prettier-ignore
    horns,
    tuba,
    timpani,
    cymbal,
  };
};
