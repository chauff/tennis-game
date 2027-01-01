import { Rally } from '../tennis/rally.js';
import { FixedCamera } from '../tennis/camera.js';
import { countdown, INTRO } from './countdown.js';
import { Aim, DRILL_TIME, REACH } from '../tennis/aim.js';

/** Was alle Minispiele gemeinsam haben: Ballwechsel, Zielen, die feste Kamera des Orts, Countdown und Ende. `static title` und `static goal(options)`: Name und Ziel in einem Satz, beides steht einmal am Anfang im Bild, mehr wird nicht erklärt. `looks`: Aussehen von Spieler und Gegner. */
export class Minigame {
  /** In Runde 2 darf der Ort dem Spiel mit `title` einen anderen Namen geben. */
  static titleFor(options) {
    return options?.title ?? this.title;
  }
  constructor({ world, camera, input, sound, ui, location, options }, looks) {
    Object.assign(this, { world, camera, input, sound, ui, options, location });
    this.scene = world.scene;
    this.time = options.seconds;
    this.count = INTRO;
    this.rally = new Rally({
      world,
      sound,
      input,
      looks,
      ground: location.sound.ground,
      netSound: location.sound.net,
    });
    this.rally.reach = REACH;
    this.rally.swingTime = DRILL_TIME;
    this.aim = new Aim(input);
    this.view = new FixedCamera(camera, location.camera);
  }
  get running() {
    return this.count <= 0 && !this.finished;
  }
  summary() {
    return '';
  }

  /** Zählt herunter. Wahr, sobald das Spiel läuft. */
  countdown(dt) {
    return countdown(this, dt);
  }

  finish(won, text = won ? 'Geschafft!' : 'Zeit ist um') {
    if (this.finished) return;
    this.finished = 2.2;
    this.won = won;
    this.rally.player.fig.feel(won ? 'champion' : 'down');
    this.rally.opponent?.fig.feel(won ? 'annoyed' : 'champion');
    this.ui.call(text);
    this.sound.play(won ? 'point' : 'lost');
  }

  /** Am Ende jedes Bildes: Kamera und, kurz nach dem Schluss, die Ergebnistafel. */
  close(dt) {
    if (this.finished) {
      this.finished = Math.max(0.001, this.finished - dt);
      if (this.finished === 0.001 && !this.reported) {
        this.reported = true;
        this.ui.end(this.won, this.summary());
      }
    }
    this.view.update();
    this.rally?.resize(this.view.figures);
  }
}
