import * as THREE from 'three';
import { clamp, damp } from '../../core/noise.js';
import { V, softShadow } from '../animal.js';
import { sometimes } from '../helpers.js';
import { createHorse } from '../horse.js';
import { createLimbs, createPerson, peopleFabric, standing } from '../people.js';
import { Batch } from '../street/batch.js';
import { createHelmet } from '../roman.js';
import { signTexture } from '../street/sign.js';

const WHEEL = 0.5,
  FLOOR = 0.62,
  /** So weit läuft das Pferd vor der Achse. */
  HITCH = 2.35;
/** Wagenlenker als Legionär, dahinter ein Tourist mit Rucksack. */
const CREW = [
  { top: '#8f1d1a', skirt: '#8f1d1a', shoes: '#4a2c18', hair: '#2a1c14', skin: '#c08a62', sleeve: 'short' },
  { top: '#f2e6c8', shorts: '#4a6a8c', shoes: '#efeade', hair: '#c79a5a', sleeve: 'short', pack: '#d9622e', straw: { color: '#e6cf98', band: '#26364e' } }, // prettier-ignore
];

/** Römischer Streitwagen mit Taxischild am Mast, gefahren wird nach -z. */
function createChariot(lit) {
  const b = new Batch(),
    red = '#a3221c',
    gold = '#d9a544';
  b.box('wood', 1.1, 0.06, 1, 0, FLOOR - 0.03, 0.02, '#6b4427');
  // Brüstung: ein gebogenes Blech, vorn hoch, an den Seiten nach hinten abfallend
  const wall = new THREE.CylinderGeometry(1, 1, 1, 48, 10, true, Math.PI * 0.42, Math.PI * 1.16),
    shape = (geo, grow, low, high) => {
      const q = geo.attributes.position;
      for (let i = 0; i < q.count; i++) {
        const x = q.getX(i),
          z = q.getZ(i),
          front = clamp((-z + 0.35) / 1.35),
          top = 0.42 + 0.46 * front ** 0.8 + 0.05 * Math.abs(x) * front,
          v = q.getY(i) + 0.5;
        q.setXYZ(i, x * (0.55 + grow), FLOOR + (low + (high - low) * v) * top, z * (0.5 + grow) + 0.02);
      }
      geo.computeVertexNormals();
      return geo;
    };
  b.add('paint', shape(wall, 0, 0, 1), 0, 0, 0, red);
  const band = () => new THREE.CylinderGeometry(1, 1, 1, 48, 1, true, Math.PI * 0.42, Math.PI * 1.16);
  b.add('gold', shape(band(), 0.014, 0.93, 1.03), 0, 0, 0, gold);
  b.add('gold', shape(band(), 0.012, 0, 0.1), 0, 0, 0, gold);
  // Sonne auf der Front
  b.add('gold', new THREE.CylinderGeometry(0.11, 0.11, 0.03, 24).rotateX(Math.PI / 2), 0, FLOOR + 0.45, -0.49, gold);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    b.add('gold', new THREE.ConeGeometry(0.024, 0.13, 4), Math.sin(a) * 0.185, FLOOR + 0.45 + Math.cos(a) * 0.185, -0.49, gold, { rz: -a }); // prettier-ignore
  }
  b.add('wood', new THREE.CylinderGeometry(0.035, 0.035, 1.5, 10).rotateZ(Math.PI / 2), 0, WHEEL, 0.08, '#3a2416');
  // Deichselarme links und rechts vom Pferd
  for (const s of [-1, 1]) {
    b.add('wood', new THREE.CylinderGeometry(0.024, 0.034, 2.5, 8).rotateX(Math.PI / 2 + 0.16), s * 0.4, 0.86, -1.6, '#7a4e2c'); // prettier-ignore
    b.add('gold', new THREE.SphereGeometry(0.045, 12, 8), s * 0.4, 1.065, -2.84, gold);
  }
  // Mast mit Taxischild
  b.add('gold', new THREE.CylinderGeometry(0.018, 0.018, 1.75, 8), 0, FLOOR + 1.35, 0.44, gold);
  b.box('sign', 0.62, 0.2, 0.16, 0, FLOOR + 2.3, 0.44, '#ffffff');
  b.box('gold', 0.66, 0.03, 0.2, 0, FLOOR + 2.19, 0.44, gold);
  const M = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o }),
    map = signTexture('TAXI', { back: '#ffcf1f', ink: '#17130f', width: 256, height: 84 }),
    mats = {
      wood: M({ roughness: 0.75 }),
      paint: M({ roughness: 0.42, side: THREE.DoubleSide }),
      gold: M({ metalness: 0.85, roughness: 0.32, side: THREE.DoubleSide }),
      sign: new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.25 + lit * 0.9 }), // prettier-ignore
    };
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const object = b.build(mats),
    sign = object.children.find((m) => m.material === mats.sign),
    uv = sign.geometry.attributes.uv,
    pos = sign.geometry.attributes.position;
  // Die Schrift füllt Vorder- und Rückseite
  for (let i = 0; i < uv.count; i++) {
    const back = sign.geometry.attributes.normal.getZ(i) < -0.5,
      u = pos.getX(i) / 0.62 + 0.5;
    uv.setXY(i, back ? 1 - u : u, (pos.getY(i) - FLOOR - 2.2) / 0.2);
  }
  const wheels = [-1, 1].map((s) => {
    const w = new Batch();
    w.add('wood', new THREE.TorusGeometry(WHEEL - 0.03, 0.035, 10, 44).rotateY(Math.PI / 2), 0, 0, 0, '#5a3820');
    w.add('gold', new THREE.CylinderGeometry(0.08, 0.06, 0.18, 16).rotateZ(Math.PI / 2), 0, 0, 0, gold);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283;
      w.add('paint', new THREE.CylinderGeometry(0.018, 0.026, WHEEL - 0.08, 8), 0, (Math.cos(a) * WHEEL) / 2, (Math.sin(a) * WHEEL) / 2, red, { rx: a }); // prettier-ignore
    }
    const m = w.build(mats);
    m.position.set(s * 0.72, WHEEL, 0.08);
    object.add(m);
    return m;
  });
  return { object, wheels };
}

/**
 * Ein Streitwagen fährt als Taxi: Der Legionär hält die Zügel, der Fahrgast hält sich fest.
 *   path: Strecke als [[x, z], …], beide Enden außerhalb des Bilds, speed: Meter pro Sekunde, every, first: Pausen
 * Auf derselben Straße warten andere Fahrzeuge, solange er unterwegs ist (`place.road`).
 */
export function createChariotTaxi(
  { path, speed = 5, every = [22, 40], first = [3, 6] },
  { shared, place, sound, atmosphere },
) {
  const object = new THREE.Group(),
    curve = new THREE.CatmullRomCurve3(
      path.map(([x, z]) => V(x, 0, z)),
      false,
      'centripetal',
    ),
    length = curve.getLength(),
    cart = createChariot(atmosphere.stars > 0 ? 1 : 0),
    horse = createHorse(shared, {}),
    limbs = createLimbs(CREW),
    fabric = peopleFabric(),
    crew = CREW.map((o, i) => {
      const p = createPerson(o, i, limbs, fabric);
      p.object.children[1].visible = false;
      object.add(p.object);
      return p;
    }),
    // Umhang des Legionärs
    cape = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.95, 8, 14).translate(0, -0.475, 0),
      new THREE.MeshStandardMaterial({ color: '#b3201b', roughness: 0.85, side: THREE.DoubleSide }),
    ),
    flat = cape.geometry.attributes.position.array.slice(),
    reins = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3)),
      new THREE.LineBasicMaterial({ color: '#2a1a10' }),
    ),
    shade = softShadow(1.8, 2.2),
    trip = sometimes(every, first),
    road = (place.road ??= new Set()),
    front = V(),
    rear = V(),
    hand = V(),
    pole = V(),
    foot = V(),
    hip = standing(crew[0].body);
  crew[0].head.add(createHelmet());
  crew[0].trunk.add(cape);
  cape.position.set(0, crew[0].body.shoulder.y + 0.05, 0.115);
  cape.castShadow = true;
  reins.frustumCulled = false;
  object.add(cart.object, horse.object, limbs.object, reins, shade);
  let s = -1,
    dir = 1,
    walked = 0,
    turn = 0,
    knock = 0;
  const point = (d, to) => {
    curve.getPointAt(clamp((dir > 0 ? d : length - d) / length), to);
    to.y = place.ground(to.x, to.z).y;
    return to;
  };
  function park() {
    s = -1;
    object.visible = false;
    road.delete(object);
    trip.rest();
  }
  const start = (k = 0) => {
    s = 1.2 + k * (length - 6);
    road.add(object);
    object.visible = true;
  };
  park();
  return {
    object,
    start,
    update(dt, time) {
      if (s < 0) {
        if (!trip.tick(dt)) return;
        if (road.size) return trip.rest();
        start();
      }
      s += speed * dt;
      walked += speed * dt;
      if (s > length - HITCH - 1.2) {
        dir = -dir;
        return park();
      }
      if ((knock -= dt) < 0) {
        knock = 6.5;
        sound?.call('carriage', { at: cart.object.position, level: 0.5 });
      }
      point(s + 0.7, front);
      point(s - 0.7, rear);
      const car = cart.object,
        yaw = Math.atan2(rear.x - front.x, rear.z - front.z),
        jolt = Math.sin(walked * 5.1) * Math.sin(walked * 2.3);
      car.position.lerpVectors(rear, front, 0.5);
      car.position.y += 0.012 * Math.abs(jolt);
      car.rotation.set(0.014 * jolt, yaw, 0.012 * Math.sin(walked * 3.7), 'YXZ');
      car.updateMatrix();
      shade.position.copy(car.position).y += 0.02;
      shade.rotation.y = yaw;
      for (const w of cart.wheels) w.rotation.x = -walked / WHEEL;
      point(s + HITCH + 0.6, front);
      point(s + HITCH - 0.6, rear);
      const way = Math.atan2(rear.x - front.x, rear.z - front.z),
        bend = Math.atan2(Math.sin(way - yaw), Math.cos(way - yaw));
      horse.object.position.set(0, 0, -HITCH).applyMatrix4(car.matrix);
      horse.object.position.y = (front.y + rear.y) / 2;
      horse.object.rotation.y = yaw + bend * 0.6;
      turn = damp(turn, bend * 0.8, 3, dt);
      horse.pose({ phase: walked / 2.7, move: 1, turn, time });
      crew.forEach((p, i) => {
        const guest = i === 1;
        p.object.position.set(guest ? 0.24 : -0.2, FLOOR, guest ? 0.3 : 0.08).applyMatrix4(car.matrix);
        p.object.quaternion.copy(car.quaternion);
        p.trunk.position.set(0, hip - 0.03 - 0.02 * Math.abs(jolt), 0.05);
        p.trunk.rotation.set(guest ? -0.16 : -0.1, 0, 0.03 * Math.sin(walked * 1.9 + i));
        p.head.rotation.set(guest ? -0.05 : 0.04, guest ? 0.5 * Math.sin(time * 0.7) : turn, 0);
        p.ready();
        for (const k of [0, 1]) {
          const q = k ? 1 : -1;
          p.leg(k, foot.set(q * 0.13, 0.088, q * 0.09), pole.set(q * 0.25, 0, -1));
          // Der Lenker hält die Zügel, der Fahrgast mit der einen Hand den Rand und mit der anderen den Hut
          if (!guest) p.arm(k, hand.set(q * 0.12, 1.12 + 0.02 * jolt, -0.44), pole.set(q, -0.8, 0.4));
          else if (k) p.arm(k, hand.set(0.13, 1.72, -0.02), pole.set(1, 0.1, 0.1));
          else p.arm(k, hand.set(-0.16, 0.92, -0.42), pole.set(-1, -0.4, 0.4));
        }
      });
      // Der Umhang weht nach hinten
      const c = cape.geometry.attributes.position;
      for (let i = 0; i < c.count; i++) {
        const x = flat[i * 3],
          d = -flat[i * 3 + 1];
        c.setXYZ(i, x * (1 + 0.35 * d), -d * 0.78, d * 0.52 + 0.07 * d * Math.sin(time * 9 - d * 5 + x * 4));
      }
      c.needsUpdate = true;
      cape.geometry.computeVertexNormals();
      horse.object.updateMatrix();
      horse.head.updateMatrix();
      const l = reins.geometry.attributes.position;
      [-1, 1].forEach((q, k) => {
        front.set(-0.2 + q * 0.12, FLOOR + 1.12, -0.4).applyMatrix4(car.matrix);
        rear
          .set(q * 0.08, -0.06, -0.42)
          .applyMatrix4(horse.head.matrix)
          .applyMatrix4(horse.object.matrix);
        l.setXYZ(k * 2, front.x, front.y, front.z);
        l.setXYZ(k * 2 + 1, rear.x, rear.y, rear.z);
      });
      l.needsUpdate = true;
      limbs.flush();
    },
  };
}
