import * as THREE from 'three';
import { clamp, damp, lerp } from '../core/noise.js';
import { V, loft } from './animal.js';
import { earGeometry, sculpt } from './creature/sculpt.js';
import { createTube } from './creature/tube.js';
import { between, sometimes } from './helpers.js';

/** Eine Maus, Blickrichtung ist -z, 9 cm lang ohne Schwanz. `pose({ run, up, time })`: run 0..1 flitzt, up 1 = sitzt auf den Hinterbeinen und schnuppert. */
export function createMouse({ fur = '#8a7a6a', pale = '#d8ccbc' } = {}) {
  const object = new THREE.Group(),
    body = new THREE.Group(),
    coat = new THREE.MeshStandardMaterial({ color: fur, roughness: 0.95 }),
    light = new THREE.MeshStandardMaterial({ color: pale, roughness: 0.95 }),
    pink = new THREE.MeshStandardMaterial({ color: '#d59a94', roughness: 0.6, side: THREE.DoubleSide }),
    dark = new THREE.MeshStandardMaterial({ color: '#0c0909', roughness: 0.12 }),
    add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
  object.add(body);
  add(
    body,
    sculpt(
      loft(
        [
          [0.05, 0.02, 0, 0],
          [0.044, 0.021, 0.013, 0.014],
          [0.024, 0.024, 0.02, 0.021],
          [0, 0.024, 0.0185, 0.0195],
          [-0.022, 0.024, 0.014, 0.0145],
          [-0.038, 0.026, 0.0115, 0.012],
          [-0.052, 0.0235, 0.007, 0.0075],
          [-0.061, 0.0215, 0.0028, 0.003],
          [-0.063, 0.0213, 0, 0],
        ],
        18,
      ),
      [[[0.007, 0.03, -0.041], [0.004, 0.004, 0.006], 0.0015]],
    ),
    coat,
  );
  add(body, new THREE.SphereGeometry(1, 14, 10).scale(0.0155, 0.012, 0.034), light, 0, 0.0145, 0.006);
  add(body, new THREE.SphereGeometry(0.0026, 10, 8), pink, 0, 0.0215, -0.0632);
  for (const s of [-1, 1]) {
    add(body, new THREE.SphereGeometry(0.0029, 12, 10), dark, s * 0.0088, 0.0292, -0.0445);
    add(body, earGeometry(0.019, 0.017, { cup: 0.35, point: 0 }), pink, s * 0.0085, 0.033, -0.03).rotation.set(-0.25, -s * 0.5, -s * 0.55); // prettier-ignore
    add(body, earGeometry(0.0195, 0.018, { cup: 0.35, point: 0 }), coat, s * 0.0088, 0.0329, -0.0292).rotation.set(-0.25, -s * 0.5, -s * 0.55); // prettier-ignore
  }
  const paws = [
      [-1, -0.026, 0],
      [1, -0.026, 0.5],
      [-1, 0.024, 0.5],
      [1, 0.024, 0],
    ].map(([s, z, shift]) => ({ s, z, shift, m: add(object, new THREE.SphereGeometry(1, 10, 8).scale(0.0042, 0.003, 0.0085), pink, s * 0.013, 0.003, z) })), // prettier-ignore
    N = 7,
    rope = Array.from({ length: N + 1 }, () => V()),
    tail = createTube([[0, 0.0032, 0.0032], [4, 0.0022, 0.0022], [N, 0.0009, 0.0009]], { seg: 7, rings: 3, soft: 0.5 }); // prettier-ignore
  add(object, tail.geometry, pink).frustumCulled = false;
  function pose({ run = 0, up = 0, time = 0 }) {
    const w = time * 46;
    body.position.set(0, 0.003 * run * Math.abs(Math.sin(w)) + 0.004 * up, 0.012 * up);
    body.rotation.x = 0.06 * run * Math.sin(w) + 0.85 * up + 0.05 * up * Math.sin(time * 19);
    for (const p of paws) {
      const front = p.z < 0,
        a = w + p.shift * Math.PI * 2;
      p.m.position.set(
        p.s * lerp(0.013, front ? 0.006 : 0.013, up),
        0.003 + 0.007 * run * Math.max(0, Math.sin(a)) + (front ? 0.043 * up : 0),
        p.z + 0.016 * run * Math.cos(a) + (front ? 0.011 * up : 0),
      );
    }
    rope.forEach((q, i) => {
      const u = i / N;
      q.set(
        0.016 * u * Math.sin(time * (run > 0.3 ? 14 : 2) - u * 4) * (0.4 + u),
        lerp(0.019, 0.004, Math.min(1, u * 2)) + 0.012 * run * u,
        0.046 + 0.085 * u,
      );
    });
    tail.pose(rope);
  }
  pose({});
  return { object, pose };
}

/**
 * Eine Maus, die ab und zu an der Hauswand entlang flitzt, stehen bleibt, sich aufrichtet, schnuppert und weiterhuscht.
 *   routes: Wege [[x, z], …], die Enden liegen verborgen hinter etwas oder außerhalb des Bilds, every: Pause dazwischen in Sekunden
 */
export function createMouseRun({ routes, every = [16, 34], first = [6, 12], speed = 1.9, size = 2.3, fur }, { place }) {
  const mouse = createMouse({ fur }),
    { object } = mouse,
    timer = sometimes(every, first),
    p = V(),
    n = V();
  object.scale.setScalar(size);
  object.visible = false;
  let curve = null,
    len = 0,
    gone = 0,
    v = 0,
    up = 0,
    dash = 0,
    wait = 0,
    y = 0;
  return {
    object,
    update(dt, time) {
      if (!curve) {
        if (!timer.tick(dt)) return;
        const pts = routes[(Math.random() * routes.length) | 0].map(([x, z]) => V(x, 0, z));
        if (Math.random() < 0.5) pts.reverse();
        curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        len = curve.getLength();
        gone = 0;
        dash = between([0.8, 1.6]);
        curve.getPointAt(0.02, p);
        y = place.ground(p.x, p.z).y;
        object.visible = true;
      }
      if (dash > 0) {
        if ((dash -= dt) <= 0) wait = between([0.5, 2.6]);
      } else if ((wait -= dt) <= 0) dash = between([0.5, 1.5]);
      const go = dash > 0;
      v = damp(v, go ? speed : 0, 16, dt);
      up = damp(up, !go && wait > 0.25 && v < 0.2 ? 1 : 0, 9, dt);
      gone += v * dt;
      if (gone >= len) {
        curve = null;
        object.visible = false;
        timer.rest();
        return;
      }
      curve.getPointAt(gone / len, p);
      curve.getPointAt(Math.min(1, gone / len + 0.01), n);
      if (n.distanceToSquared(p) > 1e-7) object.rotation.y = Math.atan2(p.x - n.x, p.z - n.z);
      const g = place.ground(p.x, p.z);
      if (g.kind !== 'wall') y = damp(y, g.y, 22, dt);
      object.position.set(p.x, y, p.z);
      mouse.pose({ run: clamp(v / speed), up, time });
    },
  };
}
