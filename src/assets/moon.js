import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';
import { fbm } from '../core/noise.js';

/** Großer Vollmond mit Kratern und Lichthof. `dir`: Richtung vom Betrachter aus, `size`: Durchmesser in Grad. */
export function createMoon({ dir, size = 4.2, color = '#9cc4ff', halo = '#3f7dff', distance = 7000 } = {}) {
  const g = new THREE.Group(),
    R = Math.tan((size * Math.PI) / 360) * distance;
  const disc = canvasTexture(512, 512, (c, r, w) => {
    const m = w / 2,
      b = c.createRadialGradient(m * 0.9, m * 0.85, 20, m, m, m);
    b.addColorStop(0, '#ffffff');
    b.addColorStop(0.8, '#e8f0ff');
    b.addColorStop(1, '#b9cdf2');
    c.beginPath();
    c.arc(m, m, m - 3, 0, 7);
    c.clip();
    c.fillStyle = b;
    c.fillRect(0, 0, w, w);
    for (const [x, y, s] of [
      [180, 170, 78],
      [255, 150, 60],
      [150, 260, 64],
      [300, 240, 52],
      [215, 230, 50],
      [330, 175, 34],
      [190, 330, 40],
      [118, 200, 38],
    ])
      for (let i = 0; i < 40; i++) {
        const a = r() * 7,
          q = Math.sqrt(r()) * s;
        c.fillStyle = `rgba(96,122,176,${0.05 + r() * 0.05})`;
        c.beginPath();
        c.ellipse(x + Math.cos(a) * q, y + Math.sin(a) * q, 16 + r() * 26, 12 + r() * 20, r() * 3, 0, 7);
        c.fill();
      }
    // Hochland und Krater als feines Korn, wie man es mit bloßem Auge sieht
    const px = c.getImageData(0, 0, w, w);
    for (let y = 0; y < w; y++)
      for (let x = 0; x < w; x++) {
        const k = (y * w + x) * 4,
          e = Math.hypot(x - m, y - m) / m;
        if (e > 1) continue;
        const grain = 0.93 + 0.12 * fbm(x * 0.03, y * 0.03, 4) + 0.1 * (fbm(x * 0.14, y * 0.14, 3) - 0.3),
          limb = 1 - 0.28 * e ** 6;
        for (let q = 0; q < 3; q++) px.data[k + q] = Math.min(255, px.data[k + q] * grain * limb);
      }
    c.putImageData(px, 0, 0);
    for (const [x, y, n] of [
      [275, 398, 15],
      [150, 210, 7],
      [205, 150, 6],
    ])
      for (let i = 0; i < n; i++) {
        const a = r() * 7,
          l = 20 + r() * 80;
        const b = c.createLinearGradient(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l);
        b.addColorStop(0, 'rgba(255,255,255,.3)');
        b.addColorStop(1, 'rgba(255,255,255,0)');
        c.strokeStyle = b;
        c.lineWidth = 2 + r() * 3;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        c.stroke();
      }
  });
  const ring = canvasTexture(256, 256, (c, r, w) => {
    const b = c.createRadialGradient(128, 128, 12, 128, 128, 128);
    b.addColorStop(0, 'rgba(255,255,255,.95)');
    b.addColorStop(0.14, 'rgba(255,255,255,.5)');
    b.addColorStop(0.36, 'rgba(255,255,255,.17)');
    b.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = b;
    c.fillRect(0, 0, w, w);
  });
  const flat = (map, s, col, k, order, blending = THREE.NormalBlending) => {
    const m = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map,
        color: new THREE.Color(col).multiplyScalar(k),
        transparent: true,
        depthWrite: false,
        fog: false,
        blending,
      }),
    );
    m.scale.setScalar(s);
    m.renderOrder = order;
    g.add(m);
    return m;
  };
  flat(ring, R * 13, halo, 0.55, -9, THREE.AdditiveBlending);
  flat(disc, R * 2, color, 1.25, -8);
  const d = dir.clone().normalize().multiplyScalar(distance);
  g.position.copy(d);
  return {
    object: g,
    update(dt, t, camera) {
      if (camera) g.position.copy(camera.position).add(d);
    },
  };
}
