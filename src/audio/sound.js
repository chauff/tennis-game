import { clamp } from '../core/noise.js';
import { BEDS, bed } from './beds.js';
import { call, VARIANTS } from './calls.js';
import { RATE } from './clip.js';
import { EFFECTS } from './effects.js';
import { SPACES, impulse } from './spaces.js';

const between = ([a, b]) => a + (b - a) * Math.random();
/** Gilt ein Eintrag zu dieser Tageszeit? `when` nennt eine oder mehrere, ohne `when` gilt er immer. */
const fits = (when, time) => !when || [].concat(when).includes(time);

/**
 * Alle Geräusche werden im Browser erzeugt, es gibt keine Audiodateien.
 * Was an einem Ort zu hören ist, steht in seinem Eintrag `sound`:
 *   ground   Untergrund für Ball und Schritte (src/audio/effects.js)
 *   net      Geräusch des Netzes, racket: Klang des Schlägers
 *   space    wie der Ort hallt (src/audio/spaces.js)
 *   wind     Stärke, tone: Klangfarbe des Winds in Hertz
 *   beds     Dauergeräusche (src/audio/beds.js), Name: Lautstärke oder { level, when, dull }
 *   calls    was ab und zu ruft, läutet oder knarrt (src/audio/calls.js), [{ name, every, level, far, side, when }]
 *   ready    weitere Klänge, die Figuren am Ort brauchen und die deshalb schon beim Betreten berechnet werden, [Name]
 */
export class Sound {
  constructor() {
    this.muted = false;
    this.racket = {};
    this.buffers = new Map();
    this.spaces = new Map();
    this.waiting = [];
    this.nodes = [];
    this.music = new Set();
    this.visit = 0;
  }

  /** Muss aus einem Klick heraus aufgerufen werden, sonst erlaubt der Browser keinen Ton. */
  start() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (AC) this.connect(new AC());
  }
  connect(ctx) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = this.muted ? 0 : 0.8;
    this.out.connect(ctx.destination);
    // Alle kurzen Geräusche laufen über `fx`, damit der Ort sie nachhallen lassen kann
    this.fx = ctx.createGain();
    this.fx.connect(this.out);
    this.send = ctx.createGain();
    this.send.gain.value = 0;
    this.fx.connect(this.send);
    const n = ctx.sampleRate * 3;
    this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }

  setMuted(m) {
    this.muted = m;
    if (this.out) this.out.gain.value = m ? 0 : 0.8;
  }

  // ---------- Raum ----------
  /** Nachhall eines Raums aus `SPACES`. Wird erst gebaut, wenn ihn jemand braucht. */
  hall(name = 'saal') {
    if (!this.spaces.has(name)) {
      const c = this.ctx,
        [left, right] = impulse(SPACES[name], c.sampleRate),
        b = c.createBuffer(2, left.length, c.sampleRate),
        node = c.createConvolver();
      b.copyToChannel(left, 0);
      b.copyToChannel(right, 1);
      node.buffer = b;
      node.connect(this.out);
      this.spaces.set(name, node);
    }
    return this.spaces.get(name);
  }
  /** Lässt alle kurzen Geräusche nachhallen wie in diesem Raum, ohne Namen wie im Freien. */
  room(name) {
    this.send.disconnect();
    this.send.gain.value = name ? SPACES[name].level : 0;
    if (name) this.send.connect(this.hall(name));
  }
  /** Schließt eine fremde Tonquelle an, z. B. Musik. `wet`: Anteil Nachhall. */
  join(node, wet = 0) {
    node.connect(this.out);
    this.music.add(node);
    if (!wet) return;
    const g = this.ctx.createGain();
    g.gain.value = wet;
    node.connect(g).connect(this.hall());
  }

  /** Lässt alle angeschlossene Musik außer `solo` ausklingen, bis der Ort verlassen wird. */
  hush(solo) {
    for (const m of this.music) if (m !== solo) m.gain?.setTargetAtTime(0, this.ctx.currentTime, 0.25);
  }

  // ---------- Kurze Geräusche ----------
  tone(freq, end, dur, vol, type = 'sine', delay = 0) {
    const c = this.ctx,
      t = c.currentTime + delay,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(end, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.fx);
    o.start(t);
    o.stop(t + dur);
  }

  burst(freq, q, dur, vol, type = 'bandpass', slide = freq, attack = 0.002, delay = 0) {
    const c = this.ctx,
      t = c.currentTime + delay,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.00011, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.fx);
    s.start(t, Math.random() * 2);
    s.stop(t + dur);
  }

  /** Spielt ein Geräusch aus `EFFECTS`. */
  play(name, power = 1) {
    if (!EFFECTS[name]) throw new Error(`Unbekanntes Geräusch: ${name}`);
    if (this.ctx) EFFECTS[name](this, power);
  }

  // ---------- Berechnete Klänge ----------
  buffer(key, make) {
    if (!this.buffers.has(key)) {
      const { data } = make(),
        b = this.ctx.createBuffer(1, data.length, RATE);
      b.copyToChannel(data, 0);
      this.buffers.set(key, b);
    }
    return this.buffers.get(key);
  }

  /**
   * Ein einzelner Ruf. `level`: Lautstärke, `far`: 0 = nah und klar, 1 = weit weg und dumpf, `side`: -1 links, 1 rechts.
   * `at`: Stelle in der Welt, aus der sich Seite und Entfernung ergeben, wenn sie nicht genannt sind.
   */
  call(name, { level = 0.5, at, far, side, delay = 0 } = {}) {
    if (!this.ctx) return;
    // Die Kamera steht immer hinter der eigenen Grundlinie
    side ??= at ? clamp(at.x / 14, -1, 1) : Math.random() * 1.4 - 0.7;
    far ??= at ? clamp((13 - at.z) / 70) : 0.3;
    const c = this.ctx,
      v = (Math.random() * VARIANTS) | 0,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      echo = c.createGain();
    s.buffer = this.buffer(`${name}/${v}`, () => call(name, v));
    s.playbackRate.value = 0.96 + Math.random() * 0.08;
    f.type = 'lowpass';
    f.frequency.value = 1100 + 9500 * (1 - far) ** 2;
    g.gain.value = level * (1 - 0.65 * far);
    echo.gain.value = 0.6 + 1.6 * far;
    s.connect(f).connect(g);
    let end = g;
    if (c.createStereoPanner) {
      end = c.createStereoPanner();
      end.pan.value = side * 0.8;
      g.connect(end);
    }
    end.connect(this.out);
    if (this.send.gain.value) end.connect(echo).connect(this.send);
    s.start(c.currentTime + delay);
  }

  /**
   * Dauergeräusch aus `BEDS`, das mit etwas mitfährt. Liefert `at(Stelle)`, je Bild aufzurufen, und `stop()`.
   * Bis `near` Meter Abstand ist es voll zu hören, danach wird es leiser und dumpfer.
   */
  follow(name, { level = 1, near = 25 } = {}) {
    if (!this.ctx) return null;
    const c = this.ctx,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      pan = c.createStereoPanner?.();
    s.buffer = this.buffer(name, () => bed(name));
    s.loop = true;
    f.type = 'lowpass';
    g.gain.value = 0;
    s.connect(f).connect(g);
    (pan ? g.connect(pan) : g).connect(this.out);
    s.start();
    this.nodes.push(s);
    return {
      at: (p) => {
        const k = near / Math.max(near, Math.hypot(p.x, p.z - 20)),
          t = c.currentTime;
        g.gain.setTargetAtTime(level * k ** 1.4, t, 0.3);
        f.frequency.setTargetAtTime(500 + 6000 * k * k, t, 0.3);
        pan?.pan.setTargetAtTime(clamp(p.x / 45, -0.8, 0.8), t, 0.3);
      },
      stop: () => {
        g.gain.setTargetAtTime(0, c.currentTime, 0.5);
        s.stop(c.currentTime + 3);
        this.nodes = this.nodes.filter((n) => n !== s);
      },
    };
  }

  // ---------- Ort ----------
  /**
   * Richtet alles für einen Ort ein. `a`: seine Lichtstimmung mit `time`, `wind` und `rain`.
   * Zwischen den Klängen bekommt der Browser Zeit für Bilder, deshalb dauert es einen Moment.
   */
  async enter(spec, a) {
    this.leave();
    const mine = this.visit;
    this.racket = spec.racket ?? {};
    if (!this.ctx) return;
    this.room(spec.space);
    this.calls = (spec.calls ?? []).filter((o) => fits(o.when, a.time));
    this.waiting = this.calls.map((o) => between(o.first ?? [1, o.every[1]]));
    const beds = Object.entries({ ...(a.rain && !a.changing ? { rain: a.rain } : {}), ...spec.beds })
      .map(([name, o]) => ({ name, ...(typeof o === 'number' ? { level: o } : o) }))
      .filter((o) => fits(o.when, a.time));
    this.breeze((spec.wind ?? 0) * (0.5 + a.wind), spec.tone);
    if (a.changing?.some((p) => p.rain)) beds.push({ name: 'rain', level: 0, shower: true });
    for (const o of beds) {
      const b = this.buffer(o.name, () => bed(o.name));
      await new Promise((r) => setTimeout(r));
      if (mine !== this.visit) return;
      const g = this.lay(b, o);
      if (o.shower) this.shower = g;
    }
    for (const o of this.calls)
      for (let v = 0; v < VARIANTS; v++) {
        this.buffer(`${o.name}/${v}`, () => call(o.name, v));
        await new Promise((r) => setTimeout(r));
        if (mine !== this.visit) return;
      }
    for (const name of spec.ready ?? []) {
      for (let v = 0; v < (BEDS[name] ? 1 : VARIANTS); v++) {
        if (BEDS[name]) this.buffer(name, () => bed(name));
        else this.buffer(`${name}/${v}`, () => call(name, v));
        await new Promise((r) => setTimeout(r));
        if (mine !== this.visit) return;
      }
    }
  }
  leave() {
    this.visit++;
    this.wind = this.shower = null;
    this.drizzle = 0;
    this.waiting = [];
    for (const n of this.nodes) n.stop();
    this.nodes = [];
    this.music.clear();
  }

  /** Einmal je Bild: lässt fällige Rufe los. Steht das Spiel still, schweigen auch sie. */
  update(dt) {
    for (let i = 0; i < this.waiting.length; i++) {
      if ((this.waiting[i] -= dt) > 0) continue;
      this.waiting[i] = between(this.calls[i].every);
      this.call(this.calls[i].name, this.calls[i]);
    }
  }

  /** Dauergeräusch in Schleife, `dull`: nur Töne unterhalb dieser Frequenz, wie durch eine Wand. */
  lay(buffer, { level = 1, dull }) {
    const c = this.ctx,
      s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = buffer;
    s.loop = true;
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.linearRampToValueAtTime(level, c.currentTime + 0.8);
    let end = s;
    if (dull) {
      end = c.createBiquadFilter();
      end.type = 'lowpass';
      end.frequency.value = dull;
      s.connect(end);
    }
    end.connect(g).connect(this.out);
    s.start(0, Math.random() * buffer.duration);
    this.nodes.push(s);
    return g;
  }

  /** Wetter, das im Spiel wechselt (`atmosphere.air`): Regen und Böen werden lauter und leiser. */
  weather({ rain, gust }) {
    if (!this.ctx) return;
    if (this.shower && Math.abs(rain - this.drizzle) > 0.02)
      this.shower.gain.setTargetAtTime((this.drizzle = rain) * 0.42, this.ctx.currentTime, 0.4);
    this.gale(gust * 0.32);
  }

  /** Wind: Rauschen, das langsam an- und abschwillt. */
  breeze(level, tone = 300) {
    const c = this.ctx,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      o = c.createOscillator(),
      og = c.createGain(),
      vol = (level * 0.28 * 17.3) / Math.sqrt(tone);
    s.buffer = this.noise;
    s.loop = true;
    f.type = 'lowpass';
    f.frequency.value = tone;
    g.gain.value = vol;
    o.frequency.value = 0.09;
    og.gain.value = vol * 0.6;
    o.connect(og).connect(g.gain);
    s.connect(f).connect(g).connect(this.out);
    s.start();
    o.start();
    this.nodes.push(s, o);
    this.wind = { g, f, vol, tone };
  }
  /** Windgeräusch im Spiel nachführen, 0 = Flaute, 1 = Sturm. */
  gale(k) {
    const w = this.wind;
    if (!w) return;
    const t = this.ctx.currentTime;
    w.g.gain.setTargetAtTime(w.vol + k * 0.4, t, 0.2);
    w.f.frequency.setTargetAtTime(w.tone * 0.87 + k * 700, t, 0.2);
  }
}
