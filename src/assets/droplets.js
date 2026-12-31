import * as THREE from 'three';

const G = 9.81;

/**
 * Wassertropfen, die aufspritzen und wieder hineinfallen, zum Beispiel wenn ein Ball in eine Pfütze fällt.
 *   burst({ x, y, z }, size): Kranz aus Tropfen, `size` 1 = wie nach einem Tennisball, `dir` [x, z]: Schwung in eine Richtung
 */
export function createDroplets({ count = 90, color = '#dfe8ee', glow = 0.12 } = {}) {
  const object = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshStandardMaterial({ color, roughness: 0.12, emissive: color, emissiveIntensity: glow }),
      count,
    ),
    bits = Array.from({ length: count }, () => ({
      p: new THREE.Vector3(0, -99, 0),
      v: new THREE.Vector3(),
      s: 0,
      y: 0,
    })),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    scale = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    way = new THREE.Vector3();
  object.frustumCulled = false;
  object.visible = false;
  let next = 0;
  const lay = () => {
    let any = false;
    bits.forEach((b, i) => {
      if (b.s) any = true;
      const l = b.v.length();
      if (l > 0.01) q.setFromUnitVectors(up, way.copy(b.v).divideScalar(l));
      // Schnelle Tropfen ziehen sich in die Länge
      const long = 1 + Math.min(1.6, l * 0.35);
      object.setMatrixAt(i, m.compose(b.p, q, scale.set(b.s, b.s * long, b.s)));
    });
    object.visible = any;
    object.instanceMatrix.needsUpdate = true;
  };
  return {
    object,
    burst({ x, y = 0, z }, size = 1, [dx, dz] = [0, 0]) {
      const n = Math.round(Math.min(count, (count / 2.5) * Math.sqrt(size)));
      for (let i = 0; i < n; i++) {
        const b = bits[next++ % count],
          a = Math.random() * 6.283,
          k = Math.random();
        b.y = y;
        b.p.set(x + Math.cos(a) * 0.05 * size, y + 0.01, z + Math.sin(a) * 0.05 * size);
        b.v.set(Math.cos(a) * (0.3 + 1.1 * k), 0.9 + 1.7 * (1 - k) * Math.random() + 0.4 * k, Math.sin(a) * (0.3 + 1.1 * k)); // prettier-ignore
        b.v.multiplyScalar(Math.sqrt(size));
        b.v.x += dx * (0.4 + 0.6 * Math.random());
        b.v.z += dz * (0.4 + 0.6 * Math.random());
        b.s = (0.004 + 0.011 * Math.random() ** 2) * Math.sqrt(size);
      }
      object.visible = true;
    },
    update(dt) {
      if (!object.visible) return;
      for (const b of bits) {
        if (!b.s) continue;
        b.v.y -= G * dt;
        b.p.addScaledVector(b.v, dt);
        if (b.p.y < b.y) b.s = 0;
      }
      lay();
    },
  };
}
