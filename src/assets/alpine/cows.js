import * as THREE from 'three';
import { damp, lerp, rng } from '../../core/noise.js';
import { sometimes } from '../helpers.js';
import { createCow } from './cow.js';

const SPEED = 0.42,
  STRIDE = 1.15;

/**
 * Eine kleine Herde auf der Weide. Jede Kuh grast, hebt ab und zu den Kopf, kaut wieder und geht dann ein paar Schritte weiter.
 *   spots: [x, z, Blickrichtung?] Startplätze, roam: so weit entfernt sie sich davon in Metern, furs: Farben des Fells
 *   low: [von, bis] Sekunden mit dem Maul im Gras, high: aufgeschaut, moo: Pause zwischen zwei Rufen
 */
export function createCows(
  { spots, roam = 3.5, furs = ['#5a2614', '#6b2f18', '#4a1f12'], low = [6, 15], high = [3, 7], moo = [25, 60] },
  { shared, place, sound },
) {
  const object = new THREE.Group(),
    r = rng(17),
    pick = ([a, b]) => lerp(a, b, Math.random()),
    call = sometimes(moo, [6, 18]),
    bell = sometimes([1.6, 5], [0.5, 2]);
  const herd = spots.map(([x, z, dir], i) => {
    const cow = createCow(shared, { seed: i + 1, fur: furs[i % furs.length], bell: 0.85 + r() * 0.5 });
    object.add(cow.object);
    return {
      ...cow,
      home: [x, z],
      x,
      z,
      yaw: dir ?? r() * 6.283,
      want: dir ?? 0,
      size: 0.96 + r() * 0.1,
      do: i % 3 === 2 ? 'look' : 'graze',
      left: 2 + r() * 9,
      down: i % 3 === 2 ? 0 : 1,
      move: 0,
      phase: r(),
      turn: 0,
      aim: 0,
    };
  });
  /** Was sie als Nächstes macht: nach dem Aufschauen oft ein paar Schritte, sonst weiter grasen. */
  const next = (c) => {
    if (c.do === 'graze') {
      c.do = Math.random() < 0.55 ? 'look' : 'walk';
      c.aim = (Math.random() - 0.5) * 1.5;
    } else c.do = c.do === 'look' && Math.random() < 0.35 ? 'walk' : 'graze';
    c.left = c.do === 'walk' ? 2.5 + Math.random() * 4 : pick(c.do === 'look' ? high : low);
    if (c.do === 'walk') {
      const [hx, hz] = c.home,
        out = Math.hypot(c.x - hx, c.z - hz) > roam * 0.6;
      c.want = out ? Math.atan2(-(hx - c.x), -(hz - c.z)) : c.yaw + (Math.random() - 0.5) * 1.6;
    }
  };
  let odd = false;
  return {
    object,
    herd,
    update(dt, time) {
      odd = !odd;
      herd.forEach((c, i) => {
        if ((c.left -= dt) < 0) next(c);
        const walk = c.do === 'walk';
        c.down = damp(c.down, c.do === 'graze' ? 1 : walk ? 0.55 : 0, 1.7, dt);
        c.move = damp(c.move, walk ? 1 : 0, 3, dt);
        c.turn = damp(c.turn, c.do === 'look' ? c.aim : 0, 2, dt);
        if (walk) {
          const d = Math.atan2(Math.sin(c.want - c.yaw), Math.cos(c.want - c.yaw));
          c.yaw += d * (1 - Math.exp(-0.8 * dt));
        }
        c.x -= Math.sin(c.yaw) * SPEED * c.move * dt;
        c.z -= Math.cos(c.yaw) * SPEED * c.move * dt;
        c.phase += (SPEED * c.move * dt) / STRIDE;
        const y = place.ground(c.x, c.z).y,
          ahead = place.ground(c.x - Math.sin(c.yaw), c.z - Math.cos(c.yaw)).y;
        c.object.position.set(c.x, y - 0.03, c.z);
        c.object.rotation.set(Math.atan2(ahead - y, 1), c.yaw, 0, 'YXZ');
        c.object.scale.setScalar(c.size);
        // Stehende Kühe bewegen sich so langsam, dass jedes zweite Bild reicht
        if (c.move > 0.02 || i % 2 === +odd)
          c.pose({ phase: c.phase, move: c.move, down: c.down, turn: c.turn, time, chew: c.do === 'look' ? 1 : 0 });
      });
      const any = () => herd[(Math.random() * herd.length) | 0].object.position;
      if (bell.tick(dt)) {
        bell.rest();
        sound?.call('cowbell', { at: any(), level: 0.2 + Math.random() * 0.2 });
      }
      if (call.tick(dt)) {
        call.rest();
        sound?.call('moo', { at: any(), level: 0.4 });
      }
    },
  };
}
