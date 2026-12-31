import { Clip, curve } from './clip.js';

const TAU = 6.28318;

/** Aufsteigende Luftblasen, das Glucksen in jedem Wasser. */
function bubbles(c, n, { f = [350, 1100], vol = 0.3, dur = [0.02, 0.07] } = {}) {
  for (let i = 0; i < n; i++) {
    const g = c.between(...f);
    c.tone({
      at: c.rnd() * c.seconds,
      dur: c.between(...dur),
      f: curve(g, g * c.between(1.15, 1.7)),
      vol: vol * c.rnd() ** 2,
      attack: 0.003,
    });
  }
  return c;
}

/** Tropfen, die aufschlagen. */
function drops(c, n, { f = [1800, 7000], vol = 0.5, dur = 0.012, q = 1.2 } = {}) {
  for (let i = 0; i < n; i++)
    c.noise({
      at: c.rnd() * c.seconds,
      dur: dur * c.between(0.6, 1.8),
      f: c.between(...f),
      q,
      vol: vol * c.rnd() ** 3,
      attack: 0.0006,
    });
  return c;
}

/** Stimmengewirr: viele Leute reden durcheinander, zu verstehen ist nichts. */
function babble(c, people) {
  const vowels = [
    [700, 1150, 2500],
    [420, 1950, 2600],
    [320, 2250, 2900],
    [480, 900, 2450],
    [360, 780, 2300],
  ];
  for (let p = 0; p < people; p++) {
    const deep = c.rnd() < 0.5,
      f0 = deep ? c.between(95, 140) : c.between(175, 240),
      near = c.between(0.3, 1),
      size = deep ? 1 : 1.14;
    for (let t = c.rnd() * 2; t < c.seconds - 0.3;) {
      // Ein Satz aus einigen Silben, danach hört die Person zu
      const syllables = 3 + ((c.rnd() * 9) | 0);
      for (let s = 0; s < syllables && t < c.seconds - 0.3; s++) {
        const dur = c.between(0.09, 0.24),
          [a, b, d] = vowels[(c.rnd() * vowels.length) | 0],
          tune = f0 * (1.18 - (0.3 * s) / syllables) * c.between(0.94, 1.08);
        if (c.rnd() < 0.45) c.noise({ at: t, dur: 0.05, f: c.between(2500, 5200), vol: 0.12 * near, attack: 0.01 });
        c.voice({
          at: t + 0.03,
          dur,
          f: curve(tune, tune * c.between(0.9, 1.12)),
          formants: [[a * size, 6, 1], [b * size, 8, 0.55], [d * size, 9, 0.25]], // prettier-ignore
          vol: near * c.between(0.6, 1),
          attack: 0.025,
          fall: 1.2,
        });
        t += dur + c.between(0.02, 0.07);
      }
      t += c.between(0.5, 2.8);
    }
  }
  return c;
}

/**
 * Dauergeräusche der Orte. Jedes wird einmal berechnet und läuft dann in Schleife.
 * Ein Ort nennt sie in `sound.beds` beim Namen, z. B. `{ lap: 0.8 }`. Bei 1 sind alle gleich laut.
 */
export const BEDS = {
  /** Hoch oben: dünner, weiter Wind, der an Seilen und Seide zupft. */
  heights() {
    const c = new Clip(13, 31)
      .noise({ dur: 13, f: (q) => 210 + 60 * Math.sin(q * 12.566), q: 0.6, vol: 0.5, attack: 0, fall: 0 })
      .noise({ dur: 13, f: (q) => 620 + 130 * Math.sin(q * 18.85 + 1), q: 5, vol: 0.06, attack: 0, fall: 0 });
    for (let i = 0; i < 9; i++) {
      const at = c.rnd() * 12;
      for (let k = 0; k < 4; k++) c.noise({ at: at + k * c.between(0.06, 0.11), dur: 0.05, f: c.between(700, 1500), q: 0.8, vol: 0.12 * c.rnd(), attack: 0.008 }); // prettier-ignore
    }
    return c.swell((t) => 0.75 + 0.25 * Math.sin((t / 12.4) * 6.2832)).loop();
  },
  /** Fahrender Zug: Rollen, Schienenstöße im Vierertakt, zwei Dampfloks stampfen dahinter. */
  rails() {
    const c = new Clip(10, 41)
      .noise({ dur: 10, f: 120, q: 0.7, type: 'low', vol: 0.55, attack: 0, fall: 0 })
      .noise({ dur: 10, f: (q) => 420 + 60 * Math.sin(q * 18.85), q: 0.8, vol: 0.16, attack: 0, fall: 0 });
    // Stöße: tack-tack … tack-tack, alle 25 Meter
    for (let t = 0.05; t < 9.4; t += 1.6667)
      for (const [d, v] of [
        [0, 1],
        [0.15, 0.85],
        [0.62, 0.6],
        [0.77, 0.5],
      ]) {
        c.ring({
          at: t + d,
          f: 310 * c.between(0.97, 1.03),
          parts: [
            [1, 0.5, 0.05],
            [2.7, 0.3, 0.03],
            [5.3, 0.14, 0.02],
          ],
          vol: 0.55 * v,
        });
        c.noise({ at: t + d, dur: 0.05, f: 900, q: 0.8, vol: 0.5 * v, attack: 0.002 });
        c.tone({ at: t + d, dur: 0.09, f: curve(96, 62), vol: 0.5 * v, attack: 0.003 });
      }
    // Auspuffschläge der Loks, vier je Umdrehung, einer betont
    for (let i = 0, t = 0.1; t < 9.7; i++, t += 0.25) c.noise({ at: t, dur: 0.2, f: curve(i % 4 ? 620 : 760, 380), q: 0.6, vol: i % 4 ? 0.2 : 0.32, attack: 0.02, fall: 3 }); // prettier-ignore
    return c.loop();
  },
  /** Kleine Wellen schwappen und glucksen unter einen Steg. */
  lap() {
    const c = new Clip(11, 3).noise({ dur: 11, f: 500, q: 0.5, vol: 0.1, attack: 0, fall: 0 });
    for (let t = 0.1; t < 10; t += c.between(0.55, 1.5)) {
      const f = c.between(380, 720);
      c.noise({
        at: t,
        dur: 0.55,
        f: curve(f * 1.7, f, f * 0.6),
        q: 1.1,
        vol: c.between(0.5, 1),
        attack: 0.09,
        fall: 3,
      });
      for (let i = 0; i < 4; i++) {
        const g = c.between(240, 620);
        c.tone({ at: t + c.between(0.08, 0.5), dur: 0.08, f: curve(g, g * 1.6), vol: 0.22 * c.rnd(), attack: 0.01 });
      }
    }
    return c;
  },
  /** Ruhiger See: leises Auslaufen am Ufer. */
  lake() {
    const c = new Clip(12, 5);
    for (let t = 0; t < 11; t += c.between(1.8, 2.8))
      c.noise({ at: t, dur: 2.4, f: curve(900, 2100, 1300), q: 0.5, vol: c.between(0.5, 1), attack: 0.9, fall: 2 });
    return bubbles(c, 40, { f: [500, 1300], vol: 0.2 });
  },
  /** Brandung: Wellen rollen an, brechen und laufen zischend aus. */
  surf() {
    const c = new Clip(23, 7).noise({ dur: 23, f: 260, type: 'low', vol: 0.55, attack: 0, fall: 0 });
    for (let t = -1; t < 20; t += c.between(4.2, 6.6)) {
      const big = c.between(0.65, 1);
      c.noise({
        at: t,
        dur: 6,
        f: curve(180, 700, 420, 300),
        q: 0.4,
        type: 'low',
        vol: 2.2 * big,
        attack: 1.7,
        fall: 2.6,
      });
      c.noise({ at: t + 1.3, dur: 5, f: curve(1500, 3400, 5200), q: 0.4, vol: 0.55 * big, attack: 0.5, fall: 3.4 });
    }
    return c;
  },
  /** Bergfluss, der schnell über Felsen läuft. */
  river() {
    const c = new Clip(9, 9)
      .noise({ dur: 9, f: 520, q: 0.35, vol: 0.8, attack: 0, fall: 0 })
      .noise({ dur: 9, f: 1900, q: 0.4, vol: 0.45, attack: 0, fall: 0 });
    return bubbles(c, 520, { f: [380, 1700], vol: 0.55, dur: [0.015, 0.05] });
  },
  /** Breiter Strom, der tief unter einer Brücke an den Pfeilern zieht. */
  stream() {
    const c = new Clip(12, 11).noise({ dur: 12, f: 330, q: 0.5, vol: 1, attack: 0, fall: 0 });
    for (let t = 0; t < 10; t += c.between(0.7, 1.6)) {
      const f = c.between(260, 480);
      c.noise({ at: t, dur: 1.6, f: curve(f, f * 1.5, f * 0.8), q: 1.8, vol: c.between(0.4, 1), attack: 0.5, fall: 2 });
    }
    return bubbles(c, 60, { f: [200, 520], vol: 0.35, dur: [0.04, 0.1] });
  },
  /** Regen auf Steinpflaster. */
  rain() {
    const c = new Clip(7, 13).noise({ dur: 7, f: 3600, q: 0.3, vol: 0.2, attack: 0, fall: 0 });
    drops(c, 2600, { vol: 0.9 });
    return drops(c, 170, { f: [700, 1800], vol: 1.3, dur: 0.03, q: 2.5 });
  },
  /** Springbrunnen: gleichmäßiges helles Plätschern. */
  fountain() {
    const c = new Clip(8, 15).noise({ dur: 8, f: 1300, q: 0.4, vol: 0.32, attack: 0, fall: 0 });
    drops(c, 700, { f: [900, 3200], vol: 0.7, dur: 0.03 });
    return bubbles(c, 480, { f: [600, 2200], vol: 0.7, dur: [0.012, 0.04] });
  },
  /** Eisiger Wind, der um eine Hütte pfeift. */
  whistle() {
    const c = new Clip(17, 17).noise({ dur: 17, f: 240, type: 'low', vol: 0.5, attack: 0, fall: 0 }),
      tune = [
        [430, 610, 380, 700, 520, 430],
        [760, 690, 940, 820, 610, 760],
      ];
    tune.forEach((p, i) =>
      c.noise({
        dur: 17,
        f: curve(...p),
        q: 16,
        vol: (q) => (i ? 0.8 : 1.5) * (0.25 + 0.75 * Math.sin(q * 3.14159 * (3 + 2 * i)) ** 2),
        attack: 0,
        fall: 0,
      }),
    );
    return c;
  },
  /** Grillen einer Sommernacht, jede mit eigenem Takt. */
  crickets() {
    const c = new Clip(10, 19);
    for (let k = 0; k < 6; k++) {
      const f = c.between(3900, 5000),
        pause = c.between(0.33, 0.62),
        vol = [1, 0.7, 0.45, 0.35, 0.25, 0.2][k];
      for (let t = c.rnd() * pause; t < 9.8; t += pause * c.between(0.96, 1.05))
        for (let i = 0; i < 3; i++) c.tone({ at: t + i * 0.034, dur: 0.024, f, vol, attack: 0.006, fall: 1 });
    }
    return c;
  },
  /** Zikaden in der Mittagshitze: Schnarren, das an- und abschwillt. */
  cicadas() {
    const c = new Clip(14, 21);
    for (let k = 0; k < 4; k++) {
      const f = c.between(4300, 6200),
        beat = c.between(7.5, 10.5),
        slow = c.between(0.09, 0.2),
        shift = c.rnd() * 6;
      c.noise({
        dur: 14,
        f,
        q: 5,
        vol: (q) => {
          const t = q * 14;
          return (
            [1, 0.7, 0.5, 0.4][k] *
            (0.35 + 0.65 * Math.max(0, Math.sin(TAU * beat * t))) *
            (0.45 + 0.55 * Math.sin(TAU * slow * t + shift)) *
            (0.7 + 0.3 * Math.sin(TAU * 172 * t))
          );
        },
        attack: 0,
        fall: 0,
      });
    }
    return c;
  },
  /** Leute, die am Platz stehen und reden. */
  chatter: () => babble(new Clip(13, 23), 7),
  /** Wind, der durch eine enge Gasse seufzt und in den Kaminen brummt. */
  alley() {
    const c = Object.assign(new Clip(18, 25), { near: 1 });
    for (let t = 0; t < 14; t += c.between(1.7, 3.4)) {
      const f = c.between(260, 390);
      c.noise({ at: t, dur: 4, f: curve(f, f * 1.45, f * 0.9), q: 5, vol: (q) => c.near * Math.sin(q * 3.14159) ** 2, attack: 0, fall: 0 }); // prettier-ignore
      c.near = c.between(0.4, 1);
    }
    return c.noise({ dur: 18, f: 130, q: 3, vol: 0.5, attack: 0, fall: 0 });
  },
  /** Mittsommernacht am See: Wasser schwappt leise unter den Steg, in den Birken singt eine Drossel. */
  midsummer() {
    const c = new Clip(24, 31).noise({ dur: 24, f: 420, q: 0.5, vol: 0.1, attack: 0, fall: 0 });
    for (let t = 0.3; t < 22; t += c.between(1.1, 2.3)) c.noise({ at: t, dur: 0.7, f: curve(c.between(300, 480), 760, 260), q: 1.3, vol: c.between(0.2, 0.5), attack: 0.12, fall: 1.4 }); // prettier-ignore
    for (let t = 1; t < 21; t += c.between(2.6, 4.6)) {
      const n = Math.round(c.between(3, 6));
      for (let i = 0, u = t; i < n; i++) {
        const f = c.between(2100, 3600);
        c.tone({ at: u, dur: 0.16, f: curve(f, f * c.between(0.85, 1.25), f * 0.95), over: [0.12], vol: 0.16, attack: 0.02, fall: 0.8 }); // prettier-ignore
        u += c.between(0.17, 0.3);
      }
    }
    return c;
  },
  /** Herbstmorgen am See: ferner Specht, leises Plätschern, raschelndes Birkenlaub, das Feuer im Saunaofen knackt. */
  lakemorning() {
    const c = new Clip(26, 47).noise({ dur: 26, f: 5200, q: 0.4, vol: 0.05, attack: 0, fall: 0 });
    for (let t = 0.4; t < 23; t += c.between(1.6, 3.4)) c.noise({ at: t, dur: 1.4, f: curve(3200, 6400, 3600), q: 0.7, vol: c.between(0.1, 0.24), attack: 0.5, fall: 1 }); // prettier-ignore
    for (let t = 0.9; t < 24; t += c.between(1.4, 3)) c.noise({ at: t, dur: 0.5, f: curve(520, 880, 340), q: 1.6, vol: c.between(0.2, 0.42), attack: 0.08, fall: 1.4 }); // prettier-ignore
    for (const t of [5.5, 14.2, 20.1]) for (let i = 0; i < 15; i++) c.noise({ at: t + i * 0.052, dur: 0.03, f: 1150, q: 6, vol: 0.34 * (1 - i / 22), attack: 0.002, fall: 2 }); // prettier-ignore
    return c;
  },
  /** Hoch über einer großen Stadt: tiefes Rauschen aus den Straßen, Wind an den Schornsteinen, Tauben gurren auf den Dächern. */
  rooftops() {
    const c = new Clip(23, 29)
      .noise({ dur: 23, f: 145, type: 'low', vol: 0.75, attack: 0, fall: 0 })
      .noise({ dur: 23, f: 330, q: 0.8, vol: (q) => 0.12 + 0.1 * Math.sin(q * 12.566) ** 2, attack: 0, fall: 0 });
    for (let t = 0.4; t < 20; t += c.between(1.6, 4.2)) {
      const f = c.between(255, 330),
        o = c.between(0.2, 0.6);
      for (const [d, l, k] of [[0, 0.22, 1], [0.3, 0.55, 1.16], [0.95, 0.3, 0.95]]) c.voice({ at: t + d, dur: l, f: curve(f * k, f * k * 1.08, f * k * 0.92), formants: [[390, 5, 1], [760, 5, 0.25]], rough: 0.35, vol: 0.4 * o, attack: 0.06, fall: 0.6 }); // prettier-ignore
    }
    return c;
  },
  /** Ferner Verkehr einer großen Stadt, ab und zu fährt jemand vorbei. */
  city() {
    const c = new Clip(19, 27).noise({ dur: 19, f: 170, type: 'low', vol: 1.3, attack: 0, fall: 0 });
    for (let t = 0; t < 14; t += c.between(2, 4)) {
      const f = c.between(300, 620);
      c.noise({ at: t, dur: 4.5, f: curve(f, f * 1.7, f * 0.8), q: 0.7, vol: (q) => 0.7 * Math.sin(q * 3.14159) ** 2, attack: 0, fall: 0 }); // prettier-ignore
    }
    return c;
  },
  /** Straße im Regen gleich hinter den Häusern: Reifen zischen auf nassem Asphalt, Motoren brummen, Leute gehen vorbei. */
  traffic() {
    const c = new Clip(21, 31)
      .noise({ dur: 21, f: 190, type: 'low', vol: 0.6, attack: 0, fall: 0 })
      .noise({ dur: 21, f: 620, q: 0.5, vol: 0.22, attack: 0, fall: 0 });
    for (let t = 0; t < 16; t += c.between(1.6, 3.6)) {
      const f = c.between(1100, 1700),
        near = c.between(0.4, 1),
        e = c.between(62, 88),
        pass = (q) => near * Math.sin(q * 3.14159) ** 3;
      c.noise({ at: t, dur: 4.6, f: curve(f * 0.8, f * 1.35, f * 0.7), q: 0.6, vol: pass, attack: 0, fall: 0 });
      c.voice({ at: t, dur: 4.6, f: curve(e * 1.06, e, e * 0.9), formants: [[210, 1.5, 1], [520, 2, 0.5]], rough: 0.2, vol: (q) => 0.7 * pass(q), attack: 0, fall: 0 }); // prettier-ignore
    }
    return c;
  },
  /** Pistenraupe: tiefer Diesel, rasselnde Ketten und das Singen der Hydraulik. */
  groomer() {
    const c = new Clip(7, 33);
    c.voice({ dur: 7, f: (q) => 58 * (1 + 0.03 * Math.sin(q * 19)), formants: [[150, 1.5, 1], [420, 2, 0.8], [1100, 2.5, 0.35]], rough: 0.28, shake: [14.5, 0.3], vol: 1, attack: 0, fall: 0 }); // prettier-ignore
    c.tone({ dur: 7, f: (q) => 610 * (1 + 0.015 * Math.sin(q * 31)), over: [0.3], vol: 0.05, attack: 0, fall: 0 });
    for (let t = 0; t < 6.9; t += 0.105)
      c.noise({
        at: t,
        dur: 0.07,
        f: c.between(1300, 2300),
        q: 1.6,
        vol: c.between(0.25, 0.6),
        attack: 0.004,
        fall: 4,
      });
    return c;
  },
  /** Unter Wasser: tiefes Rauschen, das atmet, dazu Gasblasen aus dem Grund und das feine Knistern eines Riffs. */
  deep() {
    const c = new Clip(18, 61)
      .noise({ dur: 18, f: 170, type: 'low', vol: 1.5, attack: 0, fall: 0 })
      .noise({ dur: 18, f: 420, q: 0.6, vol: 0.3, attack: 0, fall: 0 })
      .swell((t) => 0.72 + 0.28 * Math.sin(t * 0.7) * Math.sin(t * 0.31 + 1));
    for (let i = 0; i < 150; i++) {
      // Blasen kommen in Trauben, jede steigt im Ton
      const f = c.between(260, 780),
        t = (Math.floor(c.rnd() * 9) * 2 + c.rnd() * 1.1) % 17.8;
      c.tone({
        at: t,
        dur: c.between(0.04, 0.1),
        f: curve(f, f * 1.25, f * 1.9),
        vol: 0.4 * c.rnd(),
        attack: 0.006,
        fall: 3,
      });
    }
    for (let i = 0; i < 240; i++) c.noise({ at: c.rnd() * 17.9, dur: 0.012, f: c.between(2600, 5200), q: 3, vol: 0.3 * c.rnd(), attack: 0.001 }); // prettier-ignore
    return c;
  },
  /** Offenes Feuer: tiefes Lodern, feines Prasseln und ab und zu ein Knacken im Holz. */
  fire() {
    const c = new Clip(11, 37)
      .noise({ dur: 11, f: 190, type: 'low', vol: 0.8, attack: 0, fall: 0 })
      .noise({ dur: 11, f: 900, q: 0.5, vol: 0.12, attack: 0, fall: 0 });
    drops(c, 330, { f: [1500, 6000], vol: 0.55, dur: 0.006, q: 1.4 });
    for (let t = 0.3; t < 10.6; t += c.between(0.25, 1.5))
      c.noise({ at: t, dur: 0.02, f: c.between(700, 2200), q: 1.2, vol: c.between(0.4, 1), attack: 0.0006 });
    return c;
  },
  /** Stille eines großen Saals: Lüftung, ein Rascheln, ein Knacken im Holz. */
  hall() {
    const c = new Clip(16, 29)
      .noise({ dur: 16, f: 210, type: 'low', vol: 1, attack: 0, fall: 0 })
      .noise({ dur: 16, f: 700, q: 0.4, vol: 0.12, attack: 0, fall: 0 });
    for (const t of [2.2, 7.5, 12.1])
      for (let i = 0; i < 9; i++) c.noise({ at: t + c.rnd() * 0.7, dur: 0.07, f: c.between(1800, 4200), vol: 0.4 * c.rnd(), attack: 0.02 }); // prettier-ignore
    for (const t of [5.1, 10.4]) c.tone({ at: t, dur: 0.07, f: 420, over: [0.5, 0.3], vol: 0.35, attack: 0.001 });
    return c;
  },
};

/** Berechnet ein Dauergeräusch in einheitlicher Lautstärke. */
export function bed(name) {
  if (!BEDS[name]) throw new Error(`Unbekanntes Dauergeräusch: ${name}`);
  const c = BEDS[name]().loop();
  c.scale(0.05 / c.rms);
  return c.scale(Math.min(1, 0.6 / c.peak));
}
