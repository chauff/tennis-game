import * as THREE from 'three';
import { quality } from '../core/quality.js';
import { leafShape } from './falling.js';

/**
 * Böen, die Laub dicht vor der Kamera durchs Bild wehen, von links nach rechts. Es sind immer nur wenige Blätter, damit man den Ball nicht verliert.
 *   count: Blätter je Bö, every: [von, bis] Sekunden zwischen den Böen, near: [von, bis] Abstand zur Kamera, size: Länge in Metern
 */
export function createLeafGust({
  count = 9,
  every = [2.5, 6],
  near = [2.6, 8],
  size = 0.085,
  colors = ['#c46a1f', '#d99a2b', '#9c3f1c', '#b8862c', '#7d4a22', '#c9502a'],
} = {}) {
  const n = Math.max(4, Math.round(count * quality.scatter)) * 2,
    any = (a, b) => a + Math.random() * (b - a),
    object = new THREE.InstancedMesh(
      leafShape(false),
      new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 }),
      n,
    ),
    leaves = Array.from({ length: n }, (_, i) => {
      object.setColorAt(i, new THREE.Color(colors[i % colors.length]));
      return { on: false, x: 0, y: 0, d: 5, t: 0 };
    }),
    o = new THREE.Object3D(),
    m = new THREE.Matrix4();
  object.frustumCulled = false;
  let wait = 1,
    next = 0;
  return {
    object,
    update(dt, _, camera) {
      if (!camera) return;
      const k = 1 / camera.projectionMatrix.elements[5],
        wide = k * camera.aspect;
      if ((wait -= dt) < 0) {
        wait = any(...every);
        // Eine Bö trägt die Blätter auf ähnlicher Bahn
        const lane = any(-0.75, 0.95),
          gang = 0.5 + Math.random() * 0.5;
        for (let i = 0; i < (n / 2) * gang; i++) {
          const l = leaves[next++ % n];
          if (l.on) continue;
          const d = any(...near);
          Object.assign(l, { on: true, d, x: -wide * d - any(0.2, 2.6), y: (lane + any(-0.35, 0.35)) * k * d, v: any(2.6, 4.6), sink: any(-0.1, 0.35), swing: any(2.5, 5), phase: any(0, 6), spin: any(2, 6), s: size * any(0.7, 1.25), t: 0 }); // prettier-ignore
        }
      }
      leaves.forEach((l, i) => {
        if (!l.on) return object.setMatrixAt(i, m.makeScale(0, 0, 0));
        l.t += dt;
        const a = l.t * l.swing + l.phase;
        l.x += l.v * (0.8 + 0.35 * Math.sin(a * 0.6)) * dt;
        l.y += (Math.cos(a) * 0.7 - l.sink) * dt;
        if (l.x > wide * l.d + 0.3) l.on = false;
        o.position.set(l.x, l.y, -l.d);
        o.rotation.set(a * 0.9, l.t * l.spin, Math.sin(a) * 1.2 + l.phase);
        o.scale.setScalar(l.s);
        o.updateMatrix();
        object.setMatrixAt(i, m.multiplyMatrices(camera.matrixWorld, o.matrix));
      });
      object.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Laub, das liegt: `runs` sind Streifen { from: [x, z], to: [x, z], w: Breite, n: Blätter }, `ground(x, z)`: Höhe. Am Rand liegt es dicht, zur Mitte hin vereinzelt. */
export function createLeafLitter(
  runs,
  { ground = () => 0, size = 0.1, colors = ['#b5642a', '#c98f34', '#8a4422', '#a87a34', '#6e4526'] } = {},
) {
  // prettier-ignore
  const total = runs.reduce((a, q) => a + Math.round(q.n * quality.scatter), 0),
    object = new THREE.InstancedMesh(leafShape(false).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), total), // prettier-ignore
    o = new THREE.Object3D(),
    c = new THREE.Color();
  let i = 0;
  for (const { from, to, w, n } of runs)
    for (let k = 0; k < Math.round(n * quality.scatter); k++, i++) {
      const t = Math.random(),
        across = Math.random() ** 2.4 * w,
        x = from[0] + (to[0] - from[0]) * t - Math.sign(from[0]) * across,
        z = from[1] + (to[1] - from[1]) * t;
      o.position.set(x, ground(x, z) + 0.012 + (1 - across / w) * 0.05 * Math.random(), z);
      o.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * 6.3, (Math.random() - 0.5) * 0.5);
      o.scale.setScalar(size * (0.7 + Math.random() * 0.6));
      o.updateMatrix();
      object.setMatrixAt(i, o.matrix);
      object.setColorAt(i, c.set(colors[(Math.random() * colors.length) | 0]).multiplyScalar(0.7 + Math.random() * 0.5)); // prettier-ignore
    }
  object.receiveShadow = true;
  return object;
}
