import * as THREE from 'three';
import { createConfetti } from '../assets/confetti.js';
import { createBurst, SHELL_COLORS } from '../assets/fireworks.js';
import { lettering } from '../assets/show/emblems.js';
import { createFlare, createFountains, createLightWaves, createTrail } from '../assets/show/sparks.js';
import { createSwarm } from '../assets/show/swarm.js';
import { BALL_SIZE, createTennisBall, spinBall } from '../assets/tennis-ball.js';
import { createTrophy } from '../assets/trophy.js';
import { quality } from '../core/quality.js';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import { COLORS } from '../map/paint.js';
import { FANFARE, fanfare } from '../music/ceremony.js';
import { brass } from '../music/orchestra.js';
import { outfitColors } from '../tennis/player.js';
import { ACTS, ACT_ORDER } from './acts.js';
import { Ceremony } from './ceremony.js';
import { createDusk } from './dusk.js';

/** Wo der Sieger steht (Meter hinter dem Netz auf der eigenen Seite) und wo der Gegner. */
const HERO = { x: -0.46, z: 2.6 },
  RIVAL = { x: 0.82, z: 2.1 },
  /** Mitte der Lichtbilder über der anderen Platzhälfte. */
  HOME = [0, 9.2, -8],
  beat = (n) => (n * 60) / FANFARE.bpm + 0.12,
  /**
   * Ablauf in Sekunden: Der Ball steigt auf (`rise`), zerspringt am höchsten Ton (`peak`), beim großen Akkord steht das Bild des Orts (`chord`),
   * dann kommt die Überraschung (`act`), zuletzt die Tafel. `deaf`: So lange zählt Tippen nicht, es galt noch dem Spiel.
   */
  CUE = { rise: 0.75, peak: beat(FANFARE.peak), chord: beat(FANFARE.chord), act: beat(FANFARE.chord) + 1.9, deaf: 1.4 },
  FOV = 46,
  WHITE = new THREE.Color('#ffe2b0');

const v = new THREE.Vector3(),
  w = new THREE.Vector3(),
  glow = new THREE.Color();

/**
 * Siegesshow auf dem Platz, nach Matches und Minispielen: Es wird dunkel, der Ball steigt als Komet auf und zerspringt,
 * seine Funken sammeln sich zum Wahrzeichen des Orts, und dann kommt jedes Mal eine andere Überraschung aus acts.js.
 * Erst danach ruft `onEnd` die Tafel, `skip()` springt dorthin.
 *   act: laufende Nummer, sie wählt die Überraschung, id: Bild aus `EMBLEMS`, score: Endstand für das zweite Bild
 *   rival: fehlt nach einem Minispiel, name, year: Gravur auf dem Pokal
 * Ein Ort kann mit `ceremony` festlegen: `water: true` (Perlen statt Feuer und Papier), `acts` (nur diese Überraschungen),
 * `creature` (Bild für den Flug), `exposure` (so viel heller).
 */
export class Victory extends Ceremony {
  constructor({ renderer, post, player, rival, location, id = location.id, score, act = 0, name, year, onEnd, ...o }) {
    super({ ...o, music: fanfare, band: brass, level: 0.7 });
    const { place } = this.world;
    Object.assign(this, { renderer, name, year, onEnd });
    this.style = { exposure: 1, ...location.ceremony };
    this.floor = location.sound.ground;
    this.dusk = createDusk({ world: this.world, renderer, post, exposure: this.style.exposure });
    this.home = new THREE.Vector3(...HOME);
    this.view = { back: 0, up: 0, tilt: 0 };
    this.hero = this.enter(player, { ...HERO, yaw: -0.1, mood: rival ? 'cup' : null, racket: !rival });
    place.focus.set(HERO.x, 1.7, HERO.z);
    if (rival) {
      this.friend = this.enter(rival, { ...RIVAL, yaw: 0.42, mood: 'wonder' });
      this.cup = createTrophy(renderer, { name, year, sky: this.world.atmosphere.horizon });
      this.trash.push(this.cup);
      this.hero.root.add(this.cup.object);
    }

    // Was in jeder Show vorkommt
    this.swarm = this.add(createSwarm());
    this.trail = this.add(createTrail());
    this.flare = this.add(createFlare());
    this.waves = this.add(createLightWaves());
    this.fountains = this.add(createFountains({ at: this.style.water ? [] : [[-1.9, 0, -3, 3.4], [1.9, 0, -3, 3.4], [-3, 0, -7, 4.8], [3, 0, -7, 4.8], [-4.8, 0, -3.5, 4], [4.8, 0, -3.5, 4]] })); // prettier-ignore
    this.ball = createTennisBall(place.ball);
    this.ball.position.set(0.42, BALL_SIZE, 0.9);
    this.add({ object: this.ball });
    const open = !this.style.water && !place.indoor;
    this.shells = open ? Array.from({ length: 6 }, () => this.shell(0.75)) : [];
    this.nova = this.shell(0.3);
    if (!this.style.water)
      this.paper = this.add(
        createConfetti({
          colors: [COLORS.orange, COLORS.teal, COLORS.yellow, COLORS.cream, ...outfitColors(player)],
          ground: place.ground,
          wind: this.world.atmosphere.wind,
        }),
      );

    const list = this.style.acts ?? ACT_ORDER;
    this.act = ACTS[list[act % list.length]](this);
    this.second = score ? lettering(`${score[0]} : ${score[1]}`) : 'crown';
    this.swarm.learn([id, this.second, this.act.picture]);
    this.board = CUE.act + this.act.seconds;
    this.cues = [
      [CUE.rise, () => this.call('rocket', { level: 0.5, far: 0.1, side: 0 })],
      [CUE.peak - 0.72, () => this.hero.feel(rival ? 'lift' : 'champion')],
      [CUE.peak, () => this.burst(id)],
      [CUE.peak + 0.45, () => this.pump()],
      [CUE.peak + 0.7, () => this.friend?.feel('clap')],
      [CUE.chord, () => this.salute(3)],
      [CUE.act - 0.4, () => (this.fountains.power = 0)],
      [CUE.act, () => this.swarm.show(this.act.picture ?? this.second)],
      [CUE.act + 1.4, () => this.salute(2)],
      [CUE.act + 3.1, () => this.salute(2)],
      [this.board, () => this.end()],
    ];
    this.next = this.board + 1.5;
    this.party = this.board + 1;
    this.rect = this.whole();
    this.fit();
    // Wer Bewegung abgeschaltet hat, sieht gleich das fertige Bild
    if (this.calm) this.skip(true);
  }

  // ---------- Bausteine, auch für die Überraschungen ----------
  /** Töne schweigen, während `skip` vorspult. */
  play(name, power) {
    if (!this.rushing) this.sound.play(name, power);
  }
  call(name, o) {
    if (!this.rushing) this.sound.call(name, o);
  }
  shell(dot = 1) {
    const b = createBurst(quality.scatter < 0.5 ? 90 : 150, 1, dot);
    this.add({ object: b.mesh });
    return b;
  }
  /** Gruppe von Bomben am Himmel hinter dem Platz. */
  salute(n) {
    if (this.style.water) return this.world.place.cheer?.();
    for (let i = 0; i < n && this.shells.length; i++) {
      const s = (this.salvo = ((this.salvo ?? -1) + 1) % 6),
        wide = Math.max(1, (this.aspect ?? 1) * 1.7),
        // am Rand, damit das Lichtbild in der Mitte frei steht
        side = (s % 2 ? 1 : -1) * (10 + 6 * Math.random());
      this.queue.push({ in: i * 0.28, shell: this.shells[s], x: side * wide, y: (s % 3 ? 15 : 38) + Math.random() * 7, kind: ['kugel', 'weide', 'ring', 'palme', 'knister'][Math.floor(Math.random() * 5)] }); // prettier-ignore
    }
  }
  queue = [];
  /** Heller Knall mit Lichtblitz an einer Stelle. */
  boom(at, power = 1) {
    this.nova.fire(at, 'kugel', 5.5 * power, '#ffd27a', '#ff8a2a');
    this.flash = 0.75 * power;
    this.flare.object.position.copy(at);
    this.star = power;
    this.call('boom', { level: 0.5, far: 0.15, side: 0 });
    this.call('crackle', { level: 0.3, far: 0.2, side: 0, delay: 0.5 });
  }
  /** Etwas Schweres schlägt auf: Der Boden bebt, eine Lichtwelle läuft los. */
  thud(at, power = 1) {
    this.jolt = this.calm ? 0 : 0.11 * power;
    this.waves.hit(at.x, at.z, 0.9 * power);
    this.trail.spill(v.set(at.x, 0.2, at.z), Math.round(70 * power), 7);
    this.call('boom', { level: 0.55 * power, far: 0.05, side: 0 });
    for (const f of this.figures) f.split();
    this.world.place.ripples?.hit(at.x, at.z, 1.6);
  }
  /** Zwei Konfettikanonen links und rechts vor dem Sieger. */
  shower(n) {
    if (!this.paper) return this.world.place.cheer?.();
    for (const s of [-1, 1]) this.paper.burst([s * 1.9, 0.4, HERO.z - 1.2], [-s * 2.2, 9.5, -0.6], n);
    this.play('pop', 0.8);
  }
  /** Die Stelle, an der die Hände etwas halten: Pokal oder Schläger. */
  grip(out) {
    const { hero } = this;
    if (this.cup) out.copy(this.cup.object.position).y += 0.24;
    else out.set(0, 0.62, 0).applyQuaternion(hero.racket.quaternion).add(hero.racket.position);
    return hero.root.localToWorld(out);
  }
  /** Der Pokal wippt über dem Kopf, ohne dass die Arme vorher sinken. */
  pump() {
    if (!this.cup) return;
    this.hero.feel('pump');
    this.hero.mood.t = 0.13;
  }
  /** Der Ball zerspringt, seine Funken werden das Bild des Orts. */
  burst(id) {
    this.ball.visible = false;
    this.boom(this.home, 1.35);
    this.swarm.burst([0, 0, 0], this.style.water ? 0.8 : 1.1);
    this.swarm.show(id, CUE.chord - CUE.peak);
    this.swarm.flash = 1;
    this.waves.hit(HERO.x, HERO.z, 1);
    this.world.place.ripples?.hit(0, -4, 1.8);
    this.fountains.power = 1;
    this.shower(110);
    this.salute(2);
  }
  end() {
    this.ended = this.time;
    this.onEnd?.();
  }
  /** Springt ans Ende, wenn jemand nicht warten will. */
  skip(now = false) {
    if (this.ended || (!now && this.time < CUE.deaf)) return;
    this.rushing = true;
    const { onEnd } = this;
    this.onEnd = null;
    while (!this.ended) {
      this.time += 1 / 30;
      this.run(1 / 30);
      for (const f of this.figures) f.update(1 / 30);
    }
    this.rushing = false;
    this.jolt = this.flash = 0;
    this.concert.seek(this.time);
    this.onEnd = onEnd;
    onEnd?.();
  }

  // ---------- Kamera ----------
  whole = () => ({ x: 0, y: 0, w: innerWidth, h: innerHeight });
  /** Erst gehört der Show das ganze Fenster, mit der Tafel fährt das Bild in den freien Teil daneben. */
  fit() {
    const want = this.whole();
    if (this.ended) Object.assign(want, this.free());
    const k = this.ended && !this.calm ? smoothstep(0, 1.1, this.time - this.ended) : 1,
      r = this.rect;
    if (!this.ended) this.start = want;
    for (const key of ['x', 'y', 'w', 'h']) r[key] = lerp(this.start?.[key] ?? want[key], want[key], k);
    super.fit(FOV, r);
  }
  frame(aspect) {
    this.aspect = aspect;
    const half = Math.tan((FOV * Math.PI) / 360);
    // Beide passen nebeneinander ins Bild, das Lichtbild füllt darüber fast die ganze Breite
    this.far = Math.max(6.9, 1.35 / (half * aspect));
    this.size = Math.min(8.8, 2 * half * aspect * (this.far + HERO.z - HOME[2]) * 0.86);
  }
  eye() {
    const t = this.calm ? 20 : this.time,
      { back, up, tilt } = this.view,
      rise = smoothstep(CUE.rise * 0.6, CUE.peak, t),
      turn = lerp(0.3, 0, smoothstep(0, CUE.chord, t)) - 0.05 * Math.sin(Math.max(0, t - CUE.chord) * 0.22),
      d = this.far * lerp(0.72, 1, rise) + back,
      shake = (this.jolt ?? 0) * Math.sin(t * 61),
      pitch = lerp(-0.03, 0.262, rise) + tilt + shake * 0.35;
    this.at.set(Math.sin(turn) * d * 0.8, lerp(0.5, 0.92, rise) + up + shake, HERO.z + Math.cos(turn) * d);
    this.look.set(this.at.x - Math.sin(turn * 0.8) * 10, this.at.y + Math.tan(pitch) * 10, this.at.z - Math.cos(turn * 0.8) * 10); // prettier-ignore
    return this.at;
  }
  at = new THREE.Vector3();

  // ---------- Ablauf ----------
  update(dt) {
    this.time += dt;
    this.world.update(dt, this.camera);
    this.concert.update(dt);
    this.run(dt);
    for (const f of this.figures) f.update(dt);
    if (this.ended && this.time - this.ended < 1.4) this.fit();
    this.aim();
  }
  run(dt) {
    const { dusk, swarm, time: t } = this;
    dusk.set(this.calm ? 1 : smoothstep(0.1, CUE.peak - 0.2, t));
    while (this.cues.length && t > this.cues[0][0]) this.cues.shift()[1]();
    if (t < CUE.peak) this.comet(dt);
    if (t > CUE.act) this.act.play(t - CUE.act, dt);
    // Danach jubelt der Sieger alle paar Sekunden noch einmal, und am Himmel geht es weiter
    if (t > this.next) {
      this.next += 4.6;
      this.pump();
      this.salute(1 + Math.floor(Math.random() * 2));
    }
    if (!this.fly) {
      swarm.object.position.copy(this.home).y += (this.raise ?? 0) + 0.12 * Math.sin(t * 0.9);
      swarm.object.rotation.set(0, 0.2 * Math.sin(t * 0.55), 0);
    }
    swarm.object.scale.setScalar(lerp(this.size, 6.4, this.fly ?? 0));
    swarm.dots = lerp(1, 0.5, this.fly ?? 0);

    let light = 0;
    glow.setRGB(0, 0, 0);
    for (const q of [...this.queue])
      if ((q.in -= dt) <= 0) {
        this.queue.splice(this.queue.indexOf(q), 1);
        const gold = q.kind === 'weide' || q.kind === 'palme',
          a = gold ? '#ffb85a' : SHELL_COLORS[Math.floor(Math.random() * SHELL_COLORS.length)];
        q.shell.fire(v.set(q.x, q.y, -52), q.kind, 7 + Math.random() * 5, a, gold ? '#ff7a2a' : a);
        this.call('boom', { level: 0.3, far: 0.55, side: clamp(q.x / 30, -1, 1), delay: 0.12 });
        if (q.kind === 'knister') this.call('crackle', { level: 0.2, far: 0.5, side: 0, delay: 0.9 });
      }
    for (const b of [...this.shells, this.nova]) {
      b.gain = dusk.gain * 0.9;
      b.update(dt);
      light += b.light;
      glow.add(w2.copy(b.color).multiplyScalar(b.light));
    }
    if (light > 0.001) glow.multiplyScalar(1 / light);
    glow.lerp(WHITE, 0.45);
    // Das Lichtbild selbst scheint auf den Platz
    light = Math.min(1.4, light) + 0.4 * smoothstep(CUE.peak, CUE.chord, t);
    this.flash = Math.max(0, (this.flash ?? 0) * Math.exp(-5 * dt) - 0.02 * dt);
    this.jolt = damp(this.jolt ?? 0, 0, 5, dt);
    dusk.glow(light, glow, this.calm ? 0 : this.flash);
    this.star = damp(this.star ?? 0, 0, 3.4, dt);
    if (t > CUE.peak) Object.assign(this.flare, { size: 9 * this.star + 2, power: this.star * 1.6 });
    for (const o of [swarm, this.trail, this.flare, this.waves, this.fountains]) {
      o.gain = dusk.gain;
      o.update(dt);
    }
    if (this.paper) {
      if (t > CUE.peak + 0.6 && t < this.party && Math.random() < dt * 22) this.paper.rain([0, 5.5, 0.6], 3, 1);
      this.paper.update(dt);
    }
    if (this.cup) {
      const { armR, armL } = this.hero,
        c = this.cup.object;
      c.position.addVectors(armR.at, armL.at).multiplyScalar(0.5);
      this.cup.gain = dusk.gain;
      c.rotation.set(-0.06, 0.03 * Math.sin(t * 2.1), 0.03 * Math.sin(t * 1.7));
    }
  }
  /** Der Siegball beginnt zu glühen, zittert und schießt hinauf. */
  comet(dt) {
    const { ball, home, time: t } = this,
      k = clamp((t - CUE.rise) / (CUE.peak - CUE.rise)),
      e = k * k * (1.6 - 0.6 * k);
    v.copy(ball.position);
    ball.position.set(
      lerp(0.42, home.x, e) + Math.sin(k * 9) * 0.5 * Math.sin(k * 3.14),
      0.045 + (home.y - 0.045) * e + (t < CUE.rise ? Math.abs(Math.sin(t * 22)) * 0.05 * t : 0),
      lerp(0.9, home.z, e),
    );
    if (dt) spinBall(ball, w.subVectors(ball.position, v).multiplyScalar(1 / dt), dt);
    ball.material.emissiveIntensity = 0.5 + 3.5 * smoothstep(0, CUE.rise, t) * this.dusk.gain;
    // Weit weg wird das Licht größer statt kleiner
    ball.scale.setScalar(1 + 3.4 * k);
    this.flare.object.position.copy(ball.position);
    Object.assign(this.flare, {
      size: 0.5 + 2.6 * k,
      power: smoothstep(0.1, CUE.rise, t) * (0.7 + 0.15 * Math.sin(t * 40)),
    });
    const steps = Math.ceil(v.distanceTo(ball.position) / 0.12);
    for (let i = 1; i <= steps; i++)
      this.trail.spill(
        w.lerpVectors(v, ball.position, i / steps),
        Math.max(1, Math.round((dt * 420) / steps)),
        0.9 + k,
      );
  }
}
const w2 = new THREE.Color();
