import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { attach, onCheer } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';
import { createRowboat } from '../rowboat.js';
import { createTennisBall } from '../tennis-ball.js';
import { createCloudTuft } from '../sky/cloud-tuft.js';

const MONK = { top: '#1d1b20', pants: '#1d1b20', shoes: '#120f0e', hair: '#d8d4ca', beard: true, skin: '#d8a985', bulk: 1.1 }, // prettier-ignore
  /** So lange dauert eine Runde: warten, Biss, Kampf, Fang zeigen, neu auswerfen. */
  ROUND = 15;

/** Ein dicker Karpfen, ein alter Stiefel und ein Tennisball: was man in Wolken eben so fängt. */
function catches() {
  const m = (color, roughness = 0.5, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }),
    fish = new THREE.Group(),
    boot = new THREE.Group(),
    ball = new THREE.Group();
  const body = new THREE.SphereGeometry(0.3, 28, 18).scale(0.42, 1.25, 0.72),
    p = body.attributes.position,
    c = [],
    [back, belly] = [new THREE.Color('#c9702a'), new THREE.Color('#ffe0a0')];
  for (let i = 0; i < p.count; i++) {
    const q = back.clone().lerp(belly, smoothstep(0.12, -0.16, p.getZ(i)) * 0.9);
    q.multiplyScalar(0.86 + 0.18 * Math.sin(p.getY(i) * 70) * Math.sin(p.getZ(i) * 60));
    c.push(q.r, q.g, q.b);
  }
  body.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  attach(
    fish,
    body,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.25 }),
    0,
    -0.42,
    0,
  );
  const tail = new THREE.Group();
  attach(
    tail,
    new THREE.CircleGeometry(0.26, 16, 3.5, 2.4).rotateY(Math.PI / 2),
    Object.assign(m('#e08a35'), { side: 2 }),
    0,
    0.02,
    0,
  );
  tail.position.set(0, -0.75, 0);
  fish.add(tail);
  attach(
    fish,
    new THREE.CircleGeometry(0.2, 12, 0, 2.2).rotateY(Math.PI / 2),
    Object.assign(m('#d97b2c'), { side: 2 }),
    0,
    -0.4,
    0.14,
  );
  for (const s of [-1, 1])
    attach(fish, new THREE.SphereGeometry(0.032, 10, 8), m('#0d0c0c', 0.1), s * 0.075, -0.18, -0.02);
  const hide = m('#5a3a22', 0.6);
  attach(boot, new THREE.CylinderGeometry(0.115, 0.1, 0.42, 16), hide, 0, -0.28, 0);
  attach(boot, new THREE.CapsuleGeometry(0.1, 0.2, 6, 14).rotateX(Math.PI / 2).scale(1, 0.85, 1), hide, 0, -0.5, -0.1);
  attach(boot, new THREE.BoxGeometry(0.2, 0.04, 0.42), m('#1c1512'), 0, -0.6, -0.09);
  const t = createTennisBall();
  t.scale.setScalar(5);
  t.position.y = -0.2;
  ball.add(t);
  return { fish, boot, ball, tail };
}

/**
 * Ein Mönch sitzt im Ruderboot auf einer kleinen Wolke und angelt. Es beißen seltsame Dinge an.
 *   at: [x, z], y: Höhe, size: Größe
 */
export function createMonkAngler({ at: [x, z], y = -0.6, size = 2.1 }, { place, sound, shared, atmosphere }) {
  const object = new THREE.Group(),
    craft = new THREE.Group(),
    limbs = createLimbs([MONK]),
    p = createPerson(MONK, 0, limbs, peopleFabric(), size),
    boat = createRowboat(shared, '#b4472e', { oars: true }),
    puff = createCloudTuft(atmosphere, { size: [7 * size, 2.1 * size, 4.6 * size], count: 70 }),
    felt = new THREE.MeshStandardMaterial({ color: '#17151a', roughness: 0.95 }),
    rod = new THREE.Group(),
    cane = new THREE.MeshStandardMaterial({ color: '#a9793f', roughness: 0.6 }),
    { tail, ...things } = catches(),
    list = Object.values(things),
    hand = [V(), V()],
    tip = V(),
    end = V(),
    pole = V(),
    foot = V();
  // hoher Hut der Mönche
  attach(p.head, new THREE.CylinderGeometry(0.105, 0.098, 0.17, 24).scale(0.95, 1, 1.08), felt, 0, 0.14, 0);
  attach(p.head, new THREE.CylinderGeometry(0.116, 0.112, 0.02, 24).scale(0.95, 1, 1.08), felt, 0, 0.228, 0);
  p.object.children[1].visible = false;
  puff.object.position.y = -0.72 * size;
  boat.scale.setScalar(size);
  boat.position.y = 0.42 * size;
  craft.add(puff.object, boat);
  // Rute aus drei Stücken, die sich biegt
  const parts = [0, 1, 2, 3].map((i) => {
    const g = new THREE.Group();
    attach(g, new THREE.CylinderGeometry(0.018 - i * 0.004, 0.022 - i * 0.004, 0.72, 8).translate(0, 0.36, 0), cane);
    if (i) g.position.y = 0.72;
    return g;
  });
  parts.reduce((a, b) => (a.add(b), b));
  rod.add(parts[0]);
  const top = new THREE.Object3D();
  top.position.y = 0.72;
  parts[3].add(top);
  p.object.add(rod);
  const string = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([V(), V()]),
    new THREE.LineBasicMaterial({ color: '#f4f1e6', transparent: true, opacity: 0.75 }),
  );
  string.frustumCulled = false;
  for (const o of list) {
    o.scale.setScalar(size * 1.05);
    object.add(o);
  }
  object.add(craft, p.object, limbs.object, string);
  let t = 4,
    n = 0,
    joy = 0,
    pull = 0;
  onCheer(place, () => (joy = 1.6));
  return {
    object,
    update(dt, time) {
      puff.update(dt);
      const before = t;
      t += dt;
      if (t > ROUND) {
        t = 0;
        n++;
      }
      joy = Math.max(0, joy - dt);
      const bite = smoothstep(6, 6.3, t) * smoothstep(9, 8.4, t),
        up = smoothstep(8.4, 9.6, t) * smoothstep(13.4, 12.6, t);
      if (before < 8.6 && t >= 8.6) sound?.call('whoop', { at: craft.position, level: 0.18, far: 0.4 });
      pull = damp(pull, bite * (0.75 + 0.25 * Math.sin(time * 17)), 9, dt);
      craft.position.set(
        x + Math.sin(time * 0.1) * 0.9,
        y + Math.sin(time * 0.62) * 0.12,
        z + Math.sin(time * 0.07 + 1) * 0.5,
      );
      craft.rotation.set(Math.sin(time * 0.5) * 0.02 + pull * 0.05, -1.15 + 0.1 * Math.sin(time * 0.13), Math.sin(time * 0.71) * 0.035 - pull * 0.05, 'YXZ'); // prettier-ignore
      craft.updateMatrix();
      p.object.position.copy(V(0, 0.5 * size, 0.42 * size).applyMatrix4(craft.matrix));
      p.object.quaternion.copy(craft.quaternion);
      p.object.rotateY(-0.35);
      p.trunk.position.set(0, 0.14, 0.02);
      p.trunk.rotation.set(0.1 - 0.1 * bite + 0.26 * pull + 0.05 * Math.sin(time * 1.4), 0, 0);
      p.head.rotation.set(-0.16 + 0.3 * up, 0.25 * Math.sin(time * 0.4) * (1 - bite), 0);
      const lift = lerp(0.62, 0.12, clamp(pull * 0.5 + up)) + 0.1 * Math.sin(joy * 14) * Math.min(1, joy);
      rod.position.set(0.05, 0.02, -0.36);
      rod.rotation.set(-lift * 1.5 + 0.1, 0, 0);
      for (const [i, q] of parts.entries()) if (i) q.rotation.x = -(0.07 + 0.34 * pull + 0.12 * up) * (0.6 + i * 0.25);
      p.ready();
      for (const s of [0, 1]) {
        const q = s ? 1 : -1;
        p.leg(s, foot.set(q * 0.13, -0.12, -0.5), pole.set(q * 0.3, 1, -0.5));
        hand[s].set(
          0.05 + q * 0.015,
          0.24 + (s ? 0.16 : -0.02),
          -0.36 - Math.tan(Math.max(0, lift * 1.5 - 0.1)) * (0.2 + (s ? 0.16 : 0)),
        );
        if (joy > 0 && !s) hand[s].set(-0.34, 0.62 + 0.08 * Math.sin(time * 13), -0.12);
        p.arm(s, hand[s], pole.set(q, -0.6, 0.2));
      }
      object.updateMatrixWorld(true);
      object.worldToLocal(top.getWorldPosition(tip));
      // Die Schnur hängt in die Wolken, beim Fang schwingt das Ding daran in die Höhe
      const deep = lerp(4.6, 1.15, up) - 0.5 * pull;
      end.set(
        tip.x + 0.25 * Math.sin(time * 2.3) * (up + 0.3 * pull),
        tip.y - deep * size * 0.8,
        tip.z + 0.1 * Math.sin(time * 1.9) * up,
      );
      const a = string.geometry.attributes.position;
      a.setXYZ(0, tip.x, tip.y, tip.z);
      a.setXYZ(1, end.x, end.y, end.z);
      a.needsUpdate = true;
      list.forEach((o, i) => {
        o.visible = i === n % 3 && t > 8.3 && t < 13.5;
        o.position.copy(end);
        o.rotation.set(0, time * 1.4, 0.22 * Math.sin(time * 6) * up);
      });
      tail.rotation.y = Math.sin(time * 19) * 0.7;
      limbs.flush();
    },
  };
}
