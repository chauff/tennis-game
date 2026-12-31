/** Kleiner als so soll das Bild erst werden, wenn seltenere Schatten und Spiegelungen nicht reichen. */
const SHARP = 0.62;

/**
 * Hält das Spiel flüssig: beobachtet die Bilddauer und gibt `scale` (Auflösung, 1 = voll) und `relief` (0..2, seltenere Spiegelungen und Schatten) vor.
 * Vor dem Start misst `settle`, was passt, im Spiel greift `tick` nur noch ein, wenn es trotzdem stockt.
 * Ohne Browser testbar: `tick(dt)` mit Sekunden füttern, wahr heißt: es hat sich etwas geändert.
 */
export class Pace {
  constructor({ demote = () => false, limit = 1 / 42 } = {}) {
    this.demote = demote;
    this.scale = 1;
    this.relief = 0;
    this.wish = this.limit = limit;
    /** Kleiner als so wird das Bild nie. */
    this.least = 0.5;
    /** So schnell liefert der Browser Bilder, wenn es nichts zu zeichnen gibt (Sekunden). */
    this.native = 1 / 60;
    this.rest = [];
    /** Größer wird das Bild nicht mehr, weil es dann schon einmal gestockt hat. */
    this.top = 1;
    this.reset();
  }

  /** Bilddauer in einem Moment, in dem fast nichts zu zeichnen ist. */
  idle(dt) {
    if (dt > 0.1) this.rest = [];
    else if (this.rest.push(dt) >= 30) {
      this.native = this.rest.sort((a, b) => a - b)[15];
      this.rest = [];
    }
  }

  /** Vor dem Start an einem Ort: `measure()` zeichnet mit den jetzigen Werten und sagt, wie viele Sekunden ein Bild dauert. */
  settle(measure) {
    Object.assign(this, { scale: 1, relief: 0, top: 1 });
    // Liefert der Browser nur 30 Bilder, zum Beispiel im Stromsparmodus, bringt ein kleineres Bild nichts
    this.limit = Math.max(this.wish, this.native * 1.15);
    const goal = this.limit * 0.8;
    for (let i = 0; i < 6; i++) {
      this.scale = 1;
      const full = measure();
      if (full <= goal) break;
      if (full > 0.25) {
        Object.assign(this, { scale: this.least, relief: 2 });
        break;
      }
      // Aus zwei Größen folgt, welcher Teil der Arbeit mit der Bildgröße wächst
      this.scale = 0.7;
      const part = Math.max(1e-6, (full - measure()) / (1 - 0.7 ** 2)),
        fits = Math.sqrt(Math.max(0, goal - full + part) / part);
      this.scale = Math.min(1, Math.max(this.least, fits));
      if (fits >= SHARP) break;
      if (this.relief < 2) this.relief++;
      else if (!this.demote()) break;
    }
    this.reset();
  }

  /**
   * Schauszene statt Spiel: Schärfe geht vor Tempo. Das Bild beginnt in voller Auflösung, zuerst werden Schatten und Spiegelungen seltener,
   * und 26 Bilder in der Sekunde genügen. Danach gilt wieder, was im Spiel gegolten hat.
   */
  show(on) {
    if (on === !!this.kept) return;
    if (on) {
      const { scale, limit, relief } = this;
      this.kept = { scale, limit, relief };
      Object.assign(this, { scale: 1, least: 0.8, limit: 1 / 26 });
      if (scale < 1) this.relief = 2;
    } else {
      Object.assign(this, this.kept, { least: 0.5 });
      this.kept = null;
    }
    this.reset();
  }
  /** Nach einem Ortswechsel oder einer Pause: die ersten Bilder zählen nicht. */
  reset() {
    this.skip = 6;
    this.times = [];
    this.sum = this.crawl = this.good = 0;
    this.before = this.raised = null;
    this.hang = 0;
  }

  tick(dt) {
    if (this.skip > 0) {
      this.skip--;
      return false;
    }
    if (dt > 3) {
      // Einmal: Das Fenster war verdeckt oder der Rechner hat geschlafen. Zweimal hintereinander: Die Grafikkarte hängt.
      this.hang++;
      if (this.hang < 2) return false;
      this.relief = 2;
      this.lower(0.5);
      return true;
    }
    this.hang = 0;
    // Notbremse: ein paar extrem langsame Bilder reichen, sonst fühlt es sich eingefroren an
    this.crawl = dt > 0.12 ? this.crawl + 1 : 0;
    if (this.crawl >= 3) {
      this.lower(0.55);
      if (this.relief < 2) this.relief++;
      return true;
    }
    this.sum += dt;
    this.times.push(dt);
    if (this.sum < 0.9 || this.times.length < 5) return false;
    // Ein, zwei einzelne Hänger sagen nichts darüber, wie schwer das Bild zu zeichnen ist
    const list = this.times.sort((a, b) => a - b).slice(0, this.times.length > 20 ? -2 : undefined),
      mean = list.reduce((a, b) => a + b) / list.length;
    this.times = [];
    this.sum = 0;
    if (mean > this.limit) {
      this.good = 0;
      // Ein viel kleineres Bild hat nichts gebracht: Dann bremst nicht die Grafik, sondern der Browser. Eine einzige Stufe beweist das noch nicht,
      // denn ein Bild, das 20 statt 30 Millisekunden braucht, erscheint auf einem Schirm mit 60 Hertz trotzdem erst nach 33
      const first = (this.before ??= { mean, scale: this.scale });
      if (mean > 0.028 && mean < 0.036 && mean > first.mean * 0.93 && this.scale <= first.scale * SHARP) {
        this.limit = 1 / 26;
        this.scale = first.scale;
        this.before = null;
        return true;
      }
      if (this.raised) this.top = this.raised;
      this.raised = null;
      this.lower(Math.max(0.7, Math.sqrt(this.limit / mean) * 0.96));
      return true;
    }
    this.before = null;
    const easy = Math.max(this.limit * 0.78, Math.max(this.native, 1 / 60) * 1.06);
    this.good = mean < easy ? this.good + 1 : 0;
    if (this.good >= 8 && this.scale < this.top) {
      this.raised = this.scale;
      this.scale = Math.min(this.top, this.scale * 1.12);
      this.good = -8;
      return true;
    }
    return false;
  }
  lower(f) {
    this.crawl = 0;
    this.skip = 3;
    this.times = [];
    this.sum = 0;
    if (this.kept && this.relief < 2) this.relief++;
    else if (this.scale > this.least) this.scale = Math.max(this.least, this.scale * f);
    else if (this.relief < 2) this.relief++;
    else if (!this.kept && this.demote()) this.scale = 0.75;
  }
}
