import { COURT } from '../world/court.js';
import { COLORS, LETTERING } from '../map/paint.js';
import { courtShot } from '../tennis/aim.js';
import { createPopups } from '../assets/bullseye.js';
import { createIncline } from '../assets/incline.js';
import { createBursts } from '../assets/burst.js';
import { createCrosshair } from '../assets/crosshair.js';
import { MOTIFS, TILE, createTileSet } from '../assets/memory-tiles.js';
import { MemoryBoard } from './memory-board.js';
import { Drill } from './drill.js';

/** Zielen ohne Halten landet auf der mittleren Reihe. */
const DEPTH = 7.95,
  /** Reihen von vorn nach hinten: Abstand vom Netz und Plätze quer. */
  ROWS = [
    [-5.3, [-2.05, 0, 2.05]],
    [-7.95, [-3.08, -1.03, 1.03, 3.08]],
    [-10.6, [-2.05, 0, 2.05]],
  ],
  /** So lange bleiben zwei falsche Platten offen (Sekunden). */
  SHOWN = 1.5;

/** Der Sand steigt im gegnerischen Feld an, damit man alle Platten über das Netz hinweg sieht. */
const RAMP = { from: -3, to: -15.6, angle: 17, half: 4.9 };

/** Memory: zehn verdeckte Platten im gegnerischen Feld. Zwei treffen, gleiche verschwinden, so schnell wie möglich abräumen. */
export default class Memory extends Drill {
  static title = 'Memory';
  static goal = (o) => `Finde alle ${MOTIFS.length} Paare in ${o.seconds} Sekunden.`;
  // Die Maschine steht hinter der Grundlinie oben auf dem Sandhang, damit alle Platten frei liegen
  static machineAt = [0, -13.3];

  build() {
    const { stage, place } = this.world,
      ramp = (this.ramp = createIncline(RAMP)),
      set = createTileSet(),
      spots = ROWS.flatMap(([z, xs]) => xs.map((x) => [x, z]));
    this.rally.windSense = 0.85;
    ramp.solid(place, this.rally);
    place.pile?.(ramp);
    this.spot.y = ramp.height(this.spot.z);
    stage.add(ramp.board);
    this.board = new MemoryBoard(MOTIFS.length);
    this.tiles = spots.map(([x, z], i) => {
      const t = set.make(this.board.symbols[i]);
      t.object.position.set(x, 0, z);
      ramp.board.add(t.object);
      return { ...t, tile: t, x, z };
    });
    this.pops = createPopups(stage, LETTERING);
    this.bursts = createBursts(stage, { color: '#ffe7b0', glow: '#8a6a30' });
    this.marks = [COLORS.yellow, '#ff4a2e'].map((color) => {
      const c = createCrosshair(color);
      c.rotation.x = -Math.PI / 2;
      c.scale.setScalar(0.95);
      ramp.board.add(c);
      return c;
    });
    this.left = 0;
  }

  show() {
    const n = MOTIFS.length;
    this.ui.points({
      time: this.time,
      total: this.options.seconds,
      done: this.board.found,
      goal: n,
      label: `${this.board.found} von ${n} Paaren gefunden`,
    });
  }
  summary() {
    const { found, tries } = this.board;
    return this.won ? `Alle Paare gefunden, mit ${tries} Versuchen` : `${found} von ${MOTIFS.length} Paaren gefunden`;
  }

  shot() {
    const s = courtShot(this.aim, { depth: DEPTH });
    return { ...s, to: this.ramp.aim(s.to), type: 'drive', sigma: 0.42 };
  }
  /** Platte unter dem Punkt (x, z), `edge` lässt etwas Rand gelten. */
  under(x, z, edge = 0) {
    return this.tiles.findIndex(
      (t, i) => !this.board.gone[i] && Math.abs(x - t.x) < TILE.w / 2 + edge && Math.abs(z - t.z) < TILE.l / 2 + edge,
    );
  }

  landed(f) {
    const { ball: b } = f,
      { x, z } = this.ramp.local(b.pos);
    if (f.down || b.netted) return;
    f.down = true;
    const i = this.under(x, z, 0.12);
    if (i < 0 || this.finished) {
      if (Math.abs(x) > COURT.halfWidth + 0.05 || z < -COURT.halfLength - 0.05)
        this.pops.add('Aus', '#ffffff', b.pos.x, b.pos.y + 1, b.pos.z, 1.3);
      return;
    }
    const { result, closed, pair } = this.board.hit(i),
      t = this.tiles[i];
    for (const k of closed) this.tiles[k].tile.flip(false);
    this.sound.play('tile', 0.9);
    t.tile.nudge();
    if (result === 'same') return;
    t.tile.flip(true);
    if (result === 'miss') this.left = SHOWN;
    if (result !== 'pair') return;
    this.sound.play('point');
    const { x: X, y: Y, z: Z } = this.ramp.world(t.x, 1.7, t.z);
    this.pops.add('Paar!', COLORS.yellow, X, Y, Z, 1.7);
    for (const k of pair) {
      this.tiles[k].tile.remove(0.65);
      this.bursts.at(this.ramp.world(this.tiles[k].x, 0.4, this.tiles[k].z), 1);
    }
    this.show();
    if (this.board.cleared) {
      this.record = this.options.seconds - this.time;
      this.finish(true, 'Abgeräumt!');
    }
  }

  play(dt) {
    if (this.board.wrong && (this.left -= dt) <= 0) for (const k of this.board.close()) this.tiles[k].tile.flip(false);
    const { to, wrong } = courtShot(this.sight, { depth: DEPTH }),
      aimed = this.finished || !this.rally.player.plan ? -1 : this.under(to.x, to.z, 0.12);
    this.tiles.forEach(({ tile }, i) => {
      tile.mark.visible = i === aimed;
      tile.update(dt);
    });
    this.marks.forEach((m, i) => {
      m.position.set(to.x, TILE.t + 0.05, to.z);
      m.visible = !this.finished && !!wrong === !!i;
    });
    this.pops.update(dt);
    this.bursts.update(dt);
  }
}
