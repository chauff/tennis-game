import * as THREE from 'three';
import { createPearlChart } from '../assets/sea/pearl-chart.js';
import { createFlare, createLightWaves, createTrail } from '../assets/show/sparks.js';
import { createSwarm } from '../assets/show/swarm.js';
import { clamp, lerp, smoothstep } from '../core/noise.js';
import { ODE, ode } from '../music/ceremony.js';
import { dream } from '../music/orchestra.js';
import { Ceremony } from './ceremony.js';

/** Schläge der Musik, an denen etwas geschieht. */
const BEAT = 60 / ODE.bpm,
  FIRST = ODE.intro,
  CUE = {
    night: [0.5, 7],
    ring: [FIRST + 12, FIRST + 16],
    // Die letzte Perle: steigt auf, steht als Baiae im Sternbild, sinkt in die Hände
    rise: [FIRST + 16, FIRST + 21],
    fall: [FIRST + 23.5, FIRST + 30],
    board: FIRST + 34.5,
  },
  /** Schläge, auf denen die Orte landen: zwölf Viertel, und was darüber hinausgeht, schlüpft auf Achtel am Ende der Takte dazwischen. */
  landings = (n) => [...Array(12).keys(), ...[3.5, 7.5, 11.5, 1.5, 5.5, 9.5, 2.5, 6.5, 10.5, 0.5, 4.5, 8.5].slice(0, Math.max(0, n - 12))].sort((a, b) => a - b), // prettier-ignore
  /** So viele Schläge braucht eine Perle von der Muschel bis an ihren Platz. */
  FLIGHT = 3.4,
  FOV = 46,
  /** So weit hinter dem Netz stehen die beiden. */
  HERO_Z = 9.4,
  /** Abstand des Sternbilds von der Kamera. */
  DISTANCE = 25;

const v = new THREE.Vector3(),
  w = new THREE.Vector3(),
  ease = (t) => t * t * (3 - 2 * t);

/**
 * Ende der ganzen Reise, unter Wasser in Baiae: Es wird Nacht, aus der Riesenmuschel steigt für jeden Ort eine Perle auf,
 * im Takt der „Ode an die Freude“ setzen sie sich zur Rundreise zusammen, und die letzte sinkt dem Spieler in die Hände.
 * `stops` wie bei `createPearlChart`. Der Ort muss `night`, `shell`, `pearls` und `ripples` liefern. `onEnd` ruft die Tafel auf den Plan.
 */
export class Finale extends Ceremony {
  constructor({ stops, player, friend, onEnd, ...o }) {
    super({ ...o, music: ode, band: dream, level: 0.75 });
    this.onEnd = onEnd;
    this.stops = stops;
    this.tour = stops.filter((s) => !s.last).length;
    this.lands = landings(this.tour);
    this.hero = this.enter(player, { mood: 'wonder' });
    this.friend = this.enter(friend, { yaw: 0.12, mood: 'wonder' });
    this.chart = createPearlChart(stops);
    this.scene.add(this.chart.object);
    this.lit = new Set();
    // Wenn die letzte Perle in den Händen liegt, wird aus ihrem Licht eine Krone
    this.crown = this.add(createSwarm());
    this.crown.learn(['crown']);
    this.sparks = this.add(createTrail({ color: '#ffb8ec', life: 2, fall: -0.3 }));
    this.flare = this.add(createFlare({ color: '#ffc9f2' }));
    this.waves = this.add(createLightWaves({ color: '#ffb0f0' }));
    const { shell } = this.world.place,
      { pearl, lamp, halo } = shell.userData;
    this.source = shell.localToWorld(pearl.position.clone());
    Object.assign(this, { lamp, halo, lampAt: lamp.position.clone(), lampPower: lamp.intensity });
    // Vor dem Sternbild schwimmt niemand mehr durchs Bild
    this.world.place.calm = true;
    this.eyeAt = new THREE.Vector3();
    // Wer Bewegung abgeschaltet hat, sieht gleich das fertige Bild
    if (this.calm) this.concert.seek(CUE.board * BEAT);
    this.fit();
  }
  get beat() {
    return Math.max(0, this.concert.t) / BEAT;
  }
  /** Springt ans Ende, wenn jemand nicht warten will. */
  skip() {
    if (this.beat < CUE.board) this.concert.seek(CUE.board * BEAT);
  }

  /** Quer steht die Tafel rechts daneben, auf dem Handy legt sie sich später unten über das Bild. */
  fit() {
    const { w } = this.free();
    super.fit(FOV, { x: 0, y: 0, w, h: innerHeight });
  }
  /** Das Sternbild steht über der Tafel im freien Wasser, vorn unten schauen die beiden hinauf. */
  frame(aspect) {
    const tall = 2 * Math.tan((FOV * Math.PI) / 360) * DISTANCE,
      [W, H] = this.chart.size,
      high = tall * Math.min(0.56, this.free().h / innerHeight - 0.1),
      wide = tall * aspect * 0.95,
      // Quer darf die Karte in die Breite gehen
      stretch = clamp((wide / high) * (H / W), 1, 2.1),
      s = Math.min(high / H, wide / W / stretch),
      c = this.chart.object,
      side = clamp((aspect - 0.5) / 1.2);
    this.chart.stretch = stretch;
    this.scale = s;
    this.pitch = 0.2;
    this.home = new THREE.Vector3(0.1 * side, 1.32, HERO_Z + lerp(5, 3.7, side));
    this.side = side;
    // Quer stehen sie links von der Mitte, wo auf der Karte nur Meer ist
    this.hero.root.position.set(lerp(-0.46, -1.02, side), 0, HERO_Z);
    this.friend.root.position.set(lerp(0.42, -0.14, side), 0, HERO_Z - 0.25);
    this.camera.position.copy(this.home);
    this.camera.rotation.set(this.pitch, 0, 0, 'YXZ');
    this.camera.updateMatrixWorld();
    c.position.set(0, tall * 0.472 - (H * s) / 2, -DISTANCE).applyMatrix4(this.camera.matrixWorld);
    c.quaternion.copy(this.camera.quaternion);
    c.scale.setScalar(s);
    c.updateMatrixWorld();
  }
  eye() {
    // Langsame Fahrt von den beiden weg, danach kaum merkliches Schweben
    const t = this.calm ? 0 : this.time,
      back = this.calm ? 1 : ease(clamp(this.beat / 9)),
      { x, y, z } = this.home,
      sway = 0.12 * back;
    this.eyeAt.set(x + lerp(0.8 * this.side, 0, back) + Math.sin(t * 0.21) * sway, lerp(1.05, y, back) + Math.sin(t * 0.17) * sway * 0.4, z - lerp(1.1, 0, back)); // prettier-ignore
    this.look.set(this.eyeAt.x * lerp(0.4, 1, back) - lerp(0.8 * this.side, 0, back), this.eyeAt.y + Math.tan(this.pitch * lerp(0.5, 1, back)) * 20, this.eyeAt.z - 20); // prettier-ignore
    return this.eyeAt;
  }

  /** Ein Ort geht auf: Perlen sprudeln, eine Lichtwelle läuft über den Platz. */
  light(i) {
    if (this.lit.has(i)) return;
    this.lit.add(i);
    const { ripples } = this.world.place,
      x = this.stops[i].last ? 0 : ((i % 5) - 2) * 1.6;
    ripples.hit(x, this.stops[i].last ? HERO_Z : -3 - (i % 4) * 3, this.stops[i].last ? 1.6 : 0.8);
  }

  /** Wie viele Perlen der Faden nach `ring` Schlägen verbindet, zwischen zwei Landungen fließend. */
  threaded(ring) {
    const at = this.lands,
      k = at.findIndex((l) => l > ring);
    if (k < 0) return this.tour - 1;
    return k ? k - 1 + (ring - at[k - 1]) / (at[k] - at[k - 1]) : 0;
  }
  play(dt) {
    const { place } = this.world,
      { beat, chart, stops } = this,
      done = this.calm ? 1 : ease(clamp((beat - CUE.night[0]) / (CUE.night[1] - CUE.night[0])));
    place.night(done);
    // Die Orte der Rundreise im Takt der Melodie
    let nr = 0;
    stops.forEach((s, i) => {
      const p = chart.state[i];
      if (s.last) return;
      const land = FIRST + this.lands[nr],
        u = clamp((beat - land + FLIGHT) / FLIGHT);
      this.fly(p.pos, chart.home(i, w), u, nr++);
      p.size = smoothstep(0, 0.12, u) * lerp(0.75, 1, u);
      const hit = beat - land;
      p.bright = (s.lit ? 0.55 * smoothstep(0.02, 0.3, u) : 0.12) + (hit > 0 && s.lit ? 1 + 1.2 * Math.exp(-hit * 1.1) : 0); // prettier-ignore
      p.name = clamp(hit * 0.9) * (s.lit ? 1 : 0.5);
      if (hit > 0) this.light(i);
    });
    const ring = beat - FIRST;
    // Der Faden folgt den Perlen und schließt sich am Ende zum Kreis
    chart.reach = this.threaded(ring) + clamp((beat - CUE.ring[0]) / 1.6);
    chart.flash = Math.exp(-Math.max(0, beat - CUE.ring[0] - 1.6) * 0.7) * (beat > CUE.ring[0] + 1.6 ? 1 : 0) + Math.exp(-Math.max(0, beat - CUE.fall[1]) * 0.5) * (beat > CUE.fall[1] ? 1.2 : 0); // prettier-ignore
    this.last(beat);
    chart.update(dt, this.scale);
    this.star = (this.star ?? 0) * Math.exp(-2.2 * dt);
    if (this.hands && this.joy) {
      this.crown.object.position.copy(this.hands).y += 0.1;
      this.crown.object.rotation.y = 0.35 * Math.sin(this.time * 0.8);
      this.flare.object.position.copy(this.hands);
      if (!this.calm && Math.random() < dt * 14) this.sparks.spill(this.hands, 1, 1.4);
    }
    Object.assign(this.flare, { size: 1.6 + 6 * this.star, power: this.joy ? 0.22 + 1.5 * this.star : 0 });
    for (const o of [this.crown, this.sparks, this.flare, this.waves]) o.update(dt);

    // Zwischendurch perlt es überall, am Ende in Fülle
    this.due = (this.due ?? 0) - dt;
    if (this.due < 0 && !this.calm) {
      const rich = beat > CUE.fall[1];
      this.due = rich ? 0.35 : 0.9;
      place.pearls.burst(
        { x: (Math.random() - 0.5) * 15, y: 0.1, z: 5 - Math.random() * 22 },
        { count: rich ? 16 : 9, size: 0.055, spread: 1.5, rise: 5 + Math.random() * 5, life: 5 },
      );
    }
    if (beat > CUE.board && !this.ended) {
      this.ended = true;
      this.onEnd();
    }
  }

  /** Bahn von der Muschel an den Platz `home` im Sternbild: erst hinauf, dann in weitem Bogen hinüber. */
  fly(out, home, u, k) {
    const c = this.chart.object,
      e = ease(u),
      swirl = Math.sin(u * Math.PI) * 2.4,
      a = k * 2.4 + u * 5;
    c.worldToLocal(v.copy(this.source));
    out.set(
      lerp(v.x, home.x, e) + (Math.cos(a) * swirl) / this.scale,
      lerp(v.y, home.y, Math.sqrt(e) * 0.4 + e * 0.6) + (Math.sin(a) * swirl * 0.5) / this.scale,
      lerp(v.z, home.z, e),
    );
  }

  /** Die letzte Perle gehört dem Spieler. Ihr Licht kommt von der Lampe der Riesenmuschel, die mit ihr wandert. */
  last(beat) {
    const i = this.stops.findIndex((s) => s.last);
    if (i < 0) return;
    const { shell } = this.world.place,
      p = this.chart.state[i],
      up = clamp((beat - CUE.rise[0]) / (CUE.rise[1] - CUE.rise[0])),
      down = clamp((beat - CUE.fall[0]) / (CUE.fall[1] - CUE.fall[0])),
      h = this.hero;
    this.fly(p.pos, this.chart.home(i, w), up, 3);
    if (down > 0) {
      // Zwischen die offenen Hände, dort schwebt sie
      v.addVectors(h.armR.at, h.armL.at).multiplyScalar(0.5);
      v.y += 0.24 + 0.03 * Math.sin(this.time * 1.8);
      h.root.localToWorld(v);
      this.hands = this.hands ?? v.clone();
      this.hands.lerp(v, 0.2);
      const e = ease(down);
      this.chart.object.localToWorld(w.copy(p.pos));
      w.x = lerp(w.x, this.hands.x, e) + Math.sin(down * 7) * (1 - down) * 1.1 * Math.min(1, down * 4);
      w.y = lerp(w.y, this.hands.y, e);
      w.z = lerp(w.z, this.hands.z, e);
      this.chart.object.worldToLocal(p.pos.copy(w));
      if (!this.reached) {
        this.reached = true;
        h.feel('receive');
      }
    }
    // In den Händen ist sie eine Handvoll groß, im Sternbild so groß wie die anderen
    p.size = smoothstep(0, 0.1, up) * lerp(1.45, 0.1 / (27 * this.scale), ease(down));
    p.bright =
      1.15 * smoothstep(0, 0.2, up) +
      0.9 * Math.exp(-Math.max(0, beat - CUE.fall[1]) * 0.8) * (beat > CUE.fall[1] ? 1 : 0);
    p.name = clamp((beat - CUE.rise[1]) * 1.2);
    if (beat > CUE.rise[1]) this.light(i);
    if (beat > CUE.fall[1] && !this.joy) {
      this.joy = true;
      const { place } = this.world;
      this.crown.object.scale.setScalar(1.05);
      this.crown.dots = 1.1;
      this.crown.burst([0, 0, 0], 5);
      this.crown.show('crown', this.calm ? 0.01 : 2.6);
      this.crown.flash = 1;
      if (!this.calm) {
        this.star = 1;
        this.sparks.spill(this.hands, 260, 6);
        this.waves.hit(this.hands.x, HERO_Z, 1.4);
      }
      this.sound.call('boom', { level: 0.35, far: 0.4, side: 0 });
      this.sound.call('crackle', { level: 0.25, far: 0.3, side: 0, delay: 0.3 });
      place.ripples.hit(h.root.position.x, HERO_Z - 0.4, 1.8);
      place.cheer();
      if (!this.calm) for (let k = 0; k < 5; k++) place.pearls.burst({ x: h.root.position.x + (k - 2) * 1.4, y: 0.1, z: HERO_Z - 1.2 - (k % 2) }, { count: 26, size: 0.06, spread: 1.6, rise: 6, life: 5 }); // prettier-ignore
      this.friend.feel('clap');
    }
    // Lampe der Muschel fährt mit der Perle mit
    if (up > 0) {
      this.chart.object.localToWorld(w.copy(p.pos));
      const near = ease(down);
      shell.worldToLocal(w);
      this.lamp.position.copy(this.lampAt).lerp(w, ease(clamp(up * 3)));
      if (down > 0.9) this.lamp.position.z -= 0.25;
      this.lamp.intensity = this.lampPower * lerp(1, 0.12, near);
    }
  }
}
