import { COURT } from '../world/court.js';

/** Wie weit der Ball vom Spieler weg sein darf (Meter) und wie früh man höchstens drücken darf (Sekunden). Gilt für Match und Minispiele. */
export const REACH = 1.5,
  SWING_TIME = 0.85,
  /** In den Minispielen darf man noch früher drücken: So bleibt fast eine Sekunde, um in Ruhe zu zielen. */
  DRILL_TIME = 1.15;
/** Wie schnell das Ziel wandert, solange eine Richtung gehalten wird (Meter pro Sekunde): zur Seite, nach hinten, zum Netz. Schneller mit `pace`. */
export const COURT_AIM = { wide: 7.5, long: 5.6, short: 11.5 };
const CARRY = { share: 0.2, max: 0.15 },
  REACTION = 0.2,
  NET_ZONE = 2.4,
  /** So weit muss der Daumen auf dem Schlagknopf schieben (1 = ganz), um der Laufhand das Zielen abzunehmen, und so lange (Sekunden), dass es kein Verrutschen ist. */
  SURE = 0.6,
  BRIEF = 0.12,
  /** Ging der Schlag ins Leere, bleibt das Ziel noch so lange stehen (Sekunden). Wer gleich noch einmal drückt, zielt von dort weiter. */
  KEEP = 1.2,
  /** Achsen und wohin sie zählen: rechts und zum Netz hin sind positiv. */
  WAYS = [
    ['x', 1],
    ['y', -1],
  ];

/**
 * Wer spät drückt, hat bis zum Treffer kaum Zeit zum Halten, meist nur etwa 0,3 Sekunden. Darum wandert das Ziel umso schneller, je kürzer
 * die Zeit bis zum Treffer ist (`time`, Sekunden): Die ganze Zeit gehalten geht der Ball immer deutlich in die Ecke, bei frühem Drücken ins Aus.
 */
export const pace = (time) => Math.min(2.1, 0.53 + 0.32 / Math.max(time, 0.05));

/**
 * Richtung zum Zielen aus der Stellung des Daumens: Halb geschoben zählt schon ganz, und ein leichtes Verrutschen nach oben oder unten
 * macht den Ball nicht länger oder kürzer. Die Tastatur kommt unverändert heraus.
 */
export function direction(x, y) {
  const l = Math.hypot(x, y);
  if (l < 0.2) return { x: 0, y: 0 };
  const full = Math.min(1, l / 0.5),
    along = (v) => Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v) / l - 0.3) / 0.4) * full;
  return { x: along(x), y: along(y) };
}

/**
 * Zielen durch Halten: `x` und `y` zählen die Sekunden, die eine Richtung nach dem Drücken gehalten wurde (rechts und lang sind positiv).
 * Jedes Zielen beginnt in der Mitte. Was noch vom Laufen gedrückt ist, zählt erst nach einem kurzen Moment (`CARRY`), sonst zielt das Laufen mit.
 * Gezielt wird mit der Laufhand (`hand`) oder dem Daumen auf dem Schlagknopf (`thumb`). Beide verschieben dasselbe Ziel, keiner setzt zurück,
 * was der andere schon gezielt hat. Ein Daumen, der beim Antippen nur verrutscht, zählt nicht.
 */
export class Aim {
  constructor(input) {
    this.input = input;
    this.keep = 0;
    this.reset();
  }
  reset() {
    this.t = this.late = 0;
    this.hand = { x: 0, y: 0 };
    this.thumb = null;
    this.run = direction(this.input.x, this.input.y);
    this.fresh = { x: false, y: false };
  }
  get x() {
    return this.hand.x + (this.thumb?.x ?? 0);
  }
  get y() {
    return this.hand.y + (this.thumb?.y ?? 0);
  }
  /** `time`: ganze Zeit vom Drücken bis zum Treffer. Ohne sie wandert das Ziel mit normalem Tempo (Aufschlag). */
  update(dt, time) {
    this.updateThumb(dt, time);
    this.updateHand(dt, time);
  }
  /**
   * `held` zählt, wie lange der Daumen in einem Zug schiebt. Hat die Laufhand schon gezielt oder drückt sie gerade, könnte er nur verrutscht sein:
   * Dann wartet sein Weg in `due`, bis `BRIEF` vorbei ist, und wird danach zügig nachgeholt.
   */
  updateThumb(dt, time) {
    const { slide, x, y } = this.input,
      thumb = this.thumb;
    if (!slide) {
      if (thumb) thumb.held = thumb.due.x = thumb.due.y = 0;
      return;
    }
    const run = direction(x, y),
      busy = run.x || run.y;
    // Drückt die Laufhand in eine Richtung, muss der Daumen deutlich schieben, um mitzuzielen
    if (busy && !thumb?.held && Math.hypot(slide.x, slide.y) < SURE) return;
    const me = (this.thumb ??= {
        x: 0,
        y: 0,
        held: 0,
        due: { x: 0, y: 0 },
        late: time ? Math.min(this.t, REACTION) : 0,
      }),
      d = direction(slide.x, slide.y),
      k = dt * (time ? pace(time - me.late) : 1),
      sure = me.held >= BRIEF || !(busy || this.hand.x || this.hand.y),
      catchUp = Math.min(1, dt / 0.08);
    me.held += dt;
    for (const [axis, way] of WAYS) {
      const step = d[axis] * way * k,
        late = me.due[axis] * catchUp;
      me[axis] += sure ? step + late : 0;
      me.due[axis] += sure ? -late : step;
    }
  }
  updateHand(dt, time) {
    const d = direction(this.input.x, this.input.y),
      carry = time ? Math.min(CARRY.max, CARRY.share * time) : CARRY.max;
    this.t += dt;
    for (const [axis, way] of WAYS) {
      const go = d[axis],
        ran = this.run[axis];
      if (!this.fresh[axis] && Math.abs(go) > 0.4 && go * ran <= 0) {
        this.fresh[axis] = true;
        // Wer die Richtung erst kurz nach dem Drücken einschlägt, bekommt die Reaktionszeit geschenkt, und das Laufen davor zählt nicht
        this.late ||= Math.min(this.t, REACTION);
        if (this.t < REACTION) this.hand[axis] = 0;
      }
      // Wer mit dem Daumen zielt, läuft mit der anderen Hand nur weiter
      if (this.fresh[axis] || (this.t > carry && !this.thumb?.x && !this.thumb?.y))
        this.hand[axis] += go * way * dt * (time ? pace(time - this.late) : 1);
    }
  }
  /**
   * Jedes Bild aufrufen: zielt, solange `plan` (der geplante Schlag) läuft, danach zurück in die Mitte. `want`: Schon gedrückt, aber
   * noch auf dem Weg zum Ball. Mit dem Daumen auf dem Schlagknopf kann man auch dann schon zielen.
   */
  follow(plan, dt, want) {
    if (plan) {
      this.keep = 0;
      return this.update(dt, plan.total);
    }
    this.keep = want ? KEEP : this.keep - dt;
    const { thumb } = this;
    this.reset();
    if (this.keep <= 0) return;
    this.thumb = thumb;
    this.updateThumb(dt, DRILL_TIME);
  }
}

/**
 * Ziel eines Schlags ins gegnerische Feld. `depth`: Länge ohne Zielen (Meter hinter dem Netz), `timing` ist 'früh' oder 'spät', wenn er danebenging:
 * Dann landet der Ball im Netz, genau wie bei zu kurzem Zielen. `wrong` sagt, ob er danebengeht.
 */
export function courtShot({ x: hx, y: hy }, { type = 'drive', depth = 8.8, timing = null } = {}) {
  const z = depth + hy * (hy > 0 ? COURT_AIM.long : COURT_AIM.short),
    short = z < NET_ZONE,
    to = { x: hx * COURT_AIM.wide * COURT.k, z: -Math.max(z, 1.2) };
  return {
    to,
    speed: 23,
    type: (type === 'drive' || type === 'slice') && z < 5 ? 'drop' : type,
    intoNet: !!timing || short,
    wrong: short || Math.abs(to.x) > COURT.halfWidth || z > COURT.halfLength,
  };
}
