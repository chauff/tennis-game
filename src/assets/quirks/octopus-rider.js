import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { createTube } from '../creature/tube.js';
import { createVespa } from '../vespas.js';

const ARM = [[0, 0.085, 0.085], [0.6, 0.068, 0.068], [1.6, 0.046, 0.046], [2.6, 0.026, 0.026], [3.5, 0.013, 0.013], [4, 0.006, 0.006]]; // prettier-ignore

/** Krake mit Motorradbrille und Schal. Der Körper sitzt im Ursprung, Blick nach -z. `arms`: acht Glieder, `pose(points)` legt eines. */
function createOctopus({ color = '#ff6a3c', belly = '#ffd0b0' } = {}) {
  const object = new THREE.Group(),
    skin = new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, clearcoat: 0.5, emissive: color, emissiveIntensity: 0.22 }), // prettier-ignore
    std = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, ...o }),
    head = new THREE.Group(),
    add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
  object.add(head);
  // Mantel: große Kugel, nach hinten oben gezogen, unten schmal, mit kleinen Warzen
  const g = new THREE.SphereGeometry(1, 48, 36),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      up = smoothstep(-0.9, 0.7, y),
      wart = 1 + 0.018 * Math.sin(x * 17) * Math.sin(y * 19 + 1) * Math.sin(z * 18);
    p.setXYZ(i, x * lerp(0.17, 0.27, up) * wart, y * 0.34 * wart + 0.3, z * lerp(0.17, 0.27, up) * wart + 0.14 * up * up); // prettier-ignore
  }
  g.computeVertexNormals();
  add(head, g, skin);
  add(
    head,
    new THREE.SphereGeometry(1, 20, 14).scale(0.12, 0.07, 0.05),
    std(belly, { roughness: 0.6 }),
    0,
    0.06,
    -0.15,
  );
  // Brille: Lederband, zwei Messingringe, Augen dahinter
  add(head, new THREE.TorusGeometry(0.232, 0.026, 8, 40).rotateX(Math.PI / 2).scale(1, 0.9, 1.02), std('#3a2114', { roughness: 0.8 }), 0, 0.28, 0.03).rotation.x = 0.16; // prettier-ignore
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(s * 0.105, 0.265, -0.19);
    e.rotation.set(0, -s * 0.36, 0);
    head.add(e);
    add(e, new THREE.SphereGeometry(0.075, 22, 16).scale(1, 1, 0.6), std('#fff6e4', { emissive: '#fff0d8', emissiveIntensity: 0.25 })); // prettier-ignore
    add(e, new THREE.SphereGeometry(0.036, 16, 12).scale(1.25, 0.72, 0.6), std('#120d18', { roughness: 0.1 }), 0, -0.004, -0.036); // prettier-ignore
    add(e, new THREE.TorusGeometry(0.083, 0.017, 10, 30), std('#e0a83c', { metalness: 0.8, roughness: 0.25 }), 0, 0, -0.012); // prettier-ignore
  }
  const arms = Array.from({ length: 8 }, () => {
    const t = createTube(ARM, { seg: 12, rings: 8, soft: 0.5 }),
      m = add(object, t.geometry, skin);
    m.frustumCulled = false;
    return t;
  });
  // Schal, der hinterherflattert
  const cloth = new THREE.PlaneGeometry(1, 0.13, 26, 2),
    scarf = add(object, cloth, std('#e8262e', { roughness: 0.85, side: THREE.DoubleSide, emissive: '#e8262e', emissiveIntensity: 0.12 })); // prettier-ignore
  scarf.frustumCulled = false;
  add(object, new THREE.TorusGeometry(0.17, 0.045, 10, 30).rotateX(Math.PI / 2), scarf.material, 0, 0.05, 0);
  const flat = cloth.attributes.position.array.slice();
  return {
    object,
    head,
    arms,
    flutter(time) {
      const q = cloth.attributes.position;
      for (let i = 0; i < q.count; i++) {
        const u = flat[i * 3] + 0.5;
        q.setXYZ(i, 0.1 + 0.1 * u * Math.sin(time * 5 - u * 6), 0.06 + flat[i * 3 + 1] * (1 - 0.2 * u) + 0.1 * u * Math.sin(time * 4.2 - u * 5 + 1), 0.15 + u * 0.95); // prettier-ignore
      }
      q.needsUpdate = true;
      cloth.computeVertexNormals();
    },
  };
}

/**
 * Ein Krake knattert auf einer Vespa über den Meeresgrund, aus dem Auspuff steigen Perlen.
 *   path: Punkte [x, z] der geschlossenen Runde, lift: so hoch schwebt der Roller über dem Grund, speed: Meter pro Sekunde
 */
export function createOctopusRider({ path, speed = 3.4, size = 1.5, lift = 0.25, start = 0 }, { place, sound }) {
  const object = new THREE.Group(),
    curve = new THREE.CatmullRomCurve3(
      path.map(([x, z]) => V(x, 0, z)),
      true,
      'centripetal',
    ),
    length = curve.getLength(),
    vespa = createVespa('#36d6c0', { lit: true }),
    krake = createOctopus(),
    points = Array.from({ length: 5 }, () => V()),
    at = V(),
    ahead = V(),
    pipe = V(),
    // Höhe entlang der Runde, geglättet, damit der Roller über Kanten springt statt zu ruckeln
    N = 160,
    raw = Array.from({ length: N }, (_, i) => {
      curve.getPointAt(i / N, at);
      return place.ground(at.x, at.z).y;
    }),
    high = raw.map((_, i) => Math.max(...[-3, -2, -1, 0, 1, 2, 3].map((k) => raw[(i + k + N) % N]))),
    soft = high.map((_, i) => [-4, -3, -2, -1, 0, 1, 2, 3, 4].reduce((s, k) => s + high[(i + k + N) % N], 0) / 9),
    height = (u) => {
      const q = (((u % 1) + 1) % 1) * N,
        i = Math.floor(q);
      return lerp(soft[i % N], soft[(i + 1) % N], q - i);
    };
  object.add(vespa.object, krake.object);
  object.scale.setScalar(size);
  object.rotation.order = 'YXZ';
  krake.object.position.set(0, 0.92, 0.28);
  let u = start,
    puff = 0,
    lean = 0,
    yaw = null,
    honk = 9,
    look = 0;
  return {
    object,
    update(dt, time) {
      u = (u + (speed * dt) / length) % 1;
      curve.getPointAt(u, at);
      curve.getPointAt((u + 0.8 / length) % 1, ahead);
      at.y = height(u) + lift + 0.07 * Math.sin(time * 2.1);
      ahead.y = height(u + 0.8 / length) + lift;
      const way = Math.atan2(at.x - ahead.x, at.z - ahead.z),
        turn = yaw === null ? 0 : Math.atan2(Math.sin(way - yaw), Math.cos(way - yaw));
      yaw = way;
      lean = damp(lean, clamp((turn / Math.max(dt, 1e-3)) * 0.4, -0.4, 0.4), 3, dt);
      object.position.copy(at);
      object.rotation.set(Math.atan2(ahead.y - at.y, 0.8) * 0.8, yaw, lean);
      for (const w of vespa.wheels) w.rotation.x -= (speed * dt) / 0.32;
      krake.flutter(time);
      krake.head.rotation.set(0.05 * Math.sin(time * 3.1), lean * 1.4, 0.07 * Math.sin(time * 2.2) - lean * 0.5);
      if (place.focus) {
        const see = Math.atan2(-(place.focus.x - at.x), -(place.focus.z - at.z)) - yaw;
        look = damp(look, clamp(Math.atan2(Math.sin(see), Math.cos(see)), -0.9, 0.9), 3, dt);
        krake.head.rotation.y = look;
      }
      krake.arms.forEach((arm, i) => {
        const s = i % 2 ? 1 : -1,
          k = i >> 1,
          w = (n, a) => a * Math.sin(time * (1.7 + k * 0.23) - n * 0.9 + i * 1.3);
        points[0].set(s * (0.07 + 0.02 * k), -0.02, -0.08 + k * 0.055);
        if (k === 0) {
          // Lenker, die Spitze ringelt sich um den Griff
          points[1].set(s * 0.25, 0.09, -0.24);
          points[2].set(s * 0.31, 0.15, -0.52);
          points[3].set(s * 0.29, 0.2, -0.7);
          points[4].set(s * 0.21, 0.13, -0.72);
        } else if (k === 1) {
          // Trittbrett
          points[1].set(s * 0.2, -0.13, -0.2);
          points[2].set(s * 0.22, -0.4, -0.3);
          points[3].set(s * 0.17, -0.63, -0.3);
          points[4].set(s * 0.12, -0.645, -0.44);
        } else {
          // Die übrigen wehen hinterher
          const up = k === 2 ? 0.16 : -0.06;
          points[1].set(s * (0.24 + 0.05 * k), up * 0.4 + w(1, 0.03), 0.16);
          points[2].set(s * (0.36 + 0.03 * k) + w(2, 0.05), up + w(2, 0.07), 0.48);
          points[3].set(s * 0.36 + w(3, 0.08), up * 1.5 + w(3, 0.11), 0.82);
          points[4].set(s * 0.32 + w(4, 0.11), up * 1.9 + w(4, 0.15), 1.12);
        }
        arm.pose(points);
      });
      if ((puff -= dt) < 0) {
        puff = 0.16;
        object.updateMatrix();
        pipe.set(0.15, 0.25, 1).applyMatrix4(object.matrix);
        place.pearls?.burst(pipe, { count: 2, size: 0.07, spread: 0.25, rise: 1.3, life: 1.6 });
      }
      if ((honk -= dt) < 0) {
        honk = 22 + Math.random() * 20;
        sound?.call('scooter', { at, level: 0.2, far: 0.75 });
      }
    },
  };
}
