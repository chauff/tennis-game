import * as THREE from 'three';
import { G, solveShot } from '../tennis/ball.js';
import { SHOTS } from '../tennis/rally.js';
import { courtShot } from '../tennis/aim.js';
import { Opponent } from '../tennis/opponent.js';
import { createCastle } from '../assets/castle/index.js';
import { createPopups } from '../assets/bullseye.js';
import { createBursts } from '../assets/burst.js';
import { COLORS, LETTERING } from '../map/paint.js';
import { lerp } from '../core/noise.js';
import { Minigame } from './minigame.js';

const NEAR = 14.5,
  FAR = -15.2,
  FRONT = 13.2,
  /** So flach springen die Bälle des Gegners ab, siehe `Ball.launch`. */
  FLAT = 0.6;
/** Punkte gibt es für alles, was bei der Burg `c` umgefallen ist: 100, wenn sie ganz weg ist. */
const points = (c) => 100 - Math.round(c.share * 100);

/**
 * Burgenschlacht: Hinter beiden Spielern steht eine Burg aus Blöcken. Der Gegner schießt auf die des Spielers, der fängt die Bälle ab
 * und spielt sie auf die Burg des Gegners. Was dort umfällt, bringt Punkte. Fällt die eigene um, bekommt der Gegner sie. Mehr Punkte gewinnt.
 */
export default class Burgen extends Minigame {
  static title = 'Burgenschlacht';
  static goal = () => `Wirf die pinke Burg um und schütz deine blaue. Mehr Punkte gewinnt.`;

  constructor(kit) {
    const o = kit.location.match.opponent;
    super(kit, [kit.playerLook, o.look]);
    const { world, ui } = kit,
      r = this.rally,
      s = world.stage;
    this.name = o.name;
    this.wait = 0.5;
    this.live = false;
    r.bounds = { ...r.bounds, z: FRONT };
    r.opponent.speed = o.speed;
    r.player.pos.set(0, 0, 10);
    r.opponent.home = new THREE.Vector3(0, 0, -11.8);
    this.rival = new Opponent(r, { react: [0.25, 0.5], leaveOut: false, reach: 1.3 });
    const { solids } = world.place;
    this.mine = createCastle(s, {
      solids,
      z: NEAR,
      side: 1,
      color: '#2f8fa8',
      light: '#6cc7cf',
      roof: '#ffc233',
      size: 0.4,
    });
    this.theirs = createCastle(s, {
      solids,
      z: FAR,
      side: -1,
      color: '#b0397a',
      light: '#ee86b4',
      roof: '#ffc233',
      size: 0.46,
    });
    this.pops = createPopups(s, LETTERING);
    this.bursts = createBursts(s, { color: '#d9c7a0', glow: '#8a6a3a', count: 160 });
    r.on = {
      bounce: (p, n) => this.bounced(p, n),
      // Hinter den Burgen ist Schluss: Was dort ankommt, hat keine getroffen
      wall: () => this.over(r.hitter === r.player ? 'Aus' : null),
      hit: (a) => {
        if (a === r.player) {
          this.guard = Math.random() < this.options.defense;
          this.rival.start();
        }
        r.opponent.target = r.opponent.home;
      },
      net: () => {},
      feedback: (t) => t !== 'Perfekt' && ui.feedback(t),
    };
    this.show();
    ui.hint('');
  }

  show() {
    const [a, b] = this.score();
    this.ui.points({
      time: this.time,
      total: this.options.seconds,
      done: a,
      rival: { name: this.name, done: b },
      label: `Du ${a} Punkte, ${this.name} ${b} Punkte`,
    });
  }
  /** Punkte von Spieler und Gegner. */
  score() {
    return [points(this.theirs), points(this.mine)];
  }
  summary() {
    const [a, b] = this.score();
    return `Du ${a}, ${this.name} ${b}`;
  }

  /** Der Gegner feuert einen neuen Ball. */
  fire(from) {
    if (!this.running) return;
    const r = this.rally,
      a = r.opponent,
      { vel } = solveShot(from, this.attack(), { speed: this.options.speed, g: G * 1.35, clearance: 0.2 });
    r.launch(a, from, vel, G * 1.35, 0.86, FLAT);
    this.sound.play('hit', 0.8);
    r.player.want = null;
    this.live = true;
    this.shots = (this.shots ?? 0) + 1;
  }
  /** Der Ball kommt im Feld auf und fliegt von dort in die Burg. */
  attack() {
    const p = this.rally.player.pos,
      from = this.rally.ball.pos,
      side = Math.random() < 0.72 ? -Math.sign(p.x || Math.random() - 0.5) : Math.sign(p.x || 1),
      z = lerp(8.4, 11, Math.random()),
      wide = side * lerp(0.6, this.mine.width / 2 - 0.25, Math.random() ** 0.6);
    // Er zielt meist auf eine Stelle der Burg, von dort zurückgerechnet auf den Aufprall davor. Der Rest geht weit nach außen
    if (Math.random() < this.options.true) return { x: lerp(from.x, wide, (z - from.z) / (NEAR - from.z)), z };
    return { x: side * lerp(1.5, this.options.spread, Math.random()), z };
  }

  bounced(p, n) {
    if (this.live && (n > 2 || (this.rally.hitter === this.rally.player && p.z > 0)))
      this.over(p.z > 0 && this.rally.hitter === this.rally.player ? 'Im Netz' : null);
  }
  over(why) {
    if (!this.live) return;
    this.live = false;
    this.wait = this.options.pause;
    this.rally.endRally();
    if (why) this.ui.feedback(why);
  }

  /** Trifft der Ball auf diesem Stück Weg eine Burg? */
  strikeCastle(before) {
    const b = this.rally.ball;
    if (!b.live || !this.live) return;
    for (const c of [this.mine, this.theirs]) {
      const at = c.trace(before, b.pos);
      if (!at) continue;
      const own = c === this.mine,
        // seine Bälle fliegen langsamer als deine, treffen aber genauso hart
        power = Math.min(1.25, b.vel.length() / (own ? this.options.speed * 0.6 : 15)) * (own ? 1.35 : 1),
        from = points(c);
      this.tally();
      c.hit(at, b.vel, power);
      this.fallen = { castle: c, own, at, from };
      b.pos.copy(at);
      b.vel.set(b.vel.x * 0.2, 1.4, -b.vel.z * 0.08);
      b.g = G;
      this.rally.path = [];
      this.rally.hitter = own ? this.rally.player : this.rally.opponent;
      this.bursts.at(at, 1.2);
      this.sound.play('bounce-wood', 1);
      this.sound.play(own ? 'lost' : 'point', 0.6);
      this.over(null);
      return;
    }
  }
  /** Ist nach einem Treffer alles gefallen, steigen die Punkte dafür auf: gelb für den Spieler, rot mit Namen für den Gegner. */
  tally() {
    if (!this.fallen) return;
    const { castle, own, at, from } = this.fallen,
      n = points(castle) - from;
    this.fallen = null;
    if (n)
      this.pops.add(
        own ? `${this.name} +${n}` : `+${n}`,
        own ? '#ff5a4a' : COLORS.yellow,
        at.x,
        at.y + (own ? 0.5 : 1.1),
        at.z,
        own ? 1.2 : 1.9,
      );
    if (!castle.left && !this.finished) this.finish(!own, own ? 'Deine Burg ist weg' : 'Burg zerstört!');
  }
  dispose() {
    this.mine.dispose();
    this.theirs.dispose();
  }

  shot(type, timing = null) {
    const s = courtShot(this.aim, { type, depth: SHOTS[type].depth[1] + (type === 'drive' ? 0.6 : 0), timing });
    return {
      ...s,
      speed: 25,
      wrong: s.intoNet && !timing ? true : Math.abs(s.to.x) > this.theirs.width / 2 + 0.2 || s.to.z < -20,
    };
  }

  tick(dt) {
    const r = this.rally;
    this.time = Math.max(0, this.time - dt);
    this.show();
    // Beim Schlusssignal erst den laufenden Ballwechsel und das Umfallen der Steine abwarten.
    if (this.live) {
      if (!r.ball.live || r.ball.rolling) this.over(null);
      return;
    }
    if (this.time === 0) {
      if (this.fallen) return;
      const [a, b] = this.score();
      if (a !== b) {
        this.ui.hint('');
        return this.finish(a > b, a > b ? 'Mehr Punkte!' : `${this.name} gewinnt`);
      }
      this.ui.hint('Gleichstand');
    }
    if ((this.wait -= dt) < 0 && !r.feeding) r.feed(r.opponent, (from) => this.fire(from));
    else r.opponent.target = r.opponent.home;
  }

  update(dt) {
    this.world.update(dt, this.camera);
    const r = this.rally,
      p = r.player,
      o = r.opponent,
      on = this.countdown(dt);
    for (const type of this.input.take()) {
      if (type === 'pause') this.ui.pause();
      else if (SHOTS[type] && !p.plan && this.live) p.want = { type, age: 0 };
    }
    if (on && !this.finished) this.tick(dt);
    this.aim.follow(p.plan, dt, p.want);
    r.playerSwing(dt, { target: (type, quality, timing) => this.shot(type, timing) });
    const now = this.live && this.guard !== false && this.rival.update(dt);
    if (now)
      r.planHit(o, now.c, {
        type: 'drive',
        quality: 0.95,
        aim: () => ({ to: this.attack(), speed: this.options.speed, hop: FLAT }),
      });
    r.moveActor(p, dt, { x: this.input.x, y: this.input.y });
    r.moveActor(o, dt, null);
    const before = r.ball.pos.clone();
    r.stepBall(dt);
    this.strikeCastle(before);
    if (this.mine.update(dt) + this.theirs.update(dt)) this.sound.play('bounce-wood', 0.5);
    if (this.fallen && !this.fallen.castle.moving) this.tally();
    this.pops.update(dt);
    this.bursts.update(dt);
    this.markAim();
    this.close(dt);
  }

  markAim() {
    const r = this.rally,
      p = r.player;
    if (p.plan) {
      const t = this.shot(p.plan.type);
      this.sent = { ...t.to, wrong: t.wrong };
    } else if (r.hitter !== p || r.ball.bounces || r.ball.netted || !r.ball.live || !this.live) return r.showAim(null);
    if (this.sent) r.showAim({ x: this.sent.x, z: Math.max(this.sent.z, FAR + 0.8) }, this.sent.wrong);
  }
}
