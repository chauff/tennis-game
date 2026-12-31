import * as THREE from 'three';
import { damp, lerp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { attach, onCheer } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric, standing } from '../people.js';
import { createPainting } from './painting.js';

const LOOK = { top: '#3d5a86', pants: '#4a4038', shoes: '#2a1f18', hair: '#8f8a84', beard: true, skin: '#deb294', beret: '#1c1d26', fine: 0.7 }; // prettier-ignore

/**
 * Ein Maler steht an seiner Staffelei und malt die Aussicht. Nach jedem Punkt wird ein weiteres Stück seines Bilds fertig.
 *   at: [x, z] der Leinwand, turn: Richtung, motif: siehe painting.js, done: so viele Felder sind schon gemalt
 */
export function createPainter({ at: [x, z], turn = 0, motif = 'morgen', done = 4 }, { place }) {
  const object = new THREE.Group(),
      cols = 4,
      rows = 3,
      cell = [0.27, 0.25],
      art = createPainting({ cols, rows, cell, low: 0.95, motif, pixels: 300 }),
      limbs = createLimbs([LOOK]),
      p = createPerson(LOOK, 0, limbs, peopleFabric()),
      brush = new THREE.Group(),
      hand = V(),
      goal = V(),
      pole = V(),
      foot = V(),
      // Reihenfolge der Felder: von oben nach unten
      order = Array.from({ length: cols * rows }, (_, i) => [((i % cols) + 0.5 - cols / 2) * cell[0], ((rows - 1) / 2 - Math.floor(i / cols)) * cell[1]]); // prettier-ignore
  let n = 0,
    wait = 0,
    dab = 0,
    look = 0;
  const more = () => n < order.length && art.splash(...order[n++]);
  for (let i = 0; i < done; i++) more();
  art.update(9);
  onCheer(place, more);
  attach(brush, new THREE.CylinderGeometry(0.005, 0.007, 0.3, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a8743c', roughness: 0.5 }), 0, 0, -0.1); // prettier-ignore
  attach(brush, new THREE.ConeGeometry(0.012, 0.045, 8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d8862a', roughness: 0.6 }), 0, 0, -0.27); // prettier-ignore
  const palette = new THREE.Group();
  attach(palette, new THREE.CylinderGeometry(0.17, 0.17, 0.01, 24).scale(1, 1, 0.72), new THREE.MeshStandardMaterial({ color: '#b98850', roughness: 0.5 })); // prettier-ignore
  ['#d8322c', '#f2b81f', '#2f62b0', '#f4f0e6', '#3f7f4a'].forEach(
    (c, i) =>
      attach(palette, new THREE.SphereGeometry(0.024, 10, 6).scale(1, 0.4, 1), new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 }), 0.11 * Math.cos(i * 1.05 + 0.3), 0.008, 0.075 * Math.sin(i * 1.05 + 0.3)), // prettier-ignore
  );
  p.object.position.set(-0.42, 0, 0.72);
  p.object.rotation.y = -0.42;
  p.object.add(brush, palette);
  object.add(art.object, limbs.object, p.object);
  object.position.set(x, place.ground(x, z).y, z);
  object.rotation.y = turn;
  return {
    object,
    update(dt, time) {
      art.update(dt);
      if ((wait -= dt) <= 0) {
        dab = dab > 0.5 ? 0 : 1;
        wait = dab ? 3 + Math.random() * 4 : 1.6 + Math.random() * 2;
      }
      look = damp(look, dab, 4, dt);
      const hip = standing(p.body) + 0.004,
        [cx, cy] = order[Math.min(n, order.length - 1)];
      p.trunk.position.set(0.02 * Math.sin(time * 0.6), hip, 0);
      p.trunk.rotation.set(-0.04, 0.08 * Math.sin(time * 0.4), 0);
      // abwechselnd zur Leinwand und hinaus auf die Stadt
      p.head.rotation.set(-0.02 - 0.14 * look, lerp(0.55, -0.16, look), 0);
      p.object.updateMatrix();
      p.ready();
      for (const s of [0, 1]) p.leg(s, foot.set((s ? 1 : -1) * 0.12, 0.088, s ? -0.05 : 0.04), pole.set(s ? 0.2 : -0.2, 0, -1), { turn: 0.25 }); // prettier-ignore
      // Malhand tupft auf das nächste Feld
      goal.set(
        cx + 0.03 * Math.sin(time * 5.1),
        art.mid + cy + 0.03 * Math.sin(time * 3.7),
        0.36 + 0.05 * Math.abs(Math.sin(time * 6.3)),
      );
      goal.sub(p.object.position).applyAxisAngle(object.up, -p.object.rotation.y);
      hand.set(0.25, hip + 0.2, -0.3).lerp(goal, smoothstep(0.1, 0.95, look));
      p.arm(1, hand, pole.set(0.7, -0.7, 0.2));
      brush.position.copy(hand);
      brush.rotation.set(0.1, -p.object.rotation.y, 0);
      p.arm(0, hand.set(-0.17, hip + 0.18, -0.3), pole.set(-0.8, -0.5, 0.3));
      palette.position.set(-0.13, hip + 0.22, -0.38);
      palette.rotation.set(0.25, 0, 0.12);
      limbs.flush();
    },
  };
}
