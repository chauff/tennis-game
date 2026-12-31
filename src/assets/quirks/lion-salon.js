import * as THREE from 'three';
import { damp, lerp, rng, smoothstep } from '../../core/noise.js';
import { V, loft, softShadow } from '../animal.js';
import { atRest, furMaterial } from '../creature/fur.js';
import { earGeometry, sculpt } from '../creature/sculpt.js';
import { attach, litUp, onCheer, sometimes } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';
import { createHelmet } from '../roman.js';
import { Batch } from '../street/batch.js';

const STYLIST = { top: '#b9382c', skirt: '#8f2a20', shoes: '#6a4426', hair: '#2a1a10', skin: '#c08a62', sleeve: 'short', bulk: 1.15 }; // prettier-ignore

/** Löwenkopf mit Mähne voller Lockenwickler, Blick nach -z. `strands` sind die Büschel, `jaw` klappt auf. */
function createLionHead(shared) {
  const head = new THREE.Group(),
    jaw = new THREE.Group(),
    fur = (key, color) => furMaterial(shared, { key: `lion-${key}`, flow: 'z', color, roughness: 0.85, hair: 3, relief: 0.003, side: THREE.DoubleSide, pattern: 'col *= .85 + .35 * n.r; col = mix(col, vec3(.93, .82, .62), smoothstep(-.2, -.34, vL.z) * smoothstep(.03, -.08, vL.y) * .7);' }), // prettier-ignore
    coat = fur('face', '#c98f42'),
    std = (color, roughness = 0.5, o) => new THREE.MeshStandardMaterial({ color, roughness, ...o }),
    dark = std('#1a0f0a', 0.25),
    pink = std('#ff7fae', 0.5),
    mane = std('#ffffff', 0.95, { vertexColors: true });
  head.add(jaw);
  attach(
    head,
    atRest(
      sculpt(
        loft([[0.24, 0.02, 0, 0], [0.18, 0.02, 0.2, 0.19], [0, 0.03, 0.245, 0.225], [-0.14, 0.01, 0.2, 0.18], [-0.26, -0.03, 0.145, 0.12], [-0.38, -0.04, 0.135, 0.1], [-0.43, -0.045, 0.09, 0.07], [-0.45, -0.045, 0, 0]], 30), // prettier-ignore
        [
          [[0.09, 0.11, -0.15], [0.05, 0.03, 0.06], 0.028],
          [[0.075, -0.07, -0.38], [0.06, 0.05, 0.07], 0.035],
          [[0, 0.07, -0.27], [0.045, 0.03, 0.12], 0.02],
        ],
      ),
    ),
    coat,
  );
  attach(head, new THREE.SphereGeometry(0.052, 18, 12).scale(1.15, 0.75, 0.7), dark, 0, 0.022, -0.43);
  jaw.position.set(0, -0.11, -0.06);
  attach(jaw, atRest(loft([[0.05, 0, 0.1, 0.05], [-0.15, -0.005, 0.105, 0.05], [-0.3, 0, 0.075, 0.04], [-0.34, 0, 0, 0]], 20)), coat); // prettier-ignore
  attach(jaw, new THREE.SphereGeometry(1, 16, 10).scale(0.06, 0.02, 0.14), pink, 0, 0.045, -0.17);
  attach(head, new THREE.SphereGeometry(1, 18, 12).scale(0.1, 0.06, 0.14), std('#5a1a1a', 0.6), 0, -0.1, -0.2);
  for (const s of [-1, 1]) {
    attach(head, new THREE.SphereGeometry(0.036, 18, 12), std('#e0a324', 0.15), s * 0.092, 0.078, -0.198);
    attach(head, new THREE.SphereGeometry(0.018, 12, 10), dark, s * 0.095, 0.078, -0.224);
    attach(head, atRest(earGeometry(0.13, 0.15, { cup: 0.45, point: 0 })), coat, s * 0.17, 0.2, 0.02).rotation.z = -s * 0.5; // prettier-ignore
  }
  // Mähne aus dicken Büscheln, nach außen dunkler, dazwischen Lockenwickler
  const r = rng(12),
    tuft = new THREE.SphereGeometry(1, 9, 8).scale(0.058, 0.2, 0.05).translate(0, 0.14, 0),
    P = tuft.attributes.position,
    C = new Float32Array(P.count * 3).fill(1);
  tuft.setAttribute('color', new THREE.BufferAttribute(C, 3));
  const spots = [];
  for (let ring = 0; ring < 5; ring++)
    for (let i = 0, n = 23 + ring * 4; i < n; i++) spots.push([((i + 0.5 * (ring % 2)) / n) * Math.PI * 2, ring]);
  const tufts = new THREE.InstancedMesh(tuft, mane, spots.length),
    o = new THREE.Object3D(),
    c = new THREE.Color(),
    out = V(),
    UP = V(0, 1, 0);
  tufts.castShadow = true;
  const rest = spots.map(([a, ring]) => ({
    a,
    ring,
    z: -0.1 + ring * 0.095,
    d: 0.17 + 0.05 * Math.sin(ring * 1.1),
    s: 0.85 + 0.45 * r() + 0.12 * ring,
    k: r() * 6.283,
  }));
  rest.forEach((q, i) => tufts.setColorAt(i, c.set(q.ring < 2 ? '#9a5a20' : q.ring < 4 ? '#6f3a14' : '#4a230c').multiplyScalar(0.8 + 0.45 * r()))); // prettier-ignore
  head.add(tufts);
  const curlers = new Batch(),
    roll = new THREE.Object3D();
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * (-0.12 + (1.24 * i) / 10);
    roll.position.set(Math.cos(a) * 0.36, 0.03 + Math.sin(a) * 0.37, -0.06 + 0.1 * (i % 2));
    roll.rotation.z = a;
    roll.updateMatrix();
    curlers.at = roll.matrix.clone();
    curlers.add('m', new THREE.CylinderGeometry(0.052, 0.052, 0.17, 16), 0, 0, 0, i % 2 ? '#ff7fae' : '#6fd0c8');
    for (const y of [-0.085, 0.085]) curlers.add('m', new THREE.TorusGeometry(0.052, 0.014, 6, 16).rotateX(Math.PI / 2), 0, y, 0, '#ffffff'); // prettier-ignore
  }
  head.add(curlers.build({ m: std('#ffffff', 0.5, { vertexColors: true }) }));
  return {
    head,
    jaw,
    /** Der Föhn bläst von der Seite `side` in die Mähne. */
    blow(time, side, power) {
      rest.forEach((q, i) => {
        const flutter = power * (0.13 * Math.sin(time * 17 + q.k) + 0.3 * smoothstep(0.2, 1, Math.cos(q.a) * side)),
          a = q.a + flutter * 0.6;
        out.set(Math.cos(a), Math.sin(a), 0.3 + 0.18 * q.ring + flutter).normalize();
        o.position.set(Math.cos(q.a) * q.d, 0.02 + Math.sin(q.a) * q.d, q.z);
        o.quaternion.setFromUnitVectors(UP, out);
        o.scale.set(q.s, q.s * (1 + 0.25 * Math.max(0, flutter)), q.s);
        o.updateMatrix();
        tufts.setMatrixAt(i, o.matrix);
      });
      tufts.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Friseurstuhl: Chromfuß, rotes Polster. Sitzhöhe 0,62 m, Blick nach -z. Dazu ein goldener Spiegel. */
function createSalon() {
  const b = new Batch(),
    red = '#b01f28',
    steel = '#dfe4e8',
    gold = '#d9a441';
  b.add('metal', new THREE.CylinderGeometry(0.36, 0.42, 0.06, 36), 0, 0.03, 0, steel);
  b.add('metal', new THREE.CylinderGeometry(0.07, 0.09, 0.45, 20), 0, 0.28, 0, steel);
  b.add('m', new THREE.CapsuleGeometry(0.11, 0.42, 6, 18).rotateZ(Math.PI / 2).scale(1, 0.8, 2.3), 0, 0.55, 0, red);
  b.add('m', new THREE.CapsuleGeometry(0.1, 0.42, 6, 18).rotateZ(Math.PI / 2).scale(1, 3.6, 0.9), 0, 0.98, 0.3, red, { rx: 0.1 }); // prettier-ignore
  for (const s of [-1, 1]) {
    b.box('m', 0.09, 0.07, 0.5, s * 0.42, 0.86, 0.02, red);
    b.box('metal', 0.04, 0.3, 0.05, s * 0.42, 0.7, 0.02, steel);
  }
  b.box('metal', 0.5, 0.04, 0.24, 0, 0.2, -0.52, steel);
  // Standspiegel schräg davor
  b.add('metal', new THREE.TorusGeometry(0.52, 0.055, 12, 44).scale(0.8, 1.25, 1), 1.25, 1.25, -1.0, gold, {
    ry: 0.85,
  });
  b.add('mirror', new THREE.CircleGeometry(0.52, 44).scale(0.8, 1.25, 1), 1.25, 1.25, -1.0, '#a9bccb', { ry: 0.85 });
  b.add('mirror', new THREE.CircleGeometry(0.52, 44).scale(0.8, 1.25, 1), 1.25, 1.25, -1.0, '#3a2414', { ry: 0.85 + Math.PI }); // prettier-ignore
  for (const s of [-1, 1])
    b.box('metal', 0.05, 1.3, 0.05, 1.25 + s * 0.3, 0.6, -1.0 - s * 0.33, gold, { rz: -s * 0.08 });
  return b.build({
    m: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.6 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.85 }),
    mirror: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.9 }),
  });
}

/** Weißer Friseurumhang über Schultern und Sessel, darunter die sitzende Gestalt. */
function createCape() {
  const g = new THREE.LatheGeometry([[0.17, 1.42], [0.27, 1.38], [0.4, 1.24], [0.47, 1.0], [0.52, 0.8], [0.62, 0.5], [0.66, 0.36]].map((q) => new THREE.Vector2(...q)), 60), // prettier-ignore
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      t = smoothstep(1.3, 0.4, p.getY(i)),
      k = 1 + 0.07 * t * Math.sin(a * 11);
    p.setXYZ(i, p.getX(i) * k * 0.92, p.getY(i), p.getZ(i) * k * (p.getZ(i) < 0 ? 1.1 : 0.72));
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Freiluftsalon: Ein Löwe sitzt mit Lockenwicklern im Friseurstuhl, und ein Gladiator föhnt ihm die Mähne. Bei jedem Punkt brüllt der Löwe vor Freude, und der Friseur erschrickt.
 *   at: [x, z], face: Drehung (0 = Blick nach -z)
 */
export function createLionSalon({ at: [x, z], face = 0, size = 1.3 }, { shared, place, sound, atmosphere }) {
  const object = new THREE.Group(),
    lion = createLionHead(shared),
    limbs = createLimbs([STYLIST]),
    p = createPerson(STYLIST, 0, limbs, peopleFabric(), 1.08),
    cape = new THREE.MeshStandardMaterial({ color: '#f6f1e6', roughness: 0.85, side: THREE.DoubleSide }),
    paw = new THREE.MeshStandardMaterial({ color: '#c98f42', roughness: 0.9 }),
    dryer = new THREE.Group(),
    grumble = sometimes([14, 26], [5, 9]),
    hand = V(),
    pole = V(),
    foot = V(),
    dark = new THREE.MeshStandardMaterial({ color: '#ff5a8a', roughness: 0.3 });
  object.position.set(x, place.ground(x, z).y, z);
  object.rotation.y = face;
  object.scale.setScalar(size);
  object.add(createSalon(), softShadow(2.6, 2.6), p.object, limbs.object, dryer);
  attach(object, createCape(), cape);
  attach(object, new THREE.TorusGeometry(0.2, 0.05, 10, 30).rotateX(Math.PI / 2), cape, 0, 1.42, -0.02);
  // Pfoten schauen unten heraus und liegen auf den Lehnen
  for (const s of [-1, 1]) {
    attach(object, new THREE.SphereGeometry(1, 18, 12).scale(0.11, 0.075, 0.17), paw, s * 0.17, 0.3, -0.62);
    attach(object, new THREE.SphereGeometry(1, 18, 12).scale(0.095, 0.075, 0.14), paw, s * 0.46, 0.95, -0.24);
  }
  lion.head.position.set(0, 1.66, -0.06);
  lion.head.scale.setScalar(1.12);
  object.add(lion.head);
  // Föhn, zeigt nach -z
  attach(dryer, new THREE.CylinderGeometry(0.05, 0.065, 0.22, 20).rotateX(Math.PI / 2), dark, 0, 0.05, -0.08);
  attach(dryer, new THREE.SphereGeometry(0.075, 20, 14), dark, 0, 0.05, 0.03);
  attach(dryer, new THREE.CylinderGeometry(0.026, 0.03, 0.16, 14), dark, 0, -0.04, 0.02);
  p.head.add(createHelmet());
  p.object.position.set(-0.98, 0, 0.42);
  if (atmosphere.stars > 0) {
    for (const o of [p.object, limbs.object, lion.head]) litUp(o, '#ffb070', 0.4);
    cape.emissive.set('#ffb070');
    cape.emissiveIntensity = 0.1;
  }
  let roar = 0,
    open = 0,
    scare = 0;
  onCheer(place, () => {
    roar = 1.7;
    sound?.call('roar', { at: object.position, level: 0.45 });
  });
  return {
    object,
    update(dt, time) {
      roar = Math.max(0, roar - dt);
      open = damp(open, roar > 0.2 ? 1 : 0, 9, dt);
      scare = damp(scare, roar > 0.2 ? 1 : 0, roar > 0.2 ? 14 : 2.5, dt);
      if (grumble.tick(dt)) {
        sound?.call('roar', { at: object.position, level: 0.12 });
        grumble.rest();
      }
      const bliss = 1 - open,
        f = place.focus;
      let look = 0.25 * Math.sin(time * 0.31);
      // Zwischendurch schaut er dem Ball nach
      if (f && Math.sin(time * 0.23) > -0.3) {
        const a = Math.atan2(-(f.x - x), -(f.z - z)) - face;
        look = THREE.MathUtils.clamp(Math.atan2(Math.sin(a), Math.cos(a)), -0.8, 0.8);
      }
      lion.head.rotation.y = damp(lion.head.rotation.y, look, 3, dt);
      lion.head.rotation.x = 0.06 * Math.sin(time * 0.9) * bliss + 0.32 * open;
      lion.head.rotation.z = 0.1 * Math.sin(time * 0.6) * bliss + 0.03 * open * Math.sin(time * 40);
      lion.jaw.rotation.x = -0.72 * open - 0.03 * Math.max(0, Math.sin(time * 1.1));
      const sweep = Math.sin(time * 1.4);
      lion.blow(time, -1, 1 - 0.7 * scare);

      const back = 0.42 * scare;
      p.object.position.set(-0.98 - back, 0, 0.42 + back * 0.5);
      p.object.rotation.y = -1.05 - 0.2 * sweep;
      p.walk(0, 0);
      p.trunk.rotation.set(-0.08 + 0.3 * scare, 0, 0.03 * sweep);
      p.head.rotation.set(-0.02 + 0.15 * scare, 0.1 * sweep, 0.12 * Math.sin(time * 0.8));
      p.ready();
      for (const s of [0, 1]) p.leg(s, foot.set((s ? 1 : -1) * 0.13, 0.088, s ? 0.05 : -0.05), pole.set((s ? 1 : -1) * 0.2, 0, -1)); // prettier-ignore
      hand.set(0.22 + 0.1 * sweep, lerp(1.62 + 0.12 * Math.sin(time * 2.3), 1.35, scare), lerp(-0.46, -0.2, scare));
      p.arm(1, hand, pole.set(0.8, -0.5, 0.3));
      dryer.position.copy(hand).applyMatrix4(p.object.matrix);
      dryer.rotation.set(0.05, p.object.rotation.y, 0);
      hand.set(-0.2, lerp(1.5 + 0.05 * Math.sin(time * 5), 1.9, scare), lerp(-0.42, -0.1, scare));
      p.arm(0, hand, pole.set(-0.9, -0.3, 0.2));
      limbs.flush();
    },
  };
}
