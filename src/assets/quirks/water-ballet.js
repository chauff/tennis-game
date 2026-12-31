import * as THREE from 'three';
import { damp, lerp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { attach, onCheer, sometimes } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';
import { Batch } from '../street/batch.js';

const SKINS = ['#e2b18e', '#9c6a4a', '#d9a883', '#c98f68', '#e6b99a', '#7a4d34'],
  LOOK = (i) => ({ top: '#e23b6a', suit: '#e23b6a', arms: SKINS[i % 6], shoes: SKINS[i % 6], skin: SKINS[i % 6], hair: '#2a1c12', fine: 0.6 }), // prettier-ignore
  /** Dauer einer Figur in Sekunden. */
  FIGURE = 5.2;

/** Figuren der Beine: liefert für Bein `q` (-1, 1) den Fuß über der Hüfte als [seitlich, hoch, vor]. `b` = Takt 0..1 */
const FIGURES = [
  () => [0.06, 0.82, 0], // Kerze
  (q, b) => [0.62 * Math.sin(b * Math.PI), 0.82 - 0.24 * Math.sin(b * Math.PI), 0], // Schere quer
  (q, b) => [0.05, 0.8 - 0.22 * Math.sin(b * Math.PI), 0.62 * q * Math.sin(b * Math.PI)], // Schere längs
  (q, b) => (q > 0 ? [0.05, 0.82, 0] : [0.12, 0.82 - 0.4 * Math.sin(b * Math.PI), -0.18]), // Flamingo
  (q, b) => [0.09, 0.8, 0.22 * q * Math.sin(b * Math.PI * 8)], // Strampeln
];

/** Schwimmkappe mit Gummiblumen. */
function createSwimCap(color) {
  const o = new THREE.Group(),
    rubber = new THREE.MeshStandardMaterial({ color, roughness: 0.4 }),
    leaves = new Batch();
  attach(o, new THREE.SphereGeometry(0.122, 18, 10, 0, 7, 0, 1.75).scale(1, 1.1, 1.08), rubber, 0, 0.045, 0);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      h = 0.35 + (i % 3) * 0.35;
    leaves.add('m', new THREE.SphereGeometry(0.03, 8, 6), Math.cos(a) * 0.12 * Math.sin(h + 0.3), 0.055 + 0.125 * Math.cos(h), Math.sin(a) * 0.12 * Math.sin(h + 0.3)); // prettier-ignore
  }
  o.add(leaves.build({ m: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 }) }));
  return o;
}

/**
 * Wasserballett: Aus dem Wasser ragen im Takt nur Beine, dann tauchen lächelnde Köpfe mit Blumenkappen auf. Bei jedem Punkt schnellen alle Beine hoch.
 *   at: [x, z] Mitte der Formation, count: Zahl der Leute, radius: Größe des Kreises in Metern
 */
export function createWaterBallet({ at: [x, z], count = 6, radius = 1.9, size = 1.25 }, { place, sound }) {
  const looks = Array.from({ length: count }, (_, i) => LOOK(i)),
    limbs = createLimbs(looks, { fine: 0.6 }),
    fabric = peopleFabric(),
    object = new THREE.Group(),
    splash = sometimes([0.5, 1.1]),
    foot = V(),
    pole = V(),
    hand = V(),
    crew = looks.map((look, i) => {
      const p = createPerson(look, i, limbs, fabric, size);
      p.object.children[1].visible = false;
      p.head.add(createSwimCap(i % 2 ? '#ffd23a' : '#ff5a8a'));
      object.add(p.object);
      return { p, i, flip: 1 };
    });
  object.add(limbs.object);
  let joy = 0,
    dance = 0,
    last = -1;
  onCheer(place, () => (joy = 2.2));
  return {
    object,
    update(dt, time) {
      joy = Math.max(0, joy - dt);
      dance += dt;
      const n = Math.floor(dance / FIGURE),
        k = (dance % FIGURE) / FIGURE,
        // Jede fünfte Figur: Köpfe aus dem Wasser, Arme hoch
        heads = n % 5 === 4 && !joy,
        figure = joy ? 4 : n % 5,
        ring = time * 0.16;
      if (n !== last && last >= 0) sound?.call('splash', { at: V(x, place.waterY, z), level: 0.22 });
      last = n;
      crew.forEach((c) => {
        const { p, i } = c,
          a = ring + (i / count) * Math.PI * 2,
          r = radius * (1 + 0.18 * Math.sin(dance * 0.6)),
          o = p.object,
          sway = 0.05 * Math.sin(time * 2.2 + i);
        c.flip = damp(c.flip, heads ? 0 : 1, 3.2, dt);
        const down = smoothstep(0.15, 0.85, c.flip),
          // Beim Wenden ganz unter Wasser
          dive = Math.sin(down * Math.PI);
        o.position.set(x + Math.cos(a) * r, place.waterY + lerp(-1.02 * size, 0.98 * size, down) - dive * 1.9 * size, z + Math.sin(a) * r); // prettier-ignore
        o.position.y += 0.05 * Math.sin(time * 1.6 + i * 0.4) + (joy ? 0.1 : 0);
        o.rotation.set(down * Math.PI, heads ? Math.PI + 0.2 * Math.sin(time) : -a + (n % 2 ? time * 0.9 : 0), sway, 'YXZ'); // prettier-ignore
        p.trunk.position.set(0, 0.92, 0);
        p.trunk.rotation.set(0, 0, 0);
        p.head.rotation.set(0.12, 0.3 * Math.sin(time * 1.1 + i), 0.1 * Math.sin(time * 2.4));
        p.ready();
        for (const s of [0, 1]) {
          const q = s ? 1 : -1,
            // Welle durch den Kreis
            b = Math.min(1, Math.max(0, k * 1.25 - (i / count) * 0.2)),
            [w, h, f] = FIGURES[heads ? 0 : figure](q, b);
          p.leg(s, foot.set(q * (0.05 + w), 0.92 - h, f), pole.set(0, 0, -1), { toe: -1.15, turn: 0.1 });
          hand.set(q * (0.25 + 0.25 * Math.sin(time * 2.4)), heads ? 1.95 : 1.1, -0.05);
          p.arm(s, hand, pole.set(q, 0, 0.2));
        }
      });
      if (splash.tick(dt)) {
        const { position: o } = crew[(Math.random() * count) | 0].p.object;
        place.onWater?.(o.x, o.z, 0.2);
        splash.rest();
      }
      limbs.flush();
    },
  };
}
