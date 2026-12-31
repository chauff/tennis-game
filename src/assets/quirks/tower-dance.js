import * as THREE from 'three';
import { damp, smoothstep } from '../../core/noise.js';
import { onCheer } from '../helpers.js';

/** So lange tanzt der Turm (Sekunden) und wie viele Schläge je Sekunde das Lied `cancan` hat. */
const SONG = 9.4,
  RATE = 1 / 0.29;

/** Der Eiffelturm tanzt: Er wiegt sich in den Hüften, funkelt dazu und verbeugt sich. Nach Punkten nickt er dem Platz zu. */
export function createTowerDance({ first = 7, every = 24 }, { place, sound }) {
  const object = new THREE.Group(),
    { uBow } = place.tower.uniforms;
  let wait = first,
    song = 0,
    dance = 0,
    bow = 0,
    nod = 0,
    beat = 0;
  onCheer(place, () => {
    nod = 1.5;
    place.sparkle = Math.max(place.sparkle, 3);
  });
  return {
    object,
    update(dt) {
      if (song > 0) {
        song -= dt;
        if (song <= 0) {
          bow = 3.2;
          wait = every;
        }
      } else if ((wait -= dt) <= 0) {
        song = SONG;
        beat = 0;
        place.sparkle = SONG + 3;
        sound?.call('cancan', { at: object.position, level: 0.34, far: 0.75 });
      }
      beat += dt * RATE;
      bow = Math.max(0, bow - dt);
      nod = Math.max(0, nod - dt);
      dance = damp(dance, song > 0.4 ? 1 : 0, 3, dt);
      const w = Math.sin((beat * Math.PI) / 2);
      uBow.value.set(
        1.05 * dance * w,
        0.55 * dance * Math.sin((beat * Math.PI) / 4) +
          1.9 * smoothstep(0, 1.1, bow) * smoothstep(3.2, 2.1, bow) +
          0.8 * Math.sin((nod / 1.5) * Math.PI),
      );
    },
  };
}
