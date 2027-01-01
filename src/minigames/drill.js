import * as THREE from 'three';
import { Minigame } from './minigame.js';
import { Ball, G, solveShot } from '../tennis/ball.js';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import { createBallMachine } from '../assets/ball-machine.js';
import { BallMarker } from '../assets/ball-marker.js';
import { spinBall } from '../assets/tennis-ball.js';
import { deflect } from '../tennis/obstacle.js';
import { Operator } from '../tennis/operator.js';

/** So lange blendet ein Ball aus, der nicht mehr zählt (Sekunden). */
const FADE = 0.3,
  /** Halbe Breite, Höhe und Tiefe der Ballmaschine samt Trichter. */
  MACHINE = [0.32, 0.55, 0.32];

/**
 * Grundgerüst für Minispiele gegen die Uhr: Countdown, Ballmaschine, Laufen, Schlagen, Zielen und Ende.
 * Laufen, Zielen und Timing gehen genau wie im Match: selbst zum Ball laufen, nach dem Drücken eine Richtung halten (`this.aim`),
 * zu früh oder zu spät gedrückt geht ins Netz.
 * Wie es geht, zeigt es ohne Worte: Im richtigen Moment leuchten der Schlagknopf und ein Ring unter der Figur, und die Uhr läuft erst,
 * wenn der erste Ball über dem Netz ist.
 * Ein Minispiel erbt davon und füllt aus:
 *   build()              Spielgegenstände aufbauen
 *   shot(type, quality)  Ziel des Schlags, wie bei `Rally.strike`, berechnet aus `this.aim`
 *   fly(f, before)       geschlagener Ball ist von `before` nach `f.ball.pos` geflogen: getroffen?
 *   play(dt)             alles, was sich jedes Bild bewegt
 *   tick(dt)             nur wenn nicht die Uhr zählt: wann der nächste Ball kommt und wann Schluss ist
 *   show(), summary()    Anzeige und Text am Ende
 * Das Fadenkreuz steht auf `this.sight`: Nach dem Schlag bleibt es dort, wohin der Ball fliegt, bis er gelandet ist.
 * An der Ballmaschine und an `operator` (sein Aussehen steht beim Ort unter `minigame`) prallen Bälle ab, siehe `stations`.
 * `static volley`: Bälle kommen direkt aus der Luft statt mit Aufprall. `static machineAt`: Platz der Ballmaschine [x, z], `static workerSide`: auf welcher Seite dahinter jemand steht (1 rechts, -1 links).
 * `static roam`: Maschine fährt nach jedem Ball weiter: { x: [min, max] Abstand zur Mitte, z: [min, max], step: [min, max] Fahrstrecke,
 * cross: die Seite wechselt sie nur, wenn sie vor diesem z bleibt, damit sie nicht durch das Ziel fährt }.
 */
export class Drill extends Minigame {
  static volley = false;
  static machineAt = [0, -6];
  static roam = null;
  static workerSide = 1;

  constructor(kit) {
    super(kit, [kit.playerLook]);
    const { world, ui, options } = kit;
    this.feed = 0.9;
    this.attempts = 0;
    this.flying = [];
    const {
      volley,
      machineAt: [mx, mz],
    } = this.constructor;
    this.volley = volley;
    this.home = { x: 0, z: volley ? 6.6 : 10.5 };
    const r = this.rally;
    r.volley = volley;
    r.player.pos.set(this.home.x, 0, this.home.z);
    r.on = { hit: () => this.sent(), feedback: (t) => t !== 'Perfekt' && ui.feedback(t) };
    this.machine = createBallMachine(world.shared, ...(options.machineLook ?? this.constructor.machineLook ?? []));
    this.muzzle = new THREE.Vector3();
    this.spot = new THREE.Vector3(mx, 0, mz);
    /** Alle Maschinen, jede mit dem, der sie bedient. */
    this.stations = [this.station(this.machine)];
    this.place();
    this.halo = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.8, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false }),
    );
    this.halo.renderOrder = 2;
    world.stage.add(this.halo);
    this.build();
    this.show();
    ui.hint('');
  }
  /** Stellt eine Maschine und dahinter jemanden auf, der sie bedient. `at` ist ihr Platz, `turn` ihre Richtung. */
  station(machine) {
    const { stage } = this.world,
      { operator } = this.options,
      looks = [operator ?? []].flat(),
      worker = looks.length
        ? new Operator(looks[(this.stations?.length ?? 0) % looks.length], this.constructor.workerSide)
        : null;
    stage.add(machine);
    if (worker) stage.add(worker.fig.root);
    return { machine, worker, box: { at: machine.position, turn: 0, half: MACHINE } };
  }
  /** Rückt eine Station nach `spot`, das Rohr zeigt nach `turn`. `back`: Rückstoß in Metern. */
  settle({ machine, worker, box }, spot, turn, back = 0) {
    machine.rotation.y = box.turn = turn;
    machine.position.set(spot.x - Math.sin(turn) * back, spot.y, spot.z - Math.cos(turn) * back);
    worker?.place(spot, turn);
  }
  /** Maschinen und Leute stehen auch den Dingen im Weg, die sich in `bodies` (src/core/physics.js) bewegen. */
  obstruct(bodies) {
    for (const { worker, box } of this.stations)
      for (const { at, turn, half } of [box, ...(worker ? [worker.body] : [])])
        bodies.fixed(
          [
            {
              shape: { box: half },
              at: { x: 0, y: half[1], z: 0 },
              turn: new THREE.Quaternion().setFromAxisAngle(this.halo.up, turn),
            },
          ],
          at,
        );
  }
  play() {}
  fly() {}
  /** Stellt die Maschine auf `spot`, Rohr zum Spieler; `kick` ist der Rückstoß. */
  place() {
    const m = this.machine,
      s = this.spot,
      a = Math.atan2(this.home.x - s.x, this.home.z - s.z),
      k = (this.kick ?? 0) * 0.07;
    this.settle(this.stations[0], s, a, k);
    this.muzzle.set(0, 0.74, 0.65).applyEuler(m.rotation).add(s);
  }
  /** Sucht einen neuen Platz und fährt so hin, dass die Maschine vor dem nächsten Ball kurz steht. */
  depart() {
    const { x, z, step, cross = -99 } = this.constructor.roam,
      from = this.spot.clone(),
      to = new THREE.Vector3();
    let n = 0;
    do to.set((Math.random() < 0.5 ? -1 : 1) * lerp(...x, Math.random()), 0, lerp(...z, Math.random()));
    while (
      ((to.x * from.x < 0 && Math.min(to.z, from.z) < cross) ||
        to.distanceTo(from) < step[0] ||
        to.distanceTo(from) > step[1]) &&
      ++n < 200
    );
    this.ride = { from, to, t: -0.2, time: this.options.interval * 0.68 };
  }
  /** Tauscht den Tennisball gegen etwas anderes aus. `color`: Farbe von Kern und Schweif, damit man es auf dem Handy sieht. */
  useBall(mesh, color) {
    const r = this.rally;
    this.world.stage.remove(r.ballMesh);
    r.ballMesh = mesh;
    this.world.stage.add(mesh);
    mesh.add(new BallMarker({ color }));
    r.streak.tint(color);
  }

  /**
   * Was der Spieler gerade tun soll: 'run' (zum Ball laufen), 'now' (jetzt drücken), 'aim' (Richtung halten) oder null, wenn kein Ball kommt.
   */
  get step() {
    const r = this.rally,
      p = r.player;
    if (p.plan) return 'aim';
    if (!r.incoming || p.want) return null;
    const c = r.contact(p, r.reach, false, r.swingTime);
    return c && !c.approaching ? 'now' : 'run';
  }

  /** Am Schlagknopf sieht man, wann man drücken und wann man zielen kann. */
  coach(dt) {
    const step = this.finished ? null : this.step,
      m = this.halo.material,
      { x, z } = this.rally.player.pos;
    this.ui.cue(step);
    // Erst helfen, wenn zwei Zuspiele ungenutzt vorbeigeflogen sind.
    if (this.attempts >= 3 && !this.started && !this.finished) {
      this.ui.hint(
        step === 'aim' ? 'Richtung halten zum Zielen' : step === 'now' ? 'Jetzt schlagen!' : 'Lauf zum gelben Ring',
      );
      this.guiding = true;
    } else if (this.guiding) {
      this.ui.hint('');
      this.guiding = false;
    }
    m.opacity = Math.max(step === 'now' ? 0.95 : 0, m.opacity - dt * 5);
    this.halo.visible = m.opacity > 0;
    this.halo.position.set(x, 0.02, z);
  }

  /** Der Spieler hat getroffen: Der Ball fliegt los, das Fadenkreuz bleibt so lange auf seinem Ziel. */
  sent() {
    const { x, y } = this.aim;
    this.release();
    this.shown = { x, y, ball: this.flying.at(-1) };
  }
  get sight() {
    return this.shown ?? this.aim;
  }
  /** Ist der Ball gelandet, gleitet das Fadenkreuz in die Mitte. Beim nächsten Schlag gilt gleich wieder das neue Zielen. */
  easeSight(dt) {
    const s = this.shown;
    if (!s) return;
    if (this.rally.player.plan || this.aim.x || this.aim.y) this.shown = null;
    else if (s.ball.old != null || !this.flying.includes(s.ball)) {
      s.x = damp(s.x, 0, 9, dt);
      s.y = damp(s.y, 0, 9, dt);
      if (Math.abs(s.x) + Math.abs(s.y) < 0.004) this.shown = null;
    }
  }

  /** Übergibt den geschlagenen Ball an eine eigene Liste, damit die Maschine schon den nächsten spielen kann. */
  release(extra) {
    const r = this.rally,
      mesh = r.ballMesh.clone();
    this.world.stage.add(mesh);
    this.flying.push({ ball: new Ball(this.world.place.ground).copy(r.ball), mesh, age: 0, ...this.tag?.(), ...extra });
    r.hideBall();
  }
  /**
   * Es ist immer nur ein Ball im Spiel: Der nächste kommt erst, wenn der geschlagene gelandet und der verpasste vorbei ist.
   * Sonst sieht es aus, als spuckte die Maschine zwei Bälle auf einmal aus.
   */
  get busy() {
    const r = this.rally;
    return !!r.player.plan || (r.incoming && r.ball.pos.z < 13) || this.flying.some((f) => !(f.old > 0.3));
  }

  updateFlying(dt) {
    for (const f of this.flying) {
      f.age += dt;
      const b = f.ball,
        before = b.pos.clone();
      const steps = Math.max(1, Math.ceil(240 * dt));
      for (let i = 0; i < steps && b.live && !f.body; i++) {
        const last = b.pos.clone(),
          e = b.step(dt / steps);
        // Was abprallt, bleibt etwas länger liegen, damit man es sieht
        if (this.block(b, last)) {
          f.more = 0.6;
          f.deflected = true;
        }
        if (!e) continue;
        f.old ??= 0;
        // Ein Wandtreffer oder ein an der Maschine abgeprallter Ball ist kein Treffer auf dem Boden.
        if (e === 'bounce' && !f.down && !f.missed && !f.deflected && !this.finished) {
          this.world.place.onBounce?.(b.impact, b.vel.y);
          this.landed?.(f, b.impact);
        } else if (e !== 'bounce' || f.deflected) this.stopped?.(f);
        if (e === 'wall' || e === 'net') f.deflected = true;
        if (e === 'bounce' && b.vel.y > 0.6) this.sound.play(this.rally.bounceSound, 0.5);
        if (e === 'net') {
          this.sound.play(this.rally.netSound);
          this.rally.net?.struck?.(b.pos.x, b.pos.y, -1);
        }
        if (e === 'wall') this.sound.play('bounce', 0.4);
        if (e === 'water') {
          this.sound.play(this.world.place.gone ?? 'splash');
          this.world.place.onWater?.(b.pos.x, b.pos.z);
        }
      }
      // Am Korb übernimmt die Physik-Engine
      if (f.body) {
        b.pos.copy(f.body.p);
        b.vel.copy(f.body.v);
      }
      if (b.pos.z < -0.1 && !f.missed) this.started = true;
      if (b.live && !this.finished && !f.missed && !f.deflected) this.fly(f, before);
      f.mesh.position.copy(b.pos);
      if (b.live) spinBall(f.mesh, b.vel, dt, b.g < G);
      // Ein gelandeter Ball blendet aus, bevor der nächste kommt
      if (f.old != null) f.old += dt;
      const left = clamp((this.fadeAt + (f.more ?? 0) + FADE - (f.old ?? 0)) / FADE, 0, 1);
      f.mesh.scale.setScalar(left);
      for (const m of f.mesh.children) if (m.isMesh && 'alpha' in m) m.alpha = left;
      if (!left) b.live = false;
    }
    this.flying = this.flying.filter((f) => {
      const keep = f.ball.live && f.age < 5;
      if (!keep) {
        this.world.stage.remove(f.mesh);
        f.body?.remove();
      }
      return keep;
    });
  }

  /** Der Ball prallt von einer Maschine ab oder von dem, der dahinter steht. */
  block(b, last) {
    if (b.netted) return;
    for (const { worker, box } of this.stations) {
      const hard = deflect(b, last, box),
        body = !hard && worker && deflect(b, last, worker.body);
      if (!hard && !body) continue;
      b.g = G;
      this.sound.play(hard ? 'tin' : 'bounce', Math.min(0.8, 0.2 + (hard || body) * 0.03));
      if (hard > 4) this.jolt = 1;
      worker?.startle();
      return true;
    }
  }

  /** Sekunden, die ein gelandeter Ball noch weiterrollt. */
  fadeAt = 0.3;

  /** Die Ballmaschine spielt einen Ball zu. */
  shoot() {
    // Ein verpasster Ball springt nicht zurück in die Maschine, er blendet aus, wo er ist
    if (this.rally.ballMesh.visible && this.rally.ball.live) this.release({ old: this.fadeAt, missed: true });
    const from = this.muzzle,
      x =
        (Math.random() < 0.5 ? -1 : 1) *
        (this.volley ? 0.9 + Math.random() * 1.6 : lerp(...(this.options.feed ?? [1, 2.7]), Math.random())),
      { vel } = solveShot(
        from,
        this.volley ? { x, y: 1.05, z: 5.8 + Math.random() * 1.2 } : { x, z: 7.4 + Math.random() * 0.8 },
        // Gemächlich, damit Zeit zum Laufen und Zielen bleibt. Von weiter hinten etwas schneller, sonst wäre der Ball zu lange unterwegs
        {
          speed: (this.volley ? 7.4 : 6 + 0.38 * (8 - from.z)) * (this.options.feedPace ?? 1),
          g: G * 1.1,
          clearance: 0.35,
        },
      );
    this.rally.launch(this.machine, from, vel, G * 1.1, 0.72);
    this.sound.play('hit', 0.45);
    this.kick = 1;
    for (const { worker } of this.stations) worker?.fire();
    if (this.constructor.roam) this.depart();
    this.rally.player.want = null;
  }

  // Die Startphase zum Üben und das Ausrollen nach dem Sieg zählen nicht zur Bestzeit.
  finish(won, text) {
    if (!this.finished && won && this.started && this.options.id !== 'zugeschneit')
      this.record = this.options.seconds - this.time;
    super.finish(won, text);
  }

  /** Uhr und Ballmaschine. Ein Minispiel ohne Uhr ersetzt das durch eigene Regeln. */
  tick(dt) {
    if (this.started) this.time = Math.max(0, this.time - dt);
    this.show();
    // Der letzte, rechtzeitig geschlagene Ball darf noch landen. Auch umkippende Hölzer zählen.
    if (this.time <= 0) {
      this.rally.endRally();
      if (!this.flying.length && !this.settling) this.finish(false);
      return;
    }
    this.feed -= dt;
    if (this.feed <= 0 && this.time > 0.9 && !this.busy) {
      this.feed = this.options.interval;
      this.attempts++;
      this.shoot();
    }
  }

  /** Die Leute an den Maschinen arbeiten, und eine getroffene Maschine wackelt nach. */
  serve(dt) {
    this.jolt = damp(this.jolt ?? 0, 0, 5, dt);
    const { figures } = this.view,
      over = this.finished && !this.served;
    if (over) this.served = true;
    for (const { machine, worker } of this.stations) {
      machine.rotation.x = -0.07 * this.jolt * Math.cos((this.shake = (this.shake ?? 0) + dt) * 40);
      if (!worker) continue;
      if (over) worker.end(this.won);
      if (figures) worker.fig.resize(figures);
      worker.update(dt);
    }
  }

  update(dt) {
    this.world.update(dt, this.camera);
    const r = this.rally,
      p = r.player,
      acts = this.input.take();
    if (this.countdown(dt) && !this.finished) this.tick(dt);
    for (const type of acts) {
      if (type === 'pause') this.ui.pause();
      else if (this.running && this.time > 0 && ['drive', 'lob', 'drop', 'slice'].includes(type) && !p.plan)
        p.want = { type: 'drive', age: 0 };
    }
    this.aim.follow(p.plan, dt, p.want);
    this.easeSight(dt);
    this.play(dt);
    r.playerSwing(dt, {
      target: (type, quality, timing) => {
        const s = this.shot(type, quality);
        return { ...s, intoNet: !!timing || !!s.intoNet };
      },
    });
    r.moveActor(p, dt, { x: this.input.x, y: this.input.y });
    r.stepBall(dt);
    this.updateFlying(dt);
    this.kick = damp(this.kick ?? 0, 0, 9, dt);
    const d = this.ride;
    if (d) {
      d.t += dt;
      this.spot.lerpVectors(d.from, d.to, smoothstep(0, d.time, d.t));
      if (d.t >= d.time) this.ride = null;
    }
    this.place();
    this.serve(dt);
    this.coach(dt);
    this.close(dt);
  }
}
