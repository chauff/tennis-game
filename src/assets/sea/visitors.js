import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { createSchool } from './school.js';

/**
 * Bahnen im Bild: [quer, hoch, Abstand von der Kamera]. Quer und hoch laufen von -1 bis 1, der Abstand ist in Metern.
 * `cross` zieht mitten durchs Bild und ist nur dran, wenn der Ball ruht. Während des Ballwechsels bleiben Platz und Ball frei:
 * `edge` schaut vom Rand herein und dreht um, `above` schwimmt über dem Platz vorbei (`$` steht für die Höhe des freien Streifens).
 */
const PATHS = {
  cross: [[-1.35, -0.25, 5.6], [-0.9, -0.1, 4.6], [-0.35, -0.32, 3.9], [0.4, -0.05, 3.9], [1, 0.3, 5], [1.5, 0.45, 6.5]], // prettier-ignore
  edge: [[-1.4, -0.75, 4.2], [-1.05, -0.5, 4], [-0.74, -0.12, 4], [-0.72, 0.3, 4.6], [-1.1, 0.5, 6], [-1.6, 0.6, 7]], // prettier-ignore
  above: [[-1.4, '$', 6], [-0.8, '$', 5], [0, '$', 4.4], [0.8, '$', 5], [1.5, '$', 6]], // prettier-ignore
};
const v = new THREE.Vector3();

/** Rechnet eine Bahn im Bild in eine Kurve im Raum um. `flip` spiegelt sie. */
function curveFrom(camera, path, flip, free) {
  const high = Math.tan((camera.fov * Math.PI) / 360);
  return new THREE.CatmullRomCurve3(
    path.map(([x, y, d]) => v.set(x * flip * d * high * camera.aspect, (y === '$' ? free : y) * d * high, -d).applyMatrix4(camera.matrixWorld).clone()), // prettier-ignore
  );
}

/**
 * Fische, die nah vor der Kamera vorbeischwimmen. `species`: Aussehen wie in `createSchool`, dazu `speed`, `every`: Pause in Sekunden [von, bis].
 * `free`: Höhe des Streifens über dem Platz im Bild, [quer, hochkant]. `place.playing()` sagt, ob der Ball gerade fliegt. Dann huschen sie schneller aus dem Bild.
 */
export function createVisitors({ species, every = [4, 9], free = [0.5, 0.42] }, { shared, place }) {
  const group = new THREE.Group(),
    schools = species.map(({ count = 1, speed = 1.6, spread = [0, 0, 0], ...look }) => {
      const s = createSchool(shared, { ...look, spread, close: true, count: count > 3 ? Math.round(count * (0.5 + 0.5 * quality.scatter)) : count }); // prettier-ignore
      s.mesh.visible = false;
      group.add(s.mesh);
      return { ...s, speed, tail: spread[2] + look.size };
    });
  let rest = 1.5,
    turn = Math.floor(Math.random() * schools.length),
    trip = null,
    before = false,
    points = 0;
  return {
    object: group,
    update(dt, t, camera) {
      const playing = place.playing?.() ?? false;
      // Nach jedem zweiten Ballwechsel nutzen sie gleich die Pause
      if (before && !playing && points++ % 2 === 0) rest = Math.min(rest, 0.15);
      before = playing;
      if (!trip) {
        if ((rest -= dt) > 0 || !camera || place.calm) return;
        const upright = camera.aspect < 1,
          name = !playing ? 'cross' : upright || Math.random() < 0.3 ? 'above' : 'edge',
          school = schools[(turn = (turn + 1) % schools.length)];
        camera.updateMatrixWorld();
        const curve = curveFrom(camera, PATHS[name], Math.random() < 0.5 ? -1 : 1, free[upright ? 1 : 0]);
        trip = { school, curve, name, at: -school.tail, end: curve.getLength() + school.tail, pace: 1 };
        school.mesh.visible = true;
      }
      // Fliegt der Ball, während sie mitten im Bild sind, geben sie Flossen
      const hurry = playing && trip.name === 'cross' ? 3.2 : 1;
      trip.pace += (hurry - trip.pace) * Math.min(1, dt * 4);
      trip.at += trip.school.speed * trip.pace * dt;
      trip.school.swim(trip.curve, trip.at, t);
      if (trip.at < trip.end) return;
      trip.school.mesh.visible = false;
      trip = null;
      rest = every[0] + Math.random() * (every[1] - every[0]);
    },
  };
}
