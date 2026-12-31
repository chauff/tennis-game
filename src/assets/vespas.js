import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import { V, softShadow } from './animal.js';
import { createBeam } from './beam.js';
import { createGlow } from './glow.js';
import { sometimes } from './helpers.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { Batch } from './street/batch.js';

const WHEEL = 0.215,
  AXLES = [-0.62, 0.6],
  SEAT = 0.8;

/** Gewölbtes Blech: Punkte `at(u, v)` über ein Raster, beidseitig sichtbar. */
function sheet(nu, nv, at) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(p.getX(i) + 0.5, 0.5 - p.getY(i)));
  g.computeVertexNormals();
  return g;
}

/** Klassischer italienischer Motorroller, Lenker bei -z. `lit`: Scheinwerfer und Rücklicht an. */
export function createVespa(color = '#8fc7b8', { lit = true } = {}) {
  const b = new Batch(),
    chrome = '#d9dcde',
    black = '#17181a';
  // Beinschild: oben schmal, unten breit, die Ränder nach hinten gebogen, geht in das Trittbrett über
  b.add('paint', sheet(18, 22, (u, v) => {
    const s = u * 2 - 1,
      wide = lerp(0.13, 0.31, smoothstep(0, 0.45, v)) * (1 - 0.12 * smoothstep(0.75, 1, v)),
      floor = smoothstep(0.78, 1, v);
    return [s * wide, lerp(0.93, 0.24, smoothstep(0, 0.86, v)), lerp(-0.4, -0.3, v) + 0.05 * s * s + floor * 0.16];
  }), 0, 0, 0, color); // prettier-ignore
  b.box('paint', 0.46, 0.05, 0.52, 0, 0.235, 0.02, color);
  for (const x of [-0.15, -0.07, 0.07, 0.15]) b.box('dark', 0.02, 0.015, 0.44, x, 0.268, 0, black);
  // Heck: Mittelteil, zwei runde Backen, spitz nach hinten
  b.add('paint', new THREE.SphereGeometry(1, 28, 18).scale(0.17, 0.25, 0.5), 0, 0.5, 0.52, color);
  for (const s of [-1, 1]) {
    b.add('paint', new THREE.SphereGeometry(1, 26, 16).scale(0.125, 0.19, 0.36), s * 0.175, 0.44, 0.55, color);
    b.add('chrome', new THREE.TorusGeometry(1, 0.03, 6, 30).rotateY(Math.PI / 2).scale(0.3, 0.15, 0.29), s * 0.285, 0.44, 0.55, chrome); // prettier-ignore
  }
  // Sitzbank, Kotflügel, Lenkerkopf
  b.add('dark', new THREE.CapsuleGeometry(0.135, 0.42, 6, 18).rotateX(Math.PI / 2).scale(1, 0.5, 1), 0, SEAT - 0.03, 0.42, '#5b2f1e'); // prettier-ignore
  b.add('paint', new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, 1.75).scale(0.105, 0.2, 0.29), 0, 0.27, AXLES[0], color); // prettier-ignore
  b.add('paint', new THREE.CylinderGeometry(0.045, 0.06, 0.3, 14), 0, 0.96, -0.4, color, { rx: -0.2 });
  b.add('paint', new THREE.SphereGeometry(1, 24, 16).scale(0.125, 0.09, 0.13), 0, 1.06, -0.43, color);
  b.add('paint', new THREE.CapsuleGeometry(0.03, 0.34, 6, 12).rotateZ(Math.PI / 2), 0, 1.06, -0.4, color);
  b.add('chrome', new THREE.TorusGeometry(0.082, 0.012, 8, 26), 0, 1.06, -0.555, chrome);
  b.add('lamp', new THREE.SphereGeometry(0.08, 18, 10).scale(1, 1, 0.35), 0, 1.06, -0.55, '#fff6dc');
  b.add('rear', new THREE.SphereGeometry(0.045, 12, 8).scale(1, 1.1, 0.5), 0, 0.56, 1.005, '#c01818');
  b.box('plate', 0.18, 0.13, 0.012, 0, 0.42, 1.01, '#f2f0ea');
  for (const s of [-1, 1]) {
    b.add('dark', new THREE.CylinderGeometry(0.02, 0.02, 0.12, 10).rotateZ(Math.PI / 2), s * 0.27, 1.06, -0.4, black);
    b.add('chrome', new THREE.CylinderGeometry(0.004, 0.004, 0.24, 6), s * 0.21, 1.18, -0.4, chrome, { rz: -s * 0.4 });
    b.add('chrome', new THREE.SphereGeometry(0.052, 14, 10).scale(1, 1, 0.3), s * 0.26, 1.3, -0.4, chrome);
  }
  b.add('chrome', new THREE.CylinderGeometry(0.035, 0.03, 0.4, 12).rotateX(Math.PI / 2), 0.15, 0.2, 0.75, '#8b8d8f');
  const mat = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o }),
    object = b.build({
      paint: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }), // prettier-ignore
      chrome: mat({ metalness: 0.95, roughness: 0.18 }),
      dark: mat({ roughness: 0.65 }),
      plate: mat({ roughness: 0.5 }),
      lamp: mat({ roughness: 0.15, emissive: '#fff0c8', emissiveIntensity: lit ? 5 : 0 }),
      rear: mat({ roughness: 0.3, emissive: '#ff1a10', emissiveIntensity: lit ? 2.6 : 0.1 }),
    }),
    tyre = new THREE.TorusGeometry(WHEEL - 0.045, 0.05, 10, 28).rotateY(Math.PI / 2),
    rim = new THREE.CylinderGeometry(0.115, 0.115, 0.07, 20).rotateZ(Math.PI / 2),
    rubber = new THREE.MeshStandardMaterial({ color: black, roughness: 0.85 }),
    steel = new THREE.MeshStandardMaterial({ color: '#cfc9ba', roughness: 0.4 }),
    wheels = AXLES.map((z) => {
      const w = new THREE.Group();
      w.add(new THREE.Mesh(tyre, rubber), new THREE.Mesh(rim, steel));
      w.position.set(0, WHEEL, z);
      object.add(w);
      return w;
    });
  return { object, wheels };
}

const RIDERS = [
  { top: '#f0e6d2', pants: '#2a3348', shoes: '#4a3022', hair: '#1d1410', skin: '#c08a62', sleeve: 'long', helmet: '#e9e2d0' }, // prettier-ignore
  { top: '#c23a3a', skirt: '#26304a', shoes: '#efe6d6', hair: '#3a2012', long: true, sleeve: 'short', scarf: '#f0c84a', helmet: '#c23a3a' }, // prettier-ignore
  {
    top: '#33404c',
    pants: '#4a4238',
    shoes: '#231d1a',
    hair: '#5a3a22',
    beard: true,
    sleeve: 'long',
    helmet: '#2b6f73',
  },
];

/**
 * Vespas, die ab und zu vorbeiknattern, eine davon mit Sozia. Nachts mit Licht, das über den Boden wandert.
 *   path: Strecke als [[x, z], …], every: Pause bis zur nächsten, speed: Meter pro Sekunde, colors: Lackfarben
 */
export function createVespas(
  { path, every = [14, 30], first = [2, 6], speed = 7, colors = ['#8fc7b8', '#d8452e'], beam = 0.35 },
  { place, sound, atmosphere },
) {
  const object = new THREE.Group(),
    night = atmosphere.stars > 0,
    curve = new THREE.CatmullRomCurve3(
      path.map(([x, z]) => V(x, 0, z)),
      false,
      'centripetal',
    ),
    length = curve.getLength(),
    looks = RIDERS,
    limbs = createLimbs(looks),
    fabric = peopleFabric(),
    trip = sometimes(every, first),
    road = (place.road ??= new Set()),
    at = V(),
    to = V(),
    hand = V(),
    pole = V(),
    foot = V();
  object.add(limbs.object);
  const seats = [[0], [2, 1]],
    vespas = colors.slice(0, 2).map((color, i) => {
      const group = new THREE.Group(),
        v = createVespa(color, { lit: night }),
        shade = softShadow(0.5, 1.1);
      group.add(v.object);
      object.add(group, shade);
      const people = seats[i].map((n, k) => {
        const p = createPerson(looks[n], n, limbs, fabric, looks[n].long ? 0.95 : 1),
          helmet = new THREE.Mesh(
            new THREE.SphereGeometry(0.128, 24, 14, 0, Math.PI * 2, 0, 1.75),
            new THREE.MeshPhysicalMaterial({ color: looks[n].helmet, roughness: 0.3, clearcoat: 1 }),
          );
        helmet.position.y = 0.045;
        p.head.add(helmet);
        object.add(p.object);
        return { ...p, k };
      });
      let light;
      if (night) {
        light = createBeam({ length: 11, spread: 0.2, start: 0.07, color: '#ffeec2', strength: beam });
        light.object.position.set(0, 1.05, -0.56);
        light.object.rotation.x = -0.07;
        group.add(light.object, createGlow([[0, 1.06, -0.6]], { color: '#fff0c8', size: 1.6, strength: 0.8 }), createGlow([[0, 0.56, 1.05]], { color: '#ff2a18', size: 0.7, strength: 0.6 })); // prettier-ignore
      }
      return { group, ...v, shade, people, light, s: -1, dir: 1, lean: 0, yaw: 0, roll: 0 };
    });
  const show = (v, on) => {
    v.group.visible = v.shade.visible = on;
    for (const p of v.people) p.object.visible = on;
  };
  function park(v) {
    v.s = -1;
    show(v, false);
    for (const p of v.people) p.park();
  }
  vespas.forEach(park);
  limbs.flush();
  let turn = 0;

  function sit(v, time) {
    for (const p of v.people) {
      const pillion = p.k === 1,
        z = pillion ? 0.6 : 0.3,
        q = p.object;
      q.position.set(0, 0, z).applyMatrix4(v.group.matrix);
      q.quaternion.copy(v.group.quaternion);
      p.trunk.position.set(0, SEAT + 0.12, 0);
      p.trunk.rotation.set(pillion ? -0.12 : -0.06, 0, 0);
      p.head.rotation.set(0.04, pillion ? 0.5 * Math.sin(time * 0.6) : clamp(v.lean * -1.5, -0.4, 0.4), 0);
      p.ready();
      for (const s of [0, 1]) {
        const e = s ? 1 : -1;
        if (pillion) {
          p.leg(s, foot.set(e * 0.27, 0.36, -0.2), pole.set(e * 0.5, 0.6, -1));
          p.arm(s, hand.set(e * 0.1, SEAT + 0.32, -0.46), pole.set(e, -0.5, 0.3));
        } else {
          p.leg(s, foot.set(e * 0.15, 0.36, -0.42), pole.set(e * 0.35, 0.9, -1));
          p.arm(s, hand.set(e * 0.27, 1.09, -0.65), pole.set(e * 0.7, -1, 0.3));
        }
      }
    }
  }

  return {
    object,
    vespas,
    update(dt, time) {
      if (trip.tick(dt)) {
        const v = vespas[turn++ % vespas.length];
        // Fährt gerade ein anderes Gespann auf der Straße (`place.road`), wartet die Vespa
        if (v.s < 0 && ![...road].some((o) => o !== object)) {
          road.add(object);
          v.s = 0;
          v.dir = turn % 4 < 2 ? 1 : -1;
          v.heard = false;
          show(v, true);
        }
        trip.rest();
      }
      for (const v of vespas) {
        if (v.s < 0) continue;
        v.s += (speed * dt) / length;
        if (v.s >= 1) {
          park(v);
          if (vespas.every((o) => o.s < 0)) road.delete(object);
          continue;
        }
        const k = v.dir > 0 ? v.s : 1 - v.s;
        curve.getPointAt(k, at);
        curve.getPointAt(clamp(k + v.dir * 0.012), to);
        const yaw = at.distanceToSquared(to) > 1e-5 ? Math.atan2(at.x - to.x, at.z - to.z) : v.yaw,
          bend = Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw));
        v.lean = damp(v.lean, clamp((bend / Math.max(dt, 1e-3)) * 0.35, -0.42, 0.42), 5, dt);
        v.yaw = yaw;
        at.y = place.ground(at.x, at.z).y;
        v.group.position.copy(at);
        v.group.rotation.set(0, yaw, v.lean, 'YXZ');
        v.group.updateMatrix();
        v.shade.position.set(at.x, at.y + 0.02, at.z);
        v.shade.rotation.y = yaw;
        v.roll -= (speed * dt) / WHEEL;
        for (const w of v.wheels) w.rotation.x = v.roll;
        v.light?.update(dt);
        sit(v, time);
        if (!v.heard && v.s > 0.02) {
          v.heard = true;
          sound?.call('scooter', { at, level: 0.42 });
        }
      }
      limbs.flush();
    },
  };
}
