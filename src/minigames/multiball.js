import * as THREE from 'three';
import { Ball, G, solveShot } from '../tennis/ball.js';
import { courtShot } from '../tennis/aim.js';
import { damp } from '../core/noise.js';
import { createBallMachine } from '../assets/ball-machine.js';
import { BALL_SIZE, BallMarker } from '../assets/ball-marker.js';
import { ballTexture } from '../assets/tennis-ball.js';
import { createPopups } from '../assets/bullseye.js';
import { inkLine, toon } from '../map/ink.js';
import { COLORS, LETTERING } from '../map/paint.js';
import { Drill } from './drill.js';

/** Gemalte Bälle, Filz und Naht. Nur `gelb` zählt: fast zitronenhell mit weißer Naht. Die goldenen sind viel dunkler, damit man sie auch auf dem Handy nicht verwechselt. */
const TINTS = { gelb: ['#fff52e', '#ffffff'], gold: ['#c08a00', '#5c3e00'] };
const paint = (tint) => ballTexture(TINTS[tint][0], { seam: TINTS[tint][1], fuzz: 0 });
const YES = 1,
  MISS = -1,
  WRONG = -2,
  Z = -8.4,
  SPREAD = 7.4,
  REACH = 1.25,
  FAVOR = 0.4;
const signed = (n) => (n > 0 ? `+${n}` : String(n).replace('-', '−')),
  named = (n) => String(n).replace('-', '−');

/** Multiball: Alle Maschinen werfen gleichzeitig, aber nur ein Ball ist gelb. Den muss man finden, hinlaufen und zurückspielen. */
export default class Multiball extends Drill {
  static title = 'Multiball';
  static goal = (o) => `Triff den hellgelben Ball, nicht die goldenen: ${o.goal} Punkte in ${o.seconds} Sekunden.`;
  static machineAt = [0, Z];

  build() {
    const { world, options, rally } = this,
      n = options.machines,
      s = world.stage;
    this.points = 0;
    this.pops = createPopups(s, LETTERING);
    rally.reach = REACH;
    rally.showLanding = false;
    rally.streak.material.visible = false;
    rally.ballMesh.visible = false;
    this.machines = Array.from({ length: n }, (_, i) => {
      if (i) this.stations.push(this.station(createBallMachine(world.shared, ...(options.machineLook ?? []))));
      return { x: (i - (n - 1) / 2) * (SPREAD / (n - 1)) };
    });
    const geo = new THREE.SphereGeometry(BALL_SIZE, 20, 14),
      line = inkLine(0.006),
      ringGeo = new THREE.RingGeometry(0.2, 0.28, 36).rotateX(-Math.PI / 2);
    this.balls = this.machines.map(() => {
      const mesh = new THREE.Mesh(geo, toon({ map: paint('gelb') }));
      const marker = new BallMarker();
      mesh.add(new THREE.Mesh(geo, line), marker);
      mesh.castShadow = true;
      mesh.visible = false;
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, fog: false }),
      );
      ring.renderOrder = 2;
      ring.visible = false;
      s.add(mesh, ring);
      return { ball: new Ball(world.place.ground), mesh, marker, ring, path: [], tint: 'gelb' };
    });
    this.place();
  }

  place() {
    const k = (this.kick ?? 0) * 0.07;
    this.machines?.forEach(({ x }, i) => this.settle(this.stations[i], { x, y: 0, z: Z }, 0, k));
  }
  show() {
    this.ui.points({
      time: this.time,
      total: this.options.seconds,
      done: named(this.points ?? 0),
      goal: this.options.goal,
      label: `${this.points} von ${this.options.goal} Pluspunkten`,
    });
  }
  summary() {
    return `${named(this.points)} von ${this.options.goal} Pluspunkten`;
  }

  /** Eine Salve: aus jeder Maschine ein Ball, geradeaus auf eine eigene Bahn. */
  shoot() {
    if (this.round) this.miss();
    const n = this.balls.length,
      right = (Math.random() * n) | 0,
      r = this.rally,
      depth = 7 + Math.random() * 0.7;
    this.round = { age: 0 };
    this.balls.forEach((e, i) => {
      const x = this.machines[i].x;
      e.tint = i === right ? 'gelb' : 'gold';
      e.mesh.material.map = paint(e.tint);
      e.ring.material.color.set(TINTS[e.tint][0]);
      e.marker.color = TINTS[e.tint][0];
      const from = new THREE.Vector3(x, 0.74, Z + 0.65),
        { vel } = solveShot(
          from,
          { x: x + (Math.random() - 0.5) * 0.3, z: depth },
          { speed: 10.5 * (this.options.feedPace ?? 1), g: G * 1.1, clearance: 0.5 },
        );
      e.ball.wind = 0;
      e.ball.launch(from, vel, G * 1.1, 0.72);
      e.path = e.ball.predict(4);
      e.mesh.visible = true;
      const land = e.path.find((p) => p.bounces === 1);
      e.ring.visible = !!land;
      if (land) e.ring.position.set(land.x, 0.017, land.z);
    });
    r.player.want = null;
    r.hitter = this.machine;
    r.clock = 0;
    this.pick(this.balls[right]);
    this.sound.play('hit', 0.6);
    this.kick = 1;
  }

  /** Der Ballwechsel rechnet immer mit einem Ball: dem, der dem Schläger am nächsten kommt. Im Zweifel gewinnt der gelbe (`FAVOR` Meter Vorsprung). */
  pick(e) {
    const r = this.rally;
    this.near = e;
    r.ball = e.ball;
    this.world.place.focus = e.ball.pos;
    r.path = e.path;
    r.ballMesh = e.mesh;
  }
  nearest() {
    // Wer noch läuft, meint den Ball, auf den er zuläuft, nicht den, an dem er gerade vorbeikommt.
    const r = this.rally,
      p = r.player,
      me = { side: p.side, pos: p.pos.clone().addScaledVector(p.vel, 0.22) };
    let best = null,
      d = 9;
    for (const e of this.balls) {
      if (!e.ball.live) continue;
      r.path = e.path;
      const c = r.contact(me, REACH, false, 1.3);
      if (!c) continue;
      const q = c.d - (e.tint === 'gelb' ? FAVOR : 0);
      if (q < d) {
        d = q;
        best = e;
      }
    }
    this.pick(best ?? this.near);
  }

  score(n, x, y, z) {
    n = Math.max(-this.points, n);
    this.points += n;
    if (n) this.pops.add(signed(n), n > 0 ? COLORS.yellow : '#ff5a4a', x, y, z, 1.7);
    this.sound.play(n > 0 ? 'point' : 'lost', 0.6);
    this.show();
    if (this.points >= this.options.goal) this.finish(true, 'Geschafft!');
  }
  miss() {
    this.round = null;
    // Bevor die Uhr läuft, wird nur geübt
    if (!this.started) return;
    const p = this.rally.player.pos;
    this.score(MISS, p.x, 2.6, p.z);
  }

  shot(type) {
    return courtShot(this.aim, { type });
  }
  tag() {
    // Der Ball ist gerade geschlagen, seine Flugbahn steht schon fest.
    const e = this.near,
      land = this.rally.path.find((p) => p.bounces === 1),
      good = land && land.z < 0 && Math.abs(land.x) < 4.2 && Math.abs(land.z) < 11.95;
    this.round = null;
    e.ring.visible = false;
    const p = this.rally.player.pos;
    if (e.tint !== 'gelb') this.score(WRONG, p.x, 2.6, p.z);
    else if (good) this.score(YES, p.x, 2.6, p.z);
    else this.ui.feedback((land ?? this.rally.path.at(-1)).z < 0 ? 'Aus' : 'Im Netz');
    return {};
  }

  play(dt) {
    const r = this.rally,
      p = r.player;
    this.pops.update(dt);
    if (!p.plan && this.near && r.hitter === this.machine) this.nearest();
    // Die übrigen Bälle fliegen für sich weiter; den nächsten bewegt der Ballwechsel.
    for (const e of this.balls) {
      if (e !== this.near && e.ball.live)
        for (let i = 0; i < 4; i++)
          if (e.ball.step(dt / 4) === 'bounce' && e.ball.vel.y > 1) this.sound.play(r.bounceSound, 0.25);
      if (e !== this.near) {
        e.mesh.visible = e.ball.live;
        e.mesh.position.copy(e.ball.pos);
      }
      if (e.ball.bounces || !e.ball.live) e.ring.visible = false;
    }
    if (
      this.round &&
      !p.plan &&
      this.running &&
      this.balls.every((e) => !e.ball.live || e.ball.bounces > 1 || e.ball.pos.z > p.pos.z + 1.2)
    )
      this.miss();
    r.showAim(p.plan ? this.shot().to : null, p.plan && this.shot().wrong);
    this.kick = damp(this.kick ?? 0, 0, 9, dt);
  }
}
