import * as THREE from 'three';
import { clamp, damp, lerp, rng } from '../core/noise.js';
import { V, span } from './animal.js';
import { createDog } from './dogs.js';

/** Ein Doppelschritt im Schritt in Metern, bei einem Hund mit 56 cm Schulterhöhe. */
const STEP = 0.48;
let count = 0;

/**
 * Ein Hund an der Leine. Er trottet neben und vor seinem Menschen her, schnüffelt ab und zu am Boden und wartet, wenn der stehen bleibt.
 *   coat: Fell aus `DOGS`, size: Größe, side: 1 rechts, -1 links, leash: Farbe der Leine
 * `follow(dt, time, owner, hand, floor)`: `owner` ist { x, z, yaw, speed }, `hand` die Hand mit der Leine in der Welt, `floor(x, z)` die Höhe des Bodens.
 */
export function createLeashDog(shared, { coat = 'gold', size = 1, side = 1, leash = '#a3322c', ahead = 0.95 } = {}) {
  const dog = createDog(shared, coat),
    object = new THREE.Group(),
    r = rng(31 + 7 * count++),
    strap = new THREE.MeshStandardMaterial({ color: leash, roughness: 0.7 }),
    rope = [0, 1, 2].map(() => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 1, 5, 1, true).translate(0, 0.5, 0), strap);
      m.frustumCulled = false;
      object.add(m);
      return m;
    }),
    collar = new THREE.Mesh(new THREE.TorusGeometry(0.083, 0.014, 6, 22).scale(1, 1.2, 1), strap),
    at = V(),
    neck = V(),
    a = V(),
    b = V();
  collar.position.set(0, 0.615, -0.375);
  collar.rotation.x = -0.95;
  dog.object.add(collar);
  dog.object.scale.setScalar(size);
  object.add(dog.object);
  let x = null,
    z = 0,
    y = 0,
    yaw = 0,
    v = 0,
    phase = r(),
    sniff = 0,
    nose = 0,
    wait = 3 + r() * 9,
    drift = 0;
  return {
    object,
    dog: dog.object,
    follow(dt, time, owner, hand, floor) {
      const seed = side * 2.1 + size * 9,
        // Mal zieht er nach vorn, mal bleibt er etwas zurück
        lead = ahead * (0.75 + 0.3 * Math.sin(time * 0.31 + seed)) - 0.55 * nose,
        wide = side * (0.42 + 0.12 * Math.sin(time * 0.47 + seed)),
        fx = -Math.sin(owner.yaw),
        fz = -Math.cos(owner.yaw),
        tx = owner.x + fx * lead - fz * wide,
        tz = owner.z + fz * lead + fx * wide;
      if (x === null || Math.hypot(tx - x, tz - z) > 6) {
        [x, z, yaw] = [tx, tz, owner.yaw];
        y = floor(x, z);
      }
      const dx = tx - x,
        dz = tz - z,
        d = Math.hypot(dx, dz),
        want = d < 0.16 && owner.speed < 0.2 ? 0 : Math.min(3.2, owner.speed + (d - 0.05) * 1.6);
      v = damp(v, Math.max(0, want), 5, dt);
      const s = Math.min(v * dt, d);
      if (d > 1e-3) {
        x += (dx / d) * s;
        z += (dz / d) * s;
      }
      const go = clamp(v / 0.5),
        goal = d > 0.1 && go > 0.3 ? Math.atan2(-dx, -dz) : owner.yaw + drift,
        turn = Math.atan2(Math.sin(goal - yaw), Math.cos(goal - yaw));
      yaw += turn * (1 - Math.exp(-4 * dt));
      phase += s / (STEP * size);
      if ((wait -= dt) < 0) {
        sniff = sniff ? 0 : 1;
        wait = sniff ? 1.5 + r() * 2.5 : 5 + r() * 12;
        drift = (r() - 0.5) * 1.2;
      }
      nose = damp(nose, sniff, 3.5, dt);
      y = damp(y, floor(x, z), 14, dt);
      dog.object.position.set(x, y, z);
      dog.object.rotation.y = yaw;
      dog.pose({ phase, walk: go, sniff: nose, wag: lerp(1, 0.45, nose), look: (1 - nose) * 0.35 * Math.sin(time * 0.8 + seed), time: time + seed }); // prettier-ignore
      // Die Leine hängt durch, straff ist sie nur, wenn er zieht
      dog.object.updateMatrix();
      neck.set(0, 0.7, -0.36).applyMatrix4(dog.object.matrix);
      const far = neck.distanceTo(hand),
        sag = 0.5 * Math.max(0, 1.35 - far);
      a.copy(hand);
      rope.forEach((m, i) => {
        const u = (i + 1) / 3;
        b.lerpVectors(hand, neck, u);
        b.y = Math.max(y + 0.03, b.y - sag * 4 * u * (1 - u));
        span(m, a, b);
        a.copy(b);
      });
      at.copy(dog.object.position);
    },
    at,
  };
}
