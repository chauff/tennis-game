import * as THREE from 'three';
import { damp, smoothstep } from '../../core/noise.js';
import { createGlow } from '../glow.js';
import { afloat, sometimes } from '../helpers.js';

/** Badeente, 1 m hoch, Blick nach -z, schwimmt bei y = 0. */
export function createDuck({ color = '#ffc60a', beak = '#f0641a', lit = 0 } = {}) {
  const g = new THREE.Group(),
    vinyl = (c) =>
      new THREE.MeshPhysicalMaterial({
        color: c,
        roughness: 0.34,
        clearcoat: 0.7,
        clearcoatRoughness: 0.22,
        emissive: c,
        emissiveIntensity: 0.05 + lit * 0.22,
      }),
    yellow = vinyl(color),
    orange = vinyl(beak),
    add = (geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };
  // Rumpf: eine Kugel, hinten zum Bürzel hochgezogen, vorn mit runder Brust
  const body = new THREE.SphereGeometry(1, 56, 40),
    p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      tail = smoothstep(0.35, 1, z),
      chest = smoothstep(0.2, 1, -z);
    p.setXYZ(
      i,
      x * 0.39 * (1 - 0.55 * tail),
      (y < 0 ? y * 0.2 : y * 0.31 * (1 - 0.25 * tail)) + 0.27 * tail ** 1.5 + 0.03 * chest,
      z * 0.47 + 0.05 * tail,
    );
  }
  body.computeVertexNormals();
  add(body, yellow, 0, 0.1, 0.06);
  // Angelegte Flügel
  for (const s of [-1, 1]) {
    const w = new THREE.SphereGeometry(1, 28, 20),
      q = w.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const z = q.getZ(i),
        back = smoothstep(-0.2, 1, z);
      q.setXYZ(i, q.getX(i) * 0.07, q.getY(i) * 0.13 * (1 - 0.6 * back) + 0.075 * back ** 1.4, z * 0.235);
    }
    w.computeVertexNormals();
    add(w, yellow, s * 0.335, 0.17, 0.12).rotation.set(0, s * 0.12, -s * 0.2);
  }
  const head = new THREE.Group();
  head.position.set(0, 0.375, -0.165);
  g.add(head);
  const put = (...a) => {
    const m = add(...a);
    head.add(m);
    return m;
  };
  put(new THREE.SphereGeometry(0.272, 44, 32).scale(1, 0.98, 0.98), yellow, 0, 0.2, 0);
  // Schnabel: Ober- und Unterseite, vorn breit und leicht hochgezogen
  for (const [h, y, tilt] of [
    [0.045, 0.165, 0.1],
    [0.03, 0.125, -0.12],
  ]) {
    const b = new THREE.SphereGeometry(1, 28, 16),
      q = b.attributes.position;
    for (let i = 0; i < q.count; i++)
      q.setXYZ(i, q.getX(i) * 0.125, q.getY(i) * h + 0.03 * smoothstep(0.2, 1, -q.getZ(i)), q.getZ(i) * 0.15);
    b.computeVertexNormals();
    put(b, orange, 0, y, -0.265).rotation.x = tilt;
  }
  const black = new THREE.MeshPhysicalMaterial({ color: '#0a0908', roughness: 0.12, clearcoat: 1 }),
    white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (const s of [-1, 1]) {
    put(new THREE.SphereGeometry(0.042, 20, 14).scale(0.75, 1.15, 0.45), black, s * 0.125, 0.27, -0.226).rotation.y = s * 0.5; // prettier-ignore
    put(new THREE.SphereGeometry(0.011, 10, 8), white, s * 0.115 + 0.012, 0.288, -0.245);
  }
  return { object: g, head };
}

/**
 * Eine haushohe Badeente treibt auf dem See. Nach Punkten dreht sie sich zum Platz und quietscht.
 *   at: [x, z], size: Höhe in Metern, drift: Größe der Runde, face: Blickrichtung
 */
export function createGiantDuck({ at: [x, z], size = 9, drift = 10, face = 2.6 }, { place, sound, atmosphere }) {
  const lit = atmosphere.stars > 0 ? 1 : 0,
    { object, head } = createDuck({ lit }),
    squeak = sometimes([70, 140], [20, 40]);
  object.scale.setScalar(size);
  if (lit) object.add(createGlow([[0, 0.35, 0]], { color: '#ffd24a', size: size * 2.6, strength: 0.16 }));
  let nod = 0,
    joy = 0;
  const cheer = place.cheer,
    call = () => {
      joy = 1.6;
      sound?.call('squeak', { at: object.position, level: 0.55, far: 0.25 });
    };
  place.cheer = () => {
    cheer?.();
    call();
  };
  return {
    object,
    update(dt, time) {
      if (squeak.tick(dt)) {
        call();
        squeak.rest();
      }
      joy = Math.max(0, joy - dt);
      nod = damp(nod, joy > 0 ? Math.sin(joy * 12) * 0.12 : 0, 8, dt);
      object.position.set(x + Math.sin(time * 0.028) * drift, place.waterY - size * 0.035, z + Math.cos(time * 0.021) * drift * 0.4); // prettier-ignore
      afloat(object, time, { calm: 5, wind: atmosphere.wind + 0.6, yaw: face + 0.4 * Math.sin(time * 0.045) });
      head.rotation.set(nod, 0.12 * Math.sin(time * 0.3), 0);
    },
  };
}
