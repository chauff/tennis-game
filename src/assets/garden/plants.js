import * as THREE from 'three';
import { quality, thin } from '../../core/quality.js';
import { rng, clamp } from '../../core/noise.js';

/**
 * Dichte Pflanzen für die Nähe aus Tausenden Blättern um einen dunklen Kern.
 * `ball(x, y, z, r)` und `hedge(x, y, z, w, h, d)` sammeln, `build()` baut zwei Netze daraus.
 */
export class Greenery {
  constructor(seed = 8) {
    this.r = rng(seed);
    this.leaves = [];
    this.cores = [];
  }
  /** `slim` macht aus dem Blatt eine schmale Nadelschuppe. */
  leaf(x, y, z, nx, ny, nz, s, hue, light, slim = 1) {
    this.leaves.push([x, y, z, nx, ny, nz, s, hue, light, slim]);
  }
  core(geo, x, y, z, sx, sy, sz, color = '#121b0e') {
    this.cores.push([geo, x, y, z, sx, sy, sz, color]);
  }

  ball(x, y, z, r0, { hue = 0.25, light = 0.19, density = 1 } = {}) {
    const r = this.r,
      n = Math.round(620 * r0 * r0 * density) + 60;
    this.core('ball', x, y, z, r0 * 0.86, r0 * 0.86, r0 * 0.86);
    for (let i = 0; i < n; i++) {
      const v = r() * 2 - 1,
        a = r() * 6.283,
        q = Math.sqrt(1 - v * v),
        R = r0 * (0.86 + r() * 0.2);
      this.leaf(
        x + Math.cos(a) * q * R,
        y + v * R,
        z + Math.sin(a) * q * R,
        Math.cos(a) * q,
        v,
        Math.sin(a) * q,
        0.07 + r() * 0.07,
        hue + r() * 0.05,
        light * (0.65 + r() * 0.7),
      );
    }
  }
  /** Lockerer Busch aus mehreren Büscheln, ohne glatten Umriss. */
  shrub(x, y, z, size, { hue = 0.22, light = 0.13, density = 1 } = {}) {
    const r = this.r,
      lobes = 4 + Math.floor(r() * 4);
    for (let k = 0; k < lobes; k++) {
      const a = r() * 6.283,
        q = Math.sqrt(r()) * size * 0.75,
        X = x + Math.cos(a) * q,
        Y = y + (0.25 + r() * 0.7) * size * (1 - q / size / 1.6),
        Z = z + Math.sin(a) * q,
        R = size * (0.3 + r() * 0.3),
        tone = light * (0.7 + r() * 0.7);
      for (let i = 0; i < 230 * R * density + 20; i++) {
        const v = r() * 2 - 1,
          b = r() * 6.283,
          c = Math.sqrt(1 - v * v),
          d = R * (0.45 + 0.75 * r() ** 0.6);
        this.leaf(
          X + Math.cos(b) * c * d,
          Y + v * d * 0.8,
          Z + Math.sin(b) * c * d,
          Math.cos(b) * c,
          v + 0.5,
          Math.sin(b) * c,
          0.05 + r() * 0.07,
          hue + (r() - 0.5) * 0.07,
          tone * (0.5 + r() * 0.8) * (0.8 + 0.3 * v),
        );
      }
    }
  }
  /** Ranken, die über eine Kante hängen. (nx, nz) zeigt vom Fels weg. */
  hang(x, y, z, length, nx, nz, { hue = 0.21, light = 0.12, strands = 7, width = 1 } = {}) {
    const r = this.r;
    for (let k = 0; k < strands; k++) {
      const off = (r() - 0.5) * width,
        l = length * (0.35 + 0.65 * r()),
        sway = (r() - 0.5) * 0.35,
        out = 0.15 + r() * 0.4,
        tone = light * (0.6 + r() * 0.8);
      for (let i = 0; i < l * 34; i++) {
        const t = r(),
          s = (1 - t * 0.6) * 0.16,
          push = out * Math.min(1, t * 5) + (r() - 0.3) * s * 2;
        this.leaf(
          x - nz * (off + sway * t + (r() - 0.5) * s * 2) + nx * push,
          y - t * l + (r() - 0.5) * 0.1 + 0.25 * (1 - Math.min(1, t * 6)),
          z + nx * (off + sway * t + (r() - 0.5) * s * 2) + nz * push,
          nx,
          0.6,
          nz,
          0.045 + r() * 0.055,
          hue + (r() - 0.5) * 0.08,
          tone * (0.55 + r() * 0.8),
        );
      }
    }
  }
  /** Akkurat geschnittene Hecke, (x, z) ist die Mitte. */
  hedge(x, y, z, w, h, d) {
    const r = this.r,
      faces = [
        [w * d, 0],
        [w * h, 1],
        [w * h, 2],
        [h * d, 3],
        [h * d, 4],
      ];
    this.core('box', x, y + h / 2, z, w * 0.96, h * 0.94, d * 0.92);
    for (const [area, f] of faces)
      for (let i = 0; i < area * 150; i++) {
        const u = r() - 0.5,
          v = r() - 0.5,
          e = 0.5 + (r() - 0.5) * 0.02,
          p = f === 0 ? [u, e, v] : f < 3 ? [u, v, f === 1 ? e : -e] : [f === 3 ? e : -e, v, u],
          N = f === 0 ? [0, 1, 0] : f < 3 ? [0, 0, f === 1 ? 1 : -1] : [f === 3 ? 1 : -1, 0, 0];
        this.leaf(
          x + p[0] * w,
          y + h / 2 + p[1] * h,
          z + p[2] * d,
          ...N,
          0.05 + r() * 0.045,
          0.26 + r() * 0.05,
          0.14 + r() * 0.15,
        );
      }
  }
  /** Zitrusbäumchen im Terrakottatopf; Früchte und Topf stehen im `Batch` (Material `plain`, für Orangen und glänzende Orte auch ein anderes). */
  lemon(b, x, z, size = 1, { y = 0, key = 'plain', fruit = '#f4c91f' } = {}) {
    const r = this.r,
      pot = new THREE.LatheGeometry(
        [
          [0.001, 0],
          [0.25, 0],
          [0.34, 0.42],
          [0.39, 0.44],
          [0.39, 0.54],
          [0.33, 0.54],
          [0.3, 0.48],
          [0.001, 0.48],
        ].map(([u, v]) => new THREE.Vector2(u, v)),
        24,
      );
    b.add(key, pot, x, y, z, '#b5623c', { s: size });
    b.add(key, new THREE.CylinderGeometry(0.03, 0.045, 0.95, 8), x, y + 0.95 * size, z, '#6d5539', { s: size });
    this.ball(x, y + 1.82 * size, z, 0.58 * size, { hue: 0.27, light: 0.17, density: 1.5 });
    for (let i = 0; i < 17; i++) {
      const a = r() * 6.283,
        v = r() * 1.5 - 0.9,
        q = Math.sqrt(1 - v * v),
        R = 0.6 * size;
      b.add(
        key,
        new THREE.SphereGeometry(0.05, 10, 8).scale(1, 1.3, 1),
        x + Math.cos(a) * q * R,
        y + 1.82 * size + v * R,
        z + Math.sin(a) * q * R,
        fruit,
      );
    }
  }

  build() {
    // Auf schwächeren Geräten weniger, dafür größere Blätter
    if (quality.scatter < 1)
      this.leaves = thin(this.leaves, quality.scatter).map((l) => {
        l[6] *= 1 + (1 - quality.scatter) * 0.6;
        return l;
      });
    const g = new THREE.Group(),
      o = new THREE.Object3D(),
      c = new THREE.Color(),
      up = new THREE.Vector3(),
      eye = new THREE.Vector3(),
      r = this.r;
    // ein Blatt aus zwei Dreiecken, in der Mitte leicht geknickt
    const leaf = new THREE.BufferGeometry();
    leaf.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, -0.9, -0.24, 0.5, 0, 0.05, 0, 0.9, -0.24, -0.5, 0, 0.05], 3),
    );
    leaf.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute([0, 0.25, 0.97, 0, 0.25, 0.97, 0, 0.25, 0.97, 0, 0.25, 0.97], 3),
    );
    leaf.setIndex([0, 1, 3, 1, 2, 3]);
    const m = new THREE.InstancedMesh(
      leaf,
      new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75 }),
      this.leaves.length,
    );
    this.leaves.forEach(([x, y, z, nx, ny, nz, s, hue, light, slim], i) => {
      eye.set(x + nx, y + ny, z + nz);
      o.position.set(x, y, z);
      o.up.copy(
        slim < 1 ? up.set(r() * 0.5 - 0.25, 1, r() * 0.5 - 0.25) : up.set(r() - 0.5, r() * 0.8 + 0.4, r() - 0.5),
      );
      o.lookAt(eye);
      o.rotateX((r() - 0.5) * 1.5 * slim);
      o.rotateY((r() - 0.5) * 1.5);
      o.scale.set(s * slim, s, s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.setHSL(hue, 0.42, light));
    });
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    g.add(m);
    const geo = { ball: new THREE.SphereGeometry(1, 14, 10), box: new THREE.BoxGeometry(1, 1, 1) };
    for (const k of Object.keys(geo)) {
      const list = this.cores.filter((q) => q[0] === k);
      if (!list.length) continue;
      const q = new THREE.InstancedMesh(
        geo[k],
        new THREE.MeshStandardMaterial({ color: '#1a2712', roughness: 1 }),
        list.length,
      );
      list.forEach(([, x, y, z, sx, sy, sz], i) => {
        q.setMatrixAt(i, new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z));
      });
      q.castShadow = true;
      q.receiveShadow = true;
      q.frustumCulled = false;
      g.add(q);
    }
    return g;
  }
}
