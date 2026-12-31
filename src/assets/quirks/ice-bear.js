import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../core/noise.js';
import { V, loft, softShadow } from '../animal.js';
import { atRest, furMaterial } from '../creature/fur.js';
import { earGeometry, sculpt } from '../creature/sculpt.js';
import { createTube } from '../creature/tube.js';
import { attach, onCheer } from '../helpers.js';
import { bend } from '../people.js';

const HIP = 0.92,
  THIGH = 0.42,
  SHANK = 0.42,
  UPPER = 0.42,
  FORE = 0.44;

/** Eisbär im Tutu, aufrecht auf Schlittschuhen, rund 2,2 m groß, Blick nach -z. Der Rumpf ist `torso` (Ursprung in der Hüfte), `legs` und `arms` legt man mit `limb`. */
function createIceBear(shared, { tutu = '#ff8fb8', boot = '#ffffff' } = {}) {
  const object = new THREE.Group(),
    torso = new THREE.Group(),
    head = new THREE.Group(),
    fur = (key, flow) =>
      furMaterial(shared, { key: `icebear-${key}`, flow, color: '#f2ead8', roughness: 0.95, hair: 2.6, relief: 0.004, down: 0.6, side: THREE.DoubleSide }), // prettier-ignore
    coat = fur('body', 'y'),
    std = (color, roughness = 0.5, o) => new THREE.MeshStandardMaterial({ color, roughness, ...o }),
    dark = std('#15110f', 0.2);
  object.add(torso);
  attach(
    torso,
    atRest(
      sculpt(
        loft([[-0.3, 0, 0, 0], [-0.24, 0, 0.27, 0.27], [0, 0, 0.42, 0.41], [0.3, 0, 0.41, 0.42], [0.62, 0, 0.32, 0.3], [0.86, 0, 0.21, 0.2], [0.98, 0, 0, 0]], 30).rotateX(-Math.PI / 2), // prettier-ignore
        [[[0, 0.15, -0.4], [0.3, 0.25, 0.2], 0.06]],
      ),
    ),
    coat,
  );
  attach(torso, new THREE.SphereGeometry(0.085, 14, 10), coat, 0, -0.08, 0.42);
  // Tutu aus drei gerüschten Lagen
  const tulle = std(tutu, 0.8, { side: THREE.DoubleSide, emissive: tutu, emissiveIntensity: 0.12 });
  for (let k = 0; k < 3; k++) {
    const g = new THREE.RingGeometry(0.36, 0.86 - k * 0.07, 90, 4).rotateX(-Math.PI / 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)),
        q = smoothstep(0.36, 0.86, Math.hypot(p.getX(i), p.getZ(i)));
      p.setY(i, 0.02 - k * 0.055 - 0.1 * q * q + 0.045 * q * Math.sin(a * 15 + k * 2));
    }
    g.computeVertexNormals();
    attach(torso, g, tulle);
  }
  attach(torso, new THREE.TorusGeometry(0.4, 0.035, 8, 40).rotateX(Math.PI / 2), std('#e85f94', 0.45), 0, 0.04, 0);

  // Kopf: breiter Schädel, lange Schnauze, Ohrenschützer
  head.position.set(0, 0.98, -0.03);
  torso.add(head);
  attach(
    head,
    atRest(
      sculpt(
        loft([[0.23, 0.02, 0, 0], [0.17, 0.02, 0.17, 0.16], [0, 0.03, 0.225, 0.2], [-0.15, 0, 0.165, 0.15], [-0.27, -0.045, 0.1, 0.092], [-0.38, -0.055, 0.085, 0.072], [-0.42, -0.055, 0, 0]], 26), // prettier-ignore
        [[[0.09, 0.09, -0.14], [0.05, 0.03, 0.05], 0.02]],
      ),
    ),
    fur('head', 'z'),
  );
  attach(head, new THREE.SphereGeometry(0.045, 16, 12).scale(1.2, 0.85, 0.8), dark, 0, -0.02, -0.41);
  attach(head, new THREE.TorusGeometry(0.235, 0.018, 8, 30, Math.PI), std('#e85f94', 0.4), 0, 0.02, 0.02);
  for (const s of [-1, 1]) {
    attach(head, new THREE.SphereGeometry(0.026, 14, 10), dark, s * 0.088, 0.075, -0.185);
    attach(head, atRest(earGeometry(0.11, 0.12, { cup: 0.4, point: 0 })), coat, s * 0.13, 0.17, 0.04).rotation.z = -s * 0.35; // prettier-ignore
    attach(head, new THREE.SphereGeometry(0.085, 18, 12).scale(0.55, 1, 1), tulle, s * 0.24, 0.02, 0.02);
  }

  const tube = (profile) => {
      const t = createTube(profile, { seg: 14, rings: 7, soft: 0.28 }),
        m = attach(object, t.geometry, coat);
      m.frustumCulled = false;
      return t;
    },
    leather = std(boot, 0.4),
    steel = std('#cfd6dc', 0.2, { metalness: 0.85 }),
    legs = [0, 1].map(() => {
      const skate = new THREE.Group();
      attach(skate, new THREE.CapsuleGeometry(0.115, 0.17, 6, 16).rotateX(Math.PI / 2).scale(1, 0.85, 1), leather, 0, 0.12, -0.06); // prettier-ignore
      attach(skate, new THREE.CylinderGeometry(0.135, 0.12, 0.17, 18), leather, 0, 0.22, 0.02);
      attach(skate, new THREE.BoxGeometry(0.02, 0.06, 0.44), steel, 0, 0.0, -0.05);
      object.add(skate);
      return { tube: tube([[0, 0.2, 0.21], [0.6, 0.18, 0.18], [1, 0.15, 0.15], [1.6, 0.125, 0.13], [2, 0.115, 0.12]]), skate, line: [V(), V(), V()] }; // prettier-ignore
    }),
    arms = [0, 1].map(() => ({ tube: tube([[0, 0.14, 0.15], [0.7, 0.125, 0.125], [1.2, 0.105, 0.11], [1.8, 0.1, 0.1], [2, 0.11, 0.09]]), line: [V(), V(), V()] })); // prettier-ignore
  const shade = softShadow(1.5, 1.5);
  object.add(shade);
  return { object, torso, head, legs, arms, shade };
}

/**
 * Ein Eisbär läuft Kür: Achten auf dem Eis, dazu Standwaage. Bei jedem Punkt dreht er eine Pirouette.
 *   at: [x, z] Mitte, range: [quer, längs] Radius der Acht in Metern
 */
export function createIceBearShow(
  { at: [x, z], range = [4.4, 2.6], speed = 2.3, size = 1.25 },
  { shared, place, sound },
) {
  const bear = createIceBear(shared),
    object = new THREE.Group(),
    { torso, head, legs, arms } = bear,
    y = place.ground(x, z).y + 0.05,
    hip = V(),
    pole = V(),
    a = V(),
    // Blankes Eis, vom Schnee frei gefegt
    ice = new THREE.Mesh(
      new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2).scale(range[0] + 1.6, 1, range[1] + 1.5),
      new THREE.MeshPhysicalMaterial({ color: '#8fb4d4', roughness: 0.12, metalness: 0.1, clearcoat: 1 }),
    ),
    edge = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.045, 10, 70).rotateX(Math.PI / 2).scale(range[0] + 1.7, 3, range[1] + 1.6),
      new THREE.MeshStandardMaterial({ color: '#eef4fb', roughness: 1 }),
    );
  ice.position.set(x, y - 0.03, z);
  edge.position.set(x, y - 0.06, z);
  ice.receiveShadow = edge.receiveShadow = true;
  bear.object.scale.setScalar(size);
  object.add(ice, edge, bear.object);
  let s = 0,
    spin = 0,
    twirl = 0,
    turn = 0,
    lean = 0,
    pace = 1;
  onCheer(place, () => {
    if (spin <= 0) spin = 3.6;
    sound?.call('ice', { at: bear.object.position, level: 0.3 });
  });
  return {
    object,
    update(dt, time) {
      spin -= dt;
      twirl = damp(twirl, spin > 0.5 ? 1 : 0, 3, dt);
      pace = damp(pace, spin > 0 ? 0 : 1, 3, dt);
      s += (dt * speed * pace) / Math.hypot(range[0] * Math.cos(s), 2 * range[1] * Math.cos(2 * s));
      const o = bear.object,
        dx = range[0] * Math.cos(s),
        dz = 2 * range[1] * Math.cos(2 * s) * 0.5 * 2,
        yaw = Math.atan2(-dx, -dz),
        was = turn;
      o.position.set(x + range[0] * Math.sin(s), y, z + range[1] * Math.sin(2 * s));
      if (twirl > 0.02) turn += dt * 11 * twirl;
      const off = Math.atan2(Math.sin(yaw - turn), Math.cos(yaw - turn));
      turn += off * (1 - Math.exp(-dt * 6 * pace));
      // In die Kurve legen
      lean = damp(lean, twirl > 0.3 ? 0 : clamp(((turn - was) / Math.max(dt, 1e-3)) * 0.2, -0.22, 0.22), 4, dt);
      o.rotation.set(0, turn, lean, 'YXZ');
      // Standwaage auf jeder zweiten Geraden, sonst Schritt für Schritt
      const waage = smoothstep(0.25, 0.75, Math.sin(s * 0.5 + 0.6)) * (1 - twirl),
        push = Math.sin(time * 3.1) * (1 - waage) * (1 - twirl),
        bounce = 0.04 * Math.abs(push);
      torso.position.set(0, HIP - 0.04 - bounce, 0.02 * waage);
      torso.rotation.set(lerp(-0.12, -1.12, waage) * (1 - twirl), 0, 0.05 * push);
      head.rotation.set(lerp(0.05, 0.85, waage) - 0.25 * twirl, 0.12 * Math.sin(time * 0.9), 0);
      legs.forEach((l, i) => {
        const q = i ? 1 : -1,
          free = i === 0,
          out = Math.max(0, push * q);
        hip.set(q * 0.19, HIP - 0.08 - bounce, 0);
        a.set(q * (0.15 + 0.3 * out), 0.24 + 0.14 * out, 0.42 * out);
        if (free) {
          a.lerp(pole.set(-0.14, 1.18, 0.86), waage);
          a.lerp(pole.set(0.1, 0.62, -0.12), twirl);
        } else a.lerp(pole.set(0.04, 0.24, 0), Math.max(waage, twirl));
        l.line[0].copy(hip);
        bend(hip, a, THIGH, SHANK, pole.set(q * 0.25 - (free ? 0.9 * twirl : 0), 0.1, -1), l.line[1]);
        l.line[2].copy(a);
        l.tube.pose(l.line);
        l.skate.position.copy(a);
        l.skate.rotation.set(free ? -1.35 * waage - 0.4 * twirl : 0, -q * 0.3 * out, 0);
        l.skate.translateY(-0.24);
      });
      torso.updateMatrix();
      arms.forEach((l, i) => {
        const q = i ? 1 : -1,
          flow = 0.12 * Math.sin(time * 1.6 + i * 2);
        l.line[0].set(q * 0.27, 0.68, -0.02).applyMatrix4(torso.matrix);
        // Weit ausgebreitet, in der Pirouette über dem Kopf zusammen
        a.set(q * 1.02, 0.86 + flow, -0.1).lerp(pole.set(q * 0.95, 0.62, -0.42), waage);
        a.lerp(pole.set(q * 0.09, 1.58, -0.12), twirl).applyMatrix4(torso.matrix);
        bend(l.line[0], a, UPPER, FORE, pole.set(q * 0.4, -0.5 + 0.9 * twirl, 0.4), l.line[1]);
        l.line[2].copy(a);
        l.tube.pose(l.line);
      });
    },
  };
}
