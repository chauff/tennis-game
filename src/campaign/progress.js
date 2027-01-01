import { validLevel } from './difficulty.js';
import { ROUNDS } from './rounds.js';

const KEY = 'tennis-rundreise',
  EMPTY = () => ({ v: 1, places: {}, second: false, all: false, played: 0 }),
  /** So oft wird die Spielzeit gesichert, in Sekunden. */
  KEEP = 10;
/** Unter diesem Namen steht ein Sieg im Spielstand: `match`, `game`, in Runde 2 `match2`, `game2`. */
const key = (what, round) => (round === 2 ? `${what}2` : what);

/**
 * Spielstand und Freischaltregeln. Jeder Ort hat vier Aufgaben: Match und Minispiel, beides in zwei Runden.
 * 1. Match gewonnen → Minispiel derselben Runde offen. 2. Minispiel der ersten Runde geschafft → nächster Ort offen.
 * 3. Alle gebauten Orte in Runde 1 geschafft → Runde 2 überall offen. 4. Runde 2 überall geschafft → Tageszeit und Wetter frei wählbar.
 * Eine Station mit `final` gehört nicht zur Rundreise: Sie hat nur eine Runde und öffnet sich ganz am Ende mit Regel 4.
 * Was einmal offen ist, bleibt offen und beliebig oft spielbar, auch wenn später neue Orte dazukommen.
 */
export class Progress {
  constructor(route, storage, today = () => new Date()) {
    this.route = route;
    this.storage = storage;
    this.unsaved = 0;
    this.data = EMPTY();
    try {
      const d = JSON.parse(storage?.getItem(KEY));
      if (d?.v === 1 && d.places) {
        this.data = { ...EMPTY(), ...d };
        // Ältere Spielstände haben keine Spielzeit. Sie wird ab heute gezählt, und das steht dann auch dabei
        if (d.played === undefined && Object.keys(d.places).length) this.data.since = today().toISOString();
      }
    } catch {
      /* ohne Speicher spielbar */
    }
    // Ältere Spielstände kennen nur eine Runde und merkten sich deren Ende als `bonus`
    if (this.data.bonus) this.data.second = true;
  }
  get difficulty() {
    return validLevel(this.data.difficulty);
  }
  set difficulty(value) {
    this.data.difficulty = validLevel(value);
    this.save();
  }
  // Siege öffnen den Weg für alle Stufen. Die bisherigen Zeiten gehören zu Leicht.
  recordKey(round) {
    const suffix = this.difficulty === 'leicht' ? '' : '-' + this.difficulty;
    return key('best', round) + suffix;
  }
  /** Werkstatt: Zum Ausprobieren ist alles offen. Siege zählen trotzdem. */
  get workshop() {
    return !!this.data.workshop;
  }
  set workshop(on) {
    this.data.workshop = on;
    this.save();
  }
  save() {
    this.unsaved = 0;
    try {
      this.storage?.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* ohne Speicher spielbar */
    }
  }
  /** Zählt gespielte Sekunden dazu. Aufgerufen wird das in jedem Bild, gesichert nur ab und zu und beim Verlassen. */
  play(seconds) {
    this.data.played += seconds;
    if ((this.unsaved += seconds) >= KEEP) this.save();
  }
  /** Laufende Nummer der Siegesfeier, damit jeder Sieg eine andere Überraschung zeigt. */
  cheer() {
    const n = this.data.cheers ?? 0;
    this.data.cheers = n + 1;
    this.save();
    return n;
  }
  get played() {
    return this.data.played;
  }
  /** Tag, ab dem die Spielzeit zählt, falls der Spielstand älter ist als die Uhr. */
  get since() {
    return this.data.since ? new Date(this.data.since) : null;
  }
  place(i) {
    const id = this.route[i].location?.id;
    return (id && this.data.places[id]) || {};
  }
  has(i, what, round = 1) {
    return !!this.place(i)[key(what, round)];
  }
  hasGame(i) {
    return !!this.route[i].location?.minigame;
  }
  rounds(i) {
    return this.route[i].final ? [1] : ROUNDS;
  }
  /** Die Aufgaben eines Orts in Spielreihenfolge: `[{ what, round, done }]`. Ein Ort ohne Minispiel hat nur die Matches. */
  tasks(i) {
    return this.rounds(i).flatMap((round) =>
      ['match', ...(this.hasGame(i) ? ['game'] : [])].map((what) => ({ what, round, done: this.has(i, what, round) })),
    );
  }
  isDone(i, round = 1) {
    return !!this.route[i].location && this.tasks(i).every((t) => t.round !== round || t.done);
  }
  /** Haben alle gebauten Orte der Rundreise diese Runde geschafft? */
  everywhere(round) {
    return this.route.every((s, i) => s.final || !s.location || this.isDone(i, round));
  }
  /** Auf der Karte aufgedeckt? */
  isOpen(i) {
    if (this.route[i].final) return this.data.all;
    return i === 0 || this.isDone(i - 1) || Object.keys(this.place(i)).length > 0;
  }
  canPlay(i, round = 1) {
    if (!this.route[i].location || !this.rounds(i).includes(round)) return false;
    return this.workshop || (this.isOpen(i) && (round === 1 || (this.data.second && this.isDone(i))));
  }
  canPlayGame(i, round = 1) {
    return this.canPlay(i, round) && this.hasGame(i) && (this.workshop || this.has(i, 'match', round));
  }
  get bonus() {
    return this.workshop || this.data.all;
  }

  /** Trägt einen Sieg ein. Gibt zurück, was dadurch neu offen ist: 'minispiel', 'ort', 'runde2', 'bonus'. */
  win(i, what, round = 1) {
    const id = this.route[i].location.id,
      next = i + 1 < this.route.length && !this.route[i + 1].final,
      before = { won: this.has(i, what, round), next: next && this.isOpen(i + 1), ...this.data };
    this.data.places[id] = { ...this.place(i), [key(what, round)]: true };
    this.data.second ||= this.everywhere(1);
    this.data.all ||= this.everywhere(1) && this.everywhere(2);
    this.save();
    const news = [];
    if (!before.won && what === 'match' && this.hasGame(i)) news.push('minispiel');
    if (next && !before.next && this.isOpen(i + 1)) news.push('ort');
    if (!before.second && this.data.second) news.push('runde2');
    if (!before.all && this.data.all) news.push('bonus');
    return news;
  }
  /** Merkt sich die schnellste Zeit im Minispiel eines Orts. Liefert { best, fresh }: beste Zeit und ob sie gerade verbessert wurde. */
  time(i, seconds, round = 1) {
    const id = this.route[i].location.id,
      old = this.best(i, round),
      fresh = !(old <= seconds);
    if (fresh) this.data.places[id] = { ...this.place(i), [this.recordKey(round)]: seconds };
    this.save();
    return { best: fresh ? seconds : old, fresh, first: old == null };
  }
  best(i, round = 1) {
    return this.place(i)[this.recordKey(round)];
  }
  reset() {
    this.data = { ...EMPTY(), workshop: this.workshop, difficulty: this.difficulty };
    this.save();
  }
}
