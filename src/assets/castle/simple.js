import * as THREE from 'three';

const G = 9.8;
const q = new THREE.Quaternion(),
  w = new THREE.Quaternion();

/** Bewegt die Blöcke einer Burg ohne Physik-Engine: Getroffene fliegen heraus und schrumpfen weg, was darüber lag, rutscht senkrecht nach. */
export function createSimple(homes, size) {
  const pos = new Float32Array(homes.flat()),
    turn = new Float32Array(homes.length * 4).map((_, i) => +(i % 4 === 3)),
    up = homes.map(() => true),
    scale = homes.map(() => 1),
    drop = homes.map(() => 0),
    loose = new Map(),
    columns = new Map();
  homes.forEach(([x, , z], i) => {
    const k = `${x} ${z}`;
    columns.set(k, [...(columns.get(k) ?? []), i]);
  });
  return {
    pos,
    turn,
    up,
    scale,
    get moving() {
      return loose.size > 0;
    },
    hit(point, vel, power) {
      const R = size * (0.75 + 0.55 * power),
        far = (i) => Math.hypot(pos[i * 3] - point.x, pos[i * 3 + 1] - point.y, (pos[i * 3 + 2] - point.z) * 0.6),
        near = homes
          .map((_, i) => i)
          .filter((i) => up[i])
          .sort((a, b) => far(a) - far(b));
      for (const i of near.filter((i, k) => !k || far(i) < R)) {
        up[i] = false;
        loose.set(i, {
          v: new THREE.Vector3(
            (pos[i * 3] - point.x) * 4 + (Math.random() - 0.5) * 2,
            2 + Math.random() * 2.6,
            Math.sign(vel.z) * (1.2 + Math.random() * 2.6),
          ),
          w: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
          s: 4 + Math.random() * 7,
          life: 1.7,
        });
      }
    },
    update(dt) {
      let thuds = 0;
      for (const list of columns.values()) {
        let floor = 0;
        for (const i of list) {
          if (!up[i]) continue;
          const rest = floor + size / 2,
            y = i * 3 + 1;
          if (pos[y] > rest + 1e-4) {
            drop[i] += G * dt;
            pos[y] = Math.max(rest, pos[y] - drop[i] * dt);
            if (pos[y] === rest || pos[y] - rest < 1e-4) {
              if (drop[i] > 1) thuds++;
              drop[i] = 0;
            }
          }
          floor = pos[y] + size / 2;
        }
      }
      for (const [i, e] of loose) {
        e.life -= dt;
        if (e.life <= 0) loose.delete(i);
        e.v.y -= G * dt;
        pos[i * 3] += e.v.x * dt;
        pos[i * 3 + 2] += e.v.z * dt;
        pos[i * 3 + 1] += e.v.y * dt;
        if (pos[i * 3 + 1] < size / 2) {
          pos[i * 3 + 1] = size / 2;
          e.v.multiply({ x: 0.6, y: -0.35, z: 0.6 });
          e.s *= 0.5;
        }
        q.fromArray(turn, i * 4)
          .premultiply(w.setFromAxisAngle(e.w, e.s * dt))
          .toArray(turn, i * 4);
        scale[i] = Math.max(0, Math.min(1, e.life * 2.5));
      }
      return thuds;
    },
    dispose() {},
  };
}
