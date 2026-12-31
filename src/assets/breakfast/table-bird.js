import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { damp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { between, sometimes } from '../helpers.js';
import { createSongbird } from '../songbird.js';

/**
 * Ein Singvogel, der auf dem Tisch landet und Krümel pickt. Von hier unten ist er so groß wie ein Bus.
 *   kind: Art aus `PLUMAGE`, spots: Stellen [x, z] zum Picken, from: Ein- und Ausflug außerhalb des Bilds
 */
export function createTableBird(
  { kind = 'rotkehlchen', spots = [[-4.6, -21.5], [-1.2, -19.6], [3.4, -21.6], [6.4, -19.4]], from = [[70, 46, -70], [-70, 46, -64]], every = [16, 30], first = [7, 12], size = 48 }, // prettier-ignore
  { shared, place, sound },
) {
  const down = surfaceMaterial(shared, {
      vertexColors: true,
      roughness: 0.9,
      side: THREE.DoubleSide,
      key: 'gefieder',
      vertexPars: 'varying vec3 vL;',
      vertex: 'vL = position;',
      pars: 'varying vec3 vL;',
      // Schuppig liegende Federn mit Schaft und hellen Rändern
      surface: `vec4 n = texture2D(uNoise, vL.xz * 9. + vL.y * 5.); vec2 q = vec2(atan(vL.x, vL.y + .02) * 9. + (n.r - .5) * 1.6, vL.z * 330. + (n.g - .5) * 5.); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5; float rim = length(vec2(f.x * 1.1, f.y - .1)), px = fwidth(q.y); vec4 h = texture2D(uNoise, vec2(vL.x * 130. + vL.y * 90., vL.z * 14.)), g = texture2D(uNoise, vec2(vL.x * 50. - vL.y * 40., vL.z * 6.));
        float k = smoothstep(1.1, .3, px); col *= .62 + .38 * h.r + .34 * g.g; col *= 1. + k * (.12 * smoothstep(.3, .5, rim) - .06); bump = k * (.5 - rim) * .03 + h.r * .07;`,
    }),
    bird = createSongbird(kind, { feather: down }),
    { object } = bird,
    timer = sometimes(every, first),
    a = V(),
    b = V(),
    p = V(),
    last = V();
  object.scale.setScalar(size);
  object.visible = false;
  let mode = 'away',
    t = 0,
    dur = 1,
    left = 0,
    phase = 0,
    fold = 0,
    peck = 0,
    turn = 0,
    yaw = 0,
    at = 0;
  const spot = (i) => V(spots[i][0], place.table?.y ?? 0, spots[i][1]),
    go = (next, to, time) => {
      a.copy(object.position);
      b.copy(to);
      mode = next;
      t = 0;
      dur = time;
    };
  return {
    object,
    update(dt, time) {
      if (mode === 'away') {
        if (!timer.tick(dt)) return;
        object.position.set(...from[(Math.random() * from.length) | 0]);
        at = (Math.random() * spots.length) | 0;
        go('land', spot(at), 2.6);
        object.visible = true;
        left = 4 + ((Math.random() * 4) | 0);
        sound?.call('flutter', { at: b, level: 0.3 });
      }
      last.copy(object.position);
      t += dt;
      const q = Math.min(1, t / dur);
      if (mode === 'land' || mode === 'leave') {
        const s = mode === 'land' ? 1 - (1 - q) ** 2 : q * q;
        p.lerpVectors(a, b, s);
        p.y = a.y + (b.y - a.y) * (mode === 'land' ? Math.min(1, s * 1.06) : s);
        if (mode === 'land') p.y += 5 * smoothstep(1, 0.75, q) * (1 - q) * 2;
        object.position.copy(p);
        phase += dt * 34;
        fold = damp(fold, mode === 'land' && q > 0.985 ? 1 : 0, 14, dt);
        yaw = Math.atan2(last.x - p.x, last.z - p.z);
        if (q === 1) {
          if (mode === 'leave') {
            object.visible = false;
            mode = 'away';
            timer.rest();
            return;
          }
          object.position.copy(b);
          mode = 'sit';
          t = 0;
          dur = 0.8;
        }
      } else if (mode === 'hop') {
        object.position.lerpVectors(a, b, q);
        object.position.y += Math.sin(q * Math.PI) * 1.5;
        if (q === 1) {
          mode = 'sit';
          t = 0;
          dur = between([1.4, 2.8]);
        }
      } else {
        fold = damp(fold, 1, 12, dt);
        // Zweimal picken, dann aufschauen
        peck = damp(peck, t > 0.4 && t < dur * 0.7 && Math.sin(t * 9) > 0.1 ? 1 : 0, 18, dt);
        turn = damp(
          turn,
          peck > 0.2 ? 0 : 0.7 * Math.sign(Math.sin(time * 1.9)) * Math.abs(Math.sin(time * 0.7)),
          14,
          dt,
        );
        if (q === 1) {
          if (left-- <= 0) {
            go('leave', V(...from[object.position.x > 0 ? 0 : 1]), 2.2);
            sound?.call('flutter', { at: a, level: 0.3 });
          } else {
            const to = object.position.clone().add(V((Math.random() - 0.5) * 5, 0, (Math.random() - 0.5) * 2.4));
            to.x = Math.max(-5.4, Math.min(7.4, to.x));
            to.z = Math.max(-23, Math.min(-19, to.z));
            go('hop', to, 0.34);
            yaw = Math.atan2(a.x - b.x, a.z - b.z);
          }
        }
      }
      const d = Math.atan2(Math.sin(yaw - object.rotation.y), Math.cos(yaw - object.rotation.y));
      object.rotation.y += d * Math.min(1, dt * (mode === 'hop' ? 16 : 5));
      bird.pose({ fold, phase, peck, turn });
    },
  };
}
