/** Regeln des Memorys ohne Darstellung: Paare mischen, aufdecken, vergleichen. */

export const shuffle = (list, random = Math.random) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

export class MemoryBoard {
  /** `pairs`: Zahl der Paare. `symbols[i]` ist das Zeichen der Platte `i`. */
  constructor(pairs, random = Math.random) {
    this.symbols = shuffle(
      Array.from({ length: pairs * 2 }, (_, i) => i >> 1),
      random,
    );
    this.gone = this.symbols.map(() => false);
    /** Offene Platten, höchstens zwei. */
    this.open = [];
    this.tries = 0;
  }
  get found() {
    return this.gone.filter(Boolean).length / 2;
  }
  get cleared() {
    return this.gone.every(Boolean);
  }
  /** Liegen zwei verschiedene offen, die gleich wieder zugedeckt werden? */
  get wrong() {
    return this.open.length === 2;
  }

  /**
   * Treffer auf Platte `i`. Ergebnis: 'open' erste Platte, 'pair' passt, 'miss' passt nicht, 'same' liegt schon offen, 'gone' ist schon weg.
   * Liegen noch zwei falsche offen, werden sie vorher zugedeckt; `closed` nennt sie.
   */
  hit(i) {
    if (this.gone[i]) return { result: 'gone', closed: [] };
    const closed = this.wrong ? this.close() : [];
    if (this.open.includes(i)) return { result: 'same', closed };
    this.open.push(i);
    if (this.open.length === 1) return { result: 'open', closed };
    this.tries++;
    const [a, b] = this.open;
    if (this.symbols[a] !== this.symbols[b]) return { result: 'miss', closed };
    this.gone[a] = this.gone[b] = true;
    this.open = [];
    return { result: 'pair', closed, pair: [a, b] };
  }
  /** Deckt alle offenen Platten zu und nennt sie. */
  close() {
    return this.open.splice(0);
  }
}
