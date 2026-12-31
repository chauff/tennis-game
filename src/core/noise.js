import * as THREE from 'three';
import { quality } from './quality.js';

/** Zufallsgenerator mit festem Startwert, damit jeder Ort bei jedem Laden gleich aussieht. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PERM = new Uint8Array(512);
{
  const r = rng(77);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}
const GX = [1, -1, 0.7, -0.7, 0, 0, 0.7, -0.7],
  GY = [0, 0, 0.7, 0.7, 1, -1, -0.7, -0.7];
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Perlin-Rauschen, etwa -1..1. Mit `period` kachelbar. */
export function perlin(x, y, period = 256, seed = 0) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    xf = x - xi,
    yf = y - yi;
  const m = (v) => ((v % period) + period) % period;
  const x0 = m(xi),
    x1 = m(xi + 1),
    y0 = m(yi),
    y1 = m(yi + 1);
  const g = (a, b, dx, dy) => {
    const h = PERM[PERM[(a + seed) & 255] + (b & 255)] & 7;
    return GX[h] * dx + GY[h] * dy;
  };
  const u = fade(xf),
    v = fade(yf);
  const a = g(x0, y0, xf, yf),
    b = g(x1, y0, xf - 1, yf),
    c = g(x0, y1, xf, yf - 1),
    d = g(x1, y1, xf - 1, yf - 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.5;
}

export function fbm(x, y, octaves = 5, period = 256, seed = 0) {
  let s = 0,
    a = 0.5,
    f = 1;
  for (let i = 0; i < octaves; i++) {
    s += a * perlin(x * f, y * f, period * f, seed + i * 13);
    a *= 0.5;
    f *= 2;
  }
  return s;
}

/** Scharfe Grate, 0..1. */
export function ridged(x, y, octaves = 5, seed = 0) {
  let s = 0,
    a = 0.5,
    f = 1,
    prev = 1;
  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(perlin(x * f, y * f, 256, seed + i * 17));
    n *= n;
    s += n * a * prev;
    prev = n;
    a *= 0.5;
    f *= 2.03;
  }
  return s;
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Weiches Nachführen, unabhängig von der Bildrate. */
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

let shared;
/** Gemeinsame kachelbare Textur: R grob, G mittel, B fein, A Grate. */
export function noiseTexture() {
  if (shared) return shared;
  const n = 512,
    data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / n,
        v = y / n,
        i = (y * n + x) * 4;
      data[i] = 127.5 + 165 * fbm(u * 4, v * 4, 5, 4, 1);
      data[i + 1] = 127.5 + 165 * fbm(u * 12, v * 12, 4, 12, 40);
      data[i + 2] = 127.5 + 165 * fbm(u * 48, v * 48, 3, 48, 90);
      data[i + 3] = 255 * (1 - Math.min(1, Math.abs(fbm(u * 8, v * 8, 4, 8, 130)) * 2.6));
    }
  shared = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping;
  shared.magFilter = THREE.LinearFilter;
  shared.minFilter = THREE.LinearMipmapLinearFilter;
  shared.generateMipmaps = true;
  shared.anisotropy = quality.anisotropy;
  shared.needsUpdate = true;
  shared.userData.shared = true;
  return shared;
}

let normals;
/** Kachelbare Normalen für kleine Wellen. */
export function waveNormals() {
  if (normals) return normals;
  const n = 512,
    h = new Float32Array(n * n),
    data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / n,
        v = y / n;
      const w = fbm(u * 6 + 0.25 * fbm(u * 4, v * 4, 2, 4, 5), v * 10, 5, 60, 7);
      h[y * n + x] = -Math.abs(w) * 1.3 + 0.6 * fbm(u * 5, v * 5, 4, 5, 60);
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const at = (a, b) => h[((b + n) % n) * n + ((a + n) % n)];
      const dx = (at(x - 1, y) - at(x + 1, y)) * 16,
        dy = (at(x, y - 1) - at(x, y + 1)) * 16;
      const l = Math.hypot(dx, dy, 1),
        i = (y * n + x) * 4;
      data[i] = 127.5 + (127.5 * dx) / l;
      data[i + 1] = 127.5 + (127.5 * dy) / l;
      data[i + 2] = 127.5 + 127.5 / l;
      data[i + 3] = 255;
    }
  normals = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  normals.wrapS = normals.wrapT = THREE.RepeatWrapping;
  normals.magFilter = THREE.LinearFilter;
  normals.minFilter = THREE.LinearMipmapLinearFilter;
  normals.generateMipmaps = true;
  normals.anisotropy = quality.anisotropy;
  normals.needsUpdate = true;
  normals.userData.shared = true;
  return normals;
}
