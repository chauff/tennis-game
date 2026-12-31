import * as THREE from 'three';
import { createGlow } from './glow.js';

/** Papierlichter, die auf dem Wasser treiben. `spots`: [x, z], `y`: Wasserspiegel. */
export function createWaterLanterns(spots, y, { colors = ['#ffb45a', '#ff8a4a', '#ffd9a0'], size = 0.3 } = {}) {
  const object = new THREE.Group(),
    paper = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.42, 0.5, 0.8, 6, 1, true).translate(0, 0.42, 0),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
      spots.length,
    ),
    base = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.72, 0.6, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: '#4a2f1c', roughness: 0.8 }),
      spots.length,
    ),
    o = new THREE.Object3D(),
    c = new THREE.Color(),
    glow = createGlow(
      spots.map(([x, z]) => [x, y + size * 0.55, z]),
      { color: '#ffa04a', size: 1.7, strength: 0.42 },
    );
  spots.forEach((_, i) => paper.setColorAt(i, c.set(colors[i % colors.length]).multiplyScalar(1.7)));
  paper.frustumCulled = base.frustumCulled = false;
  object.add(paper, base, glow);
  return {
    object,
    update(time) {
      spots.forEach(([x, z], i) => {
        const k = i * 1.7;
        o.position.set(x + 0.3 * Math.sin(time * 0.12 + k), y + 0.03 + 0.02 * Math.sin(time * 1.1 + k), z + 0.3 * Math.cos(time * 0.1 + k)); // prettier-ignore
        o.rotation.set(0.05 * Math.sin(time * 1.3 + k), k + time * 0.05, 0.05 * Math.cos(time * 1.1 + k));
        o.scale.setScalar(size * (0.9 + 0.25 * ((i * 0.618) % 1)));
        o.updateMatrix();
        paper.setMatrixAt(i, o.matrix);
        base.setMatrixAt(i, o.matrix);
      });
      paper.instanceMatrix.needsUpdate = base.instanceMatrix.needsUpdate = true;
    },
  };
}
