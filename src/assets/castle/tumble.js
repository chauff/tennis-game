import { createBodies, physics } from '../../core/physics.js';

/** Ab hier gilt ein Block als gefallen: so weit verschoben (in Blockbreiten) oder so weit gekippt (Kosinus). */
const MOVED = 0.6,
  TILTED = 0.8;
/** Wie stark ein Treffer stößt (m/s mitten im Treffer), wie weit er reicht (in Blockbreiten). */
const FORCE = 11,
  REACH = 1.6;

/**
 * Bewegt die Blöcke einer Burg mit der Physik-Engine: Sie kippen, reißen andere mit und bleiben als Schutt liegen.
 * Gleiche Schnittstelle wie `createSimple`: `pos`, `turn`, `scale` je Block, `up[i]` steht noch, `hit`, `update`, `moving`.
 */
export function createTumble(homes, size, solids) {
  if (!physics()) return null;
  const world = createBodies({ solids, friction: 0.5 }),
    // Ein Hauch Luft zwischen den Blöcken, sonst verkeilen sie sich
    half = size / 2 - 0.002,
    pos = new Float32Array(homes.flat()),
    turn = new Float32Array(homes.length * 4).map((_, i) => +(i % 4 === 3)),
    up = homes.map(() => true);
  let thuds = 0;
  const blocks = homes.map(([x, y, z], i) => {
    const b = world.add({ shape: { box: [half, size / 2, half] }, at: { x, y, z }, friction: 0.5, rest: true });
    b.hit = () => thuds++;
    b.moved = () => {
      b.p.toArray(pos, i * 3);
      b.q.toArray(turn, i * 4);
    };
    return b;
  });
  world.warm();
  let since = 9;
  return {
    pos,
    turn,
    up,
    scale: homes.map(() => 1),
    /** Rollt noch etwas? Nach gut zwei Sekunden zählt, was dann steht. */
    get moving() {
      return world.awake > 0 && since < 2.4;
    },
    /** Auch was nach dem Zählen noch ausrollt, wird gezeichnet. */
    get awake() {
      return world.awake;
    },
    hit(point, vel, power) {
      since = 0;
      world.wake();
      const speed = vel.length() || 1,
        reach = size * REACH * (0.6 + 0.4 * power);
      for (let i = 0; i < homes.length; i++) {
        const dx = pos[i * 3] - point.x,
          dy = pos[i * 3 + 1] - point.y,
          dz = pos[i * 3 + 2] - point.z,
          k = 1 - Math.hypot(dx, dy, dz * 0.6) / reach;
        if (k <= 0) continue;
        const f = FORCE * power * k ** 0.7;
        blocks[i].kick(
          {
            x: (vel.x / speed) * f + (dx / size) * f * 0.3,
            y: f * 0.36 + (dy / size) * f * 0.25,
            z: Math.sign(vel.z) * f,
          },
          { x: Math.sign(vel.z) * f * (0.5 + Math.random()), y: (dx / size) * f * 0.8, z: (Math.random() - 0.5) * f },
        );
      }
    },
    update(dt) {
      since += dt;
      thuds = 0;
      world.update(dt);
      if (world.awake)
        for (let i = 0; i < homes.length; i++) {
          if (!up[i]) continue;
          const [x, , z] = homes[i],
            // y-Achse des Blocks, senkrechter Anteil
            upright = 1 - 2 * (turn[i * 4] ** 2 + turn[i * 4 + 2] ** 2);
          if (Math.hypot(pos[i * 3] - x, pos[i * 3 + 2] - z) > size * MOVED || upright < TILTED) up[i] = false;
        }
      return thuds;
    },
    dispose: world.dispose,
  };
}
