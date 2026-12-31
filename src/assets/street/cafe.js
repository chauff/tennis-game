import * as THREE from 'three';
import { rng } from '../../core/noise.js';

/** Was vor einem Straßencafé steht. Baut in einen `Batch` mit den Materialien von `streetMaterials`. */

/** Viereckiger Pflanzkübel mit Leisten, `k`: Größe. Die Pflanze dazu kommt von `createBushes`. */
export function planter(b, x, z, k = 1, color = '#2a2a2b') {
  b.box('wood', 1.1 * k, 0.86 * k, 1.1 * k, x, 0.49 * k, z, color);
  b.box('wood', 1.2 * k, 0.09 * k, 1.2 * k, x, 0.92 * k, z, color);
  b.box('wood', 1.2 * k, 0.1 * k, 1.2 * k, x, 0.09 * k, z, color);
  b.box('cloth', 1 * k, 0.02, 1 * k, x, 0.975 * k, z, '#2b1f16');
}

/** Zugeklappter Sonnenschirm mit faltigem Stoff. */
export function closedParasol(b, x, z, { cloth = '#d9d2c0', h = 3.1 } = {}) {
  b.add('wood', new THREE.CylinderGeometry(0.03, 0.03, h, 8), x, h / 2, z, '#8a6a48');
  b.box('iron', 0.7, 0.07, 0.7, x, 0.035, z, '#3a3b3d');
  const g = new THREE.LatheGeometry(
      [
        [0.13, 0],
        [0.2, 0.25],
        [0.17, 0.9],
        [0.11, 1.5],
        [0.03, 1.95],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      32,
    ),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      s = 1 + 0.22 * Math.cos(a * 8);
    p.setXYZ(i, p.getX(i) * s, p.getY(i), p.getZ(i) * s);
  }
  g.computeVertexNormals();
  b.add('cloth', g, x, h - 1.95, z, cloth);
  b.add('cloth', new THREE.TorusGeometry(0.17, 0.02, 6, 20).rotateX(Math.PI / 2), x, h - 1.05, z, '#8b8371');
}

/** Bistrotisch mit zwei Holzstühlen. */
export function cafeTable(b, x, z, turn = 0, { wood = '#a8683a', iron = '#24262a' } = {}) {
  const keep = b.at.clone();
  b.at.multiply(new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z));
  b.add('wood', new THREE.CylinderGeometry(0.36, 0.36, 0.035, 28), 0, 0.73, 0, wood);
  b.add('iron', new THREE.CylinderGeometry(0.025, 0.025, 0.7, 8), 0, 0.37, 0, iron);
  b.add('iron', new THREE.CylinderGeometry(0.06, 0.26, 0.05, 16), 0, 0.025, 0, iron);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) b.box('wood', 0.07, 0.02, 0.4, s * (0.52 + i * 0.085), 0.45, 0, wood);
    for (let i = 0; i < 3; i++) b.box('wood', 0.02, 0.07, 0.4, s * (0.93 + i * 0.02), 0.62 + i * 0.12, 0, wood);
    for (const q of [-0.19, 0.19]) {
      b.box('iron', 0.025, 0.92, 0.025, s * 0.94, 0.45, q, iron, { rz: -s * 0.08 });
      b.box('iron', 0.025, 0.46, 0.025, s * 0.52, 0.23, q, iron);
    }
  }
  b.at.copy(keep);
}

/** Dichte Büsche aus kleinen Blättern, `list`: [x, y, z, Größe]. */
export function createBushes(list, { color = '#6b9a38', leaves = 420 } = {}) {
  const leaf = new THREE.PlaneGeometry(0.11, 0.2, 2, 2),
    p = leaf.attributes.position,
    r = rng(17),
    o = new THREE.Object3D(),
    tone = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 0.2 + 0.5;
    p.setX(i, p.getX(i) * (1.15 - (2 * t - 0.9) ** 2));
    p.setZ(i, Math.abs(p.getX(i)) * 0.35 - t * t * 0.03);
  }
  leaf.computeVertexNormals();
  const m = new THREE.InstancedMesh(
    leaf,
    new THREE.MeshStandardMaterial({ roughness: 0.45, side: THREE.DoubleSide }),
    list.length * leaves,
  );
  list.forEach(([x, y, z, s], k) => {
    for (let i = 0; i < leaves; i++) {
      const a = r() * 6.283,
        h = Math.acos(1 - r() * 1.25),
        d = (0.6 + 0.4 * r() ** 0.4) * (0.72 + 0.12 * Math.sin(a * 3 + k) + 0.1 * Math.sin(h * 7 + a));
      o.position.set(
        x + Math.sin(h) * Math.cos(a) * d * s,
        y + (0.28 + Math.cos(h) * d) * s,
        z + Math.sin(h) * Math.sin(a) * d * s,
      );
      o.rotation.set(-0.7 + r() * 1.2, -a + Math.PI / 2 + (r() - 0.5), (r() - 0.5) * 1.6);
      o.scale.setScalar(s * (0.7 + r() * 0.6));
      o.updateMatrix();
      m.setMatrixAt(k * leaves + i, o.matrix);
      m.setColorAt(k * leaves + i, tone.set(color).multiplyScalar((0.35 + 0.65 * (d / 0.9)) * (0.7 + r() * 0.5)));
    }
  });
  m.castShadow = m.receiveShadow = true;
  return m;
}
