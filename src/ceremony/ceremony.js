import * as THREE from 'three';
import { Concert } from '../music/concert.js';
import { Figure } from '../tennis/figure.js';

/**
 * Szene nach dem Spiel: Der Ort bleibt stehen, das Spiel wird abgeräumt, und eine eigene Kamera schaut auf Figuren, die nur dafür da sind.
 * Siegerehrung und Finale erweitern sie um `play(dt)` und `frame()`. Die Tafel mit Text und Knöpfen liegt daneben (`src/ui/result.js`),
 * `free()` nennt den Teil des Fensters, den sie frei lässt: { x, y, w, h } in Bildpunkten.
 */
export class Ceremony {
  constructor({ world, camera, sound, free, music, band, level = 0.8 }) {
    Object.assign(this, { world, camera, sound, free });
    this.scene = world.scene;
    this.time = 0;
    this.figures = [];
    this.trash = [];
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.look = new THREE.Vector3();
    world.clear();
    this.concert = new Concert(sound, { program: [music], band, pause: Infinity, first: 0.12, level, wet: 0.3, solo: true }); // prettier-ignore
  }

  /** Stellt eine Figur auf. `yaw` 0 blickt nach hinten (-z), π zur Kamera. */
  enter(look, { x = 0, z = 0, yaw = 0, mood = null, racket = false } = {}) {
    const fig = new Figure(look),
      { place, stage } = this.world;
    fig.root.position.set(x, 0, z);
    fig.root.rotation.y = yaw;
    fig.racket.visible = racket;
    fig.halt();
    fig.feel(mood);
    // Schon im ersten Bild steht die Haltung
    for (let i = 0; i < 40; i++) fig.update(1 / 30);
    stage.add(fig.root);
    place.players.push(fig.root.position);
    this.figures.push(fig);
    return fig;
  }
  add(o) {
    this.world.stage.add(o.object);
    if (o.dispose) this.trash.push(o);
    return o;
  }

  /** Richtet die Kamera so ein, dass der freie Teil des Fensters ein ganzes Bild ist. `frame(Seitenverhältnis)` legt fest, was darin wo steht. */
  fit(fov = 30, { x, y, w, h } = this.free()) {
    const c = this.camera;
    c.fov = fov;
    c.setViewOffset(w, h, -x, -y, innerWidth, innerHeight);
    c.updateProjectionMatrix();
    this.frame(w / h);
    this.aim();
  }
  /** Setzt die Kamera auf `eye` mit Blick auf `look`. */
  aim() {
    this.camera.position.copy(this.eye());
    this.camera.lookAt(this.look);
    this.camera.updateMatrixWorld();
  }

  update(dt) {
    this.time += dt;
    this.world.update(dt, this.camera);
    this.concert.update(dt);
    this.play(dt);
    for (const f of this.figures) f.update(dt);
    this.aim();
  }
  dispose() {
    this.concert.dispose();
    for (const o of this.trash) o.dispose();
  }
}
