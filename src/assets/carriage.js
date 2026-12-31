import * as THREE from 'three';
import { damp } from '../core/noise.js';
import { V, softShadow } from './animal.js';
import { createHorse } from './horse.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { createStrawHat } from './straw-hat.js';
import { Batch } from './street/batch.js';

/** Räder: [Achse z, Halbmesser, halbe Spur]. Gefahren wird nach -z, die Deichsel beginnt vorn am Wagen. */
const AXLES = [
  [-0.72, 0.42, 0.66],
  [0.86, 0.56, 0.7],
];
/** So weit liegt das Pferd vor der Mitte des Wagens. */
const HITCH = 2.55;

function wheelGeometry(b, r, paint) {
  b.add('dark', new THREE.TorusGeometry(r, 0.022, 8, 44).rotateY(Math.PI / 2), 0, 0, 0, '#15120f');
  b.add('paint', new THREE.TorusGeometry(r - 0.035, 0.024, 8, 44).rotateY(Math.PI / 2), 0, 0, 0, paint);
  b.add('paint', new THREE.CylinderGeometry(0.065, 0.065, 0.15, 16).rotateZ(Math.PI / 2), 0, 0, 0, paint);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.add('paint', new THREE.CylinderGeometry(0.014, 0.019, r - 0.07, 6), 0, (Math.cos(a) * r) / 2, (Math.sin(a) * r) / 2, paint, { rx: a }); // prettier-ignore
  }
}

/** Offene Kutsche wie auf der Plaza de España: schwarzer Lack, gelbe Räder, zurückgeklapptes Verdeck. */
function createBuggy({ body = '#16130f', paint = '#e2b01e', seat = '#7c1420' } = {}) {
  const b = new Batch(),
    sheet = (color, ...pts) => {
      // Seitenwand mit geschwungener Oberkante, aus der Seite ausgeschnitten
      const s = new THREE.Shape();
      s.moveTo(...pts[0]);
      for (let i = 1; i < pts.length; i++) s.lineTo(...pts[i]);
      return new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false }).rotateY(-Math.PI / 2);
    },
    curve = new THREE.SplineCurve([[-0.62, 0.62], [-0.3, 0.66], [0.02, 0.72], [0.42, 1.02], [0.92, 1.24]].map((p) => new THREE.Vector2(...p))).getPoints(24); // prettier-ignore
  for (const s of [-1, 1])
    b.add('lack', sheet(body, [-0.62, 0.5], ...curve.map((p) => [p.x, p.y]), [0.98, 0.72], [0.8, 0.5]), s * 0.5 + 0.0175, 0, 0, body); // prettier-ignore
  b.box('lack', 1, 0.05, 1.45, 0, 0.5, 0.1, body);
  b.add('lack', new THREE.BoxGeometry(1.03, 0.6, 0.05), 0, 0.98, 0.94, body, { rx: 0.12 });
  // Polster: Bank und Lehne für die Gäste, hoher Bock für den Kutscher
  b.add('seat', new THREE.CapsuleGeometry(0.09, 0.74, 6, 14).rotateZ(Math.PI / 2).scale(1, 1, 2.5), 0, 0.82, 0.6, seat);
  for (let i = 0; i < 5; i++) b.add('seat', new THREE.CapsuleGeometry(0.1, 0.32, 5, 10).scale(1, 1, 0.55), -0.38 + i * 0.19, 1.1, 0.86, seat, { rx: 0.14 }); // prettier-ignore
  b.box('lack', 0.92, 0.5, 0.34, 0, 0.88, -0.62, body);
  b.add(
    'seat',
    new THREE.CapsuleGeometry(0.075, 0.72, 6, 14).rotateZ(Math.PI / 2).scale(1, 1, 2.3),
    0,
    1.18,
    -0.62,
    seat,
  );
  b.box('lack', 0.86, 0.04, 0.42, 0, 0.74, -1.04, body);
  b.add('lack', new THREE.BoxGeometry(0.86, 0.42, 0.03), 0, 0.9, -1.26, body, { rx: -0.35 });
  // Zurückgeklapptes Verdeck: drei Falten hinter der Lehne
  for (let i = 0; i < 4; i++) b.add('hood', new THREE.CapsuleGeometry(0.055, 0.95, 5, 12).rotateZ(Math.PI / 2), 0, 1.33 - i * 0.075, 1.02 + i * 0.085, '#211c19'); // prettier-ignore
  // Kotflügel, Blattfedern, Achsen, Trittbrett
  for (const [z, R, x] of AXLES) {
    b.add('dark', new THREE.CylinderGeometry(0.026, 0.026, x * 2, 10).rotateZ(Math.PI / 2), 0, R, z, '#1b1714');
    for (const s of [-1, 1]) {
      b.add('lack', new THREE.CylinderGeometry(R + 0.09, R + 0.09, 0.2, 24, 1, true, 1.0, 1.75).rotateZ(Math.PI / 2).rotateX(-0.3), s * x, R, z, body); // prettier-ignore
      b.add('dark', new THREE.TorusGeometry(0.5, 0.017, 6, 20, 1.2).rotateZ(Math.PI / 2 - 0.6).rotateY(Math.PI / 2), s * 0.42, R - 0.4, z, '#1b1714'); // prettier-ignore
    }
  }
  for (const s of [-1, 1]) {
    b.box('dark', 0.2, 0.02, 0.26, s * 0.62, 0.36, 0.12, '#1b1714');
    // Laternen am Bock
    b.box('brass', 0.12, 0.2, 0.12, s * 0.54, 1.12, -0.74, '#d2a24a');
    b.box('lamp', 0.125, 0.12, 0.07, s * 0.54, 1.12, -0.745, '#fff2cf');
    b.add('brass', new THREE.ConeGeometry(0.09, 0.1, 4).rotateY(Math.PI / 4), s * 0.54, 1.27, -0.74, '#d2a24a');
    // Deichselarme links und rechts vom Pferd
    b.add('paint', new THREE.CylinderGeometry(0.022, 0.028, 2.5, 8).rotateX(Math.PI / 2 + 0.1), s * 0.4, 0.98, -2.1, paint); // prettier-ignore
  }
  const M = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o }),
    mats = {
      lack: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }), // prettier-ignore
      paint: M({ roughness: 0.4 }),
      dark: M({ roughness: 0.6 }),
      seat: M({ roughness: 0.55 }),
      hood: M({ roughness: 0.8 }),
      brass: M({ roughness: 0.25, metalness: 0.85 }),
      lamp: M({ roughness: 0.2, emissive: '#ffca78', emissiveIntensity: 0.4 }),
    },
    object = b.build(mats),
    wheels = AXLES.flatMap(([z, r, x]) =>
      [-1, 1].map((s) => {
        const w = new Batch();
        wheelGeometry(w, r, paint);
        const m = w.build(mats);
        m.position.set(s * x, r, z);
        object.add(m);
        return { m, r };
      }),
    );
  return { object, wheels };
}

/** Kutscher zuerst, dahinter zwei Gäste. */
const CREW = [
  { top: '#f4f0e6', pants: '#20242e', shoes: '#1c1612', hair: '#2a1c14', skin: '#b9835c', vest: '#7c1420', hat: '#d9c08a' }, // prettier-ignore
  { top: '#2f6f9c', pants: '#e6dcc6', shoes: '#8a5a32', hair: '#6a4326', sleeve: 'short' },
  { top: '#f2c9a0', skirt: '#d8463a', shoes: '#efe6d6', hair: '#b98a4a', long: true, sleeve: 'short' },
];

/**
 * Pferdekutsche, die eine geschlossene Runde fährt.
 *   path: Punkte [x, z] der Runde, speed: Meter pro Sekunde, start: Stelle auf der Runde 0..1
 */
export function createCarriage({ path, speed = 2.3, start = 0, look, horse }, { shared, place }) {
  const object = new THREE.Group(),
    curve = new THREE.CatmullRomCurve3(
      path.map(([x, z]) => V(x, 0, z)),
      true,
      'centripetal',
    ),
    length = curve.getLength(),
    buggy = createBuggy(look),
    animal = createHorse(shared, horse),
    limbs = createLimbs(CREW),
    fabric = peopleFabric(),
    crew = CREW.map((o, i) => {
      const p = createPerson(o, i, limbs, fabric);
      p.object.children[1].visible = false;
      if (o.hat) p.head.add(createStrawHat(o.hat));
      object.add(p.object);
      return p;
    }),
    reins = [-1, 1].map(() => {
      const l = new THREE.Line(
        new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(27), 3)),
        new THREE.LineBasicMaterial({ color: '#1c1412' }),
      );
      l.frustumCulled = false;
      object.add(l);
      return l;
    }),
    shade = softShadow(2, 3.2),
    at = V(),
    front = V(),
    rear = V(),
    hand = V(),
    pole = V(),
    foot = V(),
    a = V(),
    b = V(),
    SEATS = [
      [0, 1.27, -0.6],
      [-0.23, 0.93, 0.62],
      [0.24, 0.93, 0.62],
    ];
  object.add(buggy.object, animal.object, limbs.object, shade);
  const point = (s, to) => {
    curve.getPointAt(((s % 1) + 1) % 1, to);
    to.y = place.ground(to.x, to.z).y;
    return to;
  };
  let s = start,
    walked = 0,
    turn = 0;

  function update(dt, time) {
    s = (s + (speed * dt) / length) % 1;
    walked += speed * dt;
    // Vorder- und Hinterachse laufen auf der Strecke, das Pferd noch ein Stück davor
    point(s + 0.8 / length, front);
    point(s - 0.8 / length, rear);
    const car = buggy.object,
      yaw = Math.atan2(rear.x - front.x, rear.z - front.z);
    car.position.lerpVectors(rear, front, 0.5);
    car.rotation.set(0, yaw, Math.sin(time * 2.1) * 0.006);
    car.updateMatrix();
    shade.position.copy(car.position).y += 0.02;
    shade.rotation.y = yaw;
    for (const { m, r } of buggy.wheels) m.rotation.x = -walked / r;

    point(s + (HITCH + 0.6) / length, front);
    point(s + (HITCH - 0.6) / length, rear);
    animal.object.position.copy(V(0, 0, -HITCH).applyMatrix4(car.matrix));
    const way = Math.atan2(rear.x - front.x, rear.z - front.z),
      bend = Math.atan2(Math.sin(way - yaw), Math.cos(way - yaw));
    animal.object.rotation.y = yaw + bend * 0.6;
    turn = damp(turn, bend * 0.8 + Math.sin(time * 0.31) * 0.1, 3, dt);
    const phase = walked / 1.9;
    animal.pose({ phase, move: 1, turn, time });

    crew.forEach((p, i) => {
      const [x, y, z] = SEATS[i],
        guest = i > 0;
      p.object.position.set(x, 0, z).applyMatrix4(car.matrix);
      p.object.rotation.set(0, yaw, 0);
      p.trunk.position.set(0, y, Math.sin(time * 4.3 + i) * 0.004);
      p.trunk.rotation.set(guest ? 0.1 : -0.06, 0, Math.sin(time * 2.1 + i) * 0.012);
      const gaze = Math.sin(time * (0.24 + i * 0.07) + i * 2);
      p.head.rotation.set(guest ? -0.12 - 0.1 * gaze : 0.02, guest ? gaze * 0.8 : turn * 0.6, 0);
      p.ready();
      for (const k of [0, 1]) {
        const q = k ? 1 : -1;
        p.leg(k, foot.set(q * 0.12, guest ? 0.56 : 0.8, guest ? -0.52 : -0.46), pole.set(q * 0.2, 0.6, -1));
        if (guest) p.arm(k, hand.set(q * 0.13, y + 0.14, -0.34), pole.set(q, -0.7, 0.4));
        else p.arm(k, hand.set(q * 0.1, y + 0.26 + Math.sin(phase * 12.566) * 0.008, -0.4), pole.set(q, -0.9, 0.3));
      }
    });
    // Zügel von den Händen des Kutschers zum Maul, leicht durchhängend
    animal.object.updateMatrix();
    animal.head.updateMatrix();
    reins.forEach((l, k) => {
      const q = k ? 1 : -1,
        pos = l.geometry.attributes.position;
      a.set(q * 0.1, SEATS[0][1] + 0.26, SEATS[0][2] - 0.42).applyMatrix4(car.matrix);
      b.set(q * 0.08, -0.06, -0.42)
        .applyMatrix4(animal.head.matrix)
        .applyMatrix4(animal.object.matrix);
      for (let i = 0; i < pos.count; i++) {
        const t = i / (pos.count - 1);
        at.lerpVectors(a, b, t).y -= Math.sin(t * Math.PI) * 0.1;
        pos.setXYZ(i, at.x, at.y, at.z);
      }
      pos.needsUpdate = true;
    });
    limbs.flush();
  }
  update(0, 0);
  return { object, update };
}
