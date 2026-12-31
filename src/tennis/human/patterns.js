import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';

/** Gemalte Stoffmuster. Vorn liegt in der Mitte der Textur, unten der Saum. */

/** Strickmuster aus Maschen: Läuse (einzelne helle Punkte), Sterne und Zackenbänder. part: 'body' oder 'sleeve' (Bündchen unten, Sterne am Oberarm). */
export function knitted({ base = '#1f2f4d', pattern = '#efe9dc', accent = '#b8322c' }, part) {
  const W = 96,
    H = part === 'body' ? 72 : 84,
    C = 8,
    T = part === 'body' ? H : 0;
  const star = (x, y) => {
    const a = Math.max(Math.abs(x), Math.abs(y)),
      b = Math.min(Math.abs(x), Math.abs(y));
    return a <= 6 && b >= 1 && a !== b && a - b <= 3 && a + b <= 9;
  };
  /** Maschenfarbe: Spalte x, Reihe y von unten. */
  const at = (x, y0) =>
      stitch(x, y0 < 44 || part === 'body' ? y0 : y0 - 40, part === 'body' ? part : y0 < 44 ? 'low' : 'up'),
    stitch = (x, y, part) => {
      const zig = (y0, h) => y >= y0 && y < y0 + h && Math.abs((((x % 8) + 8) % 8) - 4) === y - y0,
        rows =
          part === 'body' ? { stars: 44, rib: 6 } : part === 'up' ? { stars: 24, rib: -1 } : { stars: -99, rib: 7 };
      if (y < rows.rib) return x % 3 ? base : accent;
      if (part === 'low' && y < 14) return zig(8, 5) ? pattern : accent;
      const s = y - rows.stars;
      if (s >= 0 && s < 20) {
        if (s < 2 || s > 17) return s === 0 || s === 19 ? accent : pattern;
        const cx = ((x + 8) % 16) - 8;
        return star(cx, s - 9.5 < 0 ? s - 9 : s - 10) || (Math.abs(cx) === 8 && s % 2) ? pattern : base;
      }
      if (part === 'body' && y > T - 8) return zig(T - 7, 5) ? accent : base;
      if (part === 'body' && y < 13) return zig(8, 5) ? pattern : base;
      return y % 4 === 1 && x % 6 === (y % 8 === 1 ? 0 : 3) ? pattern : base;
    };
  const map = canvasTexture(W * C, H * C, (c, r) => {
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const X = x * C,
          Y = (H - 1 - y) * C;
        c.fillStyle = at(x, y);
        c.fillRect(X, Y, C, C);
        c.fillStyle = `rgba(0,0,0,${0.14 + r() * 0.1})`;
        c.beginPath();
        c.moveTo(X, Y);
        c.lineTo(X + C / 2, Y + C * 0.55);
        c.lineTo(X + C, Y);
        c.lineTo(X + C, Y + 2.4);
        c.lineTo(X + C / 2, Y + C * 0.55 + 2.4);
        c.lineTo(X, Y + 2.4);
        c.fill();
      }
  });
  map.wrapS = THREE.RepeatWrapping;
  if (part !== 'body') map.repeat.set(0.5, 1);
  return map;
}

/** Feiner weißer Faltenrock mit zwei Zierstreifen am Saum. */
export const pleats = (base, trim) =>
  canvasTexture(512, 256, (c, r, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    c.fillStyle = trim;
    c.fillRect(0, h * 0.84, w, h * 0.045);
    c.fillRect(0, h * 0.92, w, h * 0.02);
    for (let x = 0; x < w; x += 32) {
      const g = c.createLinearGradient(x, 0, x + 32, 0);
      g.addColorStop(0, 'rgba(40,44,60,.34)');
      g.addColorStop(0.3, 'rgba(40,44,60,0)');
      g.addColorStop(1, 'rgba(255,255,255,.1)');
      c.fillStyle = g;
      c.fillRect(x, 0, 32, h);
    }
  });

/** Pullunder mit Zopfmuster und gestreiftem V-Ausschnitt, der durchsichtig bleibt. Vorn liegt in der Mitte der Textur. */
export const cableVest = ({ base = '#f3ead6', trim = ['#1f2f57', '#8c1f2f'] }) =>
  canvasTexture(1024, 512, (c, r, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 5) {
      c.fillStyle = `rgba(90,70,40,${0.07 + r() * 0.05})`;
      c.fillRect(x, 0, 1.6, h);
    }
    for (let x = 32; x < w; x += 64) {
      for (const s of [0, Math.PI]) {
        for (const [lw, col] of [
          [13, 'rgba(110,88,54,.55)'],
          [8, base],
        ]) {
          c.strokeStyle = col;
          c.lineWidth = lw;
          c.beginPath();
          for (let y = 0; y <= h; y += 4) c.lineTo(x + Math.sin(y / 15 + s) * 9, y);
          c.stroke();
        }
      }
      c.fillStyle = 'rgba(90,70,40,.3)';
      c.fillRect(x - 21, 0, 2, h);
      c.fillRect(x + 19, 0, 2, h);
    }
    for (let x = 0; x < w; x += 9) {
      c.fillStyle = 'rgba(90,70,40,.28)';
      c.fillRect(x, h * 0.86, 3, h * 0.14);
    }
    c.fillStyle = trim[0];
    c.fillRect(0, h * 0.875, w, 11);
    c.fillStyle = trim[1];
    c.fillRect(0, h * 0.915, w, 7);
    const v = (cx, half, depth, k) => {
      c.beginPath();
      c.moveTo(cx - half - k, -4);
      c.lineTo(cx, depth + k * 1.6);
      c.lineTo(cx + half + k, -4);
      c.closePath();
      c.fill();
    };
    for (const [cx, half, d] of [
      [w / 2, 105, 205],
      [0, 90, 60],
      [w, 90, 60],
    ]) {
      c.fillStyle = base;
      v(cx, half, d, 34);
      c.fillStyle = trim[0];
      v(cx, half, d, 26);
      c.fillStyle = base;
      v(cx, half, d, 15);
      c.fillStyle = trim[1];
      v(cx, half, d, 11);
      c.fillStyle = base;
      v(cx, half, d, 4);
      c.globalCompositeOperation = 'destination-out';
      v(cx, half, d, 0);
      c.globalCompositeOperation = 'source-over';
    }
  });

/** Schwarze Weste mit tiefem Ausschnitt, Revers und Knöpfen, der Ausschnitt bleibt durchsichtig. Vorn liegt in der Mitte der Textur. */
export const evening = ({ color }) =>
  canvasTexture(1024, 512, (c, r, w, h) => {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 4) {
      c.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.03})`;
      c.fillRect(x, 0, 1, h);
    }
    const v = (half, d) => {
      c.beginPath();
      c.moveTo(w / 2 - half, -4);
      c.lineTo(w / 2, d);
      c.lineTo(w / 2 + half, -4);
      c.closePath();
      c.fill();
    };
    c.fillStyle = 'rgba(255,255,255,.07)';
    v(150, 300);
    c.fillStyle = color;
    v(142, 288);
    c.globalCompositeOperation = 'destination-out';
    v(104, 262);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#c9a24a';
    for (let y = 290; y < h - 60; y += 62) {
      c.beginPath();
      c.arc(w / 2, y, 8, 0, 7);
      c.fill();
    }
  });

/** Bretonisches Ringelhemd mit `rows` Streifen, oben um die Schultern bleibt es einfarbig. */
export const breton = ({ base, stripe }, rows) =>
  canvasTexture(256, 512, (c, r, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    c.fillStyle = stripe;
    const step = (h * 0.8) / rows;
    for (let i = 0; i < rows; i++) c.fillRect(0, h * 0.97 - i * step - step * 0.42, w, step * 0.42);
    for (let y = 0; y < h; y += 3) {
      c.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.04})`;
      c.fillRect(0, y, w, 1.2);
    }
  });

/** Feines Polohemd: Knopfleiste vorn, Zierstreifen am Saum. Vorn liegt in der Mitte der Textur. */
export const polo = ({ base, trim }) =>
  canvasTexture(1024, 512, (c, r, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      c.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.03})`;
      c.fillRect(0, y, w, 1.5);
    }
    c.fillStyle = trim;
    c.fillRect(0, h * 0.94, w, 9);
    c.fillRect(w / 2 - 17, 0, 3, 150);
    c.fillRect(w / 2 + 14, 0, 3, 150);
    c.fillRect(w / 2 - 17, 148, 34, 3);
    for (const y of [45, 82, 119]) {
      c.beginPath();
      c.arc(w / 2, y, 5, 0, 7);
      c.fill();
    }
  });
