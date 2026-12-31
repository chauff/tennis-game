import { chamber } from './instruments.js';
import { PROGRAM } from './pieces.js';

/** So viele Sekunden im Voraus werden die Töne angemeldet, damit auch bei ruckelndem Bild kein Ton fehlt. */
const AHEAD = 0.7,
  /** Zeit vor dem ersten und nach dem letzten Ton, in der die Musiker die Instrumente heben und senken. */
  READY = 1.7,
  LINGER = 1.8;

/** Welches Stück eines Programms als Nächstes dran ist. Bleibt beim Verlassen des Orts erhalten, damit man nicht immer dasselbe hört. */
const turn = new Map();

/**
 * Spielt ein Programm in Schleife: ein Stück, `pause` Sekunden Stille, das nächste Stück. Ohne Ton läuft die Uhr trotzdem, damit sich die Musiker bewegen.
 * `band(sound, out)` liefert zu jeder Stimme ein Instrument, `wet`: Anteil Nachhall, `solo`: alle andere Musik am Ort verstummt.
 * `update(dt)` einmal je Bild aufrufen. Steht das Spiel still, wartet auch die Musik.
 */
export class Concert {
  constructor(
    sound,
    { program = PROGRAM, band = chamber, pause = 120, first = 4, level = 1, wet = 0.42, solo = false } = {},
  ) {
    Object.assign(this, { sound, program, band, pause, level, wet, solo });
    this.open(-first);
  }

  /** Legt das nächste Stück auf, es beginnt in `-t` Sekunden. */
  open(t) {
    this.piece = this.program[(turn.get(this.program) ?? 0) % this.program.length]();
    this.t = t;
    this.started = false;
    this.voices = Object.entries(this.piece.parts).map(([name, notes]) => ({ name, notes, sent: 0, at: -1 }));
  }

  /** Wahr, solange die Musiker spielbereit sein sollen. */
  get playing() {
    return this.t > -READY && this.t < this.piece.seconds + LINGER;
  }

  /** Der Ton, den eine Stimme gerade spielt: `{ index, note, progress, next }`. `lead`: so viele Sekunden vorausschauen. */
  now(name, lead = 0) {
    const v = this.voices.find((q) => q.name === name),
      t = this.t + lead;
    if (!v) return null;
    let i = Math.max(0, v.at);
    while (i + 1 < v.notes.length && v.notes[i + 1].t <= t) i++;
    if (!lead) v.at = i;
    const note = v.notes[i];
    if (!note || t < note.t) return { index: -1, note: null, progress: 0, next: note };
    const progress = (t - note.t) / note.d;
    return { index: i, note: progress < 1 ? note : null, progress, next: v.notes[i + 1] };
  }

  /** Springt an eine Stelle des Stücks (Sekunden). */
  seek(t) {
    this.t = t;
    for (const v of this.voices) v.sent = v.notes.filter((n) => n.t < t).length;
  }

  /** Instrumente anschließen, sobald der Browser Ton erlaubt. */
  connect() {
    const { ctx } = this.sound;
    this.out = ctx.createGain();
    this.out.gain.value = this.level;
    this.sound.join(this.out, this.wet);
    if (this.solo) this.sound.hush(this.out);
    this.instruments = this.band(this.sound, this.out);
    this.players = [...new Set(Object.values(this.instruments))];
  }

  /** Bricht das Stück ab, bis `resume` ruft. */
  halt() {
    this.dispose();
    this.t = Infinity;
    this.held = true;
  }

  /** Nach `halt`: Das nächste Stück beginnt in `seconds` Sekunden. */
  resume(seconds) {
    this.held = false;
    this.open(-seconds);
  }

  update(dt) {
    if (this.held) return;
    const { ctx } = this.sound,
      live = ctx?.state === 'running';
    let step = dt;
    if (live) {
      if (!this.out) this.connect();
      // Die Uhr der Tonausgabe gibt den Takt vor, nach einer Spielpause geht es an derselben Stelle weiter
      const gap = ctx.currentTime - (this.last ?? ctx.currentTime - dt);
      if (gap < 0.5) step = gap;
      this.last = ctx.currentTime;
    }
    this.t += step;
    if (this.t >= 0 && !this.started) {
      this.started = true;
      turn.set(this.program, (turn.get(this.program) ?? 0) + 1);
    }
    if (live) {
      if (this.t < 0)
        for (const v of this.voices)
          this.instruments[v.name].prepare?.((v.keys ??= [...new Set(v.notes.map((n) => n.midi))]));
      for (const v of this.voices)
        for (; v.sent < v.notes.length && v.notes[v.sent].t < this.t + AHEAD; v.sent++) {
          const n = v.notes[v.sent],
            // Kein Mensch spielt auf die Tausendstel genau
            when = ctx.currentTime + n.t - this.t + 0.02 + Math.random() * 0.008;
          if (n.t > this.t - 0.05) this.instruments[v.name].play(n, when, n.ring);
        }
    }
    if (this.t > this.piece.seconds + LINGER) this.open(LINGER - this.pause);
  }

  dispose() {
    if (!this.out) return;
    const { out, players } = this,
      now = this.sound.ctx.currentTime;
    out.gain.setTargetAtTime(0, now, 0.1);
    setTimeout(() => {
      for (const p of players) p.silence();
      out.disconnect();
    }, 700);
    this.out = null;
  }
}
