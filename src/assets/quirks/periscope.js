import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { createGlow } from '../glow.js';
import { between } from '../helpers.js';
import { Batch } from '../street/batch.js';

/** Sehrohr, 1 m über der Wasserlinie, die Linse blickt nach -z. `lit`: die Linse leuchtet. */
export function createPeriscope({ color = '#f2b90f', lit = 0 } = {}) {
  const b = new Batch(),
    dark = '#1c2023',
    turned = (pts, seg = 28) =>
      new THREE.LatheGeometry(
        pts.map((p) => new THREE.Vector2(...p)),
        seg,
      );
  b.add('paint', turned([[0.105, -1.2], [0.105, 0.2], [0.125, 0.21], [0.125, 0.29], [0.095, 0.31], [0.085, 0.72], [0.1, 0.74], [0.1, 0.8]]), 0, 0, 0, color); // prettier-ignore
  b.add(
    'steel',
    turned([
      [0.128, 0.235],
      [0.132, 0.25],
      [0.128, 0.265],
    ]),
    0,
    0,
    0,
    dark,
  );
  // Kopf: Knie nach vorn mit Schutzblende
  b.add('paint', new THREE.SphereGeometry(0.128, 28, 20).scale(1, 1.08, 1), 0, 0.88, 0.01, color);
  b.add('paint', new THREE.CylinderGeometry(0.105, 0.128, 0.2, 28, 1, true).rotateX(-Math.PI / 2), 0, 0.885, -0.12, color); // prettier-ignore
  b.add('steel', new THREE.TorusGeometry(0.108, 0.018, 10, 32), 0, 0.885, -0.22, dark);
  b.add('steel', new THREE.CylinderGeometry(0.135, 0.135, 0.16, 24, 1, true, -Math.PI * 0.38, Math.PI * 0.76).rotateX(-Math.PI / 2), 0, 0.885, -0.27, dark); // prettier-ignore
  b.add('lens', new THREE.SphereGeometry(0.1, 24, 12, 0, 7, 0, 0.9).rotateX(-Math.PI / 2).translate(0, 0, 0.06), 0, 0.885, -0.23, '#7fd6ff'); // prettier-ignore
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283;
    b.add('steel', new THREE.SphereGeometry(0.012, 8, 6), Math.cos(a) * 0.126, 0.25, Math.sin(a) * 0.126, dark);
  }
  const M = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  return b.build({
    paint: M({ roughness: 0.4, metalness: 0.15, side: THREE.DoubleSide }),
    steel: M({ roughness: 0.35, metalness: 0.7, side: THREE.DoubleSide }),
    lens: M({ roughness: 0.04, metalness: 0.3, emissive: '#3fb4ff', emissiveIntensity: 0.35 + lit * 1.1 }),
  });
}

/**
 * Aus dem Wasser taucht ein Sehrohr auf, verfolgt den Ball, taucht wieder ab und kommt nach einer Weile zurück.
 *   at: [x, y, z] Wasserlinie, size: Höhe in Metern, up, down: so lange bleibt es oben und unten (Sekunden)
 */
export function createPeriscopeWatch({ at, size = 1.6, up = [24, 40], down = [4, 8] }, { place, sound, atmosphere }) {
  const object = new THREE.Group(),
    lit = atmosphere.stars > 0 ? 1 : 0.4,
    tube = createPeriscope({ lit }),
    rim = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.3, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#dfeef2', transparent: true, opacity: 0.4, depthWrite: false }),
    ),
    f = V();
  tube.add(createGlow([[0, 0.885, -0.32]], { color: '#6fd0ff', size: 1.5, strength: 0.35 * lit }));
  object.position.set(...at);
  object.scale.setScalar(size);
  rim.position.y = 0.012;
  object.add(tube, rim);
  let out = 0,
    want = 0,
    left = 2.5,
    look = 0;
  return {
    object,
    update(dt, time) {
      if ((left -= dt) < 0) {
        want = 1 - want;
        left = between(want ? up : down);
        sound?.call(want ? 'sonar' : 'bubbles', { at: object.position, level: want ? 0.4 : 0.22 });
      }
      out = clamp(out + (want ? dt : -dt) / 1.8);
      const rise = smoothstep(0, 1, out);
      tube.position.y = -1.25 * (1 - rise) + 0.012 * Math.sin(time * 1.7);
      rim.scale.setScalar(1 + 0.25 * Math.sin(time * 3.1) + 0.9 * Math.sin(out * Math.PI));
      rim.material.opacity = 0.32 + 0.4 * Math.sin(out * Math.PI);
      // Erst ein Rundumblick, dann dem Ball nach
      let see = time * 1.1;
      if (place.focus && out > 0.9) {
        f.copy(place.focus).sub(object.position);
        see = Math.atan2(-f.x, -f.z);
      }
      look += Math.atan2(Math.sin(see - look), Math.cos(see - look)) * (1 - Math.exp(-5 * dt));
      tube.rotation.y = look;
      tube.rotation.x = damp(tube.rotation.x, 0, 4, dt);
    },
  };
}
