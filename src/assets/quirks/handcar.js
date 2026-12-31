import * as THREE from 'three';
import { damp, lerp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { attach, onCheer } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric, standing } from '../people.js';
import { surfaceMaterial } from '../../core/materials.js';

const LATE = { top: '#23242c', coat: '#23242c', pants: '#6d6a68', shoes: '#141214', scarf: '#c22f2b', hair: '#5a3a22', beard: true, skin: '#e8b796' }, // prettier-ignore
  /** Eine Verfolgung: aufholen, neben dem Platz mithalten, Puste verlieren, zurückfallen. */
  CHASE = 46;

/** Hebeldraisine mit Koffern. Blick nach +z, Schienenoberkante bei y = 0. `beam` wippt, `wheels` drehen sich. */
function createDraisine(shared) {
  const object = new THREE.Group(),
    wood = surfaceMaterial(shared, { color: '#8a5a32', roughness: 0.85, key: 'draisine', surface: 'vec4 n = texture2D(uNoise, vec2(vWPos.x * 2.4, vWPos.y * 3.)); col *= .65 + .6 * n.r;' }), // prettier-ignore
    iron = new THREE.MeshStandardMaterial({ color: '#33353b', roughness: 0.5, metalness: 0.6 }),
    red = new THREE.MeshStandardMaterial({ color: '#a32a20', roughness: 0.45 }),
    brass = new THREE.MeshStandardMaterial({ color: '#d3a549', roughness: 0.28, metalness: 0.85 }),
    beam = new THREE.Group(),
    wheels = [];
  attach(object, new THREE.BoxGeometry(1.7, 0.1, 2.6), wood, 0, 0.62, 0);
  for (const s of [-1, 1]) attach(object, new THREE.BoxGeometry(0.1, 0.16, 2.7), red, s * 0.72, 0.52, 0);
  for (const z of [-0.85, 0.85]) {
    attach(object, new THREE.CylinderGeometry(0.035, 0.035, 1.5, 10).rotateZ(Math.PI / 2), iron, 0, 0.3, z);
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      attach(w, new THREE.TorusGeometry(0.27, 0.035, 8, 26).rotateY(Math.PI / 2), iron);
      for (let i = 0; i < 3; i++) attach(w, new THREE.BoxGeometry(0.03, 0.5, 0.04), red).rotation.x = (i / 3) * Math.PI;
      w.position.set(s * 0.72, 0.3, z);
      object.add(w);
      wheels.push(w);
    }
  }
  // Bock und Wippe
  for (const s of [-1, 1]) for (const k of [-1, 1]) attach(object, new THREE.BoxGeometry(0.08, 1.0, 0.08), wood, s * 0.2, 1.12, k * 0.2).rotation.x = k * -0.26; // prettier-ignore
  beam.position.set(0, 1.58, 0);
  attach(beam, new THREE.BoxGeometry(0.1, 0.1, 2.1), wood);
  for (const k of [-1, 1])
    attach(beam, new THREE.CylinderGeometry(0.03, 0.03, 0.9, 12).rotateZ(Math.PI / 2), brass, 0, 0, k * 1.05);
  object.add(beam);
  // Gepäck vorn
  const hide = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 });
  attach(object, new THREE.BoxGeometry(0.95, 0.34, 0.5), hide('#7a4422'), 0.15, 0.85, 1.02);
  attach(object, new THREE.BoxGeometry(0.7, 0.26, 0.42), hide('#b8863a'), 0.1, 1.15, 1.02);
  attach(object, new THREE.CylinderGeometry(0.2, 0.2, 0.24, 24), hide('#e6d8ba'), 0.12, 1.4, 1.0);
  attach(object, new THREE.CylinderGeometry(0.21, 0.21, 0.05, 24), hide('#a3282c'), 0.12, 1.5, 1.0);
  for (const x of [-0.15, 0.45]) attach(object, new THREE.BoxGeometry(0.05, 0.36, 0.52), brass, x, 0.85, 1.02);
  return { object, beam, wheels };
}

/**
 * Ein Fahrgast hat den Zug verpasst und jagt ihm auf einer Hebeldraisine hinterher: Er holt auf, winkt, ist gleich da, dann geht ihm die Puste aus.
 *   x: Gleis, rail: Höhe der Schienen
 */
export function createHandcarChase({ x = -9.3, rail = -1.44, size = 1.25 }, { shared, place, sound }) {
  const object = new THREE.Group(),
    { object: car, beam, wheels } = createDraisine(shared),
    limbs = createLimbs([LATE]),
    p = createPerson(LATE, 0, limbs, peopleFabric(), size),
    felt = new THREE.MeshStandardMaterial({ color: '#191a20', roughness: 0.55 }),
    band = new THREE.MeshStandardMaterial({ color: '#c22f2b', roughness: 0.7 }),
    hat = new THREE.Group(),
    hand = V(),
    pole = V(),
    foot = V(),
    high = standing(p.body);
  attach(hat, new THREE.CylinderGeometry(0.108, 0.1, 0.24, 28), felt, 0, 0.13, 0);
  attach(hat, new THREE.CylinderGeometry(0.103, 0.103, 0.045, 28), band, 0, 0.035, 0);
  attach(hat, new THREE.CylinderGeometry(0.18, 0.18, 0.016, 30).scale(0.9, 1, 1.1), felt, 0, 0.01, 0);
  car.scale.setScalar(size);
  object.add(car, limbs.object, hat);
  // Schals wehen, wenn man sich beeilt
  const shawl = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 1.1, 1, 14).translate(0, -0.55, 0).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c22f2b', roughness: 0.9, side: THREE.DoubleSide })), // prettier-ignore
    base = shawl.geometry.attributes.position.clone();
  object.add(p.object, shawl);
  let t = 0,
    phase = 0,
    joy = 0,
    pace = 0,
    called = false,
    before = null;
  onCheer(place, () => (joy = 1.8));
  const lie = V(),
    mix = V();
  return {
    object,
    update(dt, time) {
      t = (t + dt) % CHASE;
      joy = Math.max(0, joy - dt);
      const near = smoothstep(0, 17, t) * (1 - smoothstep(31, CHASE - 1, t)),
        z = lerp(-150, -10.5, near) + 0.8 * Math.sin(time * 0.6),
        tired = smoothstep(28, 32, t) * (1 - smoothstep(42, 45, t)),
        wave = smoothstep(18.5, 19.3, t) * (1 - smoothstep(24, 25, t));
      if (t > 19 && !called) sound?.call('whoop', { at: object.position, level: 0.2, far: 0.3 });
      called = t > 19;
      pace = damp(pace, before === null ? 1 : 1.25 + (z - before) / Math.max(dt, 0.001) / 14 - tired * 0.9, 2, dt);
      before = z;
      phase += dt * (3.2 + 5.2 * Math.max(0, pace)) * (1 - 0.55 * wave);
      const side = place.way?.side(z) ?? 0,
        swing = Math.sin(phase) * 0.3;
      object.position.set(x + side, rail, z);
      object.rotation.set(0, 0, 0.006 * Math.sin(time * 9));
      beam.rotation.x = swing;
      for (const w of wheels) w.rotation.x += (dt * (place.way?.speed ?? 12)) / 0.34;
      // Er steht hinten und schaut nach vorn, dem Zug hinterher
      p.object.position.set(0, 0.67 * size, -1.42 * size);
      p.object.rotation.set(0, Math.PI, 0);
      const bow = 0.34 - 0.32 * swing + 0.25 * tired;
      p.trunk.position.set(0, high - 0.12 + 0.13 * swing - 0.1 * tired, 0.12);
      p.trunk.rotation.set(-bow * (1 - wave * 0.8), 0, 0);
      p.head.rotation.set(0.28 + 0.2 * bow - 0.3 * tired + 0.1 * wave, 0.35 * wave, 0);
      p.ready();
      for (const s of [0, 1]) {
        const q = s ? 1 : -1;
        p.leg(s, foot.set(q * 0.13, 0.088, q * 0.09), pole.set(q * 0.2, 0, -1));
        // Griff der Wippe im Raum der Person: Sie ist gedreht, vorn ist -z
        hand.set(-q * 0.0 + q * 0.2, (1.58 - 0.67) + Math.sin(swing) * 1.05, -(1.42 - Math.cos(swing) * 1.05)); // prettier-ignore
        const up = Math.max(s ? wave : 0, Math.min(1, joy));
        if (up > 0)
          hand.lerp(lie.set(q * 0.42, 1.95 + 0.06 * Math.sin(time * 9), -0.1 + 0.14 * Math.sin(time * 9)), up);
        p.arm(s, hand, pole.set(q, -0.3, 0.4));
        if (s) mix.copy(hand);
      }
      limbs.flush();
      p.object.updateMatrixWorld(true);
      // Beim Winken schwenkt er den Hut
      hat.position
        .set(0, 0.125, 0)
        .applyMatrix4(mix2.multiplyMatrices(p.object.matrix, p.trunk.matrix).multiply(p.head.matrix));
      const k = smoothstep(0.55, 1, Math.max(wave, Math.min(1, joy)));
      hat.position.lerp(mix.applyMatrix4(p.object.matrix), k);
      hat.scale.setScalar(size);
      hat.rotation.set(0.1 * (1 - k) + bow * 0.5 * (1 - k), 0, k * (0.6 + 0.3 * Math.sin(time * 9)));
      // Schal im Fahrtwind
      const a = shawl.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const l = -base.getZ(i);
        a.setXYZ(i, base.getX(i) + Math.sin(l * 4 - time * 11) * 0.09 * l, Math.sin(l * 5.5 - time * 14) * 0.13 * l - l * 0.12, base.getZ(i)); // prettier-ignore
      }
      a.needsUpdate = true;
      shawl.scale.setScalar(size);
      shawl.position.copy(
        lie.set(0, p.body.shoulder.y + 0.05, 0.1).applyMatrix4(mix2.multiplyMatrices(p.object.matrix, p.trunk.matrix)),
      );
    },
  };
}
const mix2 = new THREE.Matrix4();
