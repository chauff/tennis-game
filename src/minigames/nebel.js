import { Match } from '../tennis/match.js';
import { Score } from '../tennis/score.js';
import { createFogBank } from '../assets/fog-bank.js';
import { countdown, INTRO } from './countdown.js';

/**
 * Nebelspiel: ein kurzes Match, in dem man den Gegner nicht sieht. Der Ball taucht erst am Netz aus dem Nebel auf.
 * `options` darf enthalten: games (so viele Spiele braucht man) und opponent (Werte wie in `match.opponent`).
 */
export default class Nebel extends Match {
  static title = 'Nebelspiel';
  static goal = () => 'Gewinn ein Spiel. Der Ball taucht erst am Netz aus dem Nebel auf.';
  /** So ist die Luft am ganzen Ort, solange dieses Minispiel läuft. */
  static air = (location) => ({
    ...location,
    weather: 'nebel',
    atmosphere: { ...location.atmosphere, grade: { ...location.atmosphere.grade, corners: 0 } },
  });
  static titleFor(options) {
    return options?.title ?? this.title;
  }

  constructor(kit) {
    const { options, location, world } = kit;
    super({
      ...kit,
      location: { ...location, match: { ...location.match, opponent: { ...location.match.opponent, pace: 0.66, ...options.opponent } } }, // prettier-ignore
    });
    this.options = options;
    this.count = INTRO;
    this.score = new Score(options.games ?? 1);
    this.showScore();
    this.ui.hint('');
    const r = this.rally,
      lamps = world.place.lamps ?? [];
    r.veil = true;
    this.fog = createFogBank({
      color: world.scene.fog.color,
      y: world.place.waterY ?? 0,
      lights: lamps,
      strength: world.atmosphere.time === 'tag' ? 0 : 0.5,
    });
    world.stage.add(this.fog.object);
  }
  get running() {
    return this.count <= 0;
  }

  update(dt) {
    this.fog.update(dt);
    if (countdown(this, dt)) return super.update(dt);
    if (this.input.take().includes('pause')) this.ui.pause();
    this.world.update(dt, this.camera);
    this.holdBall();
    this.rally.moveActor(this.rally.player, dt, null);
    this.rally.moveActor(this.rally.opponent, dt, null);
    this.rally.stepBall(0);
    this.view.update();
    this.rally.resize(this.view.figures);
    // Danach kommt der Hinweis zum Aufschlag
    if (this.count <= 0) this.setup();
  }
}
