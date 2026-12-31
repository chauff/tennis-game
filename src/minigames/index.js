import burgen from './burgen.js';
import champagner from './champagner.js';
import dosen from './dosen.js';
import gemaelde from './gemaelde.js';
import bullseye from './bullseye.js';
import farbfelder from './farbfelder.js';
import koerbe from './koerbe.js';
import lava from './lava.js';
import memory from './memory.js';
import moelkky from './moelkky.js';
import multiball from './multiball.js';
import nebel from './nebel.js';
import perlen from './perlen.js';
import schneemann from './schneemann.js';
import sandsaecke from './sandsaecke.js';
import wind from './wind.js';
import zugeschneit from './zugeschneit.js';

/**
 * Ein Minispiel ist eine Klasse mit `update(dt)` und `scene`. Es bekommt { world, camera, input, sound, ui, location, options, playerLook }
 * und meldet das Ende über `ui.end(won, text)`. `options` kommt aus `minigame` in der Datei des Orts.
 * `dispose()` räumt am Ende auf. Was fällt und kippt, bewegt `createBodies` in src/core/physics.js.
 * Minispiele gegen die Uhr mit Ballmaschine erben von `Drill` in drill.js, alle anderen von `Minigame` in minigame.js.
 */
export const MINIGAMES = {
  dosen,
  gemaelde,
  farbfelder,
  bullseye,
  sandsaecke,
  schneemann,
  koerbe,
  champagner,
  moelkky,
  multiball,
  lava,
  memory,
  burgen,
  nebel,
  perlen,
  wind,
  zugeschneit,
};
