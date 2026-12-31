import * as THREE from 'three';
import { quality } from '../../core/quality.js';

/**
 * Luftblasen, die taumelnd aufsteigen. `vents`: [x, y, z, Blasen pro Sekunde] am Boden, in Baiae perlt vulkanisches Gas aus dem Sand.
 * Dazu atmen die Spieler (`place.players`) ab und zu aus, und der fliegende Ball (`place.focus`) zieht eine feine Perlenspur.
 */
export function createBubbles({ vents = [], count = 260, top = 24, breath = true }, { place }) {
  const n = Math.round(count * (0.45 + 0.55 * quality.scatter)),
    mesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 12, 9),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec3 vN, vV; varying float vFar; void main(){ vec4 w = modelViewMatrix * instanceMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); vFar = exp(-pow(w.z * .013, 2.)); gl_Position = projectionMatrix * w; }',
        // Rand und ein Glanzpunkt, die Mitte bleibt klar
        fragmentShader:
          'varying vec3 vN, vV; varying float vFar; void main(){ vec3 N = normalize(vN); float e = pow(1. - max(dot(N, vV), 0.), 2.2), s = pow(max(dot(N, normalize(vec3(-.4, .75, .55))), 0.), 24.); gl_FragColor = vec4((vec3(.45, .9, 1.) * (e * .75 + .05) + s * 1.1) * vFar, 1.); }',
      }),
      n,
    ),
    list = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, s: 0, v: 0, k: 0, end: -1 })),
    due = vents.map(() => Math.random()),
    rest = [],
    last = new THREE.Vector3(),
    m = new THREE.Matrix4();
  let i = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  const add = (x, y, z, s, height = top) => {
    const b = list[(i = (i + 1) % n)];
    Object.assign(b, {
      x,
      y,
      z,
      s,
      v: 0.5 + Math.sqrt(s) * 3.4,
      k: Math.random() * 30,
      end: Math.min(top, y + height),
    });
  };
  // Beim Ankommen sprudelt es schon
  for (const [x, y, z, rate] of vents) for (let k = 0; k < rate * 6; k++) add(x + Math.random() - 0.5, y + Math.random() * 14, z + Math.random() - 0.5, 0.02 + Math.random() ** 2 * 0.07); // prettier-ignore
  return {
    object: mesh,
    update(dt, t) {
      vents.forEach(([x, y, z, rate], k) => {
        // Es kommt in Schüben
        due[k] -= dt * rate * (0.25 + 1.5 * Math.max(0, Math.sin(t * 0.7 + k * 2.4)));
        for (; due[k] < 0; due[k]++) add(x + (Math.random() - 0.5) * 0.5, y, z + (Math.random() - 0.5) * 0.5, 0.015 + Math.random() ** 2 * 0.075); // prettier-ignore
      });
      if (breath)
        place.players?.forEach((p, k) => {
          rest[k] = (rest[k] ?? 1 + k) - dt;
          if (rest[k] < 0) rest[k] = 2.6 + Math.random() * 1.6;
          // Ein Atemzug: eine halbe Sekunde lang kleine Blasen neben dem Kopf
          else if (rest[k] < 0.5 && Math.random() < dt * 16) add(p.x + (Math.random() - 0.5) * 0.12, 1.74, p.z - Math.sign(p.z) * 0.16, 0.012 + Math.random() * 0.022, 5); // prettier-ignore
        });
      const ball = place.focus;
      if (ball) {
        const far = ball.distanceTo(last);
        if (far > 0.45) {
          if (far < 4 && ball.y > 0.1) add(ball.x, ball.y, ball.z, 0.01 + Math.random() * 0.016, 1.6);
          last.copy(ball);
        }
      }
      list.forEach((b, k) => {
        if (b.end < 0) return mesh.setMatrixAt(k, m.makeScale(0, 0, 0));
        b.y += b.v * dt;
        const wob = Math.sin(t * 5 + b.k) * 0.09,
          q = b.s * Math.min(1, (b.end - b.y) * 2);
        if (b.y > b.end) b.end = -1;
        m.makeScale(q * (1 + wob), q * (1 - wob), q * (1 + wob)).setPosition(b.x + Math.sin(t * 1.9 + b.k) * 0.12, b.y, b.z + Math.cos(t * 1.6 + b.k) * 0.12); // prettier-ignore
        mesh.setMatrixAt(k, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
