import * as THREE from 'three';
import { damp, smoothstep } from '../core/noise.js';
import { V } from './animal.js';
import { glance } from './chase.js';
import { createGlow } from './glow.js';
import { createTroops } from './troops.js';
import { castOf } from './wardrobe.js';

const GUIDES = [
  { top: '#c8322c', pants: '#2a3448', shoes: '#efeade', hair: '#2a1a12', long: true, sleeve: 'short', cap: '#f4efe4' },
  { top: '#2c5f9a', pants: '#c9b48c', shoes: '#6a4326', hair: '#3a2418', beard: true, sleeve: 'short', cap: '#ffd23a' },
];
const CAPS = ['#f4efe4', null, '#d9584a', null, '#3f7a78', '#ffd23a', null, '#26364e'],
  PACKS = ['#d9622e', null, '#2f5a4a', '#8a5a34', null, '#26406a', null, '#c9a53a'];

/**
 * Reisegruppen mit Führer: Er geht mit hoch gehaltenem Fähnchen voran, die anderen in Zweierreihen hinterher.
 * An den Haltestellen dreht er sich um und erklärt, die Gruppe staunt, schaut zum Ball und macht Fotos.
 *   path, from, stops: siehe troops.js, eine Haltestelle hat dazu `sight`: [x, z] der Sehenswürdigkeit
 *   flags: Farben der Fähnchen, je Farbe eine Gruppe, size: Leute je Gruppe ohne Führer
 */
export function createTourGroup(
  { path, from, stops, flags = ['#ffd23a', '#e0402f'], size = 8, speed = 1.05 },
  { place, sound },
) {
  const object = new THREE.Group(),
    n = flags.length * size,
    tourists = castOf('sommer', n, { seed: 9 }).map((o, i) => ({
      ...o,
      straw: o.straw && i % 3 === 0 ? o.straw : undefined,
      cap: o.straw && i % 3 === 0 ? undefined : CAPS[i % CAPS.length],
      pack: PACKS[(i * 3) % PACKS.length],
    })),
    troops = flags.map((_, g) => [
      { look: GUIDES[g % GUIDES.length], side: 0, back: 0, role: 'guide' },
      ...Array.from({ length: size }, (_, i) => ({
        look: tourists[g * size + i],
        side: (i % 2 ? 0.42 : -0.42) + 0.12 * Math.sin(i * 7.3 + g),
        back: 1.5 + (i >> 1) * 0.95 + 0.22 * Math.sin(i * 4.1 + g * 2),
        scale: 0.94 + ((i * 0.37 + g * 0.2) % 1) * 0.12,
        shot: g * size + i,
      })),
    ]),
    hand = V(),
    pole = V(),
    other = V(),
    m = new THREE.Matrix4(),
    phones = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.15, 0.076, 0.01),
      new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 0.25 }),
      n,
    ),
    flash = createGlow(
      Array.from({ length: n }, () => [0, -50, 0]),
      { color: '#ffffff', size: 1.5, strength: 1.6 },
    ),
    lit = flash.geometry?.attributes.position,
    poles = flags.map((color) => {
      const g = new THREE.Group(),
        stick = new THREE.Mesh(
          new THREE.CylinderGeometry(0.009, 0.011, 1.05, 8).translate(0, 0.42, 0),
          new THREE.MeshStandardMaterial({ color: '#d8d4c8', metalness: 0.5, roughness: 0.4 }),
        ),
        s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.42, 0.13), new THREE.Vector2(0, 0.27)]),
        cloth = new THREE.Mesh(
          new THREE.ShapeGeometry(s),
          new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8, emissive: color, emissiveIntensity: 0.12 }), // prettier-ignore
        );
      cloth.position.y = 0.66;
      stick.castShadow = cloth.castShadow = true;
      g.add(stick, cloth);
      object.add(g);
      return { g, cloth };
    });
  phones.frustumCulled = false;
  object.add(phones, flash);

  /** Wohin jemand gerade schaut: zur Sehenswürdigkeit, zum Ball oder zum Führer. */
  function look(p, t, time) {
    if (p.role === 'guide') return [t.people[4].x, t.people[4].z];
    const k = Math.floor(time / 4.5 + p.seed) % 5;
    p.photo = k === 1 || k === 3;
    const f = place.focus,
      eye = k < 2 || !f ? t.stop?.sight : k < 4 ? [f.x, f.z] : null;
    return eye ?? [t.people[0].x, t.people[0].z];
  }

  function pose(p, t, dt, time) {
    if (p.role === 'guide') {
      const { g, cloth } = poles[p.troop],
        talk = (p.talk = damp(p.talk ?? 0, p.still ? 1 : 0, 4, dt)),
        point = talk * smoothstep(-0.1, 0.5, Math.sin(time * 0.55 + p.seed));
      p.head.rotation.set(-0.05, 0.4 * Math.sin(time * 0.7 + p.seed), 0);
      p.arm(1, hand.set(0.26, 1.86 + 0.03 * Math.sin(time * 2.1), -0.12), pole.set(1, -0.2, 0.3));
      g.position.copy(hand).applyMatrix4(p.object.matrix);
      g.rotation.set(0, 1.2 + 0.3 * Math.sin(time * 0.6), -0.12 + 0.1 * Math.sin(time * 1.9));
      cloth.rotation.y = 0.45 * Math.sin(time * 3.3);
      // Links zeigt er hinüber und redet mit der Hand
      p.hanging(0, p.swing[0], hand, p.go);
      hand.lerp(other.set(-0.3, 1.2 + 0.1 * Math.sin(time * 3.1), -0.36), talk);
      hand.lerp(other.set(-0.62, 1.5, 0.12), point);
      p.arm(0, hand, pole.set(-0.6, -1, 0.3));
      return;
    }
    const up = (p.up = damp(p.up ?? 0, p.still && p.photo ? 1 : 0, 5, dt)),
      f = place.focus;
    p.see = damp(p.see ?? 0, p.still && f && !p.photo ? glance(p, [f.x, f.z]) : 0.6 * Math.sin(time * 0.4 + p.seed), 4, dt); // prettier-ignore
    p.head.rotation.set(0.03 - 0.1 * up, p.see * (1 - up), 0);
    for (const s of [0, 1]) {
      const q = s ? 1 : -1;
      p.hanging(s, p.swing[s], hand, p.go).lerp(other.set(q * 0.085, 1.52, -0.36), up);
      p.arm(s, hand, pole.set(q * (0.15 + 0.8 * up), -0.8 * up, 1 - up));
    }
    other.set(0, 1.545, -0.4).applyMatrix4(p.object.matrix);
    // Das Handy kommt aus der Tasche und verschwindet dort wieder
    phones.setMatrixAt(p.shot, m.copy(p.object.matrix).setPosition(other).scale(hand.setScalar(smoothstep(0.55, 0.85, up)))); // prettier-ignore
    p.click = (p.click ?? 1) - dt;
    if (p.click < -0.09) {
      p.click = 1.2 + Math.random() * 2.6;
      if (up > 0.95) sound?.call('shutter', { at: p.object.position, level: 0.1 });
    }
    const on = p.click < 0 && up > 0.95;
    lit?.setXYZ(p.shot, other.x, on ? other.y : -50, other.z);
  }

  const crowd = createTroops({ path, troops, from, stops, speed, look, pose }, { place });
  object.add(crowd.object);
  return {
    object,
    update(dt, time) {
      crowd.update(dt, time);
      phones.instanceMatrix.needsUpdate = true;
      if (lit) lit.needsUpdate = true;
    },
  };
}
