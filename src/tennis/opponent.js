import { clamp, lerp } from '../core/noise.js';
import { COURT } from '../world/court.js';

/**
 * Der Gegner: reagiert auf den Schlag des Spielers, läuft zum Ball und meldet, wann er schlagen kann. Was er dann schlägt, entscheidet
 * das Spiel. `leaveOut`: Bälle, die klar ins Aus gehen, lässt er fallen.
 */
export class Opponent {
  constructor(rally, { react = [0.12, 0.28], leaveOut = true, reach = 1.35 } = {}) {
    Object.assign(this, { rally, leaveOut, reach, range: react });
    this.wait = 9;
    this.goal = null;
  }

  /** Der Spieler hat gerade geschlagen. */
  start() {
    this.wait = lerp(...this.range, Math.random());
    this.goal = null;
  }

  /** Läuft zum Ball. Liefert `{ c, stretch, fast }`, wenn jetzt der Moment zum Ausholen ist: Treffpunkt, Streckung und Tempo (0..1). */
  update(dt) {
    const r = this.rally,
      a = r.opponent;
    if (r.hitter !== r.player || !r.ball.live || r.ball.netted) return null;
    this.wait -= dt;
    if (this.wait > 0) return null;
    if (!this.goal) {
      const land = r.path.find((p) => p.bounces === 1),
        out =
          !land ||
          (this.leaveOut &&
            !r.ball.bounces &&
            (Math.abs(land.x) > COURT.halfWidth + 0.35 || Math.abs(land.z) > COURT.halfLength + 0.35));
      this.goal = out ? null : r.intercept(a);
      if (!this.goal) {
        this.wait = 9;
        return null;
      }
      this.goal.at = r.clock + this.goal.p.t;
    }
    a.target = this.goal;
    if (a.plan) return null;
    const c = r.contact(a, this.reach, true, 0.42);
    if (!c || c.approaching || this.goal.at - r.clock > 0.4) return null;
    return { c, stretch: clamp((c.d - 0.85) / 0.5), fast: clamp((r.ball.vel.length() - 14) / 16) };
  }
}
