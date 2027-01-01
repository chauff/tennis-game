import { lerp } from '../core/noise.js';
import { COLORS, LETTERING } from '../map/paint.js';
import { courtShot } from '../tennis/aim.js';
import { createPopups } from '../assets/bullseye.js';
import { createBursts } from '../assets/burst.js';
import { CLAM, createClam } from '../assets/clam.js';
import { createCrosshair } from '../assets/crosshair.js';
import { Drill } from './drill.js';

/** Hierhin fliegt der Ball, wenn man nach dem Schlag nichts hält (Meter hinter dem Netz). */
const DEPTH = 6.6,
  /** Muscheln [x, z]. Die erste liegt genau dort, wo der Ball ohne Zielen landet. */
  SPOTS = [
    [0, -DEPTH],
    [-2.75, -4.9],
    [2.75, -4.9],
    [-2.85, -9],
    [2.85, -9],
    [0, -10.3],
  ],
  /** Eine goldene Perle zählt mehr und ist schneller weg. */
  GOLD = { points: 3, every: 4, life: 0.8 };

/** Perlenfang: Riesenmuscheln klappen auf und zeigen ihre leuchtende Perle. Triff sie, bevor die Muschel zuschnappt. */
export default class Perlen extends Drill {
  static title = 'Perlenfang';
  static goal = (o) => `Triff die Perlen: ${o.goal} Punkte in ${o.seconds} Sekunden.`;
  // hinter der Grundlinie, damit alle Muscheln frei liegen
  static machineAt = [0, -13.6];

  build() {
    const { stage, place } = this.world;
    // Hier zählt jede Sekunde, die Fische bleiben am Rand
    place.playing = () => !this.finished;
    this.points = 0;
    this.opened = 0;
    this.clams = SPOTS.map(([x, z]) => {
      const c = createClam({ x, z });
      stage.add(c.object);
      return c;
    });
    this.pops = createPopups(stage, LETTERING);
    this.bursts = createBursts(stage, { color: '#e4fbff', glow: '#5fd8ee' });
    // Fadenkreuz flach auf dem Boden, rot, sobald der Ball danebenginge
    this.marks = ['#ffffff', '#ff2a1a'].map((color) => {
      const c = createCrosshair(color);
      c.rotation.x = -Math.PI / 2;
      c.scale.set(1.25, 1.9, 1.25);
      stage.add(c);
      return c;
    });
    this.clam = this.clams[0];
    this.clam.open({ life: Infinity });
  }

  show() {
    this.ui.points({ time: this.time, total: this.options.seconds, done: this.points, goal: this.options.goal });
  }
  summary() {
    return this.points >= this.options.goal
      ? `${this.points} Punkte, ${this.time.toFixed(1).replace('.', ',')} Sekunden vor Schluss`
      : `${this.points} von ${this.options.goal} Punkten`;
  }

  /** Eine andere Muschel klappt auf. Gegen Ende schließen sie schneller. */
  next() {
    const others = this.clams.filter((c) => c !== this.clam && !c.flying),
      { life, seconds } = this.options,
      gold = ++this.opened % GOLD.every === 0;
    this.clam = others[Math.floor(Math.random() * others.length)];
    this.clam.open({ gold, life: lerp(life[1], life[0], this.time / seconds) * (gold ? GOLD.life : 1) });
    this.sound.play('clam-open', gold ? 1 : 0.7);
  }

  shot(type) {
    return { ...courtShot(this.aim, { type, depth: DEPTH }), sigma: 0.28 };
  }
  /** Der Ball fliegt durch die offene Muschel. */
  fly(f) {
    const c = this.clam,
      b = f.ball;
    if (f.down || c.state !== 'open') return;
    if (Math.hypot(b.pos.x - c.at.x, b.pos.y - c.at.y, (b.pos.z - c.at.z) * 0.8) < 0.95) this.score(f, c);
  }
  /** Er springt auf dem Boden oder auf einer Schale auf. */
  landed(f, hit) {
    const b = f.ball;
    if (f.down || b.netted || this.finished) return;
    const { x, z } = hit,
      near = this.clams.find((c) => Math.hypot(x - c.x, z - c.z) < CLAM.reach);
    if (near?.state === 'open') return this.score(f, near);
    f.down = true;
    this.bursts.at(b.pos, 0.35);
    if (near) {
      near.knock();
      this.sound.play('clam-shut', 0.4);
    }
  }
  score(f, c) {
    const b = f.ball,
      n = c.gold ? GOLD.points : 1;
    f.down = true;
    this.points += n;
    c.take();
    // Der Ball gibt seinen Schwung an die Perle ab
    b.vel.set(b.vel.x * 0.15, 2.4, Math.abs(b.vel.z) * 0.12);
    this.sound.play('pearl', c.gold ? 1 : 0.75);
    this.sound.play('point');
    this.bursts.at(c.at, c.gold ? 1.3 : 0.9);
    // Bei einem Bodentreffer hat Drill die Wasserwelle bereits ausgelöst.
    if (!b.bounces) this.world.place.onBounce?.(c.at, c.gold ? 6 : 4);
    this.pops.add(`+${n}`, c.gold ? COLORS.yellow : '#ffffff', c.x, 1.9, c.z, c.gold ? 1.9 : 1.5);
    this.show();
    if (this.points >= this.options.goal) this.finish(true, 'Alle Perlen!');
    else this.wait = 0.25;
  }

  play(dt) {
    const { to, wrong } = courtShot(this.sight, { depth: DEPTH });
    if (!this.finished && this.started && this.wait > 0 && (this.wait -= dt) <= 0) this.next();
    for (const c of this.clams)
      if (c.update(dt) === 'shut' && !this.finished) {
        this.sound.play('clam-shut');
        this.wait = 0.3;
      }
    this.marks.forEach((m, i) => {
      m.position.set(to.x, 0.05, to.z);
      m.visible = !this.finished && !!wrong === !!i;
    });
    this.pops.update(dt);
    this.bursts.update(dt);
  }
}
