import * as THREE from 'three';
import { createBodies } from '../../core/physics.js';
import { BALL_SIZE, createTennisBall } from '../tennis-ball.js';

const m = new THREE.Matrix4(),
  s = new THREE.Vector3(1, 1, 1);

/**
 * Hunderte Tennisbälle in echter Größe, die fallen, springen und liegen bleiben.
 *   `drop(Stelle, Tempo)`: ein Ball mehr. `ground(x, z)` wie bei einem Ort, über Wasser versinken sie und melden es an `onSplash`.
 */
export function createBallRain({ look, count = 260, ground, onSplash }) {
  const { material } = createTennisBall({ ...look, shine: 0.6 }),
    mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(BALL_SIZE, 14, 10), material, count),
    slots = Array(count).fill(null);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  m.makeScale(0, 0, 0);
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, m);
  // Sie stoßen aneinander, rollen aus und bleiben liegen
  const bodies = createBodies({
    ground,
    onWater: (e) => {
      onSplash?.(e.p);
      hide(e.slot);
    },
  });
  const hide = (i) => {
    slots[i] = null;
    mesh.setMatrixAt(i, m.makeScale(0, 0, 0));
  };
  let next = 0;
  return {
    object: mesh,
    /** Wie viele gerade aufgeschlagen sind, seit zuletzt gefragt wurde. */
    hits: 0,
    drop(p, v) {
      next = (next + 1) % count;
      slots[next]?.remove();
      const e = bodies.add({
        shape: { ball: BALL_SIZE },
        at: p,
        v,
        spin: { x: (Math.random() - 0.5) * 16, y: (Math.random() - 0.5) * 16, z: (Math.random() - 0.5) * 16 },
        bounce: 0.85,
        drag: 1.6,
        alone: true,
      });
      e.slot = next;
      e.hit = () => this.hits++;
      e.moved = () => mesh.setMatrixAt(e.slot, m.compose(e.p, e.q, s));
      slots[next] = e;
    },
    update(dt) {
      if (!bodies.awake) return;
      bodies.update(dt);
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose: () => bodies.dispose(),
  };
}
