import * as THREE from 'three';
import { clamp, damp } from '../../core/noise.js';
import { V, span } from '../animal.js';
import { createCat } from '../cat.js';
import { createTube } from '../creature/tube.js';
import { createGlow } from '../glow.js';
import { attach, litUp, onCheer, sometimes } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';

const WITCH = { top: '#4a2a6a', skirt: '#33204a', pants: '#e2742a', shoes: '#141016', hair: '#a63c1c', long: true, skin: '#e6c0a0' }; // prettier-ignore

/** Spitzer Hut mit geknickter Spitze und Schnalle. */
function createWitchHat() {
  const g = new THREE.LatheGeometry([[0, 0.55], [0.015, 0.52], [0.05, 0.36], [0.085, 0.18], [0.125, 0.02], [0.13, 0], [0.27, -0.03], [0.28, -0.02], [0.13, 0.012]].map((q) => new THREE.Vector2(...q)), 34), // prettier-ignore
    p = g.attributes.position,
    felt = new THREE.MeshStandardMaterial({ color: '#241531', roughness: 0.95, side: THREE.DoubleSide }),
    o = new THREE.Group();
  for (let i = 0; i < p.count; i++) {
    const k = clamp((p.getY(i) - 0.2) / 0.35);
    p.setXYZ(i, p.getX(i) + 0.07 * k * k, p.getY(i) - 0.06 * k * k, p.getZ(i) + 0.2 * k * k);
  }
  g.computeVertexNormals();
  attach(o, g, felt);
  attach(o, new THREE.CylinderGeometry(0.118, 0.131, 0.05, 30, 1, true), new THREE.MeshStandardMaterial({ color: '#e2742a', roughness: 0.6, side: THREE.DoubleSide }), 0, 0.035, 0); // prettier-ignore
  o.position.y = 0.08;
  return o;
}

/** Bodenstaubsauger mit Rohr nach vorn (-z). Man sitzt auf dem roten Gehäuse, Sitzhöhe 0. `cord` legt das Kabel, `hose` ist der Schlauch. */
function createVacuum() {
  const object = new THREE.Group(),
    red = new THREE.MeshPhysicalMaterial({ color: '#c8202a', roughness: 0.25, clearcoat: 1, emissive: '#c8202a', emissiveIntensity: 0.12 }), // prettier-ignore
    chrome = new THREE.MeshStandardMaterial({ color: '#dfe4e8', roughness: 0.16, metalness: 0.9 }),
    rubber = new THREE.MeshStandardMaterial({ color: '#17161a', roughness: 0.6 }),
    lamp = new THREE.MeshBasicMaterial({ color: '#fff0c0' });
  attach(
    object,
    new THREE.CapsuleGeometry(0.19, 0.62, 10, 28).rotateX(Math.PI / 2).scale(1, 0.85, 1),
    red,
    0,
    -0.17,
    0.12,
  );
  for (const z of [-0.12, 0.38]) attach(object, new THREE.TorusGeometry(0.183, 0.02, 10, 34).scale(1, 0.85, 1), chrome, 0, -0.17, z); // prettier-ignore
  for (const s of [-1, 1]) attach(object, new THREE.CylinderGeometry(0.13, 0.13, 0.05, 24).rotateZ(Math.PI / 2), rubber, s * 0.19, -0.27, 0.42); // prettier-ignore
  const tubeLine = [V(0, -0.14, -0.35), V(0, -0.02, -0.7), V(0, 0.06, -1.15), V(0, 0.0, -1.75)];
  attach(object, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tubeLine), 28, 0.034, 12), chrome);
  // Düse mit Scheinwerfer
  attach(object, new THREE.BoxGeometry(0.4, 0.075, 0.16), rubber, 0, -0.03, -1.85);
  attach(object, new THREE.BoxGeometry(0.42, 0.03, 0.05), red, 0, 0.0, -1.94);
  attach(object, new THREE.SphereGeometry(0.05, 14, 10), lamp, 0, 0.08, -1.7);
  object.add(createGlow([[0, 0.08, -1.74]], { color: '#ffe2a0', size: 2.6, strength: 0.8 }));
  const cord = createTube(
      [
        [0, 0.017, 0.017],
        [4, 0.017, 0.017],
      ],
      { seg: 8, rings: 7, soft: 0.6 },
    ),
    wire = attach(object, cord.geometry, rubber),
    plug = new THREE.Group();
  wire.frustumCulled = false;
  attach(plug, new THREE.CylinderGeometry(0.04, 0.055, 0.12, 14), rubber);
  for (const s of [-1, 1]) attach(plug, new THREE.CylinderGeometry(0.009, 0.009, 0.07, 8), chrome, s * 0.022, -0.09, 0);
  object.add(plug);
  return { object, cord, plug };
}

/**
 * Eine Hexe fliegt auf ihrem Staubsauger um die Türme, hinten sitzt die Katze, und das Kabel flattert hinterher.
 *   path: Punkte [x, y, z] der geschlossenen Runde, speed: Meter pro Sekunde
 */
export function createVacuumWitch({ path, speed = 4.2, size = 1.5 }, { shared, place, sound, atmosphere }) {
  const object = new THREE.Group(),
    craft = new THREE.Group(),
    limbs = createLimbs([WITCH]),
    p = createPerson(WITCH, 0, limbs, peopleFabric()),
    vac = createVacuum(),
    cat = createCat(shared, 'schwarz'),
    curve = new THREE.CatmullRomCurve3(
      path.map((q) => V(...q)),
      true,
    ),
    length = curve.getLength(),
    laugh = sometimes([13, 24], [4, 7]),
    line = [V(), V(), V(), V(), V()],
    ahead = V(),
    hand = V(),
    pole = V(),
    foot = V(),
    cape = new THREE.PlaneGeometry(0.62, 1.15, 10, 14).translate(0, -0.575, 0),
    flat = cape.attributes.position.array.slice();
  p.head.add(createWitchHat());
  p.object.children[1].visible = false;
  cat.object.traverse((o) => o.material?.polygonOffset && (o.visible = false));
  const cloak = attach(craft, cape, new THREE.MeshStandardMaterial({ color: '#5a2f86', roughness: 0.9, side: THREE.DoubleSide })); // prettier-ignore
  cloak.frustumCulled = false;
  craft.add(vac.object, p.object, limbs.object, cat.object);
  cat.object.position.set(0, -0.01, 0.42);
  craft.scale.setScalar(size);
  object.add(craft);
  if (atmosphere.stars > 0) {
    litUp(p.object, '#ffc890', 1);
    litUp(limbs.object, '#ffc890', 1);
    cloak.material.emissive.set('#5a2f86');
    cloak.material.emissiveIntensity = 0.35;
  }
  let s = 0,
    bank = 0,
    yaw = null,
    boost = 0,
    loop = 0;
  const cackle = () => sound?.call('giggle', { at: craft.position, level: 0.3 });
  onCheer(place, () => {
    boost = 1;
    if (!loop) loop = 1e-3;
    cackle();
  });
  return {
    object,
    update(dt, time) {
      boost = Math.max(0, boost - dt * 0.4);
      s = (s + ((speed * (1 + boost)) / length) * dt) % 1;
      curve.getPointAt(s, craft.position);
      curve.getTangentAt(s, ahead);
      craft.position.y += 0.35 * Math.sin(time * 1.3) + 0.12 * Math.sin(time * 3.7);
      const want = Math.atan2(-ahead.x, -ahead.z);
      yaw ??= want;
      const d = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
      yaw += d * (1 - Math.exp(-dt * 5));
      bank = damp(bank, clamp(d * 5, -0.6, 0.6), 3, dt);
      // Vor Freude dreht sie eine Rolle
      if (loop) loop = loop + dt / 1.3 >= 1 ? 0 : loop + dt / 1.3;
      const q = loop * loop * (3 - 2 * loop);
      craft.rotation.set(Math.asin(ahead.y) + 0.06 * Math.sin(time * 2.1), yaw, bank + q * Math.PI * 2, 'YXZ');
      if (laugh.tick(dt)) {
        cackle();
        laugh.rest();
      }
      const gust = Math.sin(time * 2.9) * 0.5 + Math.sin(time * 4.7) * 0.3;
      p.trunk.position.set(0, 0.1, 0.02);
      p.trunk.rotation.set(-0.42 + 0.04 * gust, 0, 0.04 * Math.sin(time * 1.7));
      p.head.rotation.set(0.3, 0.5 * Math.sin(time * 0.6), 0);
      p.ready();
      for (const k of [0, 1]) {
        const e = k ? 1 : -1;
        p.leg(k, foot.set(e * 0.2, -0.52 + 0.04 * Math.sin(time * 3 + k * 2), 0.22), pole.set(e * 0.5, 0.2, -1), { toe: -0.35 }); // prettier-ignore
        p.arm(k, hand.set(e * 0.03, 0.02, -0.64 - k * 0.1), pole.set(e, -0.3, 0.3));
      }
      // Umhang und Kabel wehen nach hinten
      const P = cape.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const u = -flat[i * 3 + 1] / 1.15,
          x = flat[i * 3];
        P.setXYZ(
          i,
          x * (0.55 + 0.75 * u) + 0.05 * u * Math.sin(time * 5 - u * 5),
          0.5 - 0.2 * u + 0.13 * u * Math.sin(time * 6.5 - u * 6 + x * 2),
          -0.08 + 1.1 * u - 0.12 * Math.abs(x) * (1 - u),
        );
      }
      P.needsUpdate = true;
      cape.computeVertexNormals();
      line.forEach((v, i) =>
        v.set(
          0.16 * i * Math.sin(time * 3.1 - i * 0.9),
          -0.2 - 0.13 * i + 0.13 * i * Math.sin(time * 3.7 - i * 1.1),
          0.58 + i * 0.52,
        ),
      );
      vac.cord.pose(line);
      span(vac.plug, line[4], line[3]);
      vac.plug.scale.setScalar(1);
      cat.pose({ sit: 1, move: 0, look: 0.6 * Math.sin(time * 0.7), time });
      limbs.flush();
    },
  };
}
