import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { sometimes } from '../helpers.js';
import { createSeal } from '../seal.js';

const G = 9.8,
  R = 0.21;

/** Wasserball mit bunten Bahnen. */
export function createBeachBall(
  radius = R,
  colors = ['#e23b2e', '#f6f2e8', '#f2b81f', '#f6f2e8', '#1f7fc4', '#f6f2e8'],
) {
  const g = new THREE.SphereGeometry(radius, 48, 24).toNonIndexed(),
    p = g.attributes.position,
    c = new Float32Array(p.count * 3),
    k = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3,
      z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3,
      y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3,
      n = Math.floor(((Math.atan2(z, x) / 6.2832 + 1) % 1) * colors.length);
    k.set(Math.abs(y) > radius * 0.965 ? '#f6f2e8' : colors[n]);
    for (let j = 0; j < 3; j++) k.toArray(c, (i + j) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.6 }));
  m.castShadow = true;
  return m;
}

/**
 * Eine Robbe balanciert einen Wasserball auf der Nase, wirft ihn ab und zu hoch und fängt ihn wieder. Nach Punkten im Match gleich noch einmal.
 *   at: [x, z], face: Blickrichtung, size: Größe
 */
export function createBallArtist({ at: [x, z], face = 0, size = 1.7, every = [5, 11] }, { shared, place, sound }) {
  const object = new THREE.Group(),
    seal = createSeal(shared, 'hell'),
    ball = createBeachBall(),
    toss = sometimes(every, [3, 5]),
    nose = V(),
    spin = new THREE.Quaternion(),
    axis = V(),
    was = V();
  seal.object.position.set(x, place.ground(x, z).y - 0.1, z);
  seal.object.rotation.y = face;
  seal.object.scale.setScalar(size);
  object.add(seal.object, ball);
  let up = 0,
    speed = 0,
    head = 0.95,
    clap = 0;
  const throwIt = () => {
      if (up > 0 || speed > 0) return;
      speed = 4.4 + Math.random() * 1.6;
      sound?.call('beachball', { at: ball.position, level: 0.35 });
    },
    cheer = place.cheer;
  place.cheer = () => {
    cheer?.();
    throwIt();
  };
  return {
    object,
    update(dt, time) {
      if (toss.tick(dt)) {
        throwIt();
        toss.rest();
      }
      if (speed || up > 0) {
        speed -= G * dt;
        up += speed * dt;
        if (up <= 0) {
          up = speed = 0;
          head = 0.86;
          sound?.call('beachball', { at: ball.position, level: 0.2 });
        }
      }
      // Beim Fangen federt der Kopf, beim Balancieren folgt er den kleinen Schwankungen des Balls
      head = damp(head, up > 0 ? 1 : 0.95, 6, dt);
      clap = damp(clap, up > 0.5 ? 1 : 0, 8, dt);
      const wx = Math.sin(time * 2.3) * 0.5 + Math.sin(time * 3.7 + 1) * 0.3,
        wz = Math.sin(time * 1.9 + 2) * 0.5 + Math.sin(time * 3.1) * 0.3;
      seal.pose({
        head: head + 0.015 * wz,
        tail: 0.35 + 0.12 * Math.sin(time * 1.4),
        turn: 0.13 * wx,
        nod: -0.75,
        roll: 0.03 * wx,
        wave: clap * (0.5 + 0.5 * Math.sin(time * 16)),
        breath: Math.sin(time * 1.6),
      });
      seal.object.updateMatrixWorld();
      nose.copy(seal.nose.position).applyMatrix4(seal.object.matrixWorld);
      was.copy(ball.position);
      ball.position.set(nose.x + 0.02 * wx, nose.y + R + 0.015 + Math.max(0, up), nose.z + 0.02 * wz);
      // Der Ball dreht sich langsam auf der Nase und schneller in der Luft
      const w = 1.4 + 5 * smoothstep(0, 0.6, clamp(up));
      ball.quaternion.premultiply(spin.setFromAxisAngle(axis.set(0.25, 1, 0.1).normalize(), w * dt));
    },
  };
}
