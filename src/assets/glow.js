import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';
import { quality } from '../core/quality.js';

let halo;
/** Weicher Lichthof um Lampen. `points`: Liste aus Vector3 oder [x, y, z], `size`: Durchmesser in Metern. Auf schwachen Geräten entfällt er. */
export function createGlow(points, { color = '#ffc574', size = 1.6, strength = 0.5 } = {}) {
  if (!quality.glow || !points.length) return new THREE.Group();
  if (!halo) {
    halo = canvasTexture(128, 128, (c, r, w) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.08, 'rgba(255,255,255,.62)');
      g.addColorStop(0.24, 'rgba(255,255,255,.22)');
      g.addColorStop(0.55, 'rgba(255,255,255,.05)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, w);
    });
    halo.userData.shared = true;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      points.flatMap((p) => (Array.isArray(p) ? p.slice(0, 3) : p.toArray())),
      3,
    ),
  );
  const m = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      map: halo,
      color: new THREE.Color(color).multiplyScalar(strength),
      size,
      sizeAttenuation: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  m.renderOrder = 5;
  m.frustumCulled = false;
  return m;
}

/** Warme Lichtflecken am Boden unter Laternen und Fackeln, die sich bewegen. Lage je Fleck mit `setMatrixAt`, `size`: Meter. */
export function createPools(count, size = 2.6) {
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(64, 64, (g) => {
        const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        r.addColorStop(0, 'rgba(255,170,80,.55)');
        r.addColorStop(0.4, 'rgba(255,140,60,.2)');
        r.addColorStop(1, 'rgba(255,120,40,0)');
        g.clearRect(0, 0, 64, 64);
        g.fillStyle = r;
        g.fillRect(0, 0, 64, 64);
      }),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    }),
    count,
  );
  mesh.frustumCulled = false;
  return mesh;
}
