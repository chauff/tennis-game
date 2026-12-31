import { clamp, lerp } from '../core/noise.js';
import { frequency } from './notation.js';

/** Abtastrate und Länge der berechneten Klaviertöne. */
const RATE = 32000,
  LENGTH = 4.2,
  /** Nur jeder dritte Ton wird berechnet, die Nachbarn sind etwas schneller oder langsamer abgespielt. */
  STEP = 3;

/**
 * Konzertflügel: Jeder Ton besteht aus leicht verstimmten Saiten, deren Obertöne verschieden schnell verklingen, dazu das Klopfen des Hammers.
 * Die Töne werden vorab berechnet, `prepare` arbeitet dabei in kleinen Stücken, damit das Bild nicht ruckelt.
 */
export class Piano {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.out = out;
    this.tones = new Map();
    this.work = null;
  }
  static base = (midi) => Math.round(midi / STEP) * STEP;

  *render(midi) {
    const n = Math.round(RATE * LENGTH),
      d = new Float32Array(n),
      f0 = frequency(midi),
      stiff = 0.00011 * 2 ** ((midi - 40) / 14),
      long = 7.5 * 2 ** (-(midi - 40) / 17),
      partials = Math.min(26, Math.floor(7600 / f0));
    for (let k = 1; k <= partials; k++) {
      const f = k * f0 * Math.sqrt(1 + stiff * k * k);
      if (f > 9000) break;
      const loud = (Math.abs(Math.sin((Math.PI * k) / 7.6)) + 0.06) * k ** -0.75 * Math.exp((-k * f0) / 2600),
        damp = 1 + 0.16 * k + f / 2600;
      // Jeder Oberton klingt erst schnell, dann langsam ab. Zwei Saiten, die fast gleich gestimmt sind, schweben dabei gegeneinander.
      for (const [share, time, detune] of [
        [0.72, 0.17, 1],
        [0.3, 0.6, 1.0005],
        [0.22, 1, 0.9996],
      ]) {
        const w = (2 * Math.PI * f * detune) / RATE,
          r = Math.exp(-3 / ((long * time * RATE) / damp)),
          a = 2 * r * Math.cos(w),
          b = r * r;
        let y1 = 0,
          y0 = loud * share * Math.sin(w);
        for (let i = 1; i < n; i++) {
          d[i] += y0;
          const y = a * y0 - b * y1;
          y1 = y0;
          y0 = y;
        }
        yield;
      }
    }
    let low = 0,
      peak = 0;
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      if (t < 0.06) {
        low += (Math.random() * 2 - 1 - low) * 0.12;
        d[i] += low * 0.5 * Math.exp(-t * 90);
      }
      d[i] *= Math.min(1, t / 0.0015) * Math.min(1, (LENGTH - t) / 0.5);
      peak = Math.max(peak, Math.abs(d[i]));
    }
    const buffer = this.ctx.createBuffer(1, n, RATE);
    for (let i = 0; i < n; i++) d[i] /= peak;
    buffer.copyToChannel(d, 0);
    this.tones.set(midi, buffer);
  }

  /** Berechnet die Töne aus `midis`, höchstens `ms` Millisekunden lang. Wahr, wenn alle fertig sind. */
  prepare(midis, ms = 2.5) {
    const end = performance.now() + ms;
    for (;;) {
      if (!this.work) {
        const next = midis.map(Piano.base).find((m) => !this.tones.has(m));
        if (next === undefined) return true;
        this.work = this.render(next);
      }
      while (performance.now() < end) if (this.work.next().done) break;
      if (performance.now() >= end) return false;
      this.work = null;
    }
  }

  /** Spielt einen Ton zur Zeit `when`, die Taste bleibt `hold` Sekunden unten. */
  play({ midi, loud }, when, hold) {
    const c = this.ctx,
      base = Piano.base(midi);
    if (!this.tones.has(base)) for (const _ of this.render(base));
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      pan = c.createStereoPanner(),
      vol = loud ** 1.5 * 0.62,
      off = when + hold;
    s.buffer = this.tones.get(base);
    s.playbackRate.value = 2 ** ((midi - base) / 12);
    f.type = 'lowpass';
    f.frequency.value = 700 + 5200 * loud ** 1.4 + frequency(midi);
    pan.pan.value = lerp(0.12, 0.5, clamp((midi - 36) / 50));
    g.gain.setValueAtTime(vol, when);
    g.gain.setValueAtTime(vol, off);
    g.gain.setTargetAtTime(0, off, 0.09);
    s.connect(f).connect(g).connect(pan).connect(this.out);
    s.start(when);
    s.stop(off + 0.6);
  }
  silence() {}
}

/** Resonanzen des Geigenkörpers: [Frequenz, Güte, Dezibel]. */
const BODY = [
  [285, 3.5, 6],
  [460, 4, 6],
  [560, 5, 3],
  [1000, 2, -5],
  [1500, 2.5, -3],
  [2600, 1.3, 7],
];

/** Eine Geige: gestrichene Saite (Sägezahn) durch die Resonanzen des Körpers, mit Vibrato, Bogenwechsel und etwas Rauschen vom Bogen. */
export class Violin {
  constructor(ctx, out, noise, { pan = -0.3, rate = 5.6, cents = 0 } = {}) {
    this.ctx = ctx;
    const node = (make, set = {}) => {
        const n = ctx[make]();
        for (const k in set) n[k].value !== undefined ? (n[k].value = set[k]) : (n[k] = set[k]);
        return n;
      },
      string = (this.string = node('createOscillator', { type: 'sawtooth', detune: cents })),
      vib = node('createOscillator', { frequency: rate });
    this.depth = node('createGain', { gain: 0 });
    this.bow = node('createGain', { gain: 0 });
    this.hair = node('createGain', { gain: 0 });
    const tone = (this.tone = node('createBiquadFilter', { type: 'lowpass', frequency: 3500, Q: 0.4 })),
      rough = node('createBiquadFilter', { type: 'bandpass', frequency: 2400, Q: 0.6 }),
      place = node('createStereoPanner', { pan }),
      scrape = ctx.createBufferSource();
    scrape.buffer = noise;
    scrape.loop = true;
    vib.connect(this.depth).connect(string.detune);
    let last = string.connect(this.bow);
    scrape.connect(rough).connect(this.hair).connect(this.bow);
    const cut = node('createBiquadFilter', { type: 'highpass', frequency: 190, Q: 0.7 });
    last = last.connect(cut);
    for (const [frequency, Q, gain] of BODY)
      last = last.connect(node('createBiquadFilter', { type: 'peaking', frequency, Q, gain }));
    last.connect(tone).connect(place).connect(out);
    this.nodes = [string, vib, scrape];
    for (const n of this.nodes) n.start();
    this.until = 0;
  }

  /** Streicht einen Ton zur Zeit `when`, `d` Sekunden lang. Die Stimmen kommen immer der Reihe nach. */
  play({ midi, loud }, when, d) {
    const vol = 0.16 * loud ** 1.3,
      joined = when - this.until < 0.06,
      quick = d < 0.2,
      rise = quick ? 0.018 : lerp(0.05, 0.11, clamp(d - 0.3)),
      g = this.bow.gain,
      f = frequency(midi),
      end = when + d;
    // Finger setzt auf: kurzes Gleiten statt Sprung
    if (joined) this.string.frequency.setTargetAtTime(f, when, 0.008);
    else this.string.frequency.setValueAtTime(f, when);
    // Bogenwechsel: Der Ton wird kurz leiser, lange Töne schwellen leicht an und ab
    if (joined) g.setTargetAtTime(vol * (quick ? 0.7 : 0.35), when - 0.02, 0.012);
    g.setTargetAtTime(vol * (quick ? 1 : 0.88), when + 0.012, rise);
    if (d > 0.7) {
      g.setTargetAtTime(vol * 1.12, when + d * 0.35, d * 0.16);
      g.setTargetAtTime(vol * 0.82, when + d * 0.72, d * 0.14);
    }
    g.setTargetAtTime(0, end - (quick ? 0.01 : 0.03), quick ? 0.03 : 0.07);
    this.hair.gain.setValueAtTime(quick ? 0.16 : 0.12, when);
    this.hair.gain.setTargetAtTime(0.045, when + 0.03, 0.05);
    this.tone.frequency.setTargetAtTime(2400 + 3600 * loud, when, 0.05);
    // Vibrato beginnt erst, wenn der Ton steht
    this.depth.gain.setTargetAtTime(d > 0.35 ? 3 : 2, when, 0.02);
    if (d > 0.35) this.depth.gain.setTargetAtTime(15, when + 0.16, 0.13);
    this.until = end;
  }
  silence() {
    for (const n of this.nodes) n.stop();
  }
}

/** Besetzung im Konzertsaal: Flügel für beide Hände und drei Geigen. */
export function chamber({ ctx, noise }, out) {
  const piano = new Piano(ctx, out),
    band = { left: piano, right: piano };
  for (let i = 0; i < 3; i++)
    band[`violin${i + 1}`] = new Violin(ctx, out, noise, {
      pan: -0.62 + i * 0.17,
      rate: 5.4 + i * 0.23,
      cents: [0, -4, 3][i],
    });
  return band;
}

/** Vorschlag vor jedem Ton: das hohe G, so trennt ein Dudelsack gleiche Töne, denn die Luft hört nie auf. */
const GRACE = 80,
  GRACE_TIME = 0.034;
/**
 * Rohrblätter eines Dudelsacks an einem gemeinsamen Luftstrom. `reeds`: [Verhältnis zum Ton, Lautstärke, Verstimmung in Cent] je Pfeife,
 * `bright`: Grenze der Obertöne in Hertz, `nasal`: Resonanz [Frequenz, Güte, Dezibel], `ornaments`: mit Vorschlägen (Spielpfeife).
 */
class Pipes {
  constructor(ctx, out, { reeds, bright, nasal, ornaments = false, pan = 0.35 }) {
    const filter = (type, frequency, Q = 0.7, gain = 0) => {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = frequency;
      f.Q.value = Q;
      f.gain.value = gain;
      return f;
    };
    this.ctx = ctx;
    this.ornaments = ornaments;
    this.air = ctx.createGain();
    this.air.gain.value = 0;
    const place = ctx.createStereoPanner();
    place.pan.value = pan;
    this.air
      .connect(filter('peaking', ...nasal))
      .connect(filter('lowpass', bright))
      .connect(filter('highpass', 90))
      .connect(place)
      .connect(out);
    this.reeds = reeds.map(([ratio, loud, cents]) => {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.type = 'sawtooth';
      o.detune.value = cents;
      g.gain.value = loud;
      o.connect(g).connect(this.air);
      o.start();
      return { o, ratio };
    });
    this.until = 0;
  }
  play({ midi, loud }, when, d) {
    const f = frequency(midi),
      g = this.air.gain,
      joined = when - this.until < 0.06;
    for (const { o, ratio } of this.reeds) {
      const p = o.frequency;
      if (joined && this.ornaments) {
        p.setValueAtTime(frequency(GRACE) * ratio, when);
        p.setValueAtTime(f * ratio, when + GRACE_TIME);
      } else if (joined) p.setValueAtTime(f * ratio, when);
      else {
        // Der Sack bekommt erst Druck: Der Ton jault von unten herauf
        p.setValueAtTime(f * ratio * 0.8, when);
        p.exponentialRampToValueAtTime(f * ratio, when + 0.35);
      }
      // Am Ende geht die Luft aus. Kommt gleich der nächste Ton, übernimmt er
      if (!this.ornaments) p.setTargetAtTime(f * ratio * 0.82, when + d - 0.1, 0.25);
    }
    if (joined) g.cancelScheduledValues(when - 0.03);
    g.setTargetAtTime(loud, joined ? when - 0.03 : when, joined ? 0.004 : 0.06);
    g.setTargetAtTime(0, when + d, this.ornaments ? 0.03 : 0.12);
    this.until = when + d;
  }
  silence() {
    for (const { o } of this.reeds) o.stop();
  }
}

/** Großer schottischer Dudelsack: Spielpfeife, zwei Tenorbrummer und ein Bassbrummer, der eine Oktave tiefer liegt. */
export const bagpipe = ({ ctx }, out) => ({
  chanter: new Pipes(ctx, out, {
    reeds: [
      [1, 0.2, 0],
      [1, 0.1, 7],
    ],
    bright: 4200,
    nasal: [1350, 1.4, 9],
    ornaments: true,
  }),
  drones: new Pipes(ctx, out, {
    reeds: [
      [1, 0.07, -3],
      [1, 0.07, 3],
      [0.5, 0.12, 0],
    ],
    bright: 1500,
    nasal: [520, 1, 5],
  }),
});

/** Flamencogitarre: gezupfte Saiten als schwingende Verzögerungskette, hell und trocken, dazu der Schlag auf die Decke. */
export class Guitar {
  constructor(ctx, out, { pan = 0 } = {}) {
    this.ctx = ctx;
    this.tones = new Map();
    this.out = ctx.createStereoPanner();
    this.out.pan.value = pan;
    // Der Korpus hebt zwei Bereiche an und dämpft die schrillen Höhen
    const chain = [
      ['peaking', 118, 1.6, 5],
      ['peaking', 235, 1.8, 4],
      ['peaking', 2700, 0.9, 3],
      ['lowpass', 6200, 0.5, 0],
    ].map(([type, f, q, db]) => {
      const n = ctx.createBiquadFilter();
      n.type = type;
      n.frequency.value = f;
      n.Q.value = q;
      n.gain.value = db;
      return n;
    });
    this.input = chain[0];
    chain.reduce((a, b) => a.connect(b)).connect(this.out);
    this.out.connect(out);
  }
  render(midi) {
    const n = Math.round(RATE * 2.2),
      d = new Float32Array(n),
      period = RATE / frequency(midi) - 0.5,
      N = Math.floor(period),
      part = period - N,
      line = new Float32Array(N + 1),
      // Zupfstelle nahe am Steg: nimmt der Saite jeden siebten Oberton
      pick = Math.max(1, Math.round(N / 7)),
      keep = Math.exp(-6.9 / (frequency(midi) * lerp(2.6, 0.9, clamp((midi - 40) / 40))));
    let low = 0,
      peak = 0;
    for (let i = 0; i <= N; i++) {
      low += (Math.random() * 2 - 1 - low) * 0.75;
      line[i] = low;
    }
    for (let i = N; i >= pick; i--) line[i] -= line[i - pick] * 0.85;
    let at = 0,
      last = 0,
      bridge = 0;
    for (let i = 0; i < n; i++) {
      const a = line[at],
        b = line[(at + 1) % (N + 1)],
        y = a + (b - a) * (1 - part);
      line[at] = (y * 0.62 + last * 0.38) * keep;
      last = y;
      at = (at + 1) % (N + 1);
      bridge += (y - bridge) * 0.02;
      d[i] = (y - bridge) * Math.min(1, (n - i) / 3000);
      peak = Math.max(peak, Math.abs(d[i]));
    }
    for (let i = 0; i < n; i++) d[i] /= peak;
    const buffer = this.ctx.createBuffer(1, n, RATE);
    buffer.copyToChannel(d, 0);
    this.tones.set(midi, buffer);
  }
  prepare(midis) {
    const next = midis.find((m) => !this.tones.has(m));
    if (next !== undefined) this.render(next);
  }
  play({ midi, loud }, when, hold) {
    if (!this.tones.has(midi)) this.render(midi);
    const s = this.ctx.createBufferSource(),
      g = this.ctx.createGain(),
      vol = loud ** 1.3 * 0.5;
    s.buffer = this.tones.get(midi);
    g.gain.setValueAtTime(vol, when);
    g.gain.setValueAtTime(vol, when + hold);
    g.gain.setTargetAtTime(0, when + hold, 0.07);
    s.connect(g).connect(this.input);
    s.start(when);
    s.stop(when + hold + 0.5);
  }
  silence() {}
}

/** Geräusche im Takt: `midi` 1 = Klatschen mit hohler Hand, 2 = helles Klatschen, 3 = Absatz auf Holz. */
export class Palmas {
  constructor(ctx, out, noise, { pan = 0.2 } = {}) {
    Object.assign(this, { ctx, noise });
    this.out = ctx.createStereoPanner();
    this.out.pan.value = pan;
    this.out.connect(out);
  }
  hit(when, f, q, fall, vol) {
    const c = this.ctx,
      s = c.createBufferSource(),
      b = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noise;
    b.type = 'bandpass';
    b.frequency.value = f;
    b.Q.value = q;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, when + fall);
    s.connect(b).connect(g).connect(this.out);
    s.start(when, Math.random());
    s.stop(when + fall + 0.02);
  }
  play({ midi, loud }, when) {
    const v = loud * (0.85 + Math.random() * 0.3);
    if (midi === 3) {
      this.hit(when, 210, 2.2, 0.09, v * 1.5);
      this.hit(when, 1900, 1.2, 0.025, v * 0.5);
      return;
    }
    // Zwei Leute klatschen nie genau gleichzeitig
    for (const lag of [0, 0.006 + Math.random() * 0.012]) {
      this.hit(when + lag, midi === 2 ? 2100 : 950, midi === 2 ? 1.1 : 1.6, midi === 2 ? 0.05 : 0.07, v * 0.8);
      this.hit(when + lag, midi === 2 ? 1250 : 520, 2, 0.035, v * 0.4);
    }
  }
  silence() {}
}
