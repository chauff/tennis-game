import * as THREE from 'three';
import { sometimes } from '../helpers.js';
import { Batch } from '../street/batch.js';
import { addCoach } from './coach.js';
import { addLocomotive } from './locomotive.js';
import { railwayMaterials } from './materials.js';
import { createSteam } from './steam.js';

/** Ab und zu rauscht auf dem Nachbargleis ein Gegenzug vorbei. `x`: Gleis, `rail`: Höhe der Schienen, `speed`: Meter pro Sekunde, wie schnell er an uns vorbeifährt. */
export function createPassingTrain(
  { x = 9.3, rail = -1.44, speed = 34, coaches = 6, every = [48, 85], first = [22, 34] },
  { place, sound, atmosphere },
) {
  const object = new THREE.Group(),
    b = new Batch(),
    train = place.way.train;
  // Er fährt nach hinten weg, die Lok ist vorn und zeigt uns den Rücken
  const lok = addLocomotive(b, [0, 0, 0]);
  let z = -lok.length;
  for (let i = 0; i < coaches; i++) z -= addCoach(b, [0, 0, z], { cream: i % 3 === 1 });
  const engine = b.build(railwayMaterials(train, { glow: atmosphere.stars > 0.5 ? 2.6 : 0.9 })),
    wagons = new THREE.Group();
  wagons.add(engine);
  wagons.rotation.y = Math.PI;
  engine.traverse((o) => (o.frustumCulled = false));
  object.add(wagons);
  const steam = createSteam(atmosphere, [[0, lok.funnel[1], 1.65]], { wind: -20, count: 26, life: 3, uBend: train.uBend, strength: 0.6, follow: true }); // prettier-ignore
  object.add(steam.object);
  const long = -z,
    clock = sometimes(every, first);
  let at = 1e4;
  const show = () => {
    object.position.set(x, rail, at);
    object.visible = at > -760;
  };
  // Beim Laden einmal in der Szene, damit später nichts ruckelt
  at = 90;
  show();
  let on = false;
  return {
    object,
    update(dt) {
      if (!on) {
        object.position.z = 90;
        if (!clock.tick(dt)) return;
        on = true;
        at = 80;
        sound?.call('passing', { level: 0.5, far: 0.1, side: 0.6 });
      }
      at -= speed * dt;
      show();
      steam.update(dt);
      if (at + long < -760) {
        on = false;
        object.visible = true;
        clock.rest();
      }
    },
  };
}
