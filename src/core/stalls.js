/** Ab so vielen Sekunden fällt ein stehendes Bild auf. */
const LONG = 0.12;

const NAMES = {
  left: 'Pfeil links',
  right: 'Pfeil rechts',
  up: 'Pfeil hoch',
  down: 'Pfeil runter',
  drive: 'Schlag',
  lob: 'Lob',
  drop: 'Stopp',
  slice: 'Slice',
};
const sec = (s) => `${s.toFixed(2).replace('.', ',')} s`;

/**
 * Führt Buch, wann das Bild beim Spielen stand, und ob das Spiel selbst gebremst hat oder der Browser drumherum.
 * `frame` einmal je Bild, `key` bei jedem Tastendruck, beide mit der Uhrzeit in Sekunden.
 */
export class Stalls {
  constructor() {
    this.clear();
  }
  clear() {
    Object.assign(this, { frames: 0, time: 0, longest: 0, list: [], last: null, errors: 0, why: '' });
  }
  key(name, now) {
    this.last = { name, now };
  }
  /** Ein Bild ist an einem Programmfehler gescheitert. */
  error(e) {
    this.errors++;
    this.why ||= String(e?.message ?? e).replace(/[<>&]/g, ' ');
  }
  /** `seconds` seit dem letzten Bild, `work`: so viel davon hat das Spiel gerechnet und gezeichnet. */
  frame(seconds, work, now) {
    this.frames++;
    this.time += seconds;
    this.longest = Math.max(this.longest, seconds);
    if (seconds < LONG) return;
    const { last } = this,
      // Taste kurz vor oder während der Pause
      after = last && last.now > now - seconds - 0.4 ? last.name : null;
    this.list.push({ seconds, work: Math.min(work, seconds), after });
  }
  /** Zwei kurze Sätze, oder nichts, wenn noch kaum gespielt wurde. */
  get text() {
    if (this.errors) return `Fehler im Spiel, ${this.errors} Bilder betroffen: ${this.why.slice(0, 120)}`;
    if (this.time < 5) return '';
    const n = this.list.length,
      rate = `Zuletzt ${Math.round(this.frames / this.time)} Bilder pro Sekunde, `;
    if (!n) return `${rate}ohne Aussetzer.`;
    const worst = this.list.reduce((a, b) => (b.seconds > a.seconds ? b : a)),
      keys = this.list.filter((s) => s.after).length;
    return `${rate}${n} Aussetzer, davon ${keys} nach einer Taste. Der längste: ${sec(worst.seconds)}${worst.after ? ` nach ${NAMES[worst.after] ?? worst.after}` : ''}, das Spiel selbst brauchte davon ${sec(worst.work)}.`;
  }
}
