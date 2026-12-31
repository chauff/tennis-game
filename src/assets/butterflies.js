import * as THREE from 'three';
import { rng, smoothstep } from '../core/noise.js';
import { V } from './animal.js';
import { atEdge, onScreen } from './helpers.js';

const TINT = ['#f3efe2', '#f0a12c', '#6f9fe0', '#f6dd4a'];

/** Schmetterlinge, die über den Blumen gaukeln. `areas`: [x0, x1, z0, z1] in Metern, `count`: wie viele insgesamt, `size`: Spannweite. Zu frischen Beeten (`place.blooming`) fliegen sie auch. `close`: so viele davon flattern dicht vor der Kamera am Bildrand. */
export function createButterflies({ areas, count = 10, size = 0.075, close = 0 }, { place }) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.18);
  shape.bezierCurveTo(0.3, 0.75, 0.62, 0.8, 0.58, 0.42);
  shape.bezierCurveTo(0.56, 0.2, 0.4, 0.05, 0.3, 0.02);
  shape.bezierCurveTo(0.52, -0.1, 0.5, -0.55, 0.24, -0.5);
  shape.bezierCurveTo(0.1, -0.45, 0.03, -0.2, 0, -0.12);
  const geo = new THREE.ShapeGeometry(shape, 6).rotateX(-Math.PI / 2),
    at = geo.attributes.position,
    // Zum Rand hin dunkler gezeichnet
    ink = Float32Array.from({ length: at.count * 3 }, (_, i) => {
      const k = (i / 3) | 0,
        far = Math.hypot(at.getX(k), at.getZ(k));
      return 1 - 0.72 * smoothstep(0.5, 0.78, far);
    }),
    wings = new THREE.InstancedMesh(
      geo,
      new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.8, emissive: '#ffffff', emissiveIntensity: 0.05 }), // prettier-ignore
      count * 2,
    ),
    bodies = new THREE.InstancedMesh(
      new THREE.CapsuleGeometry(0.035, 0.42, 3, 6).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#2a2118', roughness: 0.8 }),
      count,
    ),
    object = new THREE.Group(),
    r = rng(14),
    o = new THREE.Object3D(),
    w = new THREE.Object3D(),
    m = new THREE.Matrix4(),
    c = new THREE.Color(),
    spot = (b) => [b.area[0] + r() * (b.area[1] - b.area[0]), b.area[2] + r() * (b.area[3] - b.area[2])];
  geo.setAttribute('color', new THREE.BufferAttribute(ink, 3));
  wings.frustumCulled = bodies.frustumCulled = false;
  object.add(wings, bodies);
  const bed = (b) => {
    const list = place.blooming;
    if (!list?.length || Math.random() > 0.3) return spot(b);
    const [x, z] = list[(Math.random() * list.length) | 0];
    return [x + Math.random() - 0.5, z + Math.random() - 0.5];
  };
  const all = Array.from({ length: count }, (_, i) => {
    const b = { area: areas[i % areas.length], t: r() * 60, rate: 9 + r() * 4, near: i < close, y: 0 };
    [b.x, b.z] = spot(b);
    b.to = spot(b);
    b.yaw = r() * 6;
    for (const s of [0, 1]) wings.setColorAt(i * 2 + s, c.set(TINT[b.near ? 1 + (i % 2) : i % TINT.length]));
    return b;
  });
  return {
    object,
    update(dt, _, camera) {
      all.forEach((b, i) => {
        b.t += dt;
        if (b.near && camera && (!b.goal || Math.hypot(b.goal.x - b.x, b.goal.z - b.z) < 0.4)) {
          const first = !b.goal;
          b.goal = onScreen(camera, ...atEdge(), 4 + Math.random() * 4, b.goal ?? V());
          b.to = [b.goal.x, b.goal.z];
          if (first) [b.x, b.y, b.z] = b.goal.toArray();
        }
        const dx = b.to[0] - b.x,
          dz = b.to[1] - b.z;
        if (!b.near && Math.hypot(dx, dz) < 0.5) b.to = bed(b);
        // Taumelnder Flug: die Richtung schwankt, das Tempo auch
        const want = Math.atan2(-dx, -dz) + 0.9 * Math.sin(b.t * 2.3 + i) + 0.5 * Math.sin(b.t * 5.1);
        b.yaw += Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)) * Math.min(1, 3 * dt);
        const v = 0.7 + 0.4 * Math.sin(b.t * 1.7 + i);
        b.x -= Math.sin(b.yaw) * v * dt;
        b.z -= Math.cos(b.yaw) * v * dt;
        if (b.near && b.goal) b.y += (b.goal.y - b.y) * Math.min(1, dt * 0.8);
        o.position.set(
          b.x,
          (b.near ? b.y : place.ground(b.x, b.z).y + 0.75) +
            0.35 * Math.sin(b.t * 0.9 + i) +
            0.08 * Math.sin(b.t * b.rate),
          b.z,
        );
        o.rotation.set(-0.25, b.yaw, 0, 'YXZ');
        o.updateMatrix();
        const flap = 0.25 + 0.95 * Math.abs(Math.sin(b.t * b.rate));
        const k = b.near ? 0.07 : size;
        w.rotation.set(0, 0, 0);
        w.scale.setScalar(k);
        w.updateMatrix();
        bodies.setMatrixAt(i, m.multiplyMatrices(o.matrix, w.matrix));
        for (const s of [0, 1]) {
          w.rotation.set(0, 0, s ? -flap + 0.2 : flap - 0.2);
          w.scale.set((s ? -1 : 1) * k, k, k);
          w.updateMatrix();
          wings.setMatrixAt(i * 2 + s, m.multiplyMatrices(o.matrix, w.matrix));
        }
      });
      wings.instanceMatrix.needsUpdate = bodies.instanceMatrix.needsUpdate = true;
    },
  };
}
