/**
 * Kurze Geräusche des Spiels. Jedes ist eine Funktion `(s, p)`: `s` ist der `Sound` mit `tone` und `burst`, `p` die Stärke 0..1.
 * Ein Untergrund heißt überall gleich: `bounce-sand` ist der Ball im Sand, `step-sand` ein Schritt darauf.
 */
const jitter = (d = 0.06) => 1 - d + Math.random() * 2 * d;

/** Viele kleine Körner: Schnee, Sand, Splitt. */
function grains(s, n, { f, dur = 0.03, over = 0.1, vol, q = 1.2, from = 0 }) {
  for (let i = 0; i < n; i++) {
    const g = f[0] + Math.random() * (f[1] - f[0]);
    s.burst(g, q, dur, vol * Math.random(), 'bandpass', g * 0.75, 0.003, from + Math.random() * over);
  }
}

/** Ballaufsprung und Schritt je Untergrund. */
const GROUNDS = {
  /** Straff gespannte Ballonseide über einem Korb: federt wie das Fell einer Trommel. */
  silk: {
    bounce(s, p) {
      s.tone(148 * jitter(0.04), 104, 0.17, 0.62 * p);
      s.tone(236 * jitter(0.04), 196, 0.11, 0.24 * p);
      s.burst(1900, 0.7, 0.022, 0.42 * p, 'bandpass', 1000, 0.001);
      s.burst(3600, 0.5, 0.07, 0.1 * p, 'highpass', 2400, 0.004, 0.012);
    },
    step(s, p) {
      s.tone(112 * jitter(0.08), 82, 0.1, 0.55 * p);
      s.burst(2900 * jitter(0.1), 0.6, 0.06, 0.22 * p, 'bandpass', 1900, 0.01);
      // Weidengeflecht knarzt
      if (Math.random() < 0.14) for (let i = 0; i < 5; i++) s.burst(900 + i * 60, 9, 0.02, 0.5 * p, 'bandpass', 960 + i * 60, 0.002, 0.03 + i * 0.017); // prettier-ignore
    },
  },
  /** Tonfliesen auf einer Dachterrasse: heller, trockener Klack, darunter klingt der hohle Dachboden mit. */
  tiles: {
    bounce(s, p) {
      s.burst(2150, 1.4, 0.014, 0.7 * p, 'bandpass', 1300, 0.0008);
      s.tone(318 * jitter(0.03), 214, 0.06, 0.55 * p);
      s.tone(124, 96, 0.15, 0.3 * p);
      s.tone(1480 * jitter(0.03), 1465, 0.045, 0.1 * p, 'triangle');
    },
    step(s, p) {
      s.burst(1500 * jitter(0.12), 1, 0.03, 0.4 * p, 'bandpass', 800, 0.002);
      s.tone(138 * jitter(0.08), 98, 0.07, 0.35 * p);
      s.burst(3300, 0.6, 0.05, 0.12 * p, 'bandpass', 2100, 0.012);
    },
  },
  /** Alter Tanzboden aus Kiefer: warm und hohl wie eine große Trommel, die Schritte klopfen. */
  dancefloor: {
    bounce(s, p) {
      s.tone(142 * jitter(0.03), 98, 0.2, 0.75 * p);
      s.tone(287 * jitter(0.03), 262, 0.1, 0.32 * p);
      s.burst(980, 1.1, 0.02, 0.5 * p, 'bandpass', 560, 0.001);
    },
    step(s, p) {
      s.tone(118 * jitter(0.09), 84, 0.11, 0.7 * p);
      s.burst(1300 * jitter(0.1), 1.4, 0.018, 0.32 * p, 'bandpass', 800, 0.001);
      if (Math.random() < 0.08) for (let i = 0; i < 4; i++) s.burst(620 + i * 40, 12, 0.03, 0.3 * p, 'bandpass', 660 + i * 40, 0.004, 0.05 + i * 0.024); // prettier-ignore
    },
  },
  /** Teakdielen auf einem fahrenden Waggon: trockenes Holz, darunter dröhnt das Eisen. */
  wagon: {
    bounce(s, p) {
      s.burst(1250, 1.2, 0.022, 0.6 * p, 'bandpass', 760, 0.001);
      s.tone(206 * jitter(0.03), 150, 0.08, 0.5 * p);
      s.tone(88, 71, 0.2, 0.4 * p);
      s.tone(612 * jitter(0.03), 604, 0.13, 0.09 * p, 'triangle');
    },
    step(s, p) {
      s.tone(172 * jitter(0.09), 118, 0.07, 0.6 * p);
      s.tone(74, 62, 0.12, 0.3 * p);
      s.burst(980, 1.3, 0.026, 0.4 * p);
    },
  },
  /** Holzponton, hohl über dem Wasser. */
  wood: {
    bounce(s, p) {
      s.tone(170, 80, 0.12, 0.5 * p);
      s.burst(600, 2, 0.06, 0.3 * p);
      s.tone(292 * jitter(), 270, 0.09, 0.16 * p);
    },
    step(s, p) {
      s.tone(118 * jitter(0.1), 74, 0.13, 0.75 * p);
      s.tone(268 * jitter(0.12), 240, 0.08, 0.3 * p);
      s.burst(480, 1.6, 0.05, 0.5 * p);
      // Ab und zu gibt eine Bohle nach
      if (Math.random() < 0.16) for (let i = 0; i < 6; i++) s.burst(620 + i * 25, 14, 0.03, 0.9 * p, 'bandpass', 640 + i * 25, 0.002, 0.05 + i * 0.021); // prettier-ignore
    },
  },
  /** Filzball auf Parkett: weicher Aufschlag, dann klingen die Dielen über dem Hohlraum der Bühne kurz nach. */
  parquet: {
    bounce(s, p) {
      s.burst(1700, 0.8, 0.018, 0.55 * p, 'bandpass', 900, 0.001);
      s.tone(128, 92, 0.13, 0.55 * p);
      for (const [f, d, v] of [
        [232, 0.1, 0.34],
        [387, 0.075, 0.24],
        [611, 0.05, 0.16],
        [958, 0.032, 0.1],
      ])
        s.tone(f * jitter(0.03), f * 0.96, d, v * p * (0.75 + Math.random() * 0.5));
    },
    step(s, p) {
      s.tone(142 * jitter(), 100, 0.08, 0.6 * p);
      s.tone(395 * jitter(), 380, 0.04, 0.25 * p);
      s.burst(1500, 1, 0.02, 0.4 * p);
      // Gummisohlen quietschen beim Abstoßen
      if (Math.random() < 0.22) {
        const f = 1500 + Math.random() * 700;
        s.tone(f, f * 1.25, 0.07, 0.22 * p, 'triangle');
      }
    },
  },
  /** Harter Fels: heller, trockener Klack, kurzer Körper des Balls, kaum Nachklang. */
  stone: {
    bounce(s, p) {
      s.burst(3400, 0.7, 0.012, 0.9 * p, 'bandpass', 2300, 0.0006);
      s.burst(1250, 1.4, 0.03, 0.75 * p, 'bandpass', 820, 0.001);
      s.tone(330 * jitter(0.04), 170, 0.055, 0.42 * p, 'triangle');
      s.tone(115, 80, 0.05, 0.3 * p);
    },
    step(s, p) {
      s.burst(1150 * jitter(), 1.2, 0.03, 0.8 * p, 'bandpass', 700, 0.001);
      s.tone(210 * jitter(), 130, 0.04, 0.35 * p);
      grains(s, 3, { f: [2200, 4200], vol: 0.4 * p, over: 0.06 });
    },
  },
  /** Granitpflaster einer Gasse: Jeder Stein klingt anders, die Kanten klappern nach. */
  cobble: {
    bounce(s, p) {
      const k = jitter(0.14);
      s.burst(1900 * k, 2.2, 0.02, 1.1 * p, 'bandpass', 1500 * k, 0.0008);
      s.tone(560 * k, 400 * k, 0.05, 0.4 * p, 'triangle');
      s.tone(150, 90, 0.06, 0.35 * p);
      s.burst(2500 * k, 4, 0.016, 0.5 * p, 'bandpass', 2300 * k, 0.001, 0.028 + Math.random() * 0.012);
    },
    step(s, p) {
      // Absatz, dann Ballen
      s.burst(2300 * jitter(0.1), 3, 0.016, 1.1 * p, 'bandpass', 2000, 0.001);
      s.tone(720 * jitter(0.1), 560, 0.025, 0.3 * p, 'triangle');
      s.burst(1300 * jitter(0.1), 1.5, 0.025, 0.6 * p, 'bandpass', 900, 0.002, 0.055);
    },
  },
  /** Große, blank getretene Basaltsteine einer römischen Straße: satter, tiefer Klack. */
  basalt: {
    bounce(s, p) {
      const k = jitter(0.1);
      s.burst(1050 * k, 1.8, 0.03, 1.1 * p, 'bandpass', 760 * k, 0.001);
      s.tone(245 * k, 150 * k, 0.085, 0.5 * p, 'triangle');
      s.tone(420 * k, 380 * k, 0.04, 0.25 * p);
      grains(s, 4, { f: [1400, 2600], vol: 0.3 * p, over: 0.07, from: 0.02 });
    },
    step(s, p) {
      s.burst(820 * jitter(0.1), 1.3, 0.04, 0.9 * p, 'bandpass', 520, 0.002);
      s.tone(170 * jitter(), 110, 0.05, 0.4 * p);
      grains(s, 7, { f: [1500, 3400], vol: 0.55 * p, over: 0.1 });
    },
  },
  /** Ausgetretener Sandstein einer alten Brücke: dumpfer als Fels, mit Staub in den Fugen. */
  sandstone: {
    bounce(s, p) {
      s.burst(720 * jitter(), 1, 0.045, 1 * p, 'bandpass', 460, 0.002);
      s.tone(190 * jitter(0.04), 118, 0.1, 0.5 * p);
      s.burst(2100, 0.6, 0.05, 0.16 * p, 'bandpass', 1300, 0.006, 0.008);
    },
    step(s, p) {
      s.burst(620 * jitter(0.1), 1, 0.05, 0.8 * p, 'bandpass', 400, 0.004);
      s.burst(1900, 0.7, 0.07, 0.35 * p, 'bandpass', 1200, 0.012, 0.03);
    },
  },
  /** Dicke Glasplatten auf Stahl über dem Wasser: heller, klarer Klang, der kurz singt, darunter der hohle Raum. */
  glass: {
    bounce(s, p) {
      s.burst(4200, 0.9, 0.01, 0.5 * p, 'bandpass', 3000, 0.0006);
      s.tone(150, 96, 0.1, 0.45 * p);
      const k = jitter(0.025);
      for (const [f, d, v] of [
        [812, 0.16, 0.26],
        [1490, 0.22, 0.16],
        [2630, 0.3, 0.085],
        [4120, 0.18, 0.04],
      ])
        s.tone(f * k, f * k * 0.998, d, v * p);
    },
    step(s, p) {
      s.tone(168 * jitter(), 118, 0.06, 0.5 * p);
      s.tone(1180 * jitter(0.04), 1170, 0.07, 0.12 * p);
      s.burst(2300, 1.2, 0.02, 0.35 * p);
      // Saubere Sohlen quietschen auf Glas
      if (Math.random() < 0.2) {
        const f = 1900 + Math.random() * 600;
        s.tone(f, f * 1.2, 0.06, 0.14 * p, 'triangle');
      }
    },
  },
  /** Mosaik am Meeresgrund: Das Wasser schluckt die Höhen, danach perlen Blasen hoch und das Glas im Boden klingt leise nach. */
  sunken: {
    bounce(s, p) {
      s.tone(196 * jitter(0.04), 92, 0.16, 0.75 * p);
      s.burst(520, 0.8, 0.07, 0.9 * p, 'lowpass', 220, 0.004);
      const k = jitter(0.05);
      for (const [f, d, v] of [
        [880, 0.5, 0.075],
        [1318, 0.65, 0.05],
      ])
        s.tone(f * k, f * k * 0.995, d, v * p);
      for (let i = 0; i < 4; i++) {
        const f = 420 + Math.random() * 500;
        s.tone(f, f * 1.9, 0.055, 0.13 * p * Math.random(), 'sine', 0.05 + i * 0.045 + Math.random() * 0.03);
      }
    },
    step(s, p) {
      s.tone(130 * jitter(), 82, 0.09, 0.5 * p);
      s.burst(420 * jitter(0.15), 0.7, 0.2, 0.75 * p, 'bandpass', 820, 0.06);
      if (Math.random() < 0.4) s.tone(520, 980, 0.05, 0.1 * p, 'sine', 0.08);
    },
  },
  /** Sandplatz aus feinem Ziegelmehl: weich und satt, beim Aufsprung stiebt Mehl weg, die Schuhe rutschen. */
  clay: {
    bounce(s, p) {
      s.tone(142 * jitter(0.04), 78, 0.1, 0.8 * p);
      s.burst(380, 0.8, 0.055, 1.1 * p, 'lowpass', 190, 0.003);
      s.burst(2700, 0.5, 0.09, 0.2 * p, 'bandpass', 1700, 0.012, 0.01);
    },
    step(s, p) {
      s.burst(1500 * jitter(0.15), 0.8, 0.11, 0.7 * p, 'bandpass', 2300, 0.03);
      s.tone(105, 78, 0.05, 0.45 * p);
      grains(s, 3, { f: [2400, 4200], vol: 0.35 * p, over: 0.12 });
    },
  },
  /** Gefrorener See mit Schneeresten. */
  ice: {
    bounce(s, p) {
      s.tone(520, 260, 0.07, 0.3 * p, 'triangle');
      s.burst(2600, 4, 0.05, 0.22 * p);
      // Die Eisdecke schwingt nach, die hohen Töne zuerst
      s.tone(1900 * jitter(), 240, 0.16, 0.13 * p);
      s.tone(88, 70, 0.22, 0.28 * p);
    },
    step(s, p) {
      grains(s, 9, { f: [1700, 3600], dur: 0.028, vol: 1.1 * p, over: 0.085, q: 2.5 });
      s.burst(420, 0.8, 0.07, 0.6 * p, 'lowpass', 200, 0.01);
    },
  },
  /** Kein Ton, nur Rauschen: dumpfer Einschlag, dann knirschende und rieselnde Körner. */
  sand: {
    bounce(s, p) {
      s.burst(420, 0.6, 0.1, 2.6 * p, 'lowpass', 130, 0.005);
      s.burst(700, 0.5, 0.15, 0.75 * p, 'bandpass', 380, 0.01);
      grains(s, 6, { f: [1000, 2300], dur: 0.035, vol: 0.22 * p, over: 0.11, from: 0.012 });
      s.burst(2400, 0.4, 0.22, 0.05 * p, 'bandpass', 1500, 0.05);
    },
    step(s, p) {
      s.burst(340, 0.6, 0.12, 1.7 * p, 'lowpass', 150, 0.02);
      s.burst(1300, 0.5, 0.16, 0.4 * p, 'bandpass', 700, 0.05);
    },
  },
  /** Trockener Rasen im Sommer: satter, federnder Aufsprung, die Halme rascheln unter den Schuhen. */
  lawn: {
    bounce(s, p) {
      s.tone(168 * jitter(0.04), 88, 0.085, 0.75 * p);
      s.burst(620, 0.7, 0.05, 0.8 * p, 'lowpass', 260, 0.002);
      s.burst(3400, 0.5, 0.07, 0.12 * p, 'highpass', 2600, 0.006, 0.008);
    },
    step(s, p) {
      s.tone(112, 80, 0.05, 0.35 * p);
      s.burst(3100 * jitter(0.15), 0.6, 0.1, 0.4 * p, 'bandpass', 4300, 0.025);
      grains(s, 4, { f: [2800, 5200], vol: 0.22 * p, over: 0.09 });
    },
  },
  /** Rasen unter einer dünnen Schneedecke: Der Schnee schluckt fast alles. */
  snow: {
    bounce(s, p) {
      s.tone(118 * jitter(0.05), 66, 0.09, 0.75 * p);
      s.burst(900, 0.5, 0.1, 0.55 * p, 'lowpass', 340, 0.005);
      grains(s, 6, { f: [1300, 2600], vol: 0.35 * p, over: 0.07, q: 2 });
    },
    step(s, p) {
      // Erst drückt die Sohle den Schnee zusammen, dann knarzt er
      s.burst(760, 0.8, 0.13, 1 * p, 'bandpass', 480, 0.03);
      grains(s, 12, { f: [900, 2100], dur: 0.035, vol: 1 * p, over: 0.15, q: 3 });
    },
  },
  /** Nasses Pflaster: Der Ball klatscht, Wasser spritzt weg. */
  wet: {
    bounce(s, p) {
      s.burst(1100, 1, 0.03, 0.8 * p, 'bandpass', 700, 0.001);
      s.tone(200 * jitter(), 120, 0.07, 0.4 * p);
      s.burst(2600, 0.4, 0.15, 0.55 * p, 'highpass', 4200, 0.006, 0.006);
      for (let i = 0; i < 3; i++) s.burst(1700 + Math.random() * 1500, 6, 0.03, 0.8 * p * Math.random(), 'bandpass', 3400, 0.004, 0.06 + Math.random() * 0.14); // prettier-ignore
    },
    step(s, p) {
      s.burst(850 * jitter(0.1), 0.9, 0.05, 0.8 * p, 'bandpass', 1500, 0.004);
      s.burst(2300, 0.4, 0.12, 0.55 * p, 'highpass', 4500, 0.02, 0.015);
      s.tone(300, 520, 0.05, 0.14 * p);
    },
  },
};

export const EFFECTS = {
  /** Schläger trifft Ball. `racket` des Orts: `pitch` Tonhöhe, `soft` 0..1 schwerer, weicher Ball, `wet` 0..1 Wasser spritzt aus dem Filz. */
  hit(s, p) {
    const { pitch = 1, soft = 0, wet = 0 } = s.racket;
    s.tone(420 * pitch * jitter(0.04), 150 * pitch, 0.09, 0.5 * p, 'triangle');
    s.burst(1900 * pitch * jitter(0.08), 1.2, 0.05, 0.5 * p * (1 - 0.65 * soft));
    // Voll getroffen: Der Rahmen gibt einen satten tiefen Ton dazu, die Saiten singen kurz nach
    const full = Math.max(0, p - 0.8) * 5 * (1 - soft);
    if (full) {
      s.tone(205 * pitch, 88 * pitch, 0.13, 0.42 * full);
      s.tone(1240 * pitch * jitter(0.03), 1190 * pitch, 0.11, 0.045 * full, 'triangle');
    }
    if (soft) s.burst(420, 0.7, 0.08, 0.9 * p * soft, 'lowpass', 200, 0.003);
    if (wet) s.burst(2800, 0.4, 0.14, 0.4 * p * wet, 'highpass', 4600, 0.008, 0.008);
  },
  swing: (s) => s.burst(700, 1.5, 0.18, 0.12, 'bandpass', 1500, 0.06),
  /** Ball trifft etwas Weiches oder eine Wand. */
  bounce: (s, p) => s.tone(210, 95, 0.08, 0.35 * p),
  net: (s) => s.burst(500, 0.8, 0.16, 0.4),
  /** Nasses Netz: schwerer Aufprall, Tropfen fliegen. */
  'net-wet'(s, p) {
    s.burst(420, 0.8, 0.16, 0.5 * p);
    s.burst(2600, 0.4, 0.2, 0.22 * p, 'highpass', 4200, 0.02, 0.02);
  },
  /** Netz unter Wasser: weicher Stoß und ein Schwall Blasen. */
  'net-sea'(s, p) {
    s.burst(300, 0.8, 0.2, 0.8 * p, 'lowpass', 150, 0.01);
    for (let i = 0; i < 6; i++) {
      const f = 380 + Math.random() * 600;
      s.tone(f, f * 1.8, 0.06, 0.12 * p * Math.random(), 'sine', 0.03 + Math.random() * 0.25);
    }
  },
  /** Vereistes Netz: Der Reif knistert von den Maschen. */
  'net-frost'(s, p) {
    s.burst(560, 0.9, 0.14, 0.4 * p);
    grains(s, 10, { f: [3200, 6500], dur: 0.02, vol: 0.4 * p, over: 0.22, q: 4, from: 0.02 });
  },
  /** Scheppernde Gitterstäbe. */
  grid(s, p) {
    s.tone(690, 640, 0.32, 0.12 * p, 'square');
    s.tone(1130, 1090, 0.45, 0.09 * p);
    s.burst(2700, 5, 0.22, 0.35 * p);
  },
  /** Holzplatte, die satt im Sand liegt. */
  tile(s, p) {
    s.burst(330, 2.5, 0.1, 3 * p, 'bandpass', 210);
    s.burst(900, 0.6, 0.12, 0.45 * p, 'bandpass', 500, 0.01);
  },
  snow(s, p) {
    s.burst(1100, 0.5, 0.16, 0.5 * p, 'lowpass', 380, 0.004);
    s.burst(3200, 0.7, 0.1, 0.16 * p);
  },
  tin(s, p) {
    s.tone(1450, 1180, 0.22, 0.16 * p, 'square');
    s.tone(2310, 2050, 0.3, 0.12 * p);
    s.burst(3200, 3, 0.12, 0.4 * p);
  },
  /** Muschel klappt auf: ein perlender Lauf nach oben. */
  'clam-open'(s, p) {
    s.burst(500, 0.9, 0.22, 0.2 * p, 'bandpass', 950, 0.05);
    for (const [i, f] of [523, 659, 784].entries()) s.tone(f, f * 1.01, 0.4, 0.09 * p, 'sine', i * 0.06);
  },
  /** Muschel schnappt zu: Schale auf Schale, Wasser wird herausgedrückt. */
  'clam-shut'(s, p) {
    s.burst(900, 1.4, 0.05, 1 * p, 'bandpass', 520, 0.001);
    s.tone(240, 120, 0.12, 0.55 * p, 'triangle');
    s.burst(380, 0.6, 0.3, 0.45 * p, 'lowpass', 160, 0.03, 0.03);
  },
  /** Eine Wiese blüht auf: weiches Rascheln, dazu drei helle Töne. */
  bloom(s, p) {
    s.burst(2300, 0.5, 0.18, 0.4 * p, 'bandpass', 4200, 0.02);
    for (const [i, f] of [784, 988, 1319].entries()) s.tone(f, f * 1.004, 0.34, 0.09 * p, 'triangle', i * 0.055);
  },
  /** Perle springt heraus: heller Glockenton. */
  pearl(s, p) {
    for (const [i, f] of [1047, 1568, 2093].entries())
      s.tone(f, f * 1.002, 0.7 - i * 0.12, (0.15 - i * 0.035) * p, 'sine', i * 0.05);
  },
  hiss: (s, p) => s.burst(2600, 0.7, 0.5, 0.35 * p, 'highpass', 900, 0.02),
  glow: (s, p) => s.tone(150, 230, 0.35, 0.1 * p),
  splash(s) {
    s.burst(900, 0.6, 0.55, 0.55, 'bandpass', 350, 0.01);
    s.tone(300, 720, 0.13, 0.18);
    s.tone(420, 900, 0.09, 0.1, 'sine', 0.13);
  },
  /** Gläser gehen zu Bruch: ein harter Knacks, dann springen Scherben. */
  shatter(s, p) {
    s.burst(3800 * jitter(0.1), 0.8, 0.05, 0.8 * p, 'highpass', 2600, 0.001);
    for (let i = 0; i < 6; i++) {
      const f = 2400 + Math.random() * 3600;
      s.tone(f, f * 0.996, 0.12 + Math.random() * 0.25, 0.075 * p, 'sine', Math.random() * 0.16);
    }
    grains(s, 7, { f: [3200, 7200], dur: 0.03, over: 0.3, vol: 0.5 * p, q: 5, from: 0.03 });
  },
  /** Holz schlägt auf Holz: trocken und hell wie ein Klangstab. */
  knock(s, p) {
    const f = 620 * jitter(0.16);
    s.burst(2600, 1.2, 0.012, 0.55 * p, 'bandpass', 1700, 0.0008);
    s.tone(f, f * 0.985, 0.09, 0.6 * p, 'sine');
    s.tone(f * 2.76, f * 2.7, 0.04, 0.2 * p, 'sine');
    s.tone(190, 150, 0.06, 0.3 * p);
  },
  /** Ein nasser Ball klatscht auf gespannte Leinwand: dumpfe Trommel, dann spritzt Farbe. */
  paint(s, p) {
    s.tone(168 * jitter(0.05), 92, 0.16, 0.7 * p);
    s.burst(900 * jitter(0.1), 0.7, 0.1, 0.7 * p, 'lowpass', 320, 0.002);
    s.burst(2300, 0.9, 0.09, 0.3 * p, 'bandpass', 900, 0.004, 0.02);
    grains(s, 6, { f: [700, 1900], dur: 0.03, over: 0.25, vol: 0.22 * p, q: 3, from: 0.05 });
  },
  /** Verschwindet in einer Wolke: nur ein weicher Hauch. */
  poof(s) {
    s.burst(520, 0.5, 0.5, 0.42, 'lowpass', 180, 0.06);
    s.burst(2400, 0.4, 0.42, 0.1, 'bandpass', 900, 0.08);
  },
  /** Fällt vom fahrenden Zug: Schotter spritzt und bleibt zurück. */
  gravel(s) {
    grains(s, 9, { f: [1300, 4200], dur: 0.03, over: 0.22, vol: 0.5 });
    s.tone(180, 90, 0.08, 0.35);
    s.burst(1500, 0.6, 0.5, 0.16, 'bandpass', 420, 0.03);
  },
  /** Fällt vom Tisch, viel später tief unten ein leises Pock. */
  tumble(s) {
    s.tone(900, 240, 0.42, 0.09, 'sine');
    s.burst(1100, 0.8, 0.04, 0.2, 'lowpass', 400, 0.002, 0.5);
    s.tone(210, 130, 0.09, 0.16, 'sine', 0.5);
  },
  /** Ball oder Schuh in einer Pfütze: kurzes, flaches Platschen auf Stein. */
  puddle(s, p) {
    const k = 0.6 + 0.6 * p;
    s.burst(1500 * jitter(0.1), 0.7, 0.16, 0.5 * k, 'bandpass', 520, 0.004);
    s.burst(4200, 0.8, 0.22, 0.16 * k, 'highpass', 2600, 0.03);
    s.tone(230 * jitter(0.08), 120, 0.07, 0.22 * k);
    s.tone(520 * jitter(0.1), 980, 0.05, 0.07 * k, 'sine', 0.07);
  },
  /** Kleiner Stein, der weiter weg ins Wasser fällt. */
  plop(s, p) {
    s.tone(260, 640, 0.1, 0.09 * p);
    s.burst(750, 0.8, 0.28, 0.12 * p, 'bandpass', 380, 0.01);
  },
  point(s) {
    s.tone(523, 523, 0.25, 0.12, 'triangle');
    s.tone(784, 784, 0.4, 0.12, 'triangle', 0.11);
  },
  /** Taste im Menü: ein Ball tippt kurz auf Holz. */
  tap(s, p) {
    s.burst(1500, 1, 0.014, 0.35 * p, 'bandpass', 900, 0.001);
    s.tone(410 * jitter(0.03), 250, 0.05, 0.22 * p, 'triangle');
  },
  /** Konfettikanone: dumpfer Knall, dann flattert Papier. */
  pop(s, p) {
    s.burst(900, 0.6, 0.07, 1.1 * p, 'lowpass', 180, 0.001);
    s.tone(190, 70, 0.12, 0.5 * p);
    s.burst(4200, 0.5, 0.7, 0.14 * p, 'highpass', 2600, 0.05, 0.03);
  },
  lost: (s) => s.tone(330, 250, 0.35, 0.1, 'triangle'),
};
for (const [name, g] of Object.entries(GROUNDS)) {
  EFFECTS[`bounce-${name}`] = g.bounce;
  EFFECTS[`step-${name}`] = g.step;
}
