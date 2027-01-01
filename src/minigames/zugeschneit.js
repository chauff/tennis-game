import { lerp } from '../core/noise.js';
import { COURT } from '../world/court.js';
import { COLORS, LETTERING } from '../map/paint.js';
import { courtShot } from '../tennis/aim.js';
import { createPopups } from '../assets/bullseye.js';
import { createBursts } from '../assets/burst.js';
import { createCrosshair } from '../assets/crosshair.js';
import { createFlowerPatch } from '../assets/alpine/flower-patch.js';
import { Coverage, createSplashes, splashShape } from '../assets/splash.js';
import { Drill } from './drill.js';

const DEPTH = 6.6,
  /** Womit der Rasen zugedeckt wird: `what` im Ziel, `done` am Ende, `make`: die Kleckse, dazu ihr Klang. */
  COVERS = {
    schnee: {
      what: 'mit Schnee zu',
      done: 'zugeschneit',
      won: 'Zugeschneit!',
      sound: 'snow',
      make: (_, field) => createSplashes(field),
      burst: {},
    },
    blumen: {
      what: 'mit Blumen zu',
      done: 'voller Blumen',
      won: 'Alles blüht!',
      sound: 'bloom',
      // Dieselben Blumen wie auf der Wiese ringsum
      make: ({ shared, place }, field) => createFlowerPatch(shared, field, place.flora),
      burst: { color: '#ffd9e8', glow: '#7a5a3a' },
    },
  };

/** Zugeschneit: Jeder Ball im gegnerischen Feld hinterlässt einen Klecks Schnee, im Sommer Blumen (`cover: 'blumen'`). Wer Lücken trifft, deckt mehr Rasen zu. */
export default class Zugeschneit extends Drill {
  static title = 'Zugeschneit';
  static goal = (o) => `Deck ${o.goal} % des Rasens in ${o.seconds} Sekunden ${COVERS[o.cover ?? 'schnee'].what}.`;
  // Die Maschine steht hinter der Grundlinie, damit das ganze Feld frei bleibt
  static machineAt = [0, -13.4];

  build() {
    this.look = COVERS[this.options.cover ?? 'schnee'];
    this.world.place.keepClear?.();
    const { stage } = this.world,
      field = { x: [-COURT.halfWidth, COURT.halfWidth], z: [-COURT.halfLength, 0] };
    this.cover = new Coverage(field);
    this.splashes = this.look.make(this.world, field);
    // Bienen und Falter fliegen auch zu den neuen Blumen
    this.world.place.blooming = [];
    this.pops = createPopups(stage, LETTERING);
    this.bursts = createBursts(stage, this.look.burst);
    this.power = 1;
    // Fadenkreuz flach auf dem Rasen, rot, sobald der Ball danebenginge
    this.marks = [COLORS.yellow, '#ff4a2e'].map((color) => {
      const c = createCrosshair(color);
      c.rotation.x = -Math.PI / 2;
      c.scale.setScalar(1.25);
      stage.add(c);
      return c;
    });
    stage.add(this.splashes.object);
  }

  get percent() {
    return Math.floor(this.cover.share * 100);
  }
  show() {
    this.ui.points({
      time: this.time,
      total: this.options.seconds,
      done: this.percent,
      goal: `${this.options.goal} %`,
      label: `${this.percent} von ${this.options.goal} Prozent ${this.look.done}`,
    });
  }
  summary() {
    return this.won
      ? `${this.percent} % vom Feld sind ${this.look.done}`
      : `${this.percent} % sind ${this.look.done}, ${this.options.goal} % brauchst du`;
  }
  /** Es wird immer bis zum Schluss gespielt, erst dann zählt der Schnee. */
  finish() {
    const won = this.percent >= this.options.goal;
    super.finish(won, won ? this.look.won : undefined);
  }

  shot(type, quality) {
    this.power = quality;
    return { ...courtShot(this.aim, { depth: DEPTH }), sigma: 0.5 };
  }
  tag() {
    return { size: lerp(...this.options.size, this.power) };
  }

  landed(f, hit) {
    const b = f.ball;
    if (f.down || b.netted) return;
    f.down = true;
    const { x, z } = hit;
    this.sound.play(this.look.sound, 0.9);
    this.bursts.at(b.pos, 1.1);
    if (Math.abs(x) > COURT.halfWidth + 0.05 || z < -COURT.halfLength - 0.05 || z > 0) {
      this.pops.add('Aus', '#ffffff', x, 1, z, 1.3);
      return;
    }
    const shape = splashShape(x, z, f.size, Math.floor(Math.random() * 1e6)),
      gain = Math.round(this.cover.add(shape) * 100);
    this.splashes.add(shape);
    this.world.place.blooming.push([x, z, f.size]);
    this.pops.add(
      gain ? `+${gain} %` : 'Doppelt',
      gain > 3 ? COLORS.yellow : '#ffffff',
      x,
      1.1,
      z,
      gain > 3 ? 1.6 : 1.2,
    );
    this.show();
    if (this.cover.share > 0.995) this.finish();
  }

  play(dt) {
    const { to, wrong } = courtShot(this.sight, { depth: DEPTH });
    this.marks.forEach((m, i) => {
      m.position.set(to.x, 0.03, to.z);
      m.visible = !this.finished && !!wrong === !!i;
    });
    this.splashes.update?.(dt);
    this.pops.update(dt);
    this.bursts.update(dt);
  }
}
