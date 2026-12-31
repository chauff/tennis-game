import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';
import { createGlow } from './glow.js';

/** Warme Farben für Papierlaternen. */
export const PAPER = ['#ffcf86', '#ff8f5a', '#ffe6bf', '#f2647c', '#ffb24a'];

export const ribs = () =>
  canvasTexture(256, 128, (g, r, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h);
    q.addColorStop(0, '#8a8a8a');
    q.addColorStop(0.45, '#ffffff');
    q.addColorStop(0.7, '#f2f2f2');
    q.addColorStop(1, '#7c7c7c');
    g.fillStyle = q;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 13; i++) {
      g.fillStyle = 'rgba(40,18,8,.3)';
      g.fillRect(0, (i / 13) * h, w, 1.5);
      g.fillStyle = 'rgba(255,255,255,.12)';
      g.fillRect(0, (i / 13) * h + 2, w, 3);
    }
  });

/**
 * Papierlaternen an Schnüren, von innen beleuchtet. Sie schaukeln im Wind.
 *   lines: Schnüre als [[x, y, z], [x, y, z]], gap: Abstand der Laternen, size: Durchmesser [min, max]
 *   poles: Stangen unter den Enden der Schnüre bis zum Boden `ground(x, z)`
 */
export function createLampions(
  lines,
  { gap = 1.5, sag = 0.6, size = [0.3, 0.46], colors = PAPER, poles = true, ground = () => 0, wind = 0.3, glow = 1.9, strength = 0.32 } = {}, // prettier-ignore
) {
  const object = new THREE.Group(),
    lamps = [],
    cord = new THREE.MeshStandardMaterial({ color: '#17130f', roughness: 0.9 }),
    dark = new THREE.MeshStandardMaterial({ color: '#2a221b', roughness: 0.6 }),
    posts = new Map();
  let k = 0;
  for (const [from, to] of lines) {
    const a = new THREE.Vector3(...from),
      b = new THREE.Vector3(...to),
      at = (t) => {
        const p = a.clone().lerp(b, t);
        p.y -= sag * 4 * t * (1 - t);
        return p;
      },
      n = Math.max(1, Math.round(a.distanceTo(b) / gap) - 1);
    object.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 12))),
          24,
          0.012,
          4,
        ),
        cord,
      ),
    );
    for (let i = 1; i <= n; i++, k++) {
      const s = size[0] + (size[1] - size[0]) * ((k * 0.618) % 1);
      lamps.push({ at: at(i / (n + 1)), s, tall: k % 4 === 1 ? 1.25 : 0.9, color: colors[(k * 3 + (k >> 2)) % colors.length], seed: k * 1.7 }); // prettier-ignore
    }
    if (poles) for (const p of [from, to]) posts.set(`${p[0]}/${p[2]}`, p);
  }
  const map = ribs(),
    shells = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.5, 20, 14),
      new THREE.MeshBasicMaterial({ map, toneMapped: true }),
      lamps.length,
    ),
    caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12), dark, lamps.length * 2),
    o = new THREE.Object3D(),
    pivot = new THREE.Object3D(),
    m = new THREE.Matrix4(),
    c = new THREE.Color();
  pivot.add(o);
  lamps.forEach((l, i) => shells.setColorAt(i, c.set(l.color).multiplyScalar(1.5)));
  shells.frustumCulled = caps.frustumCulled = false;
  object.add(shells, caps);
  for (const color of new Set(lamps.map((l) => l.color)))
    object.add(
      createGlow(
        lamps.filter((l) => l.color === color).map((l) => [l.at.x, l.at.y - 0.12 - l.s / 2, l.at.z]),
        { color, size: glow, strength },
      ),
    );
  if (posts.size) {
    const pole = new THREE.CylinderGeometry(0.035, 0.05, 1, 10).translate(0, 0.5, 0);
    for (const [x, y, z] of posts.values()) {
      const p = new THREE.Mesh(pole, dark);
      p.position.set(x, ground(x, z), z);
      p.scale.y = y + 0.08 - p.position.y;
      p.castShadow = true;
      object.add(p);
    }
  }
  const place = (time) => {
    lamps.forEach((l, i) => {
      const w = time * (1.5 + 0.2 * Math.sin(l.seed));
      pivot.position.copy(l.at);
      pivot.rotation.set(
        Math.sin(w + l.seed) * 0.16 * wind,
        l.seed,
        (0.25 + Math.sin(w * 0.8 + l.seed * 2)) * 0.3 * wind,
      );
      pivot.updateMatrix();
      const put = (mesh, k, y, sx, sy) =>
        mesh.setMatrixAt(k, m.makeScale(sx, sy, sx).setPosition(0, y, 0).premultiply(pivot.matrix));
      put(shells, i, -0.1 - (l.s * l.tall) / 2, l.s, l.s * l.tall);
      put(caps, i * 2, -0.1, l.s, l.s);
      put(caps, i * 2 + 1, -0.1 - l.s * l.tall, l.s, l.s);
    });
    shells.instanceMatrix.needsUpdate = caps.instanceMatrix.needsUpdate = true;
  };
  place(0);
  return { object, lamps, update: place };
}

/** Papierlichter, die auf dem Wasser treiben, wie bei der Notte di Fiaba am Gardasee. `area`: [x von, x bis, z von, z bis], `drift`: Meter pro Sekunde. */
export function createFloatingLights({ area, y, count = 60, drift = 0.12, clear = () => true, seed = 3 }) {
  const object = new THREE.Group(),
    [x0, x1, z0, z1] = area,
    cup = new THREE.CylinderGeometry(0.2, 0.15, 0.34, 4, 1, true).rotateY(Math.PI / 4),
    colors = ['#ffc06a', '#ffd9a0', '#ff9a5c'],
    mesh = new THREE.InstancedMesh(
      cup,
      new THREE.MeshBasicMaterial({
        side: THREE.DoubleSide,
        map: canvasTexture(64, 64, (g, r, w, h) => {
          const q = g.createLinearGradient(0, 0, 0, h);
          q.addColorStop(0, '#a87a50');
          q.addColorStop(0.6, '#ffe9c0');
          q.addColorStop(1, '#fff6e0');
          g.fillStyle = q;
          g.fillRect(0, 0, w, h);
        }),
      }),
      count,
    ),
    m = new THREE.Matrix4(),
    e = new THREE.Euler(),
    spots = [];
  let s = seed;
  const rnd = () => ((s = Math.sin(s * 127.1 + 3.7) * 43758.5), (s -= Math.floor(s)));
  for (let i = 0; i < 4000 && spots.length < count; i++) {
    const x = x0 + rnd() * (x1 - x0),
      z = z1 - rnd() ** 1.6 * (z1 - z0);
    if (clear(x, z)) spots.push([x, z, rnd() * 6.28, 0.8 + rnd() * 0.5]);
  }
  mesh.count = spots.length;
  spots.forEach((_, i) => mesh.setColorAt(i, new THREE.Color(colors[i % 3]).multiplyScalar(1.7)));
  mesh.frustumCulled = false;
  const glow = createGlow(
    spots.map(([x, z]) => [x, y + 0.25, z]),
    { color: '#ffb45e', size: 1.9, strength: 0.4 },
  );
  object.add(mesh, glow);
  return {
    object,
    update(time) {
      const move = Math.sin(time * 0.02) * (drift / 0.02);
      object.position.x = move;
      spots.forEach(([x, z, a, k], i) => {
        const w = time * 1.1 + a;
        m.makeRotationFromEuler(e.set(Math.sin(w) * 0.07, a, Math.cos(w * 0.8) * 0.07)).scale(new THREE.Vector3(k, k, k)); // prettier-ignore
        mesh.setMatrixAt(i, m.setPosition(x, y + 0.14 * k + 0.03 * Math.sin(w), z));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
