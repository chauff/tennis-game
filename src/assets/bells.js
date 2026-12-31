import { Group } from 'three';
import { damp } from '../core/noise.js';
import { sometimes } from './helpers.js';

/**
 * Kirchenglocken, die ab und zu läuten. Der Ort liefert in `place.bell` die Glocke, die dabei schwingt.
 *   call: Name des Geläuts in src/audio/calls.js, seconds: so lange schwingt die Glocke, beat: Schwingungen pro Sekunde
 */
export function createBells(
  { every = [35, 60], first = [3, 6], call = 'churchbells', seconds = 14, beat = 0.8, level = 0.5, far = 0.25 },
  { place, sound },
) {
  const { bell } = place,
    clock = sometimes(every, first);
  let left = 0,
    swing = 0,
    phase = 0;
  return {
    // Die Glocke selbst hängt schon im Turm
    object: new Group(),
    update(dt) {
      if (left <= 0 && clock.tick(dt)) {
        left = seconds;
        clock.rest();
        sound?.call(call, { at: bell.getWorldPosition(bell.position.clone()), level, far });
      }
      left -= dt;
      swing = damp(swing, left > 0 ? 0.75 : 0, 0.9, dt);
      phase += dt * beat * Math.PI * 2;
      bell.rotation.z = swing * Math.sin(phase);
    },
  };
}
