import { smoothstep } from '../core/noise.js';
import { V, joint } from './animal.js';
import { createTube } from './creature/tube.js';

/**
 * Vier Beine für Huftiere im Schritt, jedes ein durchgehendes Glied. Blickrichtung ist -z.
 *   hind, fore: { profile: Querschnitte für `createTube`, x: Spurbreite, hip: [x, y, z] Ansatz am Rumpf, z: wo der Huf steht }
 *     Gelenke hinten: Hüfte 0, Knie 1, Sprunggelenk 2, Fessel 3, Huf 4; vorn: Schulter 0, Knie 1, Fessel 2, Huf 3
 *   lengths: hinten [Oberschenkel, Unterschenkel, Höhe des Sprunggelenks], vorn [oben, unten], pastern: Länge der Fessel
 *   skin(geometry): macht aus einem Glied ein Netz, hoof(): baut einen Huf, step: Schrittlänge, duty: Anteil am Boden
 */
export function createLegs({
  hind,
  fore,
  skin,
  hoof,
  lengths = { hind: [0.3, 0.33, 0.33], fore: [0.41, 0.42] },
  pastern = 0.09,
  step = 0.62,
  duty = 0.66,
  lift: high = 0.17,
}) {
  const legs = [
      [-1, 1, 0],
      [-1, 0, 0.25],
      [1, 1, 0.5],
      [1, 0, 0.75],
    ].map(([side, back, shift]) => {
      const of = back ? hind : fore,
        tube = createTube(of.profile, { seg: 14, rings: 7, soft: 0.26 });
      const points = Array.from({ length: back ? 5 : 4 }, () => V());
      return { side, back, shift, of, tube, points, mesh: skin(tube.geometry, back), hoof: hoof() };
    }),
    foot = V();
  return {
    /** `phase` zählt Doppelschritte, `move` 0 = steht, 1 = geht, `dig`: Takt des scharrenden rechten Vorderhufs oder -1. */
    pose(phase, move, dig = -1) {
      for (const l of legs) {
        const u = (((phase + l.shift) % 1) + 1) % 1,
          stance = u < duty,
          k = stance ? u / duty : (u - duty) / (1 - duty),
          scrape = dig >= 0 && !l.back && l.side === 1 ? dig % 1 : -1,
          { of, points } = l,
          [top] = points;
        let dz = (stance ? k - 0.5 : 0.5 - smoothstep(0, 1, k)) * step * move,
          swing = stance ? 0 : Math.sin(k * Math.PI),
          lift = swing * high * move;
        // scharren: Huf hoch und nach vorn, dann kräftig nach hinten ziehen
        if (scrape >= 0) {
          const e = scrape < 0.45 ? smoothstep(0, 0.45, scrape) : 1 - smoothstep(0.45, 0.85, scrape);
          dz -= e * 0.34 - 0.06;
          swing = scrape < 0.45 ? Math.sin((scrape / 0.45) * Math.PI) : 0;
          lift += swing * 0.22 + 0.03;
        } else swing *= move;
        top.set(l.side * of.hip[0], of.hip[1], of.hip[2]);
        foot.set(l.side * of.x, 0.05 + lift, of.z + dz);
        // Die Fessel steht schräg nach vorn und klappt in der Luft nach hinten
        const fold = 0.55 - 1.5 * swing * (stance ? 0 : smoothstep(1, 0.6, k)),
          fetlock = points.at(-2);
        points.at(-1).copy(foot);
        fetlock.set(foot.x, foot.y + Math.cos(fold) * pastern, foot.z + Math.sin(fold) * pastern);
        if (l.back) {
          const [thigh, shin, ankle] = lengths.hind;
          points[2].set(foot.x, foot.y + ankle, foot.z + ankle * 0.227 + lift * 0.5);
          points[1].copy(joint(top, points[2], thigh, shin, -1));
        } else points[1].copy(joint(top, fetlock, lengths.fore[0], lengths.fore[1] - pastern * 0.85, -1));
        l.tube.pose(points);
        l.hoof.position.set(foot.x, foot.y - 0.015, foot.z - 0.012);
        l.hoof.rotation.x = fold - 0.55;
      }
    },
  };
}
