/** Grundriss von vorn: Höhe jeder Spalte in Blöcken. Türme außen und in der Mitte, dazwischen Mauern mit Zinnen. */
const PLAN = [5, 5, 3, 2, 3, 2, 3, 2, 3, 4, 5, 4, 3, 2, 3, 2, 3, 2, 3, 5, 5];
/** Die dunklen Blöcke des Tors: Spalte und Reihe. */
export const GATE = new Set(['10,0', '10,1']);
export const COLUMNS = PLAN.length;

/** Plätze der Blöcke: { i, y, d } Spalte, Reihe von unten und Tiefe, `at` ihre Mitte. */
export function castlePlan({ z, side = 1, size = 0.44, depth = 2 }) {
  return PLAN.flatMap((h, i) =>
    Array.from({ length: h * depth }, (_, k) => {
      const [y, d] = [Math.floor(k / depth), k % depth];
      return {
        i,
        y,
        d,
        at: [(i - (PLAN.length - 1) / 2) * size, (y + 0.5) * size, z + side * (d - (depth - 1) / 2) * size],
      };
    }),
  );
}
