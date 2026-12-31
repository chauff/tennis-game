import * as THREE from 'three';

/** Rauchfahne aus weichen Wölkchen. */
export function createSmoke(at, { color = '#8794a8', count = 16, wind = 0.3 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'),
    k = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  k.addColorStop(0, 'rgba(255,255,255,.5)');
  k.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = k;
  g.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c);
  const object = new THREE.Group(),
    puffs = Array.from({ length: count }, (_, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false }));
      object.add(s);
      return { s, t: i / count };
    });
  object.position.copy(at);
  return {
    object,
    update(dt) {
      for (const p of puffs) {
        p.t = (p.t + dt / 9) % 1;
        const t = p.t;
        p.s.position.set((wind * 9 + 0.6) * t * t * 1.6 + Math.sin(t * 9) * 0.15, t * 6.5, 0);
        p.s.scale.setScalar(0.5 + t * 3);
        p.s.material.opacity = Math.min(1, t * 8) * (1 - t) * 0.55;
      }
    },
  };
}
