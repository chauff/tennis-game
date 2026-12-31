const NAMES = ['0', '15', '30', '40'];

/** Wer zuerst so viele Spiele hat, gewinnt das Match, an jedem Ort und ohne Tiebreak oder zwei Spiele Vorsprung. */
export const GAMES_TO_WIN = 3;

/** Tenniszählung für zwei Seiten: 0 = Spieler, 1 = Gegner. */
export class Score {
  constructor(gamesToWin = GAMES_TO_WIN) {
    this.gamesToWin = gamesToWin;
    this.games = [0, 0];
    this.points = [0, 0];
    this.server = 0;
    this.winner = null;
  }

  /** Vergibt einen Punkt und meldet, was dadurch entschieden wurde: 'punkt', 'spiel' oder 'match'. */
  point(side) {
    if (this.winner !== null) return 'match';
    const p = this.points,
      o = 1 - side;
    p[side]++;
    if (p[side] < 4 || p[side] - p[o] < 2) return 'punkt';
    this.games[side]++;
    this.points = [0, 0];
    this.server = 1 - this.server;
    if (this.games[side] < this.gamesToWin) return 'spiel';
    this.winner = side;
    return 'match';
  }

  /** Aufschlag von rechts (Einstand-Seite)? */
  get deuceSide() {
    return (this.points[0] + this.points[1]) % 2 === 0;
  }

  get labels() {
    const [a, b] = this.points;
    if (a >= 3 && b >= 3) return a === b ? ['40', '40'] : a > b ? ['Vorteil', '–'] : ['–', 'Vorteil'];
    return [NAMES[a], NAMES[b]];
  }
  get call() {
    const [a, b] = this.points;
    if (a >= 3 && b >= 3) return a === b ? 'Einstand' : null;
    return null;
  }
}
