import { clamp, rng } from '../core/noise.js';

/** Abtastrate aller berechneten Klänge. Reicht bis 11 kHz und kostet nur halb so viel wie die volle Rate. */
export const RATE = 22050;

const at = (v, q) => (typeof v === 'function' ? v(q) : v);

/** Kurve durch gleichmäßig verteilte Stützwerte, z. B. `curve(500, 750, 450)` für einen Ton, der steigt und fällt. */
export const curve =
  (...p) =>
  (q) => {
    const k = clamp(q) * (p.length - 1),
      i = Math.min(p.length - 2, k | 0),
      f = k - i;
    return p[i] + (p[i + 1] - p[i]) * f * f * (3 - 2 * f);
  };

/** Filter, der bei jeder Frequenz stabil bleibt. `run(x, f)` liefert Tiefpass, Bandpass und Hochpass in `low`, `band`, `high`. */
class Filter {
  constructor(q = 0.7) {
    Object.assign(this, { k: 1 / q, a: 0, b: 0, f: 0, g: 0 });
  }
  run(x, f) {
    if (f !== this.f) {
      this.f = f;
      this.g = Math.tan((Math.PI * Math.min(f, RATE * 0.47)) / RATE);
    }
    const { g, k } = this,
      high = (x - (k + g) * this.a - this.b) / (1 + g * (g + k)),
      band = g * high + this.a,
      low = g * band + this.b;
    this.a = g * high + band;
    this.b = g * band + low;
    this.low = low;
    this.band = band * k;
    this.high = high;
    return this;
  }
}

/**
 * Ein Klang, der Stück für Stück berechnet wird, ganz ohne Browser, damit ihn auch die Tests prüfen können.
 * Überall gilt: `at` Beginn und `dur` Dauer in Sekunden, `vol` Lautstärke, `attack` Einschwingzeit.
 * Frequenzen dürfen Zahlen oder Kurven über 0..1 sein.
 */
export class Clip {
  constructor(seconds, seed = 1) {
    this.data = new Float32Array(Math.round(seconds * RATE));
    this.seconds = seconds;
    this.rnd = rng(seed);
  }
  between(a, b) {
    return a + (b - a) * this.rnd();
  }

  /** Ruft `make(q, i)` für jeden Abtastwert auf. `fall`: wie schnell der Klang verklingt, 0 = bleibt gleich laut bis zum Ende. */
  write({ at: t = 0, dur, vol = 1, attack = 0.004, fall = 5 }, make) {
    const n = Math.round(dur * RATE),
      s = Math.round(t * RATE),
      up = Math.max(1, attack * RATE),
      out = Math.max(1, Math.min(n * 0.25, 0.03 * RATE));
    for (let i = 0; i < n && s + i < this.data.length; i++) {
      const q = i / n,
        env = Math.min(1, i / up) * Math.min(1, (n - i) / out) * (fall ? Math.exp(-fall * q) : 1);
      const v = make(q, i) * at(vol, q) * env;
      if (s + i >= 0) this.data[s + i] += v;
    }
    return this;
  }

  /** Reiner Ton, `over`: Anteile der Obertöne. */
  tone({ f, over = [], ...o }) {
    let p = this.rnd() * 6.28;
    return this.write(o, (q) => {
      p += (6.28318 * at(f, q)) / RATE;
      let v = Math.sin(p);
      for (let i = 0; i < over.length; i++) v += over[i] * Math.sin(p * (i + 2));
      return v;
    });
  }

  /** Gefiltertes Rauschen. `type`: low, band oder high. */
  noise({ f, q: res = 0.8, type = 'band', ...o }) {
    const flt = new Filter(res);
    return this.write(o, (q) => flt.run(this.rnd() * 2 - 1, at(f, q))[type]);
  }

  /**
   * Stimme eines Tiers, eines Menschen oder eines Horns: Schnarren mit Grundton `f`, geformt von Resonanzen `[Frequenz, Güte, Anteil]`.
   * `rough`: Anteil Rauschen, `shake`: [Schwebungen pro Sekunde, Tiefe].
   */
  voice({ f, formants, rough = 0, shake = [0, 0], ...o }) {
    const fl = formants.map(([, q]) => new Filter(q));
    let p = this.rnd();
    return this.write(o, (q, i) => {
      const d = at(f, q) / RATE;
      p += d;
      if (p >= 1) p -= 1;
      // Sägezahn, an der Kante geglättet, damit nichts klirrt
      let s = 2 * p - 1;
      if (p < d) s -= 2 * (p / d) - (p / d) ** 2 - 1;
      else if (p > 1 - d) s -= ((p - 1) / d) ** 2 + (2 * (p - 1)) / d + 1;
      s = s * (1 - rough) + (this.rnd() * 2 - 1) * rough * 1.4;
      let v = 0;
      for (let k = 0; k < fl.length; k++) v += fl[k].run(s, at(formants[k][0], q)).band * formants[k][2];
      return v * (1 - shake[1] * (0.5 + 0.5 * Math.sin((6.28318 * shake[0] * i) / RATE)));
    });
  }

  /** Klingendes Metall oder Glas: Teiltöne `[Vielfaches, Anteil, Nachklang in Sekunden]`. */
  ring({ at: t = 0, f, parts, vol = 1 }) {
    for (const [m, v, dur] of parts) if (f * m < RATE * 0.48) this.tone({ at: t, dur, f: f * m, vol: vol * v, attack: 0.001, fall: 6 }); // prettier-ignore
    return this;
  }

  /** Mischt einen fertigen Klang an der Stelle `at` dazu, z. B. denselben Glockenschlag immer wieder. */
  mix(other, t = 0, vol = 1) {
    const s = Math.round(t * RATE),
      n = Math.min(other.data.length, this.data.length - s);
    for (let i = 0; i < n; i++) this.data[s + i] += other.data[i] * vol;
    return this;
  }

  /** Multipliziert den ganzen Klang mit `make(Sekunde)`. */
  swell(make) {
    for (let i = 0; i < this.data.length; i++) this.data[i] *= make(i / RATE);
    return this;
  }

  /** Blendet das Ende in den Anfang, damit sich der Klang ohne Naht wiederholen lässt. */
  loop(fade = 0.6) {
    const n = Math.round(fade * RATE),
      len = this.data.length - n;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      this.data[i] = this.data[i] * Math.sqrt(k) + this.data[len + i] * Math.sqrt(1 - k);
    }
    this.data = this.data.subarray(0, len);
    return this;
  }

  get rms() {
    let e = 0;
    for (const v of this.data) e += v * v;
    return Math.sqrt(e / this.data.length);
  }
  get peak() {
    let m = 0;
    for (const v of this.data) m = Math.max(m, Math.abs(v));
    return m;
  }
  scale(k) {
    for (let i = 0; i < this.data.length; i++) this.data[i] *= k;
    return this;
  }
}
