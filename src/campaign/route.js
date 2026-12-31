import { project } from './projection.js';
import lochNess from '../locations/loch-ness/index.js';
import edinburgh from '../locations/edinburgh/index.js';
import saimaa from '../locations/saimaa/index.js';
import skagen from '../locations/skagen/index.js';
import gardasee from '../locations/gardasee/index.js';
import rom from '../locations/rom/index.js';
import athen from '../locations/athen/index.js';
import meteora from '../locations/meteora/index.js';
import orientExpress from '../locations/orient-express/index.js';
import verzasca from '../locations/verzasca/index.js';
import lapland from '../locations/lapland/index.js';
import alm from '../locations/alm/index.js';
import heidelberg from '../locations/heidelberg/index.js';
import hamburg from '../locations/hamburg/index.js';
import paris from '../locations/paris/index.js';
import sevilla from '../locations/sevilla/index.js';
import unterwasser from '../locations/unterwasser/index.js';

/**
 * Die Rundreise in Spielreihenfolge. Ein fertiger Ort steht mit `location` drin.
 * Orte, die noch nicht gebaut sind, haben nur eine Position auf der Karte. `final`: die letzte Station außerhalb der Rundreise.
 */
export const ROUTE = [
  { location: lochNess },
  { location: edinburgh },
  { location: lapland },
  { location: saimaa },
  { location: skagen },
  { location: gardasee },
  { location: rom },
  { location: athen },
  { location: meteora },
  { location: orientExpress },
  { location: verzasca },
  { location: alm },
  { location: heidelberg },
  { location: hamburg },
  { location: paris },
  { location: sevilla },
  // Tennis unter Wasser: öffnet sich, wenn an allen Orten beide Runden geschafft sind
  { final: true, location: unterwasser },
].map((s) => {
  // `mapOffset` rückt eng benachbarte Orte auf der Karte etwas auseinander (Karteneinheiten)
  const L = s.location,
    [x, y] = project(L?.lonLat ?? s.lonLat),
    [dx, dy] = L?.mapOffset ?? [0, 0];
  return { ...s, at: [x + dx, y + dy] };
});
