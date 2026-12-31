import * as THREE from 'three';
import { rng } from '../core/noise.js';
import { INK, canvas, dab } from '../map/paint.js';

/** Umriss eines Kleckses: gezackter Rand und ein paar Spritzer. `r`: mittlerer Radius in Metern. */
export function splashShape(x, z, r, seed = 1) {
  const q = rng(seed),
    [a, b, c] = [q() * 6.3, q() * 6.3, q() * 6.3],
    radius = (t) => r * (0.94 + 0.1 * Math.sin(t * 3 + a) + 0.09 * Math.sin(t * 5 + b) + 0.07 * Math.sin(t * 9 + c)),
    drops = Array.from({ length: 8 }, (_, i) => {
      const t = ((i + q() * 0.7) / 8) * 6.2832,
        far = r * (1.16 + q() * 0.42);
      return { x: x + Math.cos(t) * far, z: z + Math.sin(t) * far, r: r * (0.05 + q() * 0.09) };
    });
  return {
    x,
    z,
    r,
    radius,
    drops,
    covers: (px, pz) =>
      Math.hypot(px - x, pz - z) < radius(Math.atan2(pz - z, px - x)) ||
      drops.some((d) => Math.hypot(px - d.x, pz - d.z) < d.r),
  };
}

/** Zählt, wie viel einer Fläche schon zugedeckt ist. Überlappungen zählen nur einmal. */
export class Coverage {
  constructor({ x: [x0, x1], z: [z0, z1] }, cell = 0.12) {
    this.x0 = x0;
    this.z0 = z0;
    this.nx = Math.round((x1 - x0) / cell);
    this.nz = Math.round((z1 - z0) / cell);
    this.dx = (x1 - x0) / this.nx;
    this.dz = (z1 - z0) / this.nz;
    this.cells = new Uint8Array(this.nx * this.nz);
    this.count = 0;
  }
  /** Anteil 0..1. */
  get share() {
    return this.count / this.cells.length;
  }
  /** Trägt einen Klecks ein und gibt den Anteil zurück, der neu dazukam. */
  add(shape) {
    const before = this.count;
    for (let j = 0; j < this.nz; j++)
      for (let i = 0; i < this.nx; i++) {
        const k = j * this.nx + i;
        if (this.cells[k] || !shape.covers(this.x0 + (i + 0.5) * this.dx, this.z0 + (j + 0.5) * this.dz)) continue;
        this.cells[k] = 1;
        this.count++;
      }
    return (this.count - before) / this.cells.length;
  }
}

/** Gemalte Kleckse auf dem Boden, im Stil der Karte: weiß mit blauen Pinselschatten und dunklem Rand. Was übereinanderliegt, wächst zusammen. */
export function createSplashes(
  { x: [x0, x1], z: [z0, z1] },
  { color = '#f6faff', shade = '#a9c2ee', scale = 64 } = {},
) {
  const W = (x1 - x0) * scale,
    H = (z1 - z0) * scale,
    [ink, gi] = canvas(W, H),
    [fill, gf] = canvas(W, H),
    [out, go] = canvas(W, H),
    map = new THREE.CanvasTexture(out),
    object = new THREE.Mesh(
      new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        map,
        emissiveMap: map,
        emissive: '#ffffff',
        emissiveIntensity: 0.16,
        transparent: true,
        depthWrite: false,
        roughness: 1,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  object.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2);
  object.receiveShadow = true;
  const trace = (g, s, more) => {
    g.beginPath();
    for (let i = 0; i <= 72; i++) {
      const t = (i / 72) * 6.2832,
        r = s.radius(t) + more;
      g.lineTo((s.x + Math.cos(t) * r - x0) * scale, (s.z + Math.sin(t) * r - z0) * scale);
    }
    for (const d of s.drops) {
      g.moveTo((d.x - x0 + d.r + more) * scale, (d.z - z0) * scale);
      g.arc((d.x - x0) * scale, (d.z - z0) * scale, (d.r + more) * scale, 0, 7);
    }
    g.fill();
  };
  let n = 1;
  return {
    object,
    add(s) {
      gi.fillStyle = INK;
      trace(gi, s, 0.07);
      gf.fillStyle = color;
      trace(gf, s, 0);
      // Pinselschatten nur auf dem Schnee, unten rechts dichter
      const r = rng(n++);
      gf.save();
      gf.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 16; i++) {
        const t = r() * 6.2832,
          far = s.r * (0.25 + r() * 0.7),
          low = Math.cos(t - 0.8) > 0;
        dab(
          gf,
          (s.x + Math.cos(t) * far - x0) * scale,
          (s.z + Math.sin(t) * far - z0) * scale,
          s.r * scale * 0.7,
          s.r * scale * 0.2,
          t + 1.57,
          low ? shade : '#ffffff',
          low ? 0.42 : 0.5,
          r,
        );
      }
      gf.restore();
      go.clearRect(0, 0, W, H);
      go.globalAlpha = 0.85;
      go.drawImage(ink, 0, 0);
      go.globalAlpha = 1;
      go.drawImage(fill, 0, 0);
      map.needsUpdate = true;
    },
  };
}
