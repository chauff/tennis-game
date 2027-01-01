import * as THREE from 'three';
import { clamp } from '../core/noise.js';
import { COLORS, LETTERING } from '../map/paint.js';
import { createPopups } from '../assets/bullseye.js';
import { createCrosshair } from '../assets/crosshair.js';
import { createSnowman, createSnowball, SNOWMAN_HP } from '../assets/snowman.js';
import { createBursts } from '../assets/burst.js';
import { Drill } from './drill.js';

const AT = new THREE.Vector3(0, 0, -7.5),
  SIZE = 0.68,
  AIM_SPEED = 3.2,
  MIDDLE = 2.4 * SIZE;

/** Schneeballschlacht: Der Schneemann steht still und zerbröselt Treffer für Treffer. */
export default class Schneemann extends Drill {
  static title = 'Schneemann';
  static goal = (o) => `Zerstöre den Schneemann in ${o.seconds} Sekunden.`;
  // Schneebälle zerplatzen am Boden, deshalb kommen sie direkt aus der Luft
  static volley = true;
  static machineLook = ['#7a2b2b', '#f4f7fb'];
  static machineAt = [-3.6, -6];
  /** Die Maschine fährt nach jedem Ball woanders hin, mal links, mal rechts vom Schneemann. */
  static roam = { x: [1.5, 3.9], z: [-6.6, -3.4], step: [1.6, 4.8], cross: -5.3 };

  build() {
    const s = this.world.stage;
    this.man = createSnowman();
    this.man.object.position.copy(AT);
    this.man.object.scale.setScalar(SIZE);
    s.add(this.man.object);
    this.pops = createPopups(s, LETTERING);
    this.bursts = createBursts(s);
    this.power = 1;
    this.cross = createCrosshair();
    this.cross.scale.setScalar(0.8);
    s.add(this.cross);
    this.useBall(createSnowball(), '#dfeaf6');
    const splat = (p) => {
      this.bursts.at(p, 0.6);
      this.rally.hideBall();
    };
    this.rally.on.bounce = splat;
    this.rally.on.net = () => splat(this.rally.ball.pos.clone());
  }
  get percent() {
    return Math.min(100, Math.round((1 - this.man.left / SNOWMAN_HP) * 100));
  }
  show() {
    this.ui.points({
      time: this.time,
      total: this.options.seconds,
      done: this.percent,
      goal: '100 %',
      label: `Schneemann zu ${this.percent} Prozent zerstört`,
    });
  }
  summary() {
    return this.man.left
      ? `Der Schneemann ist zu ${this.percent} % zerstört`
      : `Vom Schneemann ist nur noch ein Haufen Schnee übrig, ${this.time.toFixed(1).replace('.', ',')} Sekunden vor Schluss`;
  }
  /** Punkt, auf den das Fadenkreuz zeigt. */
  get spotted() {
    const { x, y } = this.sight;
    return { x: x * AIM_SPEED, y: clamp(MIDDLE + y * AIM_SPEED, 0.3, 5) };
  }
  shot(type, quality) {
    this.power = 0.85 + quality * 1.15;
    return { to: { ...this.spotted, z: AT.z + 0.6 }, speed: 27, sigma: 0.7 };
  }
  tag() {
    return { power: this.power };
  }

  /** Zerplatzt an Boden, Netz oder Schneewall. */
  stopped(f) {
    this.landed(f);
  }
  landed(f) {
    // Die Schneebank hat den Ball beim Kontakt bereits angehalten.
    if (f.down) return;
    f.down = true;
    this.bursts.at(f.ball.pos, 0.7);
    this.sound.play('snow', 0.6);
    f.ball.live = false;
  }

  fly(f, before) {
    const b = f.ball,
      h = this.man.trace(before.clone().sub(AT).divideScalar(SIZE), b.pos.clone().sub(AT).divideScalar(SIZE));
    if (!h) return;
    const p = h.point.clone().multiplyScalar(SIZE).add(AT),
      r = this.man.hit(h, f.power);
    b.live = false;
    this.bursts.at(p, 1.3);
    this.sound.play('snow');
    this.show();
    if (r.gone) {
      this.bursts.at(p, 2.4);
      this.sound.play('snow', 1.6);
      this.sound.play('bounce-wood', 0.5);
    }
    this.pops.add(
      r.gone ? `${r.part.name} weg!` : f.power > 1.8 ? 'Wumm!' : 'Paff!',
      r.gone ? COLORS.yellow : '#ffffff',
      p.x + (r.gone ? 0 : p.x < 0 ? -1.9 : 1.9),
      p.y + (r.gone ? 1.1 : 0.3),
      p.z + 0.5,
      r.gone ? 1.5 : 0.95,
    );
    if (r.done) this.finish(true, 'Alles weg!');
  }

  dispose() {
    this.man.dispose();
  }
  play(dt) {
    const at = this.spotted;
    this.cross.position.set(at.x, at.y, AT.z + 1.3);
    this.cross.visible = !this.finished;
    if (this.man.update(dt) > 1) {
      this.sound.play('snow', 0.9);
      this.bursts.at(new THREE.Vector3(AT.x, 0.4, AT.z + 0.8), 1.2);
    }
    this.pops.update(dt);
    this.bursts.update(dt);
  }
}
