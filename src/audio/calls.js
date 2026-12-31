import { Clip, curve } from './clip.js';

/** Teiltöne einer Glocke: Unterton, Grundton, Terz, Quinte, Oktave und darüber. */
const BELL = (long) => [
  [0.5, 0.5, long],
  [1, 0.8, long * 0.8],
  [1.19, 0.6, long * 0.6],
  [1.5, 0.35, long * 0.45],
  [2, 0.9, long * 0.5],
  [2.62, 0.35, long * 0.25],
  [3.01, 0.3, long * 0.2],
  [4.1, 0.2, long * 0.12],
];

const repeat = (n, make) => {
  for (let i = 0; i < n; i++) make(i, n > 1 ? i / (n - 1) : 0);
};

/**
 * Einzelne Geräusche, die ab und zu zu hören sind: Tiere, Glocken, Schiffe, Leute.
 * Ein Ort nennt sie in `sound.calls` beim Namen, Figuren und Tiere rufen sie über `sound.call('bark', { at })`.
 * `v` ist die Nummer der Spielart, damit nicht jeder Ruf gleich klingt.
 */
export const CALLS = {
  // ---------- Vögel ----------
  /** Großer Brachvogel: gezogene Pfiffe, dann ein Triller. */
  curlew(v) {
    const c = new Clip(4.2, 40 + v);
    let t = 0.05;
    repeat(3, (i) => {
      c.tone({ at: t, dur: 0.52, f: curve(1250 + i * 60, 1500 + i * 70, 2350 + i * 60), over: [0.12], vol: 0.8, attack: 0.05, fall: 0.6 }); // prettier-ignore
      t += 0.62 - i * 0.06;
    });
    repeat(13, (i, q) => {
      c.tone({ at: t, dur: 0.11, f: curve(1950 - 350 * q, 2500 - 420 * q, 2050 - 380 * q), over: [0.12], vol: 0.75 * (1 - 0.6 * q), attack: 0.015, fall: 1 }); // prettier-ignore
      t += 0.115 + 0.05 * q;
    });
    return c;
  },
  /** Möwe: eine Folge klagender Schreie. */
  gull(v) {
    const n = 3 + v * 2,
      c = new Clip(0.6 + n * 0.42, 50 + v);
    let t = 0.02;
    repeat(n, (i, q) => {
      const dur = i ? 0.3 : 0.55,
        f = 880 + 90 * v;
      c.voice({
        at: t,
        dur,
        f: curve(f * 0.8, f * 1.45, f * 1.2, f * 0.85),
        formants: [[1700, 2, 1], [3100, 3, 0.8], [5200, 4, 0.3]], // prettier-ignore
        rough: 0.14,
        vol: 1 - 0.45 * q,
        attack: 0.03,
        fall: 1.2,
      });
      t += dur + 0.09;
    });
    return c;
  },
  /** Dohlen, kurz und trocken. */
  jackdaw(v) {
    const c = new Clip(1.5, 60 + v);
    repeat(2 + v, (i) => {
      const f = c.between(820, 980);
      c.voice({ at: 0.02 + i * c.between(0.24, 0.4), dur: 0.11, f: curve(f * 1.25, f, f * 0.6), formants: [[1500, 3, 1], [2700, 4, 0.7]], rough: 0.3, vol: 1, attack: 0.006, fall: 2 }); // prettier-ignore
    });
    return c;
  },
  /** Krähe: raues Krah. */
  crow(v) {
    const c = new Clip(2.4, 70 + v);
    repeat(
      2 + v,
      (i) =>
      c.voice({ at: 0.03 + i * 0.62, dur: 0.38, f: curve(430, 520, 400), formants: [[1150, 3, 1], [1750, 4, 0.8], [2900, 5, 0.3]], rough: 0.42, shake: [62, 0.7], vol: 1 - 0.12 * i, attack: 0.03, fall: 1 }), // prettier-ignore
    );
    return c;
  },
  /** Gurrende Taube. */
  coo(v) {
    const c = new Clip(2.8, 80 + v);
    let t = 0.03;
    for (const [dur, f, vol] of [
      [0.28, 330, 0.6],
      [0.62, 395, 1],
      [0.34, 340, 0.7],
      [0.3, 335, 0.6],
      [0.5, 380, 0.9],
    ].slice(0, 3 + v)) {
      // prettier-ignore
      c.tone({ at: t, dur, f: (q) => f * (1 + 0.06 * Math.sin(q * 3.14)) * (1 + 0.012 * Math.sin(q * dur * 170)), over: [0.18, 0.07], vol, attack: 0.07, fall: 0.6 }); // prettier-ignore
      t += dur + 0.08;
    }
    return c;
  },
  /** Mauersegler, die schreiend vorbeijagen. */
  swift(v) {
    const c = new Clip(2.6, 90 + v);
    repeat(2 + v, (i) => {
      const f = c.between(4700, 5600),
        t = 0.02 + i * c.between(0.2, 0.42);
      c.voice({ at: t, dur: 0.75, f: (q) => f * (1 - 0.14 * q) * (1 + 0.05 * Math.sin(q * 160)), formants: [[f, 2, 1]], rough: 0.25, shake: [70, 0.5], vol: 0.8, attack: 0.12, fall: 1 }); // prettier-ignore
    });
    return c;
  },
  /** Spatzen in der Hecke. */
  sparrow(v) {
    const c = new Clip(2.4, 100 + v);
    for (let t = 0.03; t < 2.1; t += c.between(0.1, 0.38)) {
      const f = c.between(3100, 4600);
      c.tone({ at: t, dur: 0.09, f: curve(f, f * 1.28, f * 0.78), over: [0.25], vol: c.between(0.4, 1), attack: 0.008, fall: 1 }); // prettier-ignore
    }
    return c;
  },
  /** Tannenmeise: feines, hohes Wize-wize. */
  tit(v) {
    const c = new Clip(2, 110 + v),
      f = 5400 + v * 350;
    repeat(5 + v, (i) => {
      c.tone({ at: 0.02 + i * 0.27, dur: 0.12, f: curve(f * 1.18, f * 1.1), vol: 0.8, attack: 0.02, fall: 0.6 });
      c.tone({ at: 0.15 + i * 0.27, dur: 0.1, f: curve(f * 0.8, f * 0.84), vol: 0.9, attack: 0.02, fall: 0.6 });
    });
    return c;
  },
  /** Halsbandsittiche, die kreischend von Palme zu Palme fliegen. */
  parakeet(v) {
    const c = new Clip(2.2, 430 + v);
    let t = 0.02;
    repeat(4 + v, () => {
      const f = c.between(2500, 3100);
      c.voice({ at: t, dur: 0.13, f: curve(f * 0.9, f * 1.25, f * 0.95), formants: [[3200, 2.5, 1], [5200, 3, 0.6]], rough: 0.2, shake: [95, 0.4], vol: c.between(0.6, 1), attack: 0.01, fall: 1.4 }); // prettier-ignore
      t += c.between(0.17, 0.34);
    });
    return c;
  },
  /** Raufußkauz: eine Reihe weicher, dunkler Pfeiftöne in der Polarnacht. */
  owl(v) {
    const c = new Clip(2.6, 120 + v),
      n = 7 + v;
    repeat(n, (i, q) => c.tone({ at: 0.03 + i * 0.23, dur: 0.17, f: curve(690 + 60 * q, 760 + 60 * q, 720 + 60 * q), over: [0.05], vol: 0.35 + 0.65 * q, attack: 0.045, fall: 0.8 })); // prettier-ignore
    return c;
  },
  /** Waldkauz: langer Ruf, Pause, dann zitternd. */
  tawny(v) {
    const c = new Clip(4, 130 + v),
      f = 760 + 40 * v;
    c.tone({
      at: 0.03,
      dur: 0.85,
      f: curve(f * 0.9, f * 1.05, f * 0.8),
      over: [0.1],
      vol: 0.8,
      attack: 0.12,
      fall: 0.8,
    });
    c.tone({ at: 1.75, dur: 0.12, f, over: [0.1], vol: 0.4, attack: 0.03, fall: 1 });
    c.tone({ at: 2.1, dur: 1.4, f: (q) => f * (1.03 - 0.14 * q) * (1 + 0.035 * Math.sin(q * 95)), over: [0.1], vol: (q) => 0.55 + 0.35 * Math.sin(q * 95), attack: 0.08, fall: 0.8 }); // prettier-ignore
    return c;
  },
  /** Stockente. */
  duck(v) {
    const n = 4 + v,
      c = new Clip(0.4 + n * 0.24, 140 + v);
    repeat(
      n,
      (i, q) =>
      c.voice({ at: 0.02 + i * 0.22, dur: 0.17, f: curve(265, 235, 190), formants: [[1150, 4, 1], [1850, 5, 0.8], [2900, 5, 0.3]], rough: 0.22, vol: 1 - 0.6 * q, attack: 0.012, fall: 1.4 }), // prettier-ignore
    );
    return c;
  },

  // ---------- Vierbeiner ----------
  sheep(v) {
    const c = new Clip(1.6, 150 + v),
      f = [205, 255, 320][v];
    return c.voice({ at: 0.02, dur: 1.15 - 0.15 * v, f: curve(f, f * 1.12, f * 0.92), formants: [[750, 4, 1], [1500, 4, 0.9], [2600, 5, 0.4]], rough: 0.12, shake: [8.5, 0.65], vol: 1, attack: 0.05, fall: 0.8 }); // prettier-ignore
  },
  meow(v) {
    const c = new Clip(1.1, 160 + v),
      f = 520 + 60 * v;
    return c.voice({ at: 0.02, dur: 0.75, f: curve(f * 0.85, f * 1.3, f * 1.15, f * 0.75), formants: [[curve(500, 1100, 950, 600), 4, 1], [curve(2300, 1900, 1500, 1000), 5, 0.6], [3300, 5, 0.2]], rough: 0.05, vol: 1, attack: 0.08, fall: 0.7 }); // prettier-ignore
  },
  bark(v) {
    const c = new Clip(1.1, 170 + v),
      f = [330, 420, 280][v];
    repeat(
      2 + (v % 2),
      (i) =>
      c.voice({ at: 0.01 + i * 0.27, dur: 0.15, f: curve(f, f * 1.7, f * 0.8), formants: [[720, 2.5, 1], [1450, 3, 0.8], [2700, 4, 0.35]], rough: 0.3, vol: 1 - 0.15 * i, attack: 0.008, fall: 2 }), // prettier-ignore
    );
    return c;
  },
  /** Kegelrobbe: tiefes, langgezogenes Brummen und Heulen. */
  seal(v) {
    const c = new Clip(2.2, 180 + v),
      f = 120 + 45 * v;
    c.voice({ at: 0.02, dur: 1.5, f: curve(f, f * 1.7, f * 1.5, f * 0.9), formants: [[430, 3, 1], [900, 3, 0.8], [2100, 4, 0.2]], rough: 0.18, shake: [21, 0.35], vol: 1, attack: 0.2, fall: 0.8 }); // prettier-ignore
    return c.noise({ at: 1.55, dur: 0.5, f: 900, q: 0.8, vol: 0.35, attack: 0.1, fall: 2 });
  },

  /** Pinguine: kurze, schnarrende Trompetenstöße durcheinander. */
  penguin(v) {
    const c = new Clip(2.1, 184 + v);
    repeat(5 + v, (i) => {
      const f = c.between(330, 470);
      c.voice({ at: 0.02 + i * c.between(0.16, 0.24), dur: 0.22, f: curve(f * 0.8, f * 1.15, f), formants: [[950, 3, 1], [1900, 3.5, 0.7], [3100, 4, 0.35]], rough: 0.32, shake: [38, 0.5], vol: c.between(0.5, 1), attack: 0.02, fall: 1.4 }); // prettier-ignore
    });
    return c;
  },
  /** Badeente, riesengroß: das Quietschen einer Gummiente, nur viel tiefer. */
  squeak(v) {
    const c = new Clip(1.7, 192 + v),
      f = 250 + 30 * v;
    c.voice({ at: 0.02, dur: 0.5, f: curve(f, f * 2.1, f * 2.3, f * 1.7), formants: [[1200, 2.5, 1], [2300, 3, 0.8], [3600, 4, 0.3]], rough: 0.12, shake: [32, 0.2], vol: 1, attack: 0.03, fall: 0.8 }); // prettier-ignore
    return c.voice({ at: 0.72, dur: 0.62, f: curve(f * 1.6, f * 1.9, f * 1.2, f * 0.7), formants: [[1000, 2.5, 1], [2000, 3, 0.7], [3300, 4, 0.25]], rough: 0.2, vol: 0.75, attack: 0.05, fall: 1.2 }); // prettier-ignore
  },
  /** Jemand summt zufrieden in der Badewanne vor sich hin. */
  hum(v) {
    const c = new Clip(4.6, 196 + v),
      tune = [[0, 4, 7, 4, 5, 2, 0], [7, 5, 4, 0, 2, 4, 0], [0, 0, 7, 7, 9, 9, 7]][v % 3]; // prettier-ignore
    repeat(7, (i) => {
      const f = 131 * 2 ** (tune[i] / 12);
      c.voice({ at: 0.03 + i * 0.6, dur: i === 6 ? 0.85 : 0.55, f: curve(f * 0.97, f, f * 1.01, f * 0.99), formants: [[280, 3, 1], [900, 4, 0.18]], rough: 0.03, shake: [5.4, 0.12], vol: 0.9, attack: 0.07, fall: 0.6 }); // prettier-ignore
    });
    return c;
  },
  /** Tiefer Schlaf: knarzend einatmen, pfeifend aus. */
  snore(v) {
    const c = new Clip(3.4, 190 + v);
    c.voice({ at: 0.02, dur: 1.3, f: curve(62, 78, 70 + 6 * v, 58), formants: [[300, 2, 1], [780, 2.5, 0.7], [1500, 3, 0.35]], rough: 0.75, shake: [24, 0.6], vol: 1, attack: 0.3, fall: 0.5 }); // prettier-ignore
    c.noise({ at: 1.65, dur: 1.3, f: 1500, q: 2, vol: 0.28, attack: 0.25, fall: 1 });
    return c.tone({
      at: 1.7,
      dur: 1.2,
      f: curve(1250, 1050, 820 - 40 * v),
      over: [0.05],
      vol: 0.12,
      attack: 0.2,
      fall: 1,
    });
  },
  /** Löwe: tiefes Grollen, das anschwillt, dann zwei kurze Stöße. */
  roar(v) {
    const c = new Clip(3.2, 194 + v),
      f = 84 + 6 * v;
    c.voice({ at: 0.02, dur: 1.7, f: curve(f * 0.8, f * 1.5, f * 1.7, f), formants: [[420, 1.8, 1], [880, 2.2, 0.8], [1700, 3, 0.35]], rough: 0.7, shake: [31, 0.5], vol: 1, attack: 0.35, fall: 0.7 }); // prettier-ignore
    repeat(2, (i) => c.voice({ at: 1.85 + i * 0.55, dur: 0.42, f: curve(f, f * 1.3, f * 0.7), formants: [[380, 1.8, 1], [820, 2.2, 0.7]], rough: 0.7, shake: [29, 0.5], vol: 0.6 - 0.2 * i, attack: 0.05, fall: 1 })); // prettier-ignore
    return c;
  },
  /** Fliegende Untertasse: wabernder Ton, der steigt und wieder fällt. */
  saucer(v) {
    const c = new Clip(4.2, 192 + v),
      f = 330 + 25 * v;
    c.tone({ at: 0.02, dur: 4, f: curve(...Array.from({ length: 17 }, (_, i) => f * (i % 2 ? 1.22 : 0.9) * (1 + 0.35 * Math.sin((i / 16) * 3.14)))), over: [0.25, 0.1], vol: 0.6, attack: 0.5, fall: 0.8 }); // prettier-ignore
    return c.tone({
      at: 0.02,
      dur: 4,
      f: curve(f / 4, f / 3.4, f / 4),
      over: [0.5, 0.3],
      vol: 0.5,
      attack: 0.6,
      fall: 0.8,
    });
  },
  /** Seifenblasen: helles, rasches Blubbern aus der Orgel, jede Pfeife ein wenig anders. */
  bubbles(v) {
    const c = new Clip(2.2, 200 + v);
    repeat(20, (i) => {
      const f = 420 * 2 ** (Math.floor(c.rnd() * 15) / 7);
      c.tone({ at: 0.02 + i * 0.07 + c.rnd() * 0.05, dur: 0.11, f: curve(f, f * 1.5, f * 1.9), over: [0.12], vol: c.between(0.3, 1), attack: 0.008, fall: 1.6 }); // prettier-ignore
    });
    return c;
  },
  /** Flamingos: nasales Schnattern im Takt. */
  flamingo(v) {
    const c = new Clip(1.8, 204 + v);
    repeat(6, (i) => {
      const f = c.between(230, 300) + 20 * v;
      c.voice({ at: 0.02 + i * 0.24 + (i % 3 === 2 ? 0.04 : 0), dur: 0.15, f: curve(f, f * 1.2, f * 0.85), formants: [[820, 3, 1], [1650, 3.5, 0.8], [2700, 4, 0.3]], rough: 0.28, vol: i % 3 ? 0.6 : 1, attack: 0.012, fall: 1.6 }); // prettier-ignore
    });
    return c;
  },
  /** Sonar: ein heller Ping, der lange ausklingt. */
  sonar(v) {
    const c = new Clip(3.2, 208 + v),
      f = 1040 + 40 * v;
    c.tone({ at: 0.02, dur: 2.9, f: curve(f * 1.01, f, f), over: [0.18, 0.05], vol: 1, attack: 0.006, fall: 5 });
    c.tone({ at: 0.62, dur: 2.2, f: curve(f, f), over: [0.1], vol: 0.28, attack: 0.02, fall: 5 });
    return c;
  },
  /** Wasserball: ein dumpfes, hohles Plopp. */
  beachball(v) {
    const c = new Clip(0.6, 188 + v),
      f = 190 + 25 * v;
    c.tone({ at: 0.01, dur: 0.24, f: curve(f * 1.5, f, f * 0.85), over: [0.35, 0.15], vol: 1, attack: 0.002, fall: 3 });
    return c.noise({ at: 0.01, dur: 0.05, f: 900, q: 0.8, vol: 0.5, attack: 0.001, fall: 4 });
  },

  // ---------- Wasser, Eis, Schnee ----------
  /** Knarrende Bohlen und ein Tau, das sich spannt. */
  creak(v) {
    const c = new Clip(1.5, 190 + v),
      f = 330 + 80 * v;
    let t = 0.03;
    for (let q = 0; t < 1.2; q = t / 1.2) {
      c.ring({ at: t, f: f * (1 + 0.25 * q), parts: [[1, 0.7, 0.05], [2.3, 0.5, 0.035], [4.1, 0.25, 0.02]], vol: 0.35 + 0.65 * Math.sin(q * 3.1) }); // prettier-ignore
      t += c.between(0.8, 1.2) / (26 + 38 * Math.sin(q * 3));
    }
    return c;
  },
  /** Das Eis eines Sees singt: Ein Riss läuft kilometerweit, die hohen Töne kommen zuerst an. */
  ice(v) {
    const c = new Clip(2.6, 200 + v);
    repeat(2 + v, (i) => {
      const t = 0.02 + i * c.between(0.35, 0.7),
        top = c.between(2600, 4200);
      c.tone({ at: t, dur: 0.55, f: (q) => 170 + top * Math.exp(-11 * q), over: [0.2], vol: 1 - 0.25 * i, attack: 0.001, fall: 4.5 }); // prettier-ignore
      c.tone({ at: t + 0.03, dur: 1.1, f: (q) => 90 + 260 * Math.exp(-5 * q), vol: 0.5, attack: 0.03, fall: 4 });
    });
    return c;
  },
  /** Schnee rutscht von einem Ast. */
  whump(v) {
    const c = new Clip(1.9, 210 + v)
      .noise({ at: 0.02, dur: 0.8, f: curve(1500, 2600, 1400), q: 0.4, vol: 0.4, attack: 0.3, fall: 1 })
      .noise({ at: 0.62, dur: 0.5, f: curve(520, 180), type: 'low', vol: 2.6, attack: 0.012, fall: 5 });
    return c.noise({ at: 0.7, dur: 1, f: 3200, q: 0.4, vol: 0.18, attack: 0.05, fall: 4 });
  },
  /** Langlauf: Der Ski gleitet, der Stock sticht ein. */
  ski(v) {
    const c = new Clip(3.4, 220 + v);
    repeat(4, (i) => {
      const t = 0.03 + i * 0.78;
      c.noise({ at: t, dur: 0.68, f: curve(1700, 3300, 2100), q: 0.6, vol: 0.75, attack: 0.16, fall: 1.4 });
      c.noise({ at: t + 0.08, dur: 0.06, f: 850, q: 1.5, vol: 0.9, attack: 0.002 });
      c.tone({ at: t + 0.08, dur: 0.05, f: 1900, vol: 0.12, attack: 0.001 });
    });
    return c.swell((s) => Math.sin(Math.min(1, s / 3.2) * 3.14));
  },
  /** Tropfen aus einer Regenrinne. */
  drip(v) {
    const c = new Clip(2.4, 230 + v);
    for (let t = 0.03; t < 2.1; t += c.between(0.16, 0.6)) {
      const f = c.between(700, 1500);
      c.tone({ at: t, dur: 0.07, f: curve(f, f * 1.6), vol: c.between(0.4, 1), attack: 0.002, fall: 4 });
      c.noise({ at: t, dur: 0.02, f: 3800, vol: 0.35, attack: 0.001 });
    }
    return c;
  },

  // ---------- Glocken, Metall, Glas ----------
  /** Schwere Turmuhr. */
  tower: (v) => {
    const c = new Clip(3.4 + v * 1.9 + 2.6, 240 + v);
    repeat(2 + v, (i) => c.ring({ at: 0.02 + i * 1.9, f: 262, parts: BELL(3.6), vol: 0.8 }));
    return c;
  },
  /** Kleine Glocke einer Bergkapelle, die geläutet wird. */
  chapel: (v) => {
    const n = 7 + v,
      c = new Clip(n * 0.62 + 1.6, 250 + v);
    repeat(n, (i, q) => c.ring({ at: 0.02 + i * 0.62, f: i % 2 ? 742 : 735, parts: BELL(1.5), vol: 0.5 + 0.5 * Math.sin(q * 3.14) })); // prettier-ignore
    return c;
  },
  /** Volles Geläut: drei Glocken, die jede in ihrem eigenen Takt schwingen, deshalb klingt keine Folge wie die andere. */
  churchbells(v) {
    const c = new Clip(17, 480 + v);
    for (const [k, [f, beat, vol]] of [
      [466, 1.31, 1],
      [587, 1.12, 0.8],
      [698, 0.97, 0.65],
    ].entries()) {
      const stroke = new Clip(3.6, 483 + k).ring({ at: 0, f, parts: BELL(3.4 - k * 0.5), vol: 1 });
      // Eine nach der anderen setzt ein, am Ende hört eine nach der anderen auf
      for (let t = 0.03 + k * 1.5 + 0.21 * v; t < 13.4 - ((k + v) % 3) * 0.9; t += beat * c.between(0.985, 1.015))
        c.mix(stroke, t, vol * c.between(0.8, 1));
    }
    return c;
  },
  /** Blechglocken am Halfter: jedes Kopfschütteln scheppert ein wenig anders. */
  jingle(v) {
    const c = new Clip(1.6, 260 + v);
    for (let i = 0; i < 6 + v; i++)
      c.ring({ at: 0.02 + i * c.between(0.09, 0.17), f: c.rnd() < 0.5 ? 905 : 1160, parts: [[1, 0.9, 0.35], [1.52, 0.6, 0.22], [2.67, 0.5, 0.14], [4.2, 0.3, 0.07]], vol: c.between(0.3, 1) }); // prettier-ignore
    return c;
  },
  /** Kuhglocke aus Blech: dumpf und blechern, zwei bis vier ungleiche Schläge, wenn das Tier den Kopf bewegt. */
  cowbell(v) {
    const c = new Clip(1.9, 262 + v),
      f = [396, 452, 520, 348][v % 4];
    let t = 0.02;
    repeat(2 + (v % 3), (i) => {
      c.ring({ at: t, f: f * c.between(0.995, 1.005), parts: [[1, 1, 0.42], [1.48, 0.75, 0.3], [2.31, 0.6, 0.2], [3.42, 0.35, 0.12], [5.1, 0.2, 0.05]], vol: (1 - 0.18 * i) * c.between(0.6, 1) }); // prettier-ignore
      c.noise({ at: t, dur: 0.012, f: 2600, q: 0.9, vol: 0.25, attack: 0.001, fall: 3 });
      t += c.between(0.16, 0.42);
    });
    return c;
  },
  /** Eine Kuh muht: tief und rund, der Mund geht auf und wieder zu. */
  moo(v) {
    const c = new Clip(3.2, 266 + v),
      f = [112, 128, 98][v % 3],
      dur = [1.9, 1.5, 2.3][v % 3];
    c.voice({ at: 0.03, dur, f: curve(f * 0.82, f, f * 1.12, f * 1.02, f * 0.78), formants: [[310, 3, 1], [620, 3, 0.7], [1150, 4, 0.22]], rough: 0.07, shake: [26, 0.1], vol: 1, attack: 0.22, fall: 0.6 }); // prettier-ignore
    return c.voice({ at: 0.03 + dur * 0.3, dur: dur * 0.55, f: curve(f * 1.05, f * 1.12, f), formants: [[540, 2.5, 1], [980, 3, 0.6]], rough: 0.09, vol: 0.45, attack: 0.3, fall: 1 }); // prettier-ignore
  },
  /** Fahrradklingel. */
  bike(v) {
    const c = new Clip(1.6, 270 + v);
    repeat(
      2,
      (k) =>
      repeat(7, (i) => c.ring({ at: 0.02 + k * 0.42 + i * 0.036, f: 2150 + 70 * v, parts: [[1, 0.6, 0.6], [1.37, 0.5, 0.5], [2.4, 0.4, 0.25]], vol: 0.6 })), // prettier-ignore
    );
    return c;
  },
  /** Glöckchen an der Ladentür: Die Feder wippt nach, die Schläge werden leiser. */
  doorbell(v) {
    const c = new Clip(1.9, 470 + v);
    repeat([4, 5, 3][v % 3], (i) => {
      c.ring({ at: 0.02 + i * 0.13 + 0.02 * i * i, f: 1950 + 160 * v, parts: [[1, 0.8, 0.9], [2.02, 0.4, 0.6], [2.95, 0.3, 0.4], [4.1, 0.15, 0.25]], vol: 0.8 * 0.62 ** i }); // prettier-ignore
    });
    return c;
  },
  /** Altes englisches Telefon: zweimal kurz, dann Pause, dann noch einmal. */
  telephone(v) {
    const c = new Clip(3.9, 480 + v),
      f = 1180 + 60 * v;
    for (const at of [0.02, 0.62, 2.42, 3.02])
      repeat(10, (i) =>
        c.ring({ at: at + i * 0.04, f: i % 2 ? f : f * 1.21, parts: [[1, 0.8, 0.24], [2.4, 0.5, 0.14], [3.9, 0.3, 0.08]], vol: 0.8 })); // prettier-ignore
    return c;
  },
  /** Auslöser einer Kamera. */
  shutter(v) {
    const c = new Clip(0.22, 540 + v);
    for (const at of [0.005, 0.085]) c.noise({ at, dur: 0.035, f: 3200 + 300 * v, q: 1.2, vol: 0.8, attack: 0.001, fall: 5 }); // prettier-ignore
    return c;
  },
  /** Marschtrommel: schwer, leicht, leicht, schwer. */
  drums(v) {
    const c = new Clip(4.8, 530 + v),
      beat = 0.55;
    for (const [at, vol] of [
      [0, 1],
      [1, 0.45],
      [1.5, 0.45],
      [2, 1],
      [3, 0.5],
      [4, 1],
      [5, 0.45],
      [5.5, 0.45],
      [6, 1],
      [6.5, 0.4],
      [7, 0.6],
      [7.5, 0.5],
    ]) {
      // prettier-ignore
      const t = 0.02 + at * beat + c.between(0, 0.012);
      c.tone({ at: t, dur: 0.42, f: curve(128, 82, 70), over: [0.3, 0.12], vol: 0.9 * vol, attack: 0.002, fall: 5 });
      c.noise({ at: t, dur: 0.07, f: 1100, q: 0.7, vol: 0.45 * vol, attack: 0.001, fall: 5 });
    }
    return c;
  },
  /** Ein alter Mann murmelt ins Telefon, man versteht kein Wort. */
  mumble(v) {
    const c = new Clip(2.6, 510 + v);
    let t = 0.05;
    repeat(6 + (v % 3), (i, q) => {
      const dur = c.between(0.13, 0.3),
        f = c.between(98, 128) * (1.12 - 0.2 * q),
        open = c.between(380, 720);
      c.voice({ at: t, dur, f: curve(f, f * c.between(1.02, 1.2), f * 0.92), formants: [[curve(open, open * 0.8), 5, 1], [c.between(900, 1500), 6, 0.45], [2500, 6, 0.12]], rough: 0.08, vol: c.between(0.6, 1), attack: 0.03, fall: 0.8 }); // prettier-ignore
      t += dur + (c.rnd() < 0.25 ? 0.16 : 0.02);
    });
    return c;
  },
  /** Zwei Gläser stoßen an. */
  clink(v) {
    const c = new Clip(1.5, 280 + v);
    repeat(2 + (v % 2), (i) => c.ring({ at: 0.02 + i * c.between(0.1, 0.24), f: c.between(2350, 2900), parts: [[1, 1, 0.9], [1.71, 0.5, 0.5], [2.62, 0.5, 0.3], [3.4, 0.2, 0.15]], vol: 1 - 0.3 * i })); // prettier-ignore
    return c;
  },

  // ---------- Fahrzeuge ----------
  /** Motorroller, der vorbeiknattert. */
  scooter(v) {
    const c = new Clip(5.5, 290 + v),
      f = 88 + 12 * v;
    c.voice({ dur: 5.4, f: curve(f * 0.9, f * 1.25, f * 1.35, f * 1.05, f * 0.8), formants: [[260, 2, 1], [820, 2.5, 0.9], [1900, 3, 0.5]], rough: 0.3, shake: [44, 0.45], vol: 1, attack: 0.01, fall: 0 }); // prettier-ignore
    return c.swell((s) => Math.sin(Math.min(1, s / 5.4) * 3.14) ** 2);
  },
  /** Pferdekutsche auf Pflaster: Trab im Viertakt, dazu ein leises Schellen. */
  carriage(v) {
    const c = new Clip(8, 440 + v);
    let k = 0;
    for (let t = 0.05; t < 7.5; t += (k % 2 ? 0.2 : 0.16) * c.between(0.96, 1.04)) {
      const f = [980, 760, 900, 700][k++ % 4] * c.between(0.95, 1.05);
      c.tone({ at: t, dur: 0.055, f: curve(f, f * 0.8), over: [0.4, 0.2], vol: 0.8, attack: 0.002, fall: 3 });
      c.noise({ at: t, dur: 0.05, f: 1900, q: 1.2, vol: 0.7, attack: 0.002, fall: 4 });
      if (k % 4 === 1) c.tone({ at: t + 0.02, dur: 0.22, f: 3650 + 130 * (k % 3), over: [0.2], vol: 0.07, attack: 0.003, fall: 3 }); // prettier-ignore
    }
    return c.swell((s) => Math.sin(Math.min(1, s / 7.9) * 3.14) ** 1.5);
  },
  /** Flamenco-Gitarre unter den Arkaden: Läufe über die andalusische Kadenz, am Ende ein Akkord mit Rasgueado. */
  guitar(v) {
    const c = new Clip(7.6, 450 + v),
      hz = (n) => 440 * 2 ** ((n - 69) / 12),
      // Gezupfte Saite: viele Obertöne, die sofort leiser werden
      pluck = (at, n, vol, dur = 0.9) => {
        c.tone({ at, dur, f: hz(n), over: [0.55, 0.34, 0.2, 0.12, 0.07], vol, attack: 0.003, fall: 4.5 });
        c.tone({ at, dur: 0.06, f: hz(n + 24), over: [0.6, 0.3], vol: vol * 0.3, attack: 0.001, fall: 4 });
      },
      chords = [[45, 57, 60, 64, 69], [43, 55, 59, 62, 67], [41, 53, 57, 60, 65], [40, 52, 56, 59, 64]], // prettier-ignore
      order = [
        [0, 2, 3, 4, 3, 2],
        [0, 4, 3, 2, 3, 4],
        [0, 1, 2, 3, 4, 3],
      ][v % 3];
    let t = 0.03;
    for (const h of chords)
      for (const i of order) {
        pluck(t, h[i], i ? 0.45 : 0.75);
        t += 0.205 * c.between(0.95, 1.05);
      }
    // Rasgueado auf E
    for (const [k, up] of [0, 0.09, 0.18, 0.36].entries())
      [40, 47, 52, 56, 59, 64].forEach((n, i) => pluck(t + up + i * 0.008, n, 0.3 + 0.08 * k, k < 3 ? 0.25 : 1.9));
    return c;
  },
  /** Musette-Walzer auf dem Akkordeon, ein paar Häuser weiter: Bass, zwei Akkordschläge und eine Melodie aus drei leicht verstimmten Zungen. */
  musette(v) {
    const beat = 0.33,
      c = new Clip(beat * 48 + 1.2, 470 + v),
      hz = (n) => 440 * 2 ** ((n - 69) / 12),
      reed = (at, dur, n, vol) => {
        for (const d of [-0.006, 0, 0.007]) c.tone({ at, dur, f: hz(n) * (1 + d), over: [0.5, 0.42, 0.22, 0.2, 0.1, 0.08], vol: vol / 3, attack: 0.025, fall: 0.35 }); // prettier-ignore
      },
      bars = [[45, [57, 60, 64]], [45, [57, 60, 64]], [50, [57, 62, 65]], [50, [57, 62, 65]], [40, [56, 59, 62]], [40, [56, 59, 62]], [45, [57, 60, 64]], [45, [57, 60, 64]], [50, [57, 62, 65]], [50, [57, 62, 65]], [45, [57, 60, 64]], [45, [57, 60, 64]], [40, [56, 59, 62]], [40, [56, 59, 62]], [45, [57, 60, 64]], [45, [57, 60, 64]]], // prettier-ignore
      // [Ton, Schläge]
      tune = [
        [[76, 2], [75, 0.5], [76, 0.5], [81, 2], [76, 1], [77, 2], [76, 0.5], [77, 0.5], [74, 3], [74, 2], [73, 0.5], [74, 0.5], [80, 2], [77, 1], [76, 2], [75, 0.5], [76, 0.5], [72, 3], [77, 1], [79, 1], [81, 1], [82, 2], [81, 1], [76, 1], [77, 1], [79, 1], [81, 2], [79, 1], [80, 1], [77, 1], [74, 1], [71, 1], [76, 1], [68, 1], [69, 3], [69, 2]], // prettier-ignore
        [[69, 1], [72, 1], [76, 1], [81, 3], [77, 1], [74, 1], [69, 1], [74, 3], [71, 1], [74, 1], [80, 1], [83, 2], [80, 1], [81, 1], [76, 1], [72, 1], [69, 3], [74, 1], [77, 1], [81, 1], [86, 2], [81, 1], [84, 1], [81, 1], [76, 1], [72, 2], [76, 1], [71, 1], [76, 1], [80, 1], [83, 1], [80, 1], [76, 1], [81, 3], [81, 2]], // prettier-ignore
      ][v % 2];
    bars.forEach(([low, chord], i) => {
      const t = 0.05 + i * 3 * beat;
      c.tone({ at: t, dur: beat * 0.95, f: hz(low), over: [0.6, 0.3, 0.15], vol: 0.55, attack: 0.012, fall: 2 });
      for (const k of [1, 2]) for (const n of chord) reed(t + k * beat, beat * 0.45, n, 0.26);
    });
    let t = 0.05;
    for (const [n, b] of tune) {
      reed(t, b * beat * 0.94, n, 0.85);
      t += b * beat;
    }
    return c;
  },
  /** Der Höllengalopp von Offenbach auf dem Akkordeon, 32 Viertel zu 0,29 Sekunden. */
  cancan(v) {
    const beat = 0.29,
      c = new Clip(beat * 32 + 1, 590 + v),
      hz = (n) => 440 * 2 ** ((n - 69) / 12),
      reed = (at, dur, n, vol) => {
        for (const d of [-0.006, 0.006]) c.tone({ at, dur, f: hz(n) * (1 + d), over: [0.5, 0.42, 0.22, 0.2, 0.1], vol: vol / 2, attack: 0.012, fall: 0.6 }); // prettier-ignore
      },
      // [Ton, Viertel]
      half = [[72, 2], [74, 0.5], [77, 0.5], [76, 0.5], [74, 0.5], [79, 1], [79, 1], [79, 0.5], [81, 0.5], [76, 0.5], [77, 0.5], [74, 1], [74, 1], [74, 0.5], [77, 0.5], [76, 0.5], [74, 0.5]], // prettier-ignore
      tune = [...half, [72, 0.5], [84, 0.5], [83, 0.5], [81, 0.5], [79, 0.5], [77, 0.5], [76, 0.5], [74, 0.5], ...half, [72, 0.5], [79, 0.5], [74, 0.5], [76, 0.5], [72, 1], [72, 1]], // prettier-ignore
      bass = [48, 48, 55, 55, 55, 55, 48, 48];
    let t = 0.03;
    for (const [n, q] of tune) {
      reed(t, q * beat * 0.9, n + (v % 2 ? 2 : 0), 0.8);
      t += q * beat;
    }
    for (let i = 0; i < 32; i++) {
      const low = bass[(i >> 1) % 8] + (v % 2 ? 2 : 0);
      if (i % 2) for (const k of [16, 19, 24]) reed(0.03 + i * beat, beat * 0.4, low + k - (low % 12 === 7 ? 5 : 0), 0.2);
      else c.tone({ at: 0.03 + i * beat, dur: beat * 0.8, f: hz(low), over: [0.6, 0.3, 0.15], vol: 0.6, attack: 0.008, fall: 2 }); // prettier-ignore
    }
    return c;
  },
  /** Löffel rührt in der Tasse, dann wird eine Untertasse abgestellt. */
  crockery(v) {
    const c = new Clip(2.6, 474 + v),
      f = [2480, 2830, 2210][v % 3];
    let t = 0.02;
    for (let i = 0; i < 5 + v; i++) {
      c.ring({ at: t, f: f * c.between(0.985, 1.015), parts: [[1, 0.6, 0.22], [1.62, 0.35, 0.14], [2.9, 0.2, 0.07]], vol: c.between(0.35, 0.7) }); // prettier-ignore
      t += c.between(0.13, 0.21);
    }
    c.ring({
      at: t + 0.35,
      f: f * 0.47,
      parts: [
        [1, 0.8, 0.3],
        [2.3, 0.6, 0.18],
        [3.9, 0.3, 0.08],
      ],
      vol: 0.9,
    });
    return c.noise({ at: t + 0.35, dur: 0.05, f: 2600, q: 0.7, vol: 0.4, attack: 0.001 });
  },
  /** Kraniche ziehen vorbei: trompetende Rufe, mehrere durcheinander. */
  cranes(v) {
    const c = new Clip(4.2, 660 + v);
    for (let t = 0.1; t < 3.3; t += c.between(0.22, 0.6)) {
      const f = c.between(760, 1080),
        n = c.between(0, 1) < 0.5 ? 1 : 2;
      for (let i = 0; i < n; i++) c.tone({ at: t + i * 0.17, dur: 0.2, f: curve(f * 0.86, f, f * 0.93), over: [0.7, 0.5, 0.35, 0.2], vol: c.between(0.2, 0.55), attack: 0.03, fall: 0.8 }); // prettier-ignore
    }
    return c;
  },
  /** Kuckuck am anderen Ufer. */
  cuckoo(v) {
    const c = new Clip(3.9 + v * 1.1, 640 + v);
    for (let i = 0; i < 3 + v; i++) {
      c.tone({
        at: 0.05 + i * 1.12,
        dur: 0.17,
        f: curve(668, 690, 660),
        over: [0.1, 0.04],
        vol: 0.7,
        attack: 0.02,
        fall: 0.6,
      });
      c.tone({ at: 0.36 + i * 1.12, dur: 0.3, f: curve(548, 552, 536), over: [0.1, 0.03], vol: 0.75, attack: 0.03, fall: 0.8 }); // prettier-ignore
    }
    return c;
  },
  /** Ruder, die eintauchen, durchziehen und abtropfen. */
  oars(v) {
    const c = new Clip(5.6, 460 + v);
    repeat(2, (i) => {
      const t = 0.05 + i * 2.7;
      c.noise({ at: t, dur: 0.35, f: curve(900, 1700, 600), q: 0.9, vol: 0.8, attack: 0.03, fall: 2 });
      c.noise({ at: t + 0.25, dur: 0.9, f: curve(500, 800, 400), q: 0.7, vol: 0.4, attack: 0.25, fall: 1.5 });
      c.tone({ at: t + 1.05, dur: 0.12, f: curve(240, 190), over: [0.5, 0.3], vol: 0.35, attack: 0.01, fall: 2 });
      repeat(6, () => {
        const f = c.between(900, 1700);
        c.tone({ at: t + c.between(1.1, 2.1), dur: 0.05, f: curve(f, f * 1.5), vol: c.between(0.1, 0.35), attack: 0.004, fall: 2 }); // prettier-ignore
      });
    });
    return c;
  },
  /** Martinshorn, das ein paar Straßen weiter vorbeifährt: Quarte im Wechsel. */
  siren(v) {
    const c = new Clip(6.4, 410 + v);
    for (let i = 0; i < 7; i++)
      c.voice({ at: 0.02 + i * 0.86, dur: 0.86, f: (i % 2 ? 585 : 440) * (i < 4 ? 1.015 : 0.975), formants: [[900, 1.2, 1], [1900, 2, 0.4]], vol: 1, attack: 0.02, fall: 0 }); // prettier-ignore
    return c.swell((s) => Math.sin(Math.min(1, s / 6.2) * 3.14) ** 1.4);
  },
  /** Ferner Donner: ein Schlag, dann langes Grollen in Wellen. */
  thunder(v) {
    const c = new Clip(6.5, 640 + v);
    c.noise({ at: 0.02, dur: 1.1, f: curve(420, 160, 90), q: 0.7, vol: 1.2, attack: 0.05, fall: 3 });
    repeat(7, (i) => {
      c.noise({ at: 0.35 + i * 0.62 + c.between(0, 0.3), dur: c.between(1, 1.8), f: curve(c.between(90, 190), c.between(60, 110)), q: 0.8, vol: 1.1 * 0.78 ** i, attack: 0.3, fall: 1.6 }); // prettier-ignore
    });
    return c;
  },
  /** Feuerwerksbombe aus der Ferne: dumpfer Schlag, vom Berg zurückgeworfen. */
  boom(v) {
    const c = new Clip(3.2, 680 + v);
    c.tone({ at: 0.01, dur: 0.5, f: curve(95, 52, 40), vol: 1, attack: 0.004, fall: 5 });
    c.noise({ at: 0.01, dur: 0.7, f: curve(900, 260, 120), q: 0.6, vol: 1.1, attack: 0.003, fall: 6 });
    c.noise({ at: 0.7 + v * 0.12, dur: 2.2, f: curve(260, 150, 90), q: 0.7, vol: 0.45, attack: 0.12, fall: 3 });
    return c;
  },
  /** Brenner eines Heißluftballons: Ventil klackt, dann faucht die Flamme. */
  burner(v) {
    const c = new Clip(3.1, 60 + v),
      long = c.between(1.7, 2.4);
    c.noise({ dur: 0.02, f: 2600, q: 2, vol: 0.5, attack: 0.001 });
    c.noise({
      at: 0.05,
      dur: long,
      f: curve(900, 620, 560),
      q: 0.45,
      vol: (q) => 0.9 - 0.25 * q,
      attack: 0.09,
      fall: 0.3,
    });
    c.noise({ at: 0.05, dur: long, f: 190, q: 0.9, type: 'low', vol: 0.8, attack: 0.12, fall: 0.3 });
    c.noise({ at: 0.06, dur: long, f: 4200, q: 0.5, type: 'high', vol: 0.12, attack: 0.1, fall: 0.6 });
    return c.noise({ at: long + 0.05, dur: 0.5, f: curve(500, 160), q: 0.6, vol: 0.25, attack: 0.03 });
  },
  /** Stundentrommel eines Klosters: ein Brett, das mit dem Hammer immer schneller geschlagen wird. */
  semantron(v) {
    const c = new Clip(7.5, 70 + v);
    let t = 0.05,
      gap = 0.62;
    for (let i = 0; t < 7; i++) {
      const f = 340 * (i % 3 === 2 ? 1.22 : 1) * c.between(0.99, 1.01),
        vol = c.between(0.7, 1) * (i % 3 ? 0.75 : 1);
      c.ring({ at: t, f, parts: [[1, 0.9, 0.16], [2.62, 0.45, 0.07], [4.9, 0.2, 0.04]], vol }); // prettier-ignore
      c.noise({ at: t, dur: 0.012, f: 2100, q: 1, vol: 0.5 * vol, attack: 0.0006 });
      t += i % 3 === 1 ? gap * 0.5 : gap;
      gap = Math.max(0.13, gap * 0.925);
    }
    return c;
  },
  /** Dampfpfeife: ein Akkord aus drei Tönen, der anschwillt und beim Loslassen absackt. */
  steamwhistle(v) {
    const c = new Clip(4.2, 800 + v),
      blasts = v % 2 ? [[0.05, 0.4], [0.62, 1.9]] : [[0.05, 1.5], [1.75, 0.5]]; // prettier-ignore
    for (const [at, dur] of blasts) {
      for (const [f, vol] of [[523, 0.6], [622, 0.5], [784, 0.42], [1046, 0.16]]) c.tone({ at, dur, f: curve(f * 0.93, f, f, f * 0.995, f * 0.9), vol, attack: 0.07, fall: 0.25 }); // prettier-ignore
      c.noise({ at, dur, f: 2300, q: 0.6, vol: 0.32, attack: 0.05, fall: 0.3 });
      c.noise({ at: at + dur * 0.92, dur: 0.5, f: curve(1600, 500), q: 0.6, vol: 0.14, attack: 0.03 });
    }
    return c;
  },
  /** Ein Gegenzug rauscht vorbei und wird dabei tiefer. */
  passing(v) {
    const c = new Clip(8, 810 + v);
    c.noise({
      dur: 7.6,
      f: curve(420, 620, 500, 260, 180),
      q: 0.5,
      vol: (q) => Math.exp(-(((q - 0.36) * 3.6) ** 2)),
      attack: 0.3,
      fall: 0.6,
    });
    c.noise({
      dur: 7.6,
      f: 110,
      q: 0.7,
      type: 'low',
      vol: (q) => 0.9 * Math.exp(-(((q - 0.4) * 3) ** 2)),
      attack: 0.3,
      fall: 0.6,
    });
    for (let t = 1.3; t < 6.4; t += 0.33) for (const d of [0, 0.075]) c.noise({ at: t + d, dur: 0.05, f: curve(820 - t * 60, 420), q: 1.2, vol: 0.9 * Math.exp(-(((t / 7.6 - 0.4) * 3) ** 2)), attack: 0.002 }); // prettier-ignore
    for (const f of [466, 554, 698]) c.tone({ at: 0.25, dur: 2.6, f: curve(f * 1.05, f * 1.05, f * 1.02, f * 0.88, f * 0.86), vol: 0.13, attack: 0.1, fall: 0.5 }); // prettier-ignore
    return c;
  },
  /** Ein Wolf heult in der Ferne, manchmal antwortet ein zweiter. */
  wolf(v) {
    const c = new Clip(5.4, 820 + v),
      cry = (at, f, dur, vol) => c.voice({ at, dur, f: curve(f * 0.62, f * 0.95, f, f * 0.99, f * 0.97, f * 0.72), formants: [[480, 2, 1], [950, 2.4, 0.5], [2300, 3, 0.06]], vol, attack: 0.25, fall: 0.35 }); // prettier-ignore
    cry(0.05, 430 + 30 * v, 2.9, 0.7);
    if (v % 2) cry(1.7, 520, 2.8, 0.35);
    return c;
  },
  /** Knisternde Sterne nach dem Knall. */
  crackle(v) {
    const c = new Clip(1.9, 700 + v);
    repeat(60, () => {
      const t = c.between(0, 1.7);
      c.noise({ at: t, dur: 0.03, f: c.between(1800, 4200), q: 1.2, vol: c.between(0.2, 0.9) * (1 - t / 2.1), attack: 0.001, fall: 5 }); // prettier-ignore
    });
    return c;
  },
  /** Aufsteigende Rakete: ein Zischen, das höher und leiser wird. */
  rocket(v) {
    const c = new Clip(1.5, 720 + v);
    c.noise({ at: 0.01, dur: 1.35, f: curve(700, 1500, 2300), q: 2.4, vol: 1, attack: 0.06, fall: 2.2 });
    return c;
  },
  /** Eine Biene fliegt vorbei: Brummen, das kurz höher wird. */
  buzz(v) {
    const c = new Clip(2.6, 760 + v),
      f = [205, 178, 232, 150][v % 4];
    c.tone({ at: 0.02, dur: 2.5, f: curve(f, f * 1.05, f * 1.12, f * 0.94, f * 0.9), over: [0.8, 0.6, 0.45, 0.3, 0.2, 0.12], vol: curve(0.02, 0.5, 1, 0.45, 0.02), attack: 0.2, fall: 0.4 }); // prettier-ignore
    return c;
  },
  /** Freudiger Schrei beim Sprung ins Wasser. */
  whoop(v) {
    const c = new Clip(1.5, 740 + v),
      f = [330, 255, 420][v % 3];
    c.voice({ at: 0.02, dur: 1.2, f: curve(f, f * 1.7, f * 1.85, f * 1.3), formants: [[700, 2, 1], [1250, 3, 0.8], [2700, 4, 0.35]], rough: 0.12, vol: 0.9, attack: 0.06, fall: 0.9 }); // prettier-ignore
    return c;
  },
  /** Jemand oder etwas klatscht ins Wasser. */
  splash(v) {
    const c = new Clip(1.6, 660 + v);
    c.noise({ at: 0.01, dur: 0.9, f: curve(700, 1900, 900), q: 0.6, vol: 1.1, attack: 0.01, fall: 4 });
    repeat(12, () => {
      const f = c.between(500, 1500);
      c.tone({
        at: c.between(0.1, 1),
        dur: 0.06,
        f: curve(f, f * 1.7),
        vol: c.between(0.1, 0.3),
        attack: 0.004,
        fall: 2,
      });
    });
    return c;
  },
  /** Kurzes Hupen im Verkehr. */
  carhorn(v) {
    const c = new Clip(1.3, 420 + v);
    repeat(1 + (v % 2), (i) => {
      for (const f of [415, 522]) c.voice({ at: 0.02 + i * 0.36, dur: v % 2 ? 0.24 : 0.7, f: f * (1 - 0.04 * v), formants: [[1100, 1.2, 1], [2400, 2, 0.5]], vol: 0.6, attack: 0.012, fall: 0.6 }); // prettier-ignore
    });
    return c;
  },
  /** Dieselmotor eines Lastkahns. */
  barge(v) {
    const c = new Clip(9, 300 + v);
    for (let t = 0.05; t < 8.6; t += 0.171) {
      c.noise({ at: t, dur: 0.13, f: 210, q: 1.6, vol: 1.6, attack: 0.008, fall: 4 });
      c.noise({ at: t, dur: 0.06, f: 620, q: 1.4, vol: 0.5, attack: 0.004, fall: 4 });
    }
    return c.swell((s) => Math.sin(Math.min(1, s / 8.9) * 3.14) ** 1.5);
  },
  /** Horn eines Ausflugsschiffs: zwei Töne zugleich. */
  ferry(v) {
    const c = new Clip(3.4, 310 + v);
    for (const f of [311, 370]) c.voice({ at: 0.03, dur: v ? 1.9 : 1.2, f: curve(f * 0.97, f, f, f * 0.98), formants: [[620, 1.5, 1], [1300, 2, 0.6]], vol: 0.6, attack: 0.09, fall: 0.3 }); // prettier-ignore
    return c;
  },
  /** Tiefes Nebelhorn eines großen Schiffs im Hafen. */
  shiphorn(v) {
    const c = new Clip(5, 320 + v);
    for (const f of [98, 98.7, 147]) c.voice({ at: 0.03, dur: 2.6 + v, f: curve(f * 0.95, f, f, f, f * 0.97), formants: [[240, 1.5, 1], [520, 2, 0.7], [980, 2, 0.25]], vol: 0.5, attack: 0.25, fall: 0.2 }); // prettier-ignore
    return c;
  },

  // ---------- Leute ----------
  /** Zwei Kinder kichern und lachen durcheinander. */
  giggle(v) {
    const c = new Clip(2.3, 490 + v);
    for (const [k, base] of [430, 520].entries()) {
      let t = 0.03 + k * c.between(0.2, 0.5);
      repeat(5 + ((v + k) % 3), (i, q) => {
        const f = base * (1.25 - 0.35 * q) * c.between(0.94, 1.08);
        c.voice({ at: t, dur: 0.12, f: curve(f * 0.92, f * 1.12, f * 0.9), formants: [[1050, 4, 1], [1750, 5, 0.6], [3500, 5, 0.3]], rough: 0.12, vol: (0.9 - 0.4 * q) * (k ? 0.8 : 1), attack: 0.02, fall: 1 }); // prettier-ignore
        c.noise({ at: t + 0.1, dur: 0.06, f: 2400, q: 0.8, vol: 0.12, attack: 0.02, fall: 1 });
        t += c.between(0.15, 0.21);
      });
    }
    return c;
  },
  /** Schnee knirscht, wenn eine Kugel darüber gerollt oder festgeklopft wird. */
  crunch(v) {
    const c = new Clip(1.8, 495 + v);
    for (let t = 0.02; t < 1.6; t += c.between(0.012, 0.05))
      c.noise({ at: t, dur: c.between(0.02, 0.06), f: c.between(900, 3200), q: 1.4, vol: c.between(0.2, 1), attack: 0.003, fall: 4 }); // prettier-ignore
    return c.swell((s) => Math.sin(Math.min(1, s / 1.75) * 3.14) * (0.6 + 0.4 * Math.sin(s * 9)));
  },
  /** Eine Handvoll Leute klatscht. */
  applause(v) {
    const c = new Clip(2.4, 350 + v);
    for (let p = 0; p < 6; p++) {
      const f = c.between(850, 1700),
        beat = c.between(0.17, 0.25);
      for (let t = 0.03 + c.rnd() * 0.3; t < c.between(1.5, 2.2); t += beat * c.between(0.92, 1.08))
        c.noise({
          at: t,
          dur: 0.035,
          f: f * c.between(0.9, 1.1),
          q: 1.3,
          vol: c.between(0.4, 1),
          attack: 0.001,
          fall: 5,
        });
    }
    return c;
  },

  // ---------- Stoff und Holz ----------
  /** Drachen und Fahnen knattern im Wind. */
  flutter(v) {
    const c = new Clip(2.8, 330 + v);
    for (let t = 0.03; t < 2.6; t += c.between(0.035, 0.075) * (1 + 0.5 * Math.sin(t * 5)))
      c.noise({ at: t, dur: 0.05, f: c.between(500, 1500), q: 0.9, vol: c.between(0.3, 1), attack: 0.004, fall: 4 });
    return c.swell((s) => Math.sin(Math.min(1, s / 2.7) * 3.14));
  },
  /** Eisernes Ladenschild, das im Wind quietscht. */
  sign(v) {
    const c = new Clip(2.4, 360 + v);
    repeat(2, (i) => {
      const f = 980 + 130 * v + 210 * i;
      c.voice({ at: 0.03 + i * 0.95, dur: 0.7, f: curve(f, f * 1.12, f * 1.3, f * 1.18), formants: [[2100, 3, 1], [3700, 4, 0.7]], rough: 0.08, shake: [31, 0.6], vol: 1 - 0.3 * i, attack: 0.15, fall: 0.6 }); // prettier-ignore
    });
    return c;
  },
  /** Walgesang aus der Ferne: lange, gleitende Töne. */
  whale(v) {
    const c = new Clip(6.5, 610 + v),
      lines = [
        [[150, 210, 330, 290], [340, 420, 250]],
        [[260, 180, 150, 230], [230, 380, 460, 400]],
        [[180, 190, 420, 520], [480, 300, 210, 180]],
      ][v % 3]; // prettier-ignore
    lines.forEach((f, i) => {
      const o = { at: 0.05 + i * 2.9, dur: 2.7, f: curve(...f), attack: 0.5, fall: 0.6 };
      c.tone({ ...o, over: [0.42, 0.2, 0.08], vol: 0.8 - i * 0.15 });
      c.tone({ ...o, f: curve(...f.map((x) => x * 1.006)), over: [0.3], vol: 0.4 });
    });
    return c.swell((t) => 0.85 + 0.15 * Math.sin(t * 34));
  },
  /** Verzauberte Muschelglocken: ein paar gläserne Töne, die aufwärts perlen. */
  chimes(v) {
    const c = new Clip(3.6, 640 + v),
      scale = [523, 587, 698, 784, 880, 1047, 1175, 1397];
    repeat(
      5 + v,
      (i) =>
      c.ring({ at: 0.03 + i * 0.19 + c.rnd() * 0.05, f: scale[(i + v * 2) % 8] * (i > 4 ? 2 : 1), parts: [[1, 1, 1.7], [2.76, 0.28, 0.8], [5.4, 0.1, 0.35]], vol: 0.9 - i * 0.08 }), // prettier-ignore
    );
    return c;
  },
  /** Delfin: Klicken, dann ein geschwungener Pfiff. */
  dolphin(v) {
    const c = new Clip(1.9, 670 + v),
      f = 2300 + v * 350;
    repeat(9 + v * 3, (i) =>
      c.noise({ at: 0.03 + i * (0.045 - i * 0.0012), dur: 0.01, f: 4200, q: 3, vol: 0.6, attack: 0.001 }),
    );
    return c.tone({
      at: 0.75,
      dur: 0.75,
      f: curve(f, f * 1.7, f * 1.2, f * 1.9),
      over: [0.12],
      vol: 0.6,
      attack: 0.06,
      fall: 1,
    });
  },
  /** Stuhl im Saal, der knarzt. */
  seat(v) {
    const c = new Clip(0.9, 340 + v);
    repeat(3 + v, (i) => c.ring({ at: 0.02 + i * c.between(0.05, 0.16), f: c.between(260, 420), parts: [[1, 1, 0.09], [2.1, 0.6, 0.05], [3.7, 0.4, 0.03]], vol: c.between(0.4, 1) })); // prettier-ignore
    return c;
  },
};

/** So viele Spielarten hat jeder Ruf. */
export const VARIANTS = 3;

/** Berechnet Spielart `v` eines Rufs in einheitlicher Lautstärke. */
export function call(name, v = 0) {
  if (!CALLS[name]) throw new Error(`Unbekannter Ruf: ${name}`);
  const c = CALLS[name](v);
  return c.scale(0.7 / c.peak);
}
