import { COURT } from '../world/court.js';
import { lerp } from '../core/noise.js';
import { COLORS, LETTERING } from '../map/paint.js';
import { courtShot } from '../tennis/aim.js';
import { createPopups } from '../assets/bullseye.js';
import { createBursts } from '../assets/burst.js';
import { createCrosshair } from '../assets/crosshair.js';
import { createColorTiles } from '../assets/color-tiles.js';
import { Drill } from './drill.js';

/** Hierhin fliegt der Ball, wenn man nach dem Schlag nichts hält (Meter hinter dem Netz). */
const DEPTH = 6.6;
/** Felder: Kantenlänge in Metern und Punkte. Je kleiner, desto mehr. */
const SIZES = [
    { size: 4, points: 1 },
    { size: 3.1, points: 2 },
    { size: 2.3, points: 3 },
    { size: 1.6, points: 5 },
  ],
  /** Reihenfolge der Größen: Aus diesem Beutel wird gezogen, bis er leer ist. */
  BAG = [0, 1, 1, 1, 2, 2, 2, 3],
  TINTS = ['#ff3d6e', '#ffc233', '#8a4dff', '#ff7a1a', '#2f6bff', '#e83ad0'],
  /** Ein Ball auf der Kante zählt noch. */
  EDGE = 0.32;

/** Farbfelder: Auf dem Glas leuchtet immer ein Feld in einer Farbe auf. Wer es trifft, solange es leuchtet, bekommt Punkte. */
export default class Farbfelder extends Drill {
  static title = 'Farbfelder';
  static goal = (o) => `Triff die leuchtenden Felder: ${o.goal} Punkte in ${o.seconds} Sekunden.`;
  // hinter der Grundlinie, damit das ganze Feld frei bleibt
  static machineAt = [0, -13.4];

  build() {
    const { stage, place } = this.world;
    place.keepClear?.();
    this.points = 0;
    this.bag = [];
    this.tiles = createColorTiles({ font: LETTERING, count: 2 });
    this.pops = createPopups(stage, LETTERING);
    this.bursts = createBursts(stage, { color: '#dff6ff', glow: '#3fa8c8' });
    // Fadenkreuz flach auf dem Glas, rot, sobald der Ball danebenginge
    this.marks = ['#ffffff', '#ff2a1a'].map((color) => {
      const c = createCrosshair(color);
      c.rotation.x = -Math.PI / 2;
      c.scale.set(1.25, 1.9, 1.25);
      stage.add(c);
      return c;
    });
    stage.add(this.tiles.object);
    // Zum Üben ein großes Feld genau dort, wo der Ball ohne Zielen landet
    this.tile = this.tiles.show({ x: 0, z: -DEPTH, ...SIZES[0], color: TINTS[0], life: Infinity });
  }

  show() {
    this.ui.points({ time: this.time, total: this.options.seconds, done: this.points, goal: this.options.goal });
  }
  summary() {
    return this.points >= this.options.goal
      ? `${this.points} Punkte, ${this.time.toFixed(1).replace('.', ',')} Sekunden vor Schluss`
      : `${this.points} von ${this.options.goal} Punkten`;
  }

  /** Das nächste Feld: andere Farbe, andere Ecke, Größe aus dem Beutel. */
  next() {
    if (!this.bag.length) this.bag = BAG.map((i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map((e) => e[1]); // prettier-ignore
    const kind = SIZES[this.bag.pop()],
      h = kind.size / 2,
      last = this.tile,
      { life, seconds } = this.options,
      spot = () => ({
        x: lerp(-1, 1, Math.random()) * (COURT.halfWidth - h - 0.1),
        z: -lerp(3.2 + h, 10.6 - h, Math.random()),
      });
    let to = spot();
    for (let i = 0; i < 30 && Math.hypot(to.x - last.x, to.z - last.z) < 2.6; i++) to = spot();
    const colors = TINTS.filter((c) => c !== last.color);
    this.tile = this.tiles.show({
      ...to,
      ...kind,
      color: colors[Math.floor(Math.random() * colors.length)],
      // Gegen Ende erlöschen die Felder etwas schneller
      life: lerp(life[1], life[0], this.time / seconds),
    });
    this.sound.play('glow', 0.5);
  }

  shot(type) {
    return { ...courtShot(this.aim, { type, depth: DEPTH }), sigma: 0.3 };
  }
  tag() {
    return { tile: this.tile };
  }
  /** Schon geschlagene Bälle gelten für das Feld, das beim Schlag geleuchtet hat, wenn es noch da ist. */
  landed(f, hit) {
    const b = f.ball,
      t = this.tile;
    if (f.down || b.netted || this.finished) return;
    f.down = true;
    const { x, z } = hit,
      h = t.size / 2 + EDGE;
    if (t === f.tile && t.left > 0 && Math.abs(x - t.x) < h && Math.abs(z - t.z) < h) return this.score(t);
    this.bursts.at(b.pos, 0.35);
  }
  score(t) {
    this.points += t.points;
    this.tiles.hit(t);
    this.sound.play('point');
    this.pops.add(`+${t.points}`, t.points > 2 ? COLORS.yellow : '#ffffff', t.x, 1.4, t.z, 1.5 + t.points * 0.12);
    this.show();
    if (this.points >= this.options.goal) this.finish(true, 'Volltreffer!');
    else this.wait = 0.2;
  }

  play(dt) {
    const { to, wrong } = courtShot(this.sight, { depth: DEPTH }),
      t = this.tile;
    if (!this.finished && this.started) {
      if (this.wait > 0) {
        if ((this.wait -= dt) <= 0) this.next();
      } else if (t.left <= 0) this.wait = 0.2;
    }
    this.marks.forEach((m, i) => {
      m.position.set(to.x, 0.05, to.z);
      m.visible = !this.finished && !!wrong === !!i;
    });
    this.tiles.update(dt);
    this.pops.update(dt);
    this.bursts.update(dt);
  }
}
