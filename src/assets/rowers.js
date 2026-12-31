import * as THREE from 'three';
import { V } from './animal.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { createRowboat } from './rowboat.js';
import { createBeam } from './beam.js';
import { createGlow } from './glow.js';
import { createStrawHat } from './straw-hat.js';
import { quality } from '../core/quality.js';
import { STROKE, createOars, row, seat } from './rowing.js';

/** Wer rudert und wer mitfährt, je Boot. Kleidung wie bei `STROLLERS` in passers-by.js, dazu `hat`: Strohhut. */
const CREWS = [
  [
    { top: '#8d6f9c', pants: '#2c3646', shoes: '#efeade', hair: '#1f1713', sleeve: 'short', skin: '#9c6a4a' },
    { top: '#f4efe4', skirt: '#f1e3d2', shoes: '#b8402e', hair: '#3a2418', long: true, hat: '#e3cb94' },
  ],
  [
    { top: '#f3f0e8', pants: '#48648c', shoes: '#5a3a26', hair: '#5a3a22', sleeve: 'short', hat: '#d9bf86' },
    { top: '#c2452f', skirt: '#c2452f', shoes: '#efeade', hair: '#1d120d', long: true, skin: '#c98f68' },
  ],
  [
    { top: '#2f6f86', pants: '#c9b48c', shoes: '#efeade', hair: '#2a1c12', beard: true, sleeve: 'short' },
    { top: '#e8b23c', pants: '#f0ebe0', shoes: '#efeade', hair: '#8a5a32', long: true, sleeve: 'short' },
  ],
];
/** Mannschaften für Sturm und Kälte, in Ölzeug. */
const OILSKINS = [
  [
    { top: '#c9952a', pants: '#2b3138', shoes: '#1c1a18', hair: '#5a3a22', beard: true },
    { top: '#7d2f28', pants: '#2a2f3a', shoes: '#1c1a18', hair: '#8a5a32', long: true },
  ],
  [
    { top: '#2f4a5e', pants: '#3a352c', shoes: '#1c1a18', hair: '#1f1713' },
    { top: '#d0a033', pants: '#23303a', shoes: '#1c1a18', hair: '#3a2418', beard: true },
  ],
  [
    { top: '#5a6b3a', pants: '#2c3646', shoes: '#1c1a18', hair: '#a4461f', beard: true },
    { top: '#b8602c', pants: '#2b3138', shoes: '#1c1a18', hair: '#1d120d', long: true },
  ],
];
const HULLS = ['#efe7d6', '#b8392c', '#e9e2cf', '#2f5f86'];

/** Sturmlaterne am Bug und Handlampe, die der Gast über das Wasser schwenkt. */
function createLamps(boat, place, k) {
  const metal = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.5, metalness: 0.6 }),
    flame = new THREE.MeshStandardMaterial({ color: '#ffe3b0', emissive: '#ffa94a', emissiveIntensity: 9 }),
    post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.95, 8).translate(0, 0.48, 0), metal),
    glass = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.19, 12), flame),
    cap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.09, 12).translate(0, 0.14, 0), metal);
  post.position.set(0, 0.2, -1.35);
  const lantern = new THREE.Group();
  lantern.position.set(0, 1.12, -1.35);
  lantern.add(glass, cap, createGlow([[0, 0, 0]], { size: 3.2, strength: 0.9 }));
  boat.add(post, lantern);
  const torch = new THREE.Group(),
    body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.2, 14).rotateX(-Math.PI / 2), metal),
    lens = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16).rotateY(Math.PI), flame),
    beam = createBeam({ length: 17, spread: 0.13, color: '#ffd9a0', strength: 1.5 });
  lens.position.z = -0.105;
  torch.add(body, lens, beam.object);
  boat.add(torch);
  let light = null;
  if (quality.corners) {
    // Beleuchtet Boot und Leute
    light = new THREE.PointLight('#ffb35e', 14, 8, 1.7);
    light.position.set(0, 1.05, -1.1);
    boat.add(light);
  }
  const v = V(),
    d = V();
  return {
    torch,
    update(dt, time) {
      const flicker = 0.9 + 0.1 * Math.sin(time * 11 + k * 3) * Math.sin(time * 7.3 + k);
      lantern.rotation.set(Math.sin(time * 1.9 + k) * 0.18, 0, Math.sin(time * 1.5 + k * 2) * 0.24);
      flame.emissiveIntensity = 9 * flicker;
      beam.update(dt);
      boat.updateMatrixWorld();
      const [a, b] = [place.lamps?.[k * 2], place.lamps?.[k * 2 + 1]];
      if (a) {
        lantern.getWorldPosition(v);
        a.at.set(v.x, v.y, v.z, 16 * flicker);
      }
      if (b) {
        torch.getWorldPosition(v);
        torch.getWorldDirection(d).negate();
        b.at.set(v.x, v.y, v.z, 420);
        b.to.set(d.x, d.y, d.z, Math.cos(0.15));
      }
    },
  };
}

/**
 * Ruderboote mit je zwei Leuten, die auf einer Runde über das Wasser fahren.
 *   path: Punkte [x, z] der geschlossenen Runde, count: Zahl der Boote, speed: Meter pro Sekunde
 *   lamps: Laterne am Bug und Suchlampe, crew: 'oilskins' für Sturmkleidung
 * Der Ort braucht `place.waterY`, für Licht auf dem Wasser auch `place.lamps` (zwei je Boot, aus `createWater`).
 */
export function createRowers(
  { path, count = 3, speed = 0.85, lamps = false, crew: kind },
  { shared, place, atmosphere },
) {
  const object = new THREE.Group(),
    curve = new THREE.CatmullRomCurve3(
      path.map(([x, z]) => V(x, 0, z)),
      true,
    ),
    length = curve.getLength(),
    crews = kind === 'oilskins' ? OILSKINS : CREWS,
    looks = Array.from({ length: count }, (_, i) => crews[i % crews.length]).flat(),
    limbs = createLimbs(looks),
    fabric = peopleFabric(),
    wood = new THREE.MeshStandardMaterial({ color: '#c79a62', roughness: 0.7 }),
    calm = 0.5 + (atmosphere?.wind ?? 0.3),
    hand = V(),
    pole = V(),
    ahead = V();
  object.add(limbs.object);
  const boats = Array.from({ length: count }, (_, i) => {
    const boat = createRowboat(shared, HULLS[i % HULLS.length], { oars: false }),
      oars = createOars(boat, wood),
      crew = [0, 1].map((k) => {
        const p = createPerson(looks[i * 2 + k], i * 2 + k, limbs, fabric);
        if (looks[i * 2 + k].hat) p.head.add(createStrawHat(looks[i * 2 + k].hat));
        // Der weiche Schatten am Boden passt nicht ins Boot
        p.object.children[1].visible = false;
        object.add(p.object);
        return p;
      });
    object.add(boat);
    return {
      boat,
      oars,
      crew,
      lamps: lamps && createLamps(boat, place, i),
      s: i / count,
      phase: i * 0.37,
      v: speed * (0.92 + 0.1 * i),
    };
  });

  function update(dt, time) {
    boats.forEach((o, i) => {
      const { boat, oars, crew } = o,
        was = o.phase;
      o.phase = (o.phase + dt / STROKE) % 1;
      // Beim Durchziehen wird das Boot schneller
      const run = o.v * (0.8 + 0.45 * Math.exp(-((o.phase - 0.4) ** 2) * 14));
      o.s = (o.s + (run * dt) / length) % 1;
      curve.getPointAt(o.s, boat.position);
      curve.getPointAt((o.s + 0.006) % 1, ahead);
      const x = boat.position.x,
        z = boat.position.z;
      boat.position.y = place.waterY + 0.18 + Math.sin(time * 1.2 + i * 2) * 0.018 * calm * calm;
      boat.rotation.set(
        Math.sin(time * 1.2 + i * 2 + 1.2) * 0.012 * calm * calm,
        Math.atan2(-(ahead.x - x), -(ahead.z - z)),
        Math.sin(time * 1.1 + i * 1.7) * 0.022 * calm,
      );
      boat.updateMatrix();
      const [rower, guest] = crew;
      row(rower, boat, oars, o.phase);
      seat(guest, boat, 1.02, 0, -0.06);
      [-1, 1].forEach((q, s) => {
        guest.arm(s, hand.set(q * (o.lamps ? 0.05 : 0.12), o.lamps ? 0.5 : 0.36, -0.36), pole.set(q * 0.5, -0.5, 0.5));
      });
      const look = Math.sin(time * 0.33 + i * 2.1) * 0.75 + Math.sin(time * 0.13 + i) * 0.5;
      guest.head.rotation.set(0.03, o.lamps ? look * 0.6 : Math.sin(time * 0.23 + i * 2.1) * 0.7, 0);
      if (o.lamps) {
        o.lamps.torch.position.set(Math.sin(-look) * 0.1, 0.52, 0.56);
        o.lamps.torch.rotation.set(-0.085 + Math.sin(time * 0.4 + i) * 0.03, look, 0, 'YXZ');
        o.lamps.update(dt, time);
      }
      rower.head.rotation.set(0, Math.max(0, Math.sin(time * 0.31 + i)) * 0.5, 0);
      if (was > o.phase) place.onOar?.(boat.position);
    });
    limbs.flush();
  }
  update(0, 0);
  return { object, update };
}
