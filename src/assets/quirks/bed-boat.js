import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';
import { damp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { createGlow } from '../glow.js';
import { afloat, attach, onCheer, sometimes } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';
import { Batch } from '../street/batch.js';

const SLEEPER = { top: '#eef2f8', pants: '#eef2f8', shoes: '#d8b49a', hair: '#e9e4d8', beard: true, skin: '#e6b99a' },
  QUILT = ['#b3322c', '#f0e4c8', '#2f6b8a', '#e0a63a', '#4f7a4a', '#f0e4c8', '#8a3f6b', '#e8c79a'];

/** Messingbett mit Matratze und Kissen auf zwei Planken, Kopfende bei +z, Liegefläche in 0,56 m Höhe. */
function createBed() {
  const b = new Batch(),
    brass = '#d9a441',
    wood = '#6a4426';
  for (const x of [-0.62, 0.62])
    for (const [z, h] of [
      [-1.12, 1.0],
      [1.12, 1.5],
    ]) {
      b.add('brass', new THREE.CylinderGeometry(0.035, 0.035, h, 12), x, h / 2, z, brass);
      b.add('brass', new THREE.SphereGeometry(0.065, 16, 12), x, h + 0.04, z, brass);
    }
  // Kopf- und Fußteil: Bogen und Stäbe
  for (const [z, h] of [
    [-1.12, 0.92],
    [1.12, 1.38],
  ]) {
    b.add('brass', new THREE.TorusGeometry(0.62, 0.028, 10, 30, Math.PI).scale(1, 0.42, 1), 0, h, z, brass);
    b.add('brass', new THREE.CylinderGeometry(0.02, 0.02, 1.24, 10).rotateZ(Math.PI / 2), 0, 0.66, z, brass);
    for (let i = -3; i <= 3; i++) {
      const top = h + 0.26 * Math.sqrt(1 - (i / 4) ** 2);
      b.add('brass', new THREE.CylinderGeometry(0.014, 0.014, top - 0.66, 8), i * 0.155, (top + 0.66) / 2, z, brass);
    }
  }
  b.box('m', 1.24, 0.12, 2.2, 0, 0.3, 0, wood);
  for (const x of [-0.45, 0, 0.45]) b.box('m', 0.4, 0.1, 2.7, x, 0.03, 0, '#7d6a4c');
  b.add('m', new THREE.CapsuleGeometry(0.13, 1.0, 6, 18).rotateZ(Math.PI / 2).scale(1, 0.8, 1.75), 0, 0.66, 0.83, '#fffaf0', { rx: -0.32 }); // prettier-ignore
  b.box('m', 1.2, 0.2, 2.14, 0, 0.45, 0, '#f4efe2');
  return b.build({
    m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    brass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.75, emissive: '#b87a28', emissiveIntensity: 0.12 }), // prettier-ignore
  });
}

/** Flickendecke, die sich über die Beine wölbt und an den Seiten hinunterhängt. */
function createQuilt() {
  const g = new THREE.PlaneGeometry(1.62, 1.72, 30, 30).rotateX(-Math.PI / 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      over = Math.max(0, Math.abs(x) - 0.62),
      legs = 0.2 * Math.exp(-((x / 0.27) ** 2)) * (0.75 + 0.35 * smoothstep(-0.5, 0.8, z)),
      puff = 0.018 * Math.abs(Math.sin(x * 11.6) * Math.sin(z * 11));
    p.setXYZ(i, Math.sign(x) * (Math.min(Math.abs(x), 0.62) + over * 0.15), 0.585 + legs + puff - over * 1.5, z);
  }
  g.computeVertexNormals();
  const map = canvasTexture(256, 256, (c, r) => {
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 6; x++) {
        c.fillStyle = QUILT[(x * 3 + y * 5) % QUILT.length];
        c.fillRect(x * 43, y * 43, 43, 43);
        c.fillStyle = 'rgba(255,255,255,.35)';
        for (let i = 0; i < 5; i++) c.fillRect(x * 43 + 6 + r() * 30, y * 43 + 6 + r() * 30, 3, 3);
        c.strokeStyle = 'rgba(40,20,10,.45)';
        c.strokeRect(x * 43 + 1, y * 43 + 1, 41, 41);
      }
  });
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Zipfelmütze mit Bommel, sitzt auf dem Kopf einer Person. `tail` pendelt. */
function createNightcap(color = '#c22b2f') {
  const o = new THREE.Group(),
    tail = new THREE.Group(),
    wool = new THREE.MeshStandardMaterial({ color, roughness: 0.95 }),
    white = new THREE.MeshStandardMaterial({ color: '#fbf6ea', roughness: 1 });
  attach(o, new THREE.TorusGeometry(0.108, 0.032, 10, 28).rotateX(Math.PI / 2).scale(1, 1, 1.12), white, 0, 0.055, 0);
  attach(o, new THREE.SphereGeometry(0.113, 24, 14, 0, 7, 0, 1.6).scale(1, 1.05, 1.1), wool, 0, 0.06, 0);
  tail.position.set(0, 0.15, 0.02);
  attach(tail, new THREE.ConeGeometry(0.095, 0.36, 18, 6).translate(0, 0.15, 0), wool);
  attach(tail, new THREE.SphereGeometry(0.058, 16, 12), white, 0, 0.34, 0);
  o.add(tail);
  return { object: o, tail };
}

/**
 * Jemand verschläft das ganze Spiel im Bett, das über das Wasser treibt. Bei jedem Punkt fährt er hoch, schaut sich um und schläft weiter.
 *   at: [x, z] Mitte der Runde, range: [quer, längs] in Metern
 */
export function createBedBoat(
  { at: [x, z], range = [2, 1.6], speed = 0.05, size = 1.35 },
  { place, sound, atmosphere },
) {
  const object = new THREE.Group(),
    raft = new THREE.Group(),
    limbs = createLimbs([SLEEPER]),
    p = createPerson(SLEEPER, 0, limbs, peopleFabric(), size),
    quilt = createQuilt(),
    cap = createNightcap(),
    snore = sometimes([7, 11], [2, 3]),
    hand = V(),
    pole = V(),
    foot = V(),
    local = V(),
    metal = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.5, metalness: 0.6 }),
    lantern = new THREE.Group();
  p.head.add(cap.object);
  p.object.children[1].visible = false;
  raft.add(createBed(), quilt);
  raft.scale.setScalar(size);
  // Sturmlaterne am Kopfende
  lantern.position.set(0.86, 1.72, 1.12);
  attach(lantern, new THREE.CylinderGeometry(0.06, 0.07, 0.18, 12).translate(0, -0.22, 0), new THREE.MeshStandardMaterial({ color: '#ffe3b0', emissive: '#ffa94a', emissiveIntensity: 7 })); // prettier-ignore
  attach(lantern, new THREE.ConeGeometry(0.1, 0.08, 12).translate(0, -0.09, 0), metal);
  lantern.add(createGlow([[0, -0.22, 0]], { size: 3.4, strength: 0.9 }));
  attach(raft, new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8).rotateZ(Math.PI / 2), metal, 0.74, 1.72, 1.12);
  attach(raft, new THREE.CylinderGeometry(0.018, 0.018, 0.5, 8), metal, 0.62, 1.6, 1.12);
  raft.add(lantern);
  if (atmosphere.stars > 0) {
    const light = new THREE.PointLight('#ffb668', 16, 9, 1.7);
    light.position.set(0.5, 2.0, 0.1);
    raft.add(light);
  }
  object.add(raft, p.object, limbs.object);
  let awake = 0,
    up = 0;
  onCheer(place, () => (awake = 3.4));
  return {
    object,
    update(dt, time) {
      const a = time * speed;
      raft.position.set(x + Math.sin(a) * range[0], place.waterY - 0.02, z + Math.sin(a * 1.7 + 0.6) * range[1]);
      afloat(raft, time, { calm: 1.6, wind: atmosphere.wind, yaw: 2.2 + 0.35 * Math.sin(time * 0.11) });
      raft.updateMatrix();
      awake -= dt;
      up = damp(up, awake > 0 ? 1 : 0, awake > 0 ? 9 : 1.8, dt);
      const breath = Math.sin(time * 1.35) * (1 - up);
      if (snore.tick(dt)) {
        if (up < 0.1) sound?.call('snore', { at: raft.position, level: 0.32 });
        snore.rest();
      }
      quilt.scale.y = 1 + 0.035 * breath;
      p.object.position.copy(local.set(0, 0.42, 0.02).applyMatrix4(raft.matrix));
      p.object.quaternion.copy(raft.quaternion);
      p.trunk.position.set(0, 0.15, 0.1);
      p.trunk.rotation.set(1.36 - 1.3 * up + 0.02 * breath, 0, 0);
      p.head.rotation.set(-0.28 * (1 - up), up * 0.95 * Math.sin(time * 3.1), 0.16 * (1 - up));
      p.ready();
      for (const s of [0, 1]) {
        const q = s ? 1 : -1;
        p.leg(s, foot.set(q * 0.1, 0.1, -0.82), pole.set(q * 0.1, 1, 0), { toe: 0.9 });
        // Im Schlaf liegen die Hände auf dem Bauch, beim Aufwachen reibt er sich die Augen
        hand.set(q * (0.1 + 0.1 * up), 0.27 + 0.43 * up + 0.012 * breath, 0.06 - 0.36 * up);
        p.arm(s, hand, pole.set(q, 0.2 * (1 - up) - 0.4 * up, 0.1));
      }
      cap.tail.rotation.set(1.25 - 0.5 * up + 0.08 * Math.sin(time * 1.35), 0, 0.9 + 0.25 * Math.sin(time * 1.9));
      lantern.rotation.z = 0.24 * Math.sin(time * 1.7);
      limbs.flush();
    },
  };
}
