import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise.js';

/** Umriss eines Blatts, leicht gewölbt, 1 lang. Blütenblätter sind kürzer und runder. */
export function leafShape(petal) {
  const s = new THREE.Shape();
  if (petal) {
    s.moveTo(0, -0.4);
    s.bezierCurveTo(0.42, -0.2, 0.42, 0.42, 0.06, 0.44);
    s.bezierCurveTo(-0.42, 0.42, -0.42, -0.2, 0, -0.4);
  } else {
    s.moveTo(0, -0.62);
    s.lineTo(0.015, -0.42);
    s.bezierCurveTo(0.34, -0.2, 0.26, 0.2, 0, 0.5);
    s.bezierCurveTo(-0.26, 0.2, -0.34, -0.2, -0.015, -0.42);
  }
  const g = new THREE.ShapeGeometry(s, 5),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.5 - p.getY(i) ** 2 * 0.25);
  g.computeVertexNormals();
  return g;
}

/**
 * Laub oder Blütenblätter, die einzeln herabtrudeln, kurz liegen bleiben und vom Wind weggetragen werden.
 * `area`: [xMin, xMax, zMin, zMax], `top`: Fallhöhe, `y`: Boden oder Wasser, `colors`, `petal`: Blütenblatt, `size`: Länge in Metern.
 * `floats`: gelandet treiben sie auf dem Wasser davon.
 */
export function createFalling(
  {
    area = [-14, 14, -24, 12],
    top = 9,
    y = 0.02,
    count = 18,
    size = 0.09,
    petal = false,
    floats = false,
    colors = ['#b8862c', '#9c5a20', '#c9a53a', '#7d4a22'],
  },
  { atmosphere, shared },
) {
  const mesh = new THREE.InstancedMesh(
      leafShape(petal),
      new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75 }),
      count,
    ),
    o = new THREE.Object3D(),
    wind = 0.25 + (atmosphere.wind ?? 0.2) * 1.6,
    [x0, x1, z0, z1] = area,
    any = (a, b) => lerp(a, b, Math.random()),
    start = (l, age = 0) =>
      Object.assign(l, {
        x: any(x0, x1) - wind * 2,
        z: any(z0, z1),
        y: top * any(0.75, 1.1),
        t: age,
        fall: any(0.55, 0.95),
        swing: any(1.4, 2.4),
        turn: any(0, 6.3),
        rest: -1,
        lie: any(5, 12),
        s: size * any(0.75, 1.25),
      }),
    leaves = Array.from({ length: count }, (_, i) => {
      const l = start({}, Math.random() * 9);
      l.wait = (i / count) * 14;
      mesh.setColorAt(i, new THREE.Color(colors[i % colors.length]));
      return l;
    });
  mesh.frustumCulled = false;
  mesh.castShadow = !floats;
  return {
    object: mesh,
    update(dt) {
      const still = shared.uTime.value;
      leaves.forEach((l, i) => {
        if (l.wait > 0) {
          l.wait -= dt;
          o.scale.setScalar(0);
          o.updateMatrix();
          mesh.setMatrixAt(i, o.matrix);
          return;
        }
        l.t += dt;
        if (l.rest < 0) {
          // Trudeln: seitlich pendeln, am Umkehrpunkt kurz in der Luft stehen
          const a = l.t * l.swing;
          l.x += (Math.cos(a) * 0.9 + wind) * dt;
          l.z += Math.sin(a * 0.7 + l.turn) * 0.5 * dt;
          l.y -= l.fall * (0.55 + 0.9 * Math.abs(Math.cos(a))) * dt;
          o.rotation.set(-1.2 + Math.sin(a) * 0.9, l.turn + l.t * 0.8, Math.cos(a) * 0.8);
          if (l.y <= y) ((l.y = y), (l.rest = 0));
        } else {
          l.rest += dt;
          // Liegt flach; dann packt ihn eine Bö, auf dem Wasser zieht ihn die Strömung fort
          const go = floats ? 0.12 + wind * 0.1 : Math.max(0, l.rest - l.lie) * wind * 1.4;
          l.x += go * dt;
          l.y = y + (floats ? 0.012 * Math.sin(still * 1.7 + l.turn) : Math.min(0.12, go * 0.03) * Math.abs(Math.sin(l.rest * 7))); // prettier-ignore
          o.rotation.set(-1.5, l.turn + (floats ? l.rest * 0.12 : l.rest * go * 0.7), 0);
        }
        o.position.set(l.x, l.y, l.z);
        o.scale.setScalar(l.s * smoothstep(0, 0.8, l.t) * clamp(1 - (l.rest - l.lie - 5) / 3));
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        if (l.rest > l.lie + 8) start(l);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
