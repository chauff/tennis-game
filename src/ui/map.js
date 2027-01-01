import * as THREE from 'three';
import { damp, clamp } from '../core/noise.js';
import { createCourtyard, onWall, CLOSE, FRAME } from '../map/courtyard.js';
import { stopName } from '../map/labels.js';
import { paintMural, states } from '../map/mural.js';

/** „2 von 4 geschafft“ */
export const doneOf = (progress, i) => {
  const t = progress.tasks(i);
  return `${t.filter((x) => x.done).length} von ${t.length} geschafft`;
};
const NAMES = { locked: 'gesperrt', open: 'offen', done: 'geschafft' },
  v = new THREE.Vector3();

/** Die Karte: Europa als Wandbild in einem Innenhof. Die Orte sind Knöpfe, die über der 3D-Szene liegen. */
export class MapView {
  constructor(root, engine, looks) {
    this.root = root;
    this.engine = engine;
    this.looks = looks;
    this.time = 0;
    this.flat = true; // gemalte Ansicht, keine Nachbearbeitung
    this.sway = [0, 0];
    this.goal = [0, 0];
    this.stops = [];
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && !this.calm)
        this.goal = [e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5];
    });
  }
  get scene() {
    return this.yard.scene;
  }

  /** Malt den Spielstand auf die Wand und zeigt die Szene. */
  async show(state) {
    this.state = state;
    await Promise.race([document.fonts?.load('40px Knewave'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
    this.yard ??= createCourtyard(...this.looks);
    paintMural(this.yard.mural, state);
    this.yard.map.needsUpdate = true;
    this.buttons();
    this.fit();
  }

  buttons() {
    const { route, progress, selected, onSelect } = this.state,
      st = states(route, progress),
      focus = document.activeElement?.dataset?.stop;
    this.stops = route.map((s, i) => {
      const b = document.createElement('button');
      b.className = `stop${i === selected ? ' sel' : ''}`;
      b.dataset.stop = i;
      const name = stopName(s, i, st[i] === 'locked');
      b.setAttribute(
        'aria-label',
        `${name === '?' ? 'Fragezeichen' : name}, ${NAMES[st[i]]}${st[i] === 'locked' ? '' : `, ${doneOf(progress, i)}`}`,
      );
      b.setAttribute('aria-pressed', i === selected);
      b.onclick = () => onSelect(i);
      return { b, at: onWall(s.at) };
    });
    this.root.replaceChildren(...this.stops.map((s) => s.b));
    if (focus !== undefined) this.stops[focus]?.b.focus({ preventScroll: true });
  }

  /** Rückt die Kamera so, dass das ganze Wandbild neben oder über die Tafel passt. */
  fit() {
    const cam = this.engine.camera,
      box = this.root.getBoundingClientRect(),
      w = Math.max(1, box.width),
      h = Math.max(1, box.height),
      close = innerWidth <= 860,
      [l, r, b, t] = close ? CLOSE : FRAME;
    this.size = [w, h];
    cam.fov = 34;
    cam.setViewOffset(w, h, 0, 0, innerWidth, innerHeight);
    const dist =
      (Math.max((t - b) / 2, (r - l) / 2 / (w / h)) / Math.tan((cam.fov * Math.PI) / 360)) * (close ? 1 : 1.04);
    // fast gerade von vorn, sonst verzerrt die Perspektive die Karte
    this.look = new THREE.Vector3((l + r) / 2, (t + b) / 2, 0);
    this.eye = close ? this.look.clone().setZ(dist) : new THREE.Vector3(0.5, this.look.y - 1.6, dist);
    cam.updateProjectionMatrix();
    this.aim();
  }
  aim() {
    const cam = this.engine.camera,
      [x, y] = this.sway;
    cam.position.set(this.eye.x + x * 1.5, Math.max(1.2, this.eye.y - y * 0.8), this.eye.z);
    cam.lookAt(this.look);
    cam.updateMatrixWorld();
    const [w, h] = [innerWidth, innerHeight];
    for (const s of this.stops) {
      v.copy(s.at).project(cam);
      s.b.style.transform = `translate(${(((v.x + 1) / 2) * w).toFixed(1)}px, ${(((1 - v.y) / 2) * h).toFixed(1)}px)`;
    }
  }
  update(dt) {
    this.time += dt;
    this.sway = this.sway.map((s, i) => damp(s, clamp(this.goal[i], -0.5, 0.5), 3, dt));
    this.aim();
    this.yard.update(this.calm ? 0 : dt, this.calm ? 0 : this.time);
  }
}
