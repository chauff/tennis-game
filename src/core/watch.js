/**
 * Merkt sich, ob ein Ort beim letzten Mal stehengeblieben ist. Solange gespielt wird, liegt ein Zettel im Speicher des Browsers.
 * Bleibt er liegen, weil das Fenster hing und geschlossen werden musste, startet der Ort beim nächsten Mal mit weniger Details.
 */
const KEY = 'tennis-rundreise-waechter',
  STEPS = {
    bau: 'beim Aufbau',
    grafik: 'beim Vorbereiten der Grafik',
    spiel: 'im Spiel',
    serve: 'vor dem Aufschlag',
    toss: 'beim Aufschlag',
    rally: 'im Ballwechsel',
    point: 'nach einem Punkt',
  };

export class Watch {
  constructor(storage, now = () => Date.now()) {
    this.storage = storage;
    this.now = now;
    this.note = null;
    this.frozen = {};
    try {
      const d = JSON.parse(storage?.getItem(KEY)) ?? {};
      this.frozen = d.frozen ?? {};
      if (d.note) this.frozen[d.note.place] = d.note.step;
    } catch {
      /* ohne Speicher gibt es kein Gedächtnis */
    }
    this.save();
  }
  save() {
    try {
      this.storage?.setItem(KEY, JSON.stringify({ frozen: this.frozen, note: this.note }));
    } catch {
      /* siehe oben */
    }
  }
  /** Ein Ort wird betreten oder erreicht den nächsten Schritt, siehe `STEPS`. */
  enter(place, step) {
    if (this.note?.place === place && this.note.step === step) return;
    this.note = { place, step };
    this.beat();
    this.save();
  }
  /** Lebenszeichen, einmal pro Bild. `phase` ist der Abschnitt des Matches, damit man später weiß, wo es hing. */
  beat(phase) {
    this.last = this.now();
    if (phase in STEPS && this.note) this.enter(this.note.place, phase);
  }
  /** Der Ort wurde normal verlassen. Kam gerade noch ein Lebenszeichen, war alles in Ordnung. */
  leave() {
    if (!this.note) return;
    this.away = null;
    const { place, step } = this.note;
    if (this.now() - this.last > 4000 && step !== 'bau' && step !== 'grafik') this.frozen[place] = step;
    this.note = null;
    this.save();
  }
  /** Das Fenster ist verdeckt oder wieder da. Verdeckt laufen keine Bilder, das ist kein Hänger. */
  hide(hidden) {
    if (hidden) {
      const note = this.note;
      this.leave();
      this.away = note;
    } else if (this.away) this.enter(this.away.place, this.away.step);
  }
  /** Wo der Ort zuletzt hängen blieb, in Worten, sonst `null`. */
  where(place) {
    return STEPS[this.frozen[place]] ?? null;
  }
  forget(place) {
    delete this.frozen[place];
    this.save();
  }
}
