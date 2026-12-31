import * as THREE from 'three';
import { damp } from '../core/noise.js';
import { Figure } from './figure.js';

/** Er steht schräg hinter der Maschine (Meter von ihrer Mitte), damit man seine Kleidung ganz sieht, und dreht sich zu ihr. `BODY`: so breit und hoch ist er für den Ball. */
const BEHIND = 0.52,
  BESIDE = 0.56,
  TURNED = 0.62,
  BODY = [0.2, 0.86, 0.15];

/** Wer die Ballmaschine bedient: steht dahinter, legt Bälle nach, löst aus, schiebt sie weiter und zuckt zusammen, wenn sie getroffen wird. */
export class Operator {
  /** `side`: 1 steht rechts hinter der Maschine, -1 links, aus Sicht des Spielers. */
  constructor(look, side = 1) {
    this.side = side;
    this.fig = new Figure(look);
    this.fig.root.remove(this.fig.racket);
    this.body = { at: this.fig.root.position, turn: 0, half: BODY, back: 0.2 };
    this.was = null;
    this.move = new THREE.Vector3();
    this.next = 0.6 + Math.random();
    this.fig.feel('tend');
  }
  /** `spot` und `turn`: wo die Maschine steht und wohin sie zeigt. */
  place(spot, turn) {
    const { root } = this.fig;
    root.rotation.y = turn + Math.PI - TURNED * this.side;
    root.position
      .set(BESIDE * this.side, 0, -BEHIND)
      .applyAxisAngle(root.up, turn)
      .add(spot);
    this.body.turn = turn;
  }
  /** Zeigt eine Weile `mood`, dann arbeitet er weiter. */
  act(mood, seconds) {
    if (this.over) return;
    this.fig.feel(mood);
    this.left = seconds;
  }
  /** Löst einen Wurf aus. */
  fire() {
    this.act('press', 0.45);
    this.next = 0.9 + Math.random() * 0.6;
  }
  /** Ein Ball hat ihn oder die Maschine getroffen. */
  startle() {
    this.act('duck', 0.75);
  }
  /** Das Spiel ist vorbei. */
  end(won) {
    this.fig.feel(won ? 'clap' : 'tend');
    this.over = true;
  }
  update(dt) {
    const { root } = this.fig,
      at = root.position;
    if (this.was && dt) this.move.copy(at).sub(this.was).divideScalar(dt).applyAxisAngle(root.up, -root.rotation.y);
    (this.was ??= new THREE.Vector3()).copy(at);
    if (this.move.length() < 0.15) this.move.set(0, 0, 0);
    if (this.left > 0 && (this.left -= dt) <= 0) this.fig.feel('tend');
    else if (!(this.left > 0) && (this.next -= dt) < 0) {
      this.act('refill', 0.8);
      this.next = 1.6 + Math.random() * 2;
    }
    this.fig.glance = damp(this.fig.glance, 0, 5, dt);
    this.fig.update(dt, this.move);
  }
}
