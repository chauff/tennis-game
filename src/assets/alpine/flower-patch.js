import * as THREE from 'three';
import { canvas } from '../../map/paint.js';
import { smoothstep } from '../../core/noise.js';
import { quality } from '../../core/quality.js';
import { createDuneGrass } from '../beach/sand.js';
import { flowerBeds } from './flowers.js';

/**
 * Blumenwiese, die Fleck für Fleck auf dem Rasen wächst: gleiche Blumen und gleiches Gras wie auf der Wiese ringsum.
 * `add(shape)` lässt einen Fleck (siehe `splashShape`) von der Mitte nach außen aufblühen.
 *   flowers: Arten aus flowers.js, häufige stehen mehrmals darin, meadow: Farben { grass, light } der Wiese, density: Blumen je Quadratmeter
 */
export function createFlowerPatch(
  shared,
  { x: [x0, x1], z: [z0, z1] },
  { flowers, meadow, density = 36, wind = 0.5, size = 1.5, scale = 40 } = {},
) {
  // prettier-ignore
  const object = new THREE.Group(),
    area = (x1 - x0) * (z1 - z0),
    many = density * (0.45 + 0.55 * quality.scatter),
    room = Math.ceil(area * many * 0.75),
    share = (kind) => flowers.filter((f) => f === kind).length / flowers.length,
    beds = flowerBeds(shared, flowers, (kind) => Math.ceil(room * share(kind) * 1.4), { wind }),
    // Grasbüschel: erst alle unter dem Boden, dann wachsen sie an ihren Platz
    blades = Math.round(area * 13 * quality.scatter),
    grass = createDuneGrass(shared, Array.from({ length: Math.ceil(blades / quality.scatter) }, () => [0, -9, 0]), { color: meadow.light, wind: wind + 0.1, size: 0.3, dry: 0.12, blades: 7 }), // prettier-ignore
    [out, g] = canvas((x1 - x0) * scale, (z1 - z0) * scale),
    map = new THREE.CanvasTexture(out),
    mat = new THREE.MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), mat),
    tones = [meadow.grass, meadow.grass, meadow.light, '#2f4c1e', '#7d9a48'],
    growing = [],
    o = new THREE.Object3D();
  let tuft = 0,
    clock = 0;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  floor.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2);
  floor.receiveShadow = true;
  object.add(floor, grass, ...beds.values());

  const place = (p, k) => {
    o.position.set(p.x, 0, p.z);
    o.rotation.set(...p.turn);
    o.scale.set(p.s * k, p.s * k * (0.7 + 0.3 * k), p.s * k);
    o.updateMatrix();
    p.mesh.setMatrixAt(p.i, o.matrix);
    p.mesh.instanceMatrix.needsUpdate = true;
  };
  function plant(mesh, i, x, z, s, wait) {
    const p = { mesh, i, x, z, s, born: clock + wait, turn: [(Math.random() - 0.5) * 0.4, Math.random() * 6.283, (Math.random() - 0.5) * 0.4] }; // prettier-ignore
    place(p, 0);
    growing.push(p);
  }
  return {
    object,
    add(s) {
      const spot = () => {
          const t = Math.random() * 6.2832,
            far = Math.sqrt(Math.random()) * s.radius(t);
          return [s.x + Math.cos(t) * far, s.z + Math.sin(t) * far, far / s.r];
        },
        inside = (x, z) => x > x0 - 0.1 && x < x1 + 0.1 && z > z0 - 0.1 && z < z1 + 0.1;
      // Boden aus kurzen Halmen: So franst der Rand aus wie bei einer echten Wiese
      const strokes = Math.round(s.r * s.r * 900);
      g.lineCap = 'round';
      for (let i = 0; i < strokes; i++) {
        const [x, z] = spot(),
          X = (x - x0) * scale,
          Y = (z - z0) * scale,
          l = scale * (0.05 + Math.random() * 0.08);
        g.globalAlpha = 0.75;
        g.strokeStyle = tones[(Math.random() * tones.length) | 0];
        g.lineWidth = scale * (0.028 + Math.random() * 0.03);
        g.beginPath();
        g.moveTo(X, Y);
        g.lineTo(X + (Math.random() - 0.5) * l, Y - l);
        g.stroke();
      }
      map.needsUpdate = true;
      const surface = Math.PI * s.r * s.r;
      for (let i = 0; i < surface * 15 * quality.scatter && tuft < blades; i++) {
        const [x, z, far] = spot();
        if (inside(x, z)) plant(grass, tuft++, x, z, 0.2 + Math.random() * 0.14, far * 0.35);
      }
      for (let i = 0; i < surface * many; i++) {
        const [x, z, far] = spot(),
          bed = beds.get(flowers[(Math.random() * flowers.length) | 0]);
        if (inside(x, z) && bed.count < bed.instanceMatrix.count) plant(bed, bed.count++, x, z, size * (0.6 + Math.random() * 0.5), 0.12 + far * 0.45 + Math.random() * 0.25); // prettier-ignore
      }
    },
    update(dt) {
      clock += dt;
      for (let i = growing.length - 1; i >= 0; i--) {
        const p = growing[i],
          t = (clock - p.born) / 0.55;
        if (t < 0) continue;
        // Kurz über die volle Größe hinaus, dann zurück
        place(p, smoothstep(0, 1, t) * (1 + 0.16 * Math.sin(Math.min(1, t) * Math.PI)));
        if (t >= 1) {
          growing[i] = growing[growing.length - 1];
          growing.pop();
        }
      }
    },
  };
}
