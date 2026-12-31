import { createNet } from '../../world/court.js';
import { createTerrain } from '../../world/terrain.js';
import { createForest } from '../../world/forest.js';
import { createClayCourt } from '../../assets/clay.js';
import { fbm, rng, smoothstep } from '../../core/noise.js';

/** Halbe Breite und Länge des Platzes mit Auslauf in Metern. */
const COURT = { x: 7.4, z: 17.4 };

/** Höhe des Geländes. Rund um den Platz ist es flach, dahinter hügelig. */
function height(x, z) {
  const away = Math.max(Math.abs(x) - COURT.x, Math.abs(z) - COURT.z);
  return -0.05 + smoothstep(4, 160, away) * (14 + 26 * fbm(x * 0.008, z * 0.008, 4));
}

/** Baut die Umgebung. `stage` trägt den Platz, `scene` alles andere. */
export function build({ scene, stage, shared }, look) {
  stage.add(createClayCourt(shared, { halfX: COURT.x, halfZ: COURT.z, clay: look.clay, line: look.lines }));
  stage.add(createNet(shared, { wear: 0 }));
  scene.add(createTerrain(shared, { height, sizeX: 1800, minZ: -2600, maxZ: 1000, palette: look.land, forestLine: 1 }));

  const random = rng(7);
  const trees = [];
  for (let i = 0; i < 900; i++) {
    const angle = random() * Math.PI * 2;
    const far = 60 + random() * 420;
    const x = Math.sin(angle) * far;
    const z = Math.cos(angle) * far;
    trees.push({ kind: random() < 0.6 ? 'laub' : 'fichte', x, z, y: height(x, z), h: 8 + random() * 8 });
  }
  scene.add(createForest(shared, trees));

  return {
    /** Grenzen der begehbaren Fläche. */
    bounds: { x: COURT.x - 0.5, z: COURT.z - 0.5 },
    /** Was der Ball unter sich hat. */
    ground: (x, z) => ({
      y: Math.abs(x) < COURT.x && Math.abs(z) < COURT.z ? 0 : height(x, z),
      kind: 'clay',
    }),
  };
}
