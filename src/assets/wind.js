import * as THREE from 'three';
import { canvas, dab, INK, COLORS } from '../map/paint.js';
import { toon, inkLine } from '../map/ink.js';
import { clamp, lerp, rng } from '../core/noise.js';

const texture = (c) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** Gemalte Fahne am Mast. `update(t, wind)`: wind -1..1 (positiv = nach rechts). Bei Flaute hängt sie herunter, bei Sturm steht sie waagrecht. */
export function createWindFlag({
  height = 3.4,
  width = 1.9,
  tall = 1.1,
  colors = [COLORS.orange, '#fff0d6'],
  seed = 1,
} = {}) {
  const object = new THREE.Group(),
    line = inkLine(0.03),
    pole = new THREE.CylinderGeometry(0.05, 0.06, height, 12).translate(0, height / 2, 0),
    top = new THREE.SphereGeometry(0.11, 14, 10).translate(0, height + 0.08, 0);
  for (const [g, c] of [
    [pole, '#a8623a'],
    [top, COLORS.yellow],
  ]) {
    const m = new THREE.Mesh(g, toon({ color: c }));
    m.castShadow = true;
    m.add(new THREE.Mesh(g, line));
    object.add(m);
  }
  const [c, g] = canvas(512, 300),
    r = rng(seed);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = colors[i % colors.length];
    g.fillRect(i * 128, 0, 128, 300);
  }
  for (let i = 0; i < 70; i++)
    dab(g, r() * 512, r() * 300, 110, 18, (r() - 0.5) * 0.3, i % 2 ? '#ffffff' : INK, 0.13, r);
  g.strokeStyle = INK;
  g.lineWidth = 16;
  g.strokeRect(5, 5, 502, 290);
  const NX = 16,
    NY = 5,
    geo = new THREE.PlaneGeometry(1, 1, NX, NY),
    p = geo.attributes.position,
    cloth = new THREE.Mesh(geo, toon({ map: texture(c), side: THREE.DoubleSide }));
  cloth.castShadow = true;
  cloth.frustumCulled = false;
  object.add(cloth);
  let phase = seed * 2;
  return {
    object,
    update(dt, wind) {
      const s = clamp(Math.abs(wind)),
        down = lerp(1.25, 0.04, Math.min(1, s * 1.5) ** 0.7),
        dir = clamp(wind * 7, -1, 1);
      phase += dt * (3 + 15 * s);
      for (let j = 0; j <= NY; j++)
        for (let i = 0; i <= NX; i++) {
          const k = i / NX,
            wave = Math.sin(k * 7 - phase + j * 0.25) * k,
            l = k * width;
          p.setXYZ(
            j * (NX + 1) + i,
            dir * l * Math.cos(down) + 0.05 * dir,
            height - 0.1 - (j / NY) * tall * lerp(0.8, 1, s) - l * Math.sin(down) + wave * 0.07 * (0.4 + s),
            wave * (0.12 + 0.16 * s),
          );
        }
      p.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

/** Sichtbare Luftströme: gemalte Pinselschwünge, die mit dem Wind quer über den Platz ziehen. Je stärker der Wind, desto länger, schneller und deutlicher. */
export function createWindStreaks({
  count = 30,
  x = 11,
  y = [0.5, 4.2],
  z = [-12, 7],
  colors = ['#ffffff', '#bfeaff', '#fff0d6'],
} = {}) {
  const object = new THREE.Group(),
    geo = new THREE.PlaneGeometry(1, 1),
    maps = [0, 1, 2].map((k) => {
      const [c, g] = canvas(1024, 160),
        r = rng(k + 3);
      g.lineCap = 'round';
      for (const [col, extra] of [
        [INK, 9],
        ['#ffffff', 0],
      ]) {
        g.strokeStyle = col;
        for (let i = 0; i < 90; i++) {
          const u = i / 90,
            at = (v) => [30 + v * 850, 92 + Math.sin(v * 5 + k * 1.7) * 24];
          g.lineWidth = 3 + 17 * Math.sin(Math.min(1, u * 1.25) * 1.57) + extra;
          g.globalAlpha = 1;
          g.beginPath();
          g.moveTo(...at(u));
          g.lineTo(...at(u + 0.013));
          g.stroke();
        }
        const [ex, ey] = [880, 92 + Math.sin(5 + k * 1.7) * 24];
        if (k < 2) {
          g.lineWidth = 17 + extra;
          g.beginPath();
          for (let a = 0; a < 5; a += 0.15)
            g.lineTo(ex + Math.sin(a) * (44 - a * 5), ey - (1 - Math.cos(a)) * (30 - a * 3));
          g.stroke();
        }
      }
      g.globalCompositeOperation = 'destination-in';
      const f = g.createLinearGradient(0, 0, 1024, 0);
      f.addColorStop(0, 'rgba(0,0,0,0)');
      f.addColorStop(0.55, 'rgba(0,0,0,.9)');
      f.addColorStop(1, '#000');
      g.fillStyle = f;
      g.fillRect(0, 0, 1024, 160);
      return texture(c);
    });
  const items = Array.from({ length: count }, (_, i) => {
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        map: maps[i % 3],
        color: colors[i % colors.length],
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      }),
    );
    m.frustumCulled = false;
    object.add(m);
    return {
      m,
      x: (Math.random() * 2 - 1) * x,
      y: lerp(...y, Math.random()),
      z: lerp(...z, (i + Math.random()) / count),
      v: 0.75 + Math.random() * 0.6,
    };
  });
  return {
    object,
    update(dt, wind) {
      const s = Math.min(1, Math.abs(wind));
      for (const q of items) {
        q.x += wind * 17 * q.v * dt;
        if (Math.abs(q.x) > x) {
          q.x = -Math.sign(q.x) * x;
          q.y = lerp(...y, Math.random());
        }
        const len = (1.2 + 4 * s) * q.v;
        q.m.scale.set(len * (wind < 0 ? -1 : 1), len * 0.156, 1);
        q.m.position.set(q.x, q.y, q.z);
        q.m.material.opacity = clamp((s - 0.06) * 1.6) * 0.8 * clamp((x - Math.abs(q.x)) / 2.5);
      }
    },
  };
}
