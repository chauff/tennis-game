import * as THREE from 'three';
import { quality } from '../core/quality.js';

const m = new THREE.Matrix4(),
  q = new THREE.Quaternion(),
  e = new THREE.Euler(),
  s = new THREE.Vector3(),
  c = new THREE.Color();

/**
 * Papierschnipsel, die flattern, sich drehen und am Boden liegen bleiben. Bunt nach `colors`.
 *   `burst([x, y, z], [vx, vy, vz], n)`: eine Konfettikanone, `rain([x, y, z], breite, n)`: rieselt von oben.
 *   `ground(x, z)`: Boden wie bei einem Ort, über Wasser gehen die Schnipsel unter. `wind`: treibt sie nach rechts.
 */
export function createConfetti({ colors, count = 520, ground = () => ({ y: 0 }), wind = 0 }) {
  const n = Math.round(count * quality.scatter),
    mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({
        side: THREE.DoubleSide,
        roughness: 0.55,
        emissive: '#ffffff',
        emissiveIntensity: 0,
      }),
      n,
    ),
    bits = Array.from({ length: n }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  let next = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  m.makeScale(0, 0, 0);
  for (let i = 0; i < n; i++) {
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.set(colors[i % colors.length]));
  }
  const spread = (k) => (Math.random() + Math.random() - 1) * k,
    drop = (p, v) =>
      Object.assign(bits[(next = (next + 1) % n)], {
        on: true,
        lying: false,
        turn: [Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3],
        spin: [spread(9), spread(5), spread(9)],
        beat: 4 + Math.random() * 5,
        age: Math.random() * 6,
        w: 0.026 + Math.random() * 0.018,
        h: 0.04 + Math.random() * 0.026,
        p: new THREE.Vector3(...p),
        v: new THREE.Vector3(...v),
      });
  return {
    object: mesh,
    burst(at, v, amount) {
      const k = Math.hypot(...v) * 0.42;
      for (let i = 0; i < amount * quality.scatter; i++) {
        const f = 0.45 + Math.random() * 0.65;
        drop(at, [v[0] * f + spread(k), v[1] * f + spread(k), v[2] * f + spread(k)]);
      }
    },
    rain([x, y, z], wide, amount) {
      for (let i = 0; i < amount; i++) drop([x + spread(wide), y + spread(0.6), z + spread(wide * 0.7)], [0, -0.8, 0]);
    },
    update(dt) {
      bits.forEach((b, i) => {
        if (!b.on) return;
        if (!b.lying) {
          b.age += dt;
          // Papier bremst stark ab und gleitet dann hin und her zu Boden
          const drag = Math.exp(-2.6 * dt),
            sway = Math.sin(b.age * b.beat);
          b.v.multiplyScalar(drag);
          b.v.y -= 2.9 * dt;
          b.v.x += (wind * 1.6 + sway * 1.5) * dt;
          b.v.z += Math.cos(b.age * b.beat * 0.8) * 1.1 * dt;
          b.p.addScaledVector(b.v, dt);
          for (let k = 0; k < 3; k++) b.turn[k] += b.spin[k] * dt;
          const g = b.p.y < 0.4 && ground(b.p.x, b.p.z);
          if (g && b.p.y < g.y + 0.006) {
            b.lying = true;
            b.on = g.kind !== 'water';
            b.p.y = g.y + 0.006 + (i % 7) * 0.0008;
            b.turn[0] = -Math.PI / 2 + spread(0.12);
            b.turn[1] = spread(0.12);
          }
        }
        q.setFromEuler(e.set(...b.turn));
        mesh.setMatrixAt(i, m.compose(b.p, q, b.on ? s.set(b.w, b.h, 1) : s.set(0, 0, 0)));
        if (b.lying) b.on = false; // liegt still, braucht keine Rechnung mehr
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
