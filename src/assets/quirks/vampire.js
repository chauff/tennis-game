import * as THREE from 'three';
import { damp, smoothstep } from '../../core/noise.js';
import { canvasTexture } from '../../core/materials.js';
import { V } from '../animal.js';
import { attach, litUp, onCheer } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric, standing } from '../people.js';

const COUNT = {
  top: '#14131a',
  pants: '#14131a',
  shoes: '#0b0a0d',
  front: { shirt: '#f4f0e8' },
  hair: '#0c0b10',
  skin: '#d5dccf',
};

/** Titelseite des „Nachtblatts“ und die Seiten dahinter. */
const page = (front) =>
  canvasTexture(512, 700, (c, r, w, h) => {
    c.fillStyle = '#efe7d2';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#17140f';
    c.textAlign = 'center';
    if (front) {
      c.font = '700 74px Georgia, serif';
      c.fillText('NACHTBLATT', w / 2, 82);
      c.fillRect(24, 104, w - 48, 6);
      c.font = '700 50px Georgia, serif';
      c.fillText('Tennis im Zug:', w / 2, 170);
      c.fillText('Biss ins Finale', w / 2, 226);
      c.fillStyle = '#6a6457';
      c.fillRect(60, 252, w - 120, 180);
      c.fillStyle = '#efe7d2';
      c.beginPath();
      c.arc(w / 2 + 60, 316, 34, 0, 7);
      c.fill();
      c.fillStyle = '#17140f';
      for (const [x, y] of [
        [170, 330],
        [230, 372],
        [330, 390],
      ]) {
        c.beginPath();
        c.ellipse(x - 14, y, 16, 6, 0.5, 0, 7);
        c.ellipse(x + 14, y, 16, 6, -0.5, 0, 7);
        c.fill();
      }
    }
    c.fillStyle = '#6d675b';
    for (let k = 0; k < 3; k++)
      for (let y = front ? 462 : 40; y < h - 30; y += 13) c.fillRect(30 + k * 156, y, 130 * (0.7 + 0.3 * r()), 5);
  });

/** Kleine Fledermaus: `flap(a)` schlägt mit den Flügeln. */
function createBat(fur) {
  const g = new THREE.Group(),
    wing = new THREE.Shape([[0, 0.05], [0.14, 0.13], [0.3, 0.1], [0.42, 0], [0.33, -0.02], [0.27, -0.09], [0.2, -0.04], [0.12, -0.12], [0.07, -0.05], [0, -0.07]].map((p) => new THREE.Vector2(...p))), // prettier-ignore
    geo = new THREE.ShapeGeometry(wing).rotateX(-Math.PI / 2),
    wings = [1, -1].map((s) => {
      const w = new THREE.Group();
      attach(w, geo, fur).scale.x = s;
      w.position.x = s * 0.03;
      g.add(w);
      return w;
    });
  attach(g, new THREE.SphereGeometry(0.055, 12, 10).scale(0.85, 0.9, 1.5), fur);
  attach(g, new THREE.SphereGeometry(0.04, 12, 10), fur, 0, 0.03, -0.09);
  for (const s of [-1, 1]) attach(g, new THREE.ConeGeometry(0.016, 0.05, 6), fur, s * 0.022, 0.075, -0.09);
  return {
    object: g,
    flap(a) {
      wings[0].rotation.z = a;
      wings[1].rotation.z = -a;
    },
  };
}

/**
 * Ein Vampirgraf hängt kopfüber am Bogen des Wagens und liest Zeitung. Bei einem Punkt lugt er über den Rand. Seine Fledermäuse drehen Runden.
 *   x: Stelle am Bogen `place.arch`
 */
export function createVampire({ x = 3.75, drop = 0.42, size = 1.3, bats = 7 }, { place, sound }) {
  const object = new THREE.Group(),
    hang = new THREE.Group(),
    limbs = createLimbs([COUNT]),
    p = createPerson(COUNT, 0, limbs, peopleFabric(), size),
    high = standing(p.body),
    paper = new THREE.Group(),
    { y, z } = place.arch ?? { y: 5, z: -15.5 },
    hand = V(),
    pole = V(),
    foot = V();
  hang.position.set(x, y + drop, z + 0.12);
  // Kopfüber: Füße am Bogen, Gesicht zum Platz
  hang.rotation.set(0, 0, Math.PI);
  object.add(hang);
  hang.add(p.object, limbs.object);
  p.object.position.y = -0.03;
  p.object.rotation.y = Math.PI;

  // Umhang, außen schwarz und innen blutrot, zieht es an ihm entlang zu Boden
  const inside = new THREE.MeshStandardMaterial({ color: '#a3101f', roughness: 0.55, side: THREE.BackSide }),
    outside = new THREE.MeshStandardMaterial({ color: '#2a2436', roughness: 0.45, side: THREE.FrontSide }),
    shape = new THREE.CylinderGeometry(0.18, 0.4, 1.25, 30, 14, true, -1.95, 3.9),
    P = shape.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const a = Math.atan2(P.getX(i), P.getZ(i)),
      k = 0.5 - P.getY(i) / 1.25,
      w = 1 + 0.12 * k * Math.sin(a * 9);
    P.setX(i, P.getX(i) * w);
    P.setZ(i, P.getZ(i) * w * 0.8);
  }
  shape.computeVertexNormals();
  const cape = new THREE.Group();
  attach(cape, shape, outside);
  attach(cape, shape, inside);
  // hoher Stehkragen
  const collar = new THREE.CylinderGeometry(0.21, 0.13, 0.24, 26, 1, true, -1.9, 3.8);
  attach(cape, collar, outside, 0, 0.7, 0);
  attach(cape, collar, inside, 0, 0.7, 0);
  cape.position.set(0, p.body.shoulder.y - 0.55, 0.02);
  p.trunk.add(cape);
  // Fliege, Zähne, spitzer Haaransatz
  const red = new THREE.MeshStandardMaterial({ color: '#a3101f', roughness: 0.5 });
  for (const s of [-1, 1]) attach(p.trunk, new THREE.ConeGeometry(0.035, 0.07, 4).rotateZ((s * Math.PI) / 2), red, s * -0.035, p.body.shoulder.y + 0.035, -0.115); // prettier-ignore
  const tooth = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.3,
    emissive: '#ffffff',
    emissiveIntensity: 0.3,
  });
  for (const s of [-1, 1])
    attach(p.head, new THREE.ConeGeometry(0.0065, 0.028, 6).rotateX(Math.PI), tooth, s * 0.018, -0.075, -0.112);

  // Zeitung, in der Mitte geknickt
  const sheets = [1, -1].map((s) => {
    const half = new THREE.Group();
    attach(half, new THREE.PlaneGeometry(0.34, 0.48).translate(s * 0.17, 0, 0), new THREE.MeshStandardMaterial({ map: page(s > 0), roughness: 0.95, side: THREE.DoubleSide })); // prettier-ignore
    paper.add(half);
    return half;
  });
  // Er hängt kopfüber, liest also eine Zeitung, die für uns auf dem Kopf steht. Damit man die Schlagzeile lesen kann, hält er sie verkehrt herum
  const flip = new THREE.Group();
  flip.add(paper);
  p.object.add(flip);
  litUp(p.object, '#ffd0a0', 0.55);
  litUp(limbs.object, '#ffd0a0', 0.55);

  const fur = new THREE.MeshStandardMaterial({ color: '#2a2230', roughness: 0.9, side: THREE.DoubleSide, emissive: '#5a4a6a', emissiveIntensity: 0.25 }), // prettier-ignore
    flock = Array.from({ length: bats }, (_, i) => {
      const b = createBat(fur);
      b.object.scale.setScalar(1.7);
      object.add(b.object);
      return {
        ...b,
        a: i * 0.9,
        r: 3.5 + ((i * 1.7) % 4),
        h: ((i * 2.3) % 3) - 0.6,
        v: 1.1 + ((i * 0.37) % 0.6),
        to: V(),
        last: V(),
      };
    });

  let peek = 0,
    want = 0,
    turn = 9,
    sway = 0;
  onCheer(place, () => (want = 2.6));
  return {
    object,
    update(dt, time) {
      want = Math.max(0, want - dt);
      peek = damp(peek, want > 0 || time % 13 > 10.4 ? 1 : 0, 6, dt);
      if ((turn += dt) > 11) {
        turn = 0;
        sound?.call('flutter', { at: hang.position, level: 0.16, far: 0.2 });
      }
      const leaf = smoothstep(0, 0.5, turn) * smoothstep(1.1, 0.6, turn);
      sway = damp(sway, -(place.way?.turn ?? 0) * 0.09, 1.5, dt);
      hang.rotation.set(0.03 * Math.sin(time * 1.9), 0, Math.PI + sway + 0.035 * Math.sin(time * 1.3));
      p.trunk.position.set(0, high - 0.02, 0);
      p.trunk.rotation.set(0, 0.05 * Math.sin(time * 0.6), 0);
      p.head.rotation.set(-0.2 + 0.3 * peek, 0.25 * Math.sin(time * 0.35) * peek, 0);
      p.ready();
      flip.position.set(0, p.trunk.position.y + 0.36 - 0.34 * peek, -0.36);
      flip.rotation.set(0.32, 0, 0);
      paper.rotation.set(0, Math.PI, Math.PI);
      sheets[0].rotation.y = -0.22 - 0.9 * leaf;
      sheets[1].rotation.y = 0.22;
      for (const s of [0, 1]) {
        const q = s ? 1 : -1;
        p.leg(s, foot.set(q * 0.075, 0.09, 0), pole.set(q * 0.4, 0, -1));
        hand.set(
          q * (0.31 - (s ? 0 : 0.2 * leaf)),
          flip.position.y - 0.04,
          flip.position.z + 0.02 - 0.12 * (s ? 0 : leaf),
        );
        p.arm(s, hand, pole.set(q, -0.5, 0.3));
      }
      limbs.flush();
      // Fledermäuse kreisen unregelmäßig um den Bogen
      for (const [i, b] of flock.entries()) {
        const a = b.a + time * b.v * (i % 2 ? 1 : -1),
          w = 1 + 0.3 * Math.sin(time * 0.7 + i);
        b.to.set(x * 0.45 + Math.cos(a) * b.r * w * 1.5, y + 2.6 + b.h + 0.7 * Math.sin(time * 1.7 + i * 2), z - 2.4 + Math.sin(a) * b.r * 0.55); // prettier-ignore
        b.object.position.copy(b.to);
        const dx = b.to.x - b.last.x,
          dz = b.to.z - b.last.z;
        b.object.rotation.set(0, Math.atan2(-dx, -dz), 0.4 * Math.sin(a), 'YXZ');
        b.last.copy(b.to);
        b.flap(0.75 * Math.sin(time * (15 + i) + i * 2));
      }
    },
  };
}
