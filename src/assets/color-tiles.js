import * as THREE from 'three';
import { clamp, damp, rng } from '../core/noise.js';
import { brushed, canvas, INK } from '../map/paint.js';

const PX = 256;
const texture = (c) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** Gemalte Fläche mit rauem Tuscherand, hell genug, um sie einzufärben. */
function paintTile() {
  const [c, g] = canvas(PX, PX),
    r = rng(4),
    rough = (m) => {
      g.beginPath();
      for (let i = 0; i < 48; i++) {
        const s = Math.floor(i / 12),
          t = (i % 12) / 12,
          a = m + (r() - 0.5) * 7,
          [x, y] = [
            [m + t * (PX - 2 * m), a],
            [PX - a, m + t * (PX - 2 * m)],
            [PX - m - t * (PX - 2 * m), PX - a],
            [a, PX - m - t * (PX - 2 * m)],
          ][s];
        g[i ? 'lineTo' : 'moveTo'](x, y);
      }
      g.closePath();
    };
  rough(6);
  g.fillStyle = INK;
  g.fill();
  rough(20);
  g.fillStyle = '#e4e4e4';
  g.fill();
  g.save();
  g.clip();
  brushed(g, 0, 0, PX, PX, ['#ffffff', '#f4f4f4', '#c9c9c9'], { count: 90, len: 120, wide: 22, alpha: 0.6, seed: 3 });
  g.restore();
  return texture(c);
}

/** Zahl mit Tuscherand, eine je Punktzahl. */
function paintNumber(n, font) {
  const [c, g] = canvas(PX, PX);
  g.font = `190px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 40;
  g.strokeStyle = INK;
  g.strokeText(n, PX / 2, PX / 2 + 10);
  g.fillStyle = '#ffffff';
  g.fillText(n, PX / 2, PX / 2 + 10);
  return texture(c);
}

/** Lichtvorhang: vier Wände, die nach oben verblassen, damit man das Feld auch aus der flachen Kamera sofort sieht. */
function curtain() {
  const p = [],
    a = [],
    ix = [];
  for (let i = 0; i < 4; i++) {
    const [x0, z0] = [
        [-0.5, -0.5],
        [0.5, -0.5],
        [0.5, 0.5],
        [-0.5, 0.5],
      ][i],
      [x1, z1] = [
        [0.5, -0.5],
        [0.5, 0.5],
        [-0.5, 0.5],
        [-0.5, -0.5],
      ][i],
      k = i * 4;
    p.push(x0, 0, z0, x1, 0, z1, x1, 1, z1, x0, 1, z0);
    a.push(1, 1, 1, 0.75, 1, 1, 1, 0.75, 1, 1, 1, 0, 1, 1, 1, 0);
    ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(a, 4));
  g.setIndex(ix);
  return g;
}

/**
 * Leuchtende Farbfelder auf dem Boden, gemalt wie die Punktetafel. `show` lässt eins aufleuchten und liefert es zurück:
 * { x, z, size, points, color, left: Sekunden, bis es erlischt }. `hit` lässt es aufblitzen. Die Füllung schrumpft mit der Zeit.
 */
export function createColorTiles({ font, count = 2, y = 0.03 }) {
  const object = new THREE.Group(),
    flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    paint = paintTile(),
    wall = curtain(),
    numbers = new Map(),
    basic = (o) =>
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, ...o }),
    number = (n) => {
      if (!numbers.has(n)) numbers.set(n, paintNumber(n, font));
      return numbers.get(n);
    },
    pool = Array.from({ length: count }, () => {
      const g = new THREE.Group(),
        base = new THREE.Mesh(flat, basic({ map: paint, opacity: 0.45 })),
        fill = new THREE.Mesh(flat, basic({ map: paint })),
        light = new THREE.Mesh(wall, basic({ vertexColors: true, side: THREE.DoubleSide, opacity: 0.5 })),
        sign = new THREE.Sprite();
      sign.material = new THREE.SpriteMaterial({
        map: number(1),
        transparent: true,
        depthTest: false,
        fog: false,
        toneMapped: false,
      });
      fill.position.y = 0.012;
      base.renderOrder = 2;
      fill.renderOrder = 3;
      light.renderOrder = 4;
      sign.renderOrder = 6;
      g.add(base, fill, light, sign);
      g.visible = false;
      g.position.y = y;
      object.add(g);
      return { g, base, fill, light, sign, tile: null, up: 0, flash: 0 };
    });
  let next = 0;
  return {
    object,
    show({ life, ...o }) {
      const s = pool[next++ % count],
        tile = { ...o, life, left: life };
      s.sign.material.map = number(o.points);
      for (const m of [s.base, s.fill, s.light]) m.material.color.set(o.color);
      Object.assign(s, { tile, up: 0, flash: 0, age: 0 });
      s.g.position.set(o.x, y, o.z);
      return tile;
    },
    hit(tile) {
      const s = pool.find((p) => p.tile === tile);
      tile.left = 0;
      s.flash = 1;
    },
    update(dt) {
      for (const s of pool) {
        const t = s.tile;
        if (!t) continue;
        s.age += dt;
        t.left -= dt;
        const on = t.left > 0;
        s.up = damp(s.up, on ? 1 : 0, on ? 14 : 9, dt);
        s.flash = damp(s.flash, 0, 6, dt);
        s.g.visible = s.up > 0.02;
        const hurry = on && t.left < 1.2 ? 0.5 + 0.5 * Math.cos(t.left * 16) : 1,
          k = t.size * (0.7 + 0.3 * s.up + s.flash * 0.25),
          rest = Number.isFinite(t.life) ? clamp(t.left / t.life) : 1,
          inner = on ? 0.25 + 0.75 * rest : 1;
        s.base.scale.set(k, 1, k);
        s.fill.scale.set(k * inner, 1, k * inner);
        s.light.scale.set(k, 0.55 + 0.35 * Math.sin(s.age * 5) * 0.2 + s.flash * 2.4, k);
        s.base.material.opacity = 0.72 * s.up;
        s.fill.material.opacity = s.up * (0.55 + 0.45 * hurry);
        s.light.material.opacity = s.up * (0.55 + 0.45 * s.flash);
        s.sign.material.opacity = s.up;
        const n = 1.15 + (4 - t.size) * 0.1 + 0.12 * Math.max(0, 1 - s.age * 3);
        s.sign.scale.set(n, n, 1);
        s.sign.position.set(0, 0.62 + n * 0.32, 0);
      }
    },
  };
}
