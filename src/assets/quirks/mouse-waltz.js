import * as THREE from 'three';
import { damp } from '../../core/noise.js';
import { V } from '../animal.js';
import { attach, onCheer } from '../helpers.js';
import { createMouse } from '../mouse.js';

const SCALE = 62;

/** Zylinder und Fliege für den Herrn. */
function dress(mouse) {
  const silk = new THREE.MeshStandardMaterial({ color: '#17151c', roughness: 0.35 }),
    red = new THREE.MeshStandardMaterial({ color: '#a51c2c', roughness: 0.6 }),
    hat = new THREE.Group();
  attach(hat, new THREE.CylinderGeometry(0.0112, 0.0102, 0.017, 24), silk, 0, 0.0095, 0);
  attach(hat, new THREE.CylinderGeometry(0.0165, 0.0165, 0.0012, 28), silk, 0, 0.001, 0);
  attach(hat, new THREE.CylinderGeometry(0.0106, 0.0105, 0.003, 24), red, 0, 0.0036, 0);
  hat.position.set(0, 0.0392, -0.029);
  hat.rotation.set(-0.5, 0, 0.12);
  const bow = new THREE.Group();
  for (const s of [-1, 1]) attach(bow, new THREE.ConeGeometry(0.005, 0.009, 10).rotateZ((s * Math.PI) / 2).scale(1, 1, 0.6), red, s * 0.0045); // prettier-ignore
  bow.position.set(0, 0.0125, -0.036);
  mouse.object.children[0].add(hat, bow);
}
/** Ballkleid und Blume für die Dame. */
function gown(mouse) {
  const rose = new THREE.MeshStandardMaterial({ color: '#d9788e', roughness: 0.55, side: THREE.DoubleSide }),
    skirt = new THREE.CylinderGeometry(0.0145, 0.036, 0.034, 60, 8, true),
    p = skirt.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      d = 0.5 - p.getY(i) / 0.034,
      k = 1 + 0.1 * d * Math.sin(a * 11);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  skirt.computeVertexNormals();
  const s = attach(mouse.object, skirt, rose, 0, 0.0235, 0.016),
    flower = new THREE.Group();
  for (let i = 0; i < 6; i++) attach(flower, new THREE.SphereGeometry(0.0042, 10, 8), rose, 0.0045 * Math.cos(i * 1.047), 0, 0.0045 * Math.sin(i * 1.047)); // prettier-ignore
  attach(
    flower,
    new THREE.SphereGeometry(0.003, 8, 6),
    new THREE.MeshStandardMaterial({ color: '#f0c860' }),
    0,
    0.002,
    0,
  );
  flower.position.set(0.0095, 0.0365, -0.036);
  mouse.object.children[0].add(flower);
  return s;
}

/** Zwei Mäuse tanzen Walzer auf einer umgedrehten Untertasse. Sie tanzen, solange das Akkordeon spielt, und verbeugen sich danach. Bei jedem Punkt gibt es eine Pirouette. */
export function createMouseWaltz({ at = [1.6, -24.6], radius = 2.3 }, { place, sound }) {
  const object = new THREE.Group(),
    him = createMouse({ fur: '#6d6358', pale: '#cfc4b4' }),
    her = createMouse({ fur: '#c9b69c', pale: '#f0e6d6' }),
    skirt = (dress(him), gown(her)),
    china = new THREE.MeshStandardMaterial({ color: '#f4f0e8', roughness: 0.14 }),
    gold = new THREE.MeshStandardMaterial({ color: '#c8983e', roughness: 0.25, metalness: 0.9 }),
    y = place.table?.y ?? 0,
    STAGE = 0.92;
  attach(object, new THREE.LatheGeometry([[0, 0.92], [2.6, 0.92], [2.75, 0.8], [2.9, 0.62], [4.6, 0.16], [5.5, 0]].map((p) => new THREE.Vector2(...p)), 72), china); // prettier-ignore
  attach(object, new THREE.TorusGeometry(5.42, 0.05, 6, 90).rotateX(Math.PI / 2), gold, 0, 0.06, 0);
  object.position.set(at[0], y, at[1]);
  for (const m of [him, her]) {
    m.object.scale.setScalar(SCALE);
    object.add(m.object);
  }
  const pair = V();
  let dance = 0,
    song = 0,
    wait = 2.5,
    turn = 0,
    orbit = 0,
    spin = 0,
    bow = 0;
  onCheer(place, () => (spin = Math.PI * 4));
  return {
    object,
    update(dt, time) {
      if (song > 0) {
        if ((song -= dt) <= 0) {
          bow = 2.2;
          wait = 9;
        }
      } else if ((wait -= dt) <= 0) {
        song = 15.8;
        sound?.call('musette', { at: object.position, level: 0.42, far: 0.3 });
      }
      bow = Math.max(0, bow - dt);
      dance = damp(dance, song > 0 || spin > 0 ? 1 : 0, 3, dt);
      const step = Math.min(spin, dt * 9);
      spin -= step;
      // Rechtsdrehung im Dreivierteltakt
      turn += dt * dance * 2.05 + step;
      orbit -= dt * dance * 0.62;
      const lift = Math.abs(Math.sin((time * Math.PI) / 0.99)) * 0.2 * dance;
      pair.set(Math.cos(orbit) * (radius - 1.5), STAGE + lift, Math.sin(orbit) * (radius - 1.5));
      const dip = Math.sin(Math.min(1, Math.max(0, bow > 1.8 ? 0 : bow / 1.8)) * Math.PI);
      [him, her].forEach((m, i) => {
        const a = turn + i * Math.PI,
          gap = 1.15 + (1 - dance) * 0.5;
        m.object.position.set(pair.x + Math.sin(a) * gap, pair.y, pair.z + Math.cos(a) * gap);
        m.object.rotation.set(0, a, 0.05 * dance * Math.sin((time * Math.PI) / 0.99 + i));
        m.pose({ up: 1 - 0.55 * dip, time: time * 0.35 });
      });
      const w = 1 + 0.12 * dance + 0.25 * Math.min(1, spin);
      skirt.scale.set(w, 1 / Math.sqrt(w), w);
    },
  };
}
