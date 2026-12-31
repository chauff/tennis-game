import * as THREE from 'three';
import { rng, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { createGlow } from '../glow.js';
import { afloat } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';
import { Batch } from '../street/batch.js';

const SKIN = '#dfab88',
  BATHER = {
    top: SKIN,
    arms: SKIN,
    pants: SKIN,
    shoes: SKIN,
    skin: SKIN,
    hair: '#6b6660',
    beard: true,
    style: 'glatze',
  };

/** Freistehende Wanne auf Löwenfüßen mit Armatur, 1,75 m lang, Kopfende bei +z. Der Schaum türmt sich bis über den Rand. */
export function createBathtub() {
  const g = new THREE.Group(),
    seg = 64,
    rows = 18,
    pos = [],
    ix = [];
  // Querschnitt außen von unten nach oben, über den gerollten Rand und innen wieder hinunter: [Höhe, Weite]
  const line = [[0.14, 0.02], [0.13, 0.55], [0.17, 0.74], [0.3, 0.86], [0.48, 0.94], [0.6, 0.99], [0.635, 1.05], [0.655, 1.06], [0.668, 1.02], [0.655, 0.96], [0.6, 0.92], [0.45, 0.87], [0.28, 0.76], [0.2, 0.5], [0.19, 0.02]], // prettier-ignore
    curve = new THREE.SplineCurve(line.map(([h, w]) => new THREE.Vector2(w, h))).getPoints(rows * 3),
    n = curve.length;
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a),
        // Kopfende höher und schräger
        head = smoothstep(0.1, 1, s),
        y = curve[i].y;
      pos.push(c * curve[i].x * 0.375, y + head * 0.12 * smoothstep(0.2, 0.65, y), s * curve[i].x * (0.82 + head * 0.09 * smoothstep(0.2, 0.65, y))); // prettier-ignore
      if (i < n - 1 && j < seg) {
        const q = i * (seg + 1) + j;
        ix.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2);
      }
    }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shell.setIndex(ix);
  shell.computeVertexNormals();
  const enamel = new THREE.Mesh(
    shell,
    new THREE.MeshPhysicalMaterial({ color: '#f4f1ea', roughness: 0.16, clearcoat: 1, side: THREE.DoubleSide }),
  );
  enamel.castShadow = enamel.receiveShadow = true;
  const b = new Batch(),
    brass = '#d0a04c';
  for (const x of [-1, 1])
    for (const z of [-0.52, 0.55]) {
      b.add('brass', new THREE.SphereGeometry(1, 14, 10).scale(0.05, 0.09, 0.06), x * 0.27, 0.13, z, brass);
      b.add('brass', new THREE.SphereGeometry(0.052, 14, 10), x * 0.3, 0.045, z, brass);
    }
  // Armatur am Fußende
  for (const x of [-0.09, 0.09]) {
    b.add('brass', new THREE.CylinderGeometry(0.016, 0.016, 0.5, 10), x, 0.55, -0.92, brass);
    b.add('brass', new THREE.TorusGeometry(0.035, 0.009, 8, 18).rotateX(Math.PI / 2), x, 0.86, -0.92, brass);
    b.add('brass', new THREE.CylinderGeometry(0.02, 0.02, 0.06, 10), x, 0.83, -0.92, brass);
  }
  b.add('brass', new THREE.CylinderGeometry(0.022, 0.022, 0.22, 12).rotateZ(Math.PI / 2), 0, 0.8, -0.92, brass);
  b.add('brass', new THREE.TorusGeometry(0.1, 0.018, 10, 20, Math.PI).rotateY(Math.PI / 2), 0, 0.82, -0.82, brass);
  g.add(enamel, b.build({ brass: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.9, roughness: 0.22 }) })); // prettier-ignore
  // Schaum: viele kleine Kugeln, zum Fußende hin höher, ein Batzen hängt über den Rand
  const r = rng(12),
    foam = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 2),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, emissive: '#8fa6c8', emissiveIntensity: 0.16 }), // prettier-ignore
      230,
    ),
    o = new THREE.Object3D();
  for (let i = 0; i < foam.count; i++) {
    const over = i < 26,
      a = r() * 6.283,
      q = Math.sqrt(r()),
      x = over ? 0.34 + r() * 0.12 : Math.cos(a) * q * 0.31,
      z = over ? -0.25 + r() * 0.3 : Math.sin(a) * q * 0.72 - 0.04,
      pile = 0.13 * Math.exp(-(((z + 0.42) / 0.26) ** 2) - (x / 0.24) ** 2);
    o.position.set(x, over ? 0.7 - (x - 0.34) * 2.6 - r() * 0.05 : 0.6 + pile * (0.4 + r()) + r() * 0.03, z);
    o.scale.setScalar(0.03 + 0.045 * r());
    o.updateMatrix();
    foam.setMatrixAt(i, o.matrix);
  }
  foam.receiveShadow = true;
  g.add(foam);
  return g;
}

/**
 * Jemand sitzt in der Badewanne, schrubbt sich den Rücken und treibt dabei gemächlich über das Wasser.
 *   at: [x, z] Mitte der Runde, range: [quer, längs] in Metern
 */
export function createBathtubBoat({ at: [x, z], range = [5, 2.2], speed = 0.05 }, { place, sound, atmosphere }) {
  const object = new THREE.Group(),
    raft = new THREE.Group(),
    limbs = createLimbs([BATHER]),
    p = createPerson(BATHER, 0, limbs, peopleFabric()),
    hand = V(),
    pole = V(),
    foot = V(),
    brush = new THREE.Group(),
    wood = new THREE.MeshStandardMaterial({ color: '#c2894e', roughness: 0.6 }),
    cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.128, 28, 16, 0, 7, 0, 1.75),
      new THREE.MeshStandardMaterial({ color: '#f07fa8', roughness: 0.5 }),
    );
  // Badehaube mit Gummirand, gerafft
  const c = cap.geometry.attributes.position;
  for (let i = 0; i < c.count; i++) {
    const a = Math.atan2(c.getZ(i), c.getX(i)),
      k = 1 + 0.045 * Math.sin(a * 14) * smoothstep(0.1, 0, c.getY(i));
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * 1.12, c.getZ(i) * k * 1.08);
  }
  cap.geometry.computeVertexNormals();
  cap.position.y = 0.045;
  p.head.add(cap);
  p.object.children[1].visible = false;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.42, 10).translate(0, 0.16, 0), wood),
    block = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.09, 4, 12).scale(1, 1, 0.55).translate(0, 0.42, 0), wood),
    hair = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.12, 0.035).translate(0, 0.42, -0.03),
      new THREE.MeshStandardMaterial({ color: '#efe4c8', roughness: 1 }),
    );
  brush.add(stick, block, hair);
  raft.add(createBathtub());
  object.add(raft, p.object, limbs.object, brush);
  if (atmosphere.stars > 0) {
    // Kerze am Wannenrand
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.09, 14), new THREE.MeshStandardMaterial({ color: '#f6ead0', emissive: '#ffb45e', emissiveIntensity: 1.2 })), // prettier-ignore
      light = new THREE.PointLight('#ffb668', 7, 7, 1.7);
    wax.position.set(-0.385, 0.7, -0.2);
    light.position.set(-0.5, 1.25, -0.6);
    raft.add(wax, light, createGlow([[-0.385, 0.79, -0.2]], { color: '#ffb45e', size: 1.7, strength: 0.9 }));
  }
  let wet = 4;
  return {
    object,
    update(dt, time) {
      const a = time * speed;
      raft.position.set(x + Math.sin(a) * range[0], place.waterY - 0.2, z + Math.sin(a * 2 + 0.6) * range[1]);
      afloat(raft, time, { calm: 1.3, wind: atmosphere.wind + 0.3, yaw: 2.4 + time * 0.045 });
      raft.updateMatrix();
      if ((wet -= dt) < 0) {
        wet = 3 + Math.random() * 4;
        place.onWater?.(raft.position.x, raft.position.z + 0.8, 0.22);
        if (Math.random() < 0.3) sound?.call('hum', { at: raft.position, level: 0.4 });
      }
      const scrub = Math.sin(time * 5.2) * smoothstep(-0.35, 0.1, Math.sin(time * 0.42)),
        t = time * 0.8;
      p.object.position.set(0, 0.3, 0.3).applyMatrix4(raft.matrix);
      p.object.quaternion.copy(raft.quaternion);
      p.trunk.position.set(0, 0.02, 0);
      p.trunk.rotation.set(0.16 + 0.02 * scrub, 0.1 * Math.sin(t * 0.7), -0.05);
      p.head.rotation.set(-0.1 + 0.05 * Math.sin(t), 0.45 * Math.sin(t * 0.45), 0.07 * Math.sin(t * 1.3));
      p.ready();
      for (const s of [0, 1]) {
        const q = s ? 1 : -1;
        // Ein Bein liegt auf dem Rand und wippt mit
        p.leg(s, s ? foot.set(0.12, 0.47 + 0.02 * Math.sin(t * 2.6), -0.98) : foot.set(-0.1, 0.02, -0.72), pole.set(q * 0.15, 1, 0), { toe: -1.1 }); // prettier-ignore
      }
      hand.set(0.2, 0.74 + 0.05 * scrub, 0.06);
      p.arm(1, hand, pole.set(0.8, 0.7, -0.2));
      brush.position.copy(hand).applyMatrix4(p.object.matrix);
      brush.quaternion.copy(p.object.quaternion);
      brush.rotateX(2.35 + 0.05 * scrub);
      brush.rotateZ(-0.35);
      p.arm(0, hand.set(-0.43, 0.42, -0.1), pole.set(-0.8, 0.1, 0.8));
      limbs.flush();
    },
  };
}
