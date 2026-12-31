import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { onCheer, sometimes } from '../helpers.js';
import { createCat } from '../cat.js';

const SCALE = 62,
  LOW = -46,
  HIGH = -16.5;

/**
 * Hinter der Tischkante taucht eine Katze auf. Für Leute von drei Zentimetern ist sie ein Gebirge mit Schnurrhaaren.
 * Sie verfolgt den Ball mit dem ganzen Kopf, tippt mit der Pfote auf den Tisch und sinkt wieder hinab. Nach einem Punkt tippt sie begeistert.
 */
export function createTableCat(
  { coat = 'getigert', at = [0.6, -41], every = [22, 38], first = [6, 9], stay = [16, 24] },
  { shared, place, sound },
) {
  const cat = createCat(shared, coat),
    { object } = cat,
    timer = sometimes(every, first),
    spot = V();
  object.scale.setScalar(SCALE);
  object.rotation.y = Math.PI;
  object.position.set(at[0], LOW, at[1]);
  object.visible = false;
  let up = 0,
    want = 0,
    left = 0,
    look = 0,
    nod = 0,
    arm = 0,
    pats = 0,
    beat = 0,
    down = false,
    pause = 3;
  onCheer(place, () => {
    if (up > 0.8) {
      pats = 4;
      pause = 0.3;
      sound?.call('purr', { at: object.position, level: 0.5, far: 0.2 });
    }
  });
  return {
    object,
    cat,
    /** Für Fotos: sofort da. */
    show: () => (object.visible = !!(want = up = 1)) && (left = 99),
    update(dt, time) {
      if (!want && up < 0.002) {
        object.visible = false;
        if (!timer.tick(dt)) return;
        want = 1;
        left = stay[0] + Math.random() * (stay[1] - stay[0]);
        object.visible = true;
      }
      if (want && (left -= dt) < 0 && !pats) {
        want = 0;
        timer.rest();
      }
      up = damp(up, want, want ? 1.5 : 1.9, dt);
      object.position.y = LOW + (HIGH - LOW) * up + 0.16 * Math.sin(time * 1.6);
      // Der Kopf folgt dem Ball
      const f = place.focus,
        x = f ? f.x : 0,
        z = f ? f.z : 0;
      look = damp(look, clamp(Math.atan2(x - at[0], z - at[1]), -0.62, 0.62), 7, dt);
      nod = damp(nod, -0.3 + 0.12 * smoothstep(-12, 8, z) - (f ? 0.012 * f.y : 0), 6, dt);
      // Pfote: hebt sich über die Kante, wartet und tippt
      if (up > 0.85 && !pats && (pause -= dt) < 0) pats = 1 + ((Math.random() * 3) | 0);
      if (pats && up > 0.85 && pause < 0.3) {
        beat += dt * 1.9;
        if (!down && beat % 1 > 0.62) {
          down = true;
          sound?.play('thud', 0.5);
        }
        if (beat >= 1) {
          beat -= 1;
          down = false;
          if (!--pats) {
            beat = 0;
            pause = 3.5 + Math.random() * 4;
          }
        }
      }
      arm = damp(arm, up > 0.6 && (pats || pause < 0.9 || pause > 2.6) ? 1 : 0, 5, dt);
      const hit = pats ? smoothstep(0.35, 0.62, beat % 1) * smoothstep(1, 0.75, beat % 1) : 1,
        table = (place.table?.y ?? 0) + 0.6;
      // Weltpunkt der Pfote auf der Tischplatte, in den Maßen der Katze
      spot.set(at[0] - 0.6 + 1.1 * Math.sin(time * 0.7), table + (1 - hit) * 5, at[1] + 10.5).sub(object.position).divideScalar(SCALE); // prettier-ignore
      cat.pose({ sit: 1, look, nod, time, reach: [-spot.x, spot.y, -spot.z, arm] });
    },
  };
}
