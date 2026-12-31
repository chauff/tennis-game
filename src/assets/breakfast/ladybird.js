import * as THREE from 'three';
import { damp } from '../../core/noise.js';
import { V } from '../animal.js';
import { attach } from '../helpers.js';

/** Ein Marienkäfer krabbelt neben dem Feld auf und ab, `at`: Weg [[x, z], …]. An den Enden dreht er um, zwischendurch putzt er sich. */
export function createLadybird({ at, speed = 0.55, size = 0.62 }, { place }) {
  const object = new THREE.Group(),
    body = new THREE.Group(),
    red = new THREE.MeshStandardMaterial({ color: '#c81d14', roughness: 0.16 }),
    black = new THREE.MeshStandardMaterial({ color: '#0d0c0e', roughness: 0.24 }),
    white = new THREE.MeshStandardMaterial({ color: '#efe9dc', roughness: 0.5 }),
    dome = (y, x, z) => Math.sqrt(Math.max(0, 1 - (x / 0.46) ** 2 - (z / 0.52) ** 2)) * 0.42 + y;
  object.add(body);
  attach(body, new THREE.SphereGeometry(1, 34, 18, 0, 6.2832, 0, 1.62).scale(0.46, 0.42, 0.52), red, 0, 0.13, 0.05);
  attach(body, new THREE.SphereGeometry(1, 20, 12).scale(0.42, 0.1, 0.5), black, 0, 0.13, 0.05);
  attach(body, new THREE.SphereGeometry(1, 24, 14).scale(0.29, 0.22, 0.2), black, 0, 0.2, -0.43);
  attach(body, new THREE.SphereGeometry(1, 16, 12).scale(0.15, 0.13, 0.12), black, 0, 0.17, -0.6);
  for (const s of [-1, 1]) attach(body, new THREE.SphereGeometry(1, 12, 8).scale(0.07, 0.07, 0.07), white, s * 0.18, 0.28, -0.5); // prettier-ignore
  const seam = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => V(0, dome(0.134, 0, -0.44 + i * 0.086), -0.39 + i * 0.086))), 30, 0.012, 5); // prettier-ignore
  attach(body, seam, black);
  for (const [x, z, r] of [
    [0, -0.3, 0.09],
    [0.21, -0.14, 0.085],
    [0.27, 0.16, 0.095],
    [0.13, 0.36, 0.07],
  ])
    // prettier-ignore
    for (const s of x ? [-1, 1] : [1]) {
      const g = new THREE.SphereGeometry(r, 14, 8),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + s * x, dome(0.137, p.getX(i) + s * x, p.getZ(i) + z), p.getZ(i) + z + 0.05); // prettier-ignore
      g.computeVertexNormals();
      attach(body, g, black).castShadow = false;
    }
  const legs = [-1, 1].flatMap((s) =>
      [-0.24, 0.05, 0.3].map((z, i) => {
        const g = new THREE.Group();
        g.position.set(s * 0.3, 0.13, z);
        attach(g, new THREE.CapsuleGeometry(0.022, 0.2, 3, 6).rotateZ(1.25 * s).translate(s * 0.12, 0.01, 0), black);
        attach(g, new THREE.CapsuleGeometry(0.018, 0.1, 3, 6).rotateZ(0.3 * s).translate(s * 0.25, -0.07, 0), black);
        object.add(g);
        return { g, s, i };
      }),
    ),
    feelers = [-1, 1].map((s) => {
      const g = new THREE.Group();
      g.position.set(s * 0.06, 0.24, -0.68);
      attach(g, new THREE.CapsuleGeometry(0.012, 0.16, 3, 6).rotateX(-1).rotateY(-s * 0.7).translate(s * 0.05, 0.05, -0.06), black); // prettier-ignore
      body.add(g);
      return g;
    });
  object.scale.setScalar(size);
  const path = new THREE.CatmullRomCurve3(at.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), // prettier-ignore
    len = path.getLength(),
    p = V(),
    n = V();
  let gone = 0,
    way = 1,
    walk = 0,
    v = 0,
    yaw = null,
    rest = 6;
  return {
    object,
    update(dt, time) {
      if ((rest -= dt) < -2.4) rest = 4 + Math.random() * 8;
      v = damp(v, rest > 0 ? speed : 0, 6, dt);
      gone += v * way * dt;
      if (gone > len || gone < 0) way *= -1;
      gone = Math.max(0, Math.min(len, gone));
      path.getPointAt(gone / len, p);
      path.getPointAt(Math.max(0, Math.min(1, (gone + way * 0.2) / len)), n);
      p.y = damp(object.position.y, place.ground(p.x, p.z).y, 12, dt);
      const to = n.distanceTo(V(p.x, 0, p.z)) > 0.05 ? Math.atan2(p.x - n.x, p.z - n.z) : (yaw ?? 0);
      yaw ??= to;
      yaw += Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)) * Math.min(1, dt * 3);
      object.position.copy(p);
      object.rotation.y = yaw + 0.05 * Math.sin(time * 3);
      walk += v * dt * 26;
      for (const { g, s, i } of legs) {
        const w = walk + (i % 2 ? 0 : Math.PI) + (s > 0 ? Math.PI : 0);
        g.rotation.set(0, (1 - i) * s * 0.4 + 0.38 * Math.sin(w) * s, Math.max(0, Math.cos(w)) * 0.35 * s * Math.min(1, v * 4)); // prettier-ignore
      }
      body.position.y = 0.012 * Math.sin(walk * 2);
      feelers.forEach((f, i) => (f.rotation.y = 0.35 * Math.sin(time * (5 + i) + i * 2)));
    },
  };
}
