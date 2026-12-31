import * as THREE from 'three';

/** Wölkchen aus Krümeln für Einschläge, z. B. Schnee oder Sand: `at(position, size)`. `glow` hellt sie auf, `wind` treibt sie nach rechts. */
export function createBursts(parent, { count = 220, color = '#f3f7fb', glow = '#6d8194', wind = 0 } = {}) {
  const mesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color, roughness: 1, emissive: glow, emissiveIntensity: 0.35 }),
      count,
    ),
    bits = Array.from({ length: count }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, s: 0 })),
    m = new THREE.Matrix4();
  let next = 0;
  mesh.frustumCulled = false;
  parent.add(mesh);
  const none = m.clone().makeScale(0, 0, 0);
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, none);
  return {
    object: mesh,
    /** Andere Farbe für die nächsten Wölkchen. */
    tint(c) {
      mesh.material.color.copy(c);
      mesh.material.emissive.copy(c);
    },
    at(p, size = 1) {
      for (let i = 0; i < 26 * size; i++) {
        const b = bits[(next = (next + 1) % count)],
          a = Math.random() * 6.283,
          q = Math.random() * 1.8 * size;
        b.p.copy(p);
        b.v.set(Math.cos(a) * q, 0.6 + Math.random() * 2.4 * size, Math.sin(a) * q);
        b.s = (0.015 + Math.random() * 0.045) * (0.7 + size * 0.4);
        b.life = 0.5 + Math.random() * 0.4;
      }
    },
    update(dt) {
      bits.forEach((b, i) => {
        if (b.life <= 0) return;
        b.life -= dt;
        b.v.y -= 7 * dt;
        b.v.x += wind * dt;
        b.p.addScaledVector(b.v, dt);
        if (b.p.y < 0.01) {
          b.p.y = 0.01;
          b.v.set(0, 0, 0);
        }
        const s = b.life > 0 ? b.s * Math.min(1, b.life * 4) : 0;
        mesh.setMatrixAt(i, m.makeScale(s, s, s).setPosition(b.p));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
