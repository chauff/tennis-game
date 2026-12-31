import * as THREE from 'three';
import { createCow } from '../alpine/cow.js';
import { V, span } from '../animal.js';
import { sometimes } from '../helpers.js';
import { createWing, fly } from '../paragliders.js';

/**
 * Eine Kuh am Gleitschirm kreist über der Alm, strampelt gemütlich mit den Beinen und muht ab und zu.
 *   at: [x, y, z] Mitte des Kreises, radius: [quer, längs] in Metern, seconds: Dauer einer Runde, size: Größe
 */
export function createCowGlider(
  { at: [x, y, z], radius = [20, 12], seconds = 44, size = 2.2, colors = ['#e8322c', '#ffffff', '#ffd23a'] },
  { shared, sound },
) {
  const object = new THREE.Group(),
    wing = createWing(colors, { pilot: false }),
    cow = createCow(shared, { seed: 4 }),
    moo = sometimes([24, 50], [5, 10]),
    strap = new THREE.MeshStandardMaterial({ color: '#23262d', roughness: 0.8 });
  // Der Kontaktschatten bleibt am Boden
  cow.object.traverse((m) => {
    if (m.material?.transparent && m.geometry?.type === 'PlaneGeometry') m.visible = false;
  });
  cow.object.position.y = -0.98;
  // Zwei Bauchgurte
  for (const q of [-0.36, 0.42]) {
    const g = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 40).scale(0.37, 0.44, 1.6), strap);
    g.position.set(0, 0.08, q);
    object.add(g);
    for (const s of [-1, 1]) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6).translate(0, 0.5, 0), strap);
      span(l, V(s * 0.24, 0.42, q), V(s * 0.22, 0.86, 0));
      object.add(l);
    }
  }
  wing.position.y = 0.3;
  object.add(wing, cow.object);
  object.scale.setScalar(size);
  object.rotation.order = 'YXZ';
  let a = 1.2,
    frame = 0;
  return {
    object,
    update(dt, time) {
      a += (dt * 6.283) / seconds;
      object.position.set(x + Math.cos(a) * radius[0], y + Math.sin(a * 2 + 1) * 2.2 + Math.sin(time * 0.5) * 0.5, z + Math.sin(a) * radius[1]); // prettier-ignore
      // Sie fliegt in Richtung des Kreises und legt sich dabei hinein
      const vx = -Math.sin(a) * radius[0],
        vz = Math.cos(a) * radius[1];
      fly(object, vx, vz, 1, time, 0.2);
      if (moo.tick(dt)) {
        sound?.call('moo', { at: object.position, level: 0.5, far: 0.3 });
        moo.rest();
      }
      // Weit weg genügt jedes zweite Bild
      if (++frame % 2) cow.pose({ phase: time * 0.42, move: 0.62, turn: 0.45 * Math.sin(time * 0.36), time, chew: 1 });
    },
  };
}
