import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';

/**
 * Abdrücke in Sand oder Schnee: `foot(pos, yaw, side)` und `ball(pos, size)`. Sie werden zugeweht, nach `life` Sekunden (Füße, Ball) sind sie weg.
 * `shoes`: Schuhsohlen statt nackter Füße, `strength(0..1)` blendet alle auf einmal.
 */
export function createPrints(
  parent,
  shared,
  { feet = 150, balls = 40, color = '#5d4629', opacity = 0.5, life = [9, 14], shoes = false } = {},
) {
  const blot = (draw) =>
    canvasTexture(64, 128, (g) => {
      g.filter = 'blur(2.5px)';
      g.fillStyle = '#fff';
      draw(g);
    });
  const toes = (g) => {
      for (const [x, y, a, b] of [
        [32, 92, 13, 20],
        [30, 66, 10, 22],
        [33, 42, 17, 19],
      ]) {
        g.beginPath();
        g.ellipse(x, y, a, b, 0, 0, 7);
        g.fill();
      }
      [
        [19, 19, 6],
        [30, 13, 5],
        [39, 14, 4.5],
        [46, 19, 4],
        [51, 26, 3.6],
      ].forEach(([x, y, r]) => {
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
      });
    },
    tread = (g) => {
      for (const [x, y, a, b] of [
        [32, 40, 17, 30],
        [32, 98, 14, 20],
      ]) {
        g.beginPath();
        g.ellipse(x, y, a, b, 0, 0, 7);
        g.fill();
      }
    },
    sole = blot(shoes ? tread : toes),
    dent = blot((g) => {
      g.beginPath();
      g.ellipse(32, 64, 22, 46, 0, 0, 7);
      g.fill();
    });
  const mats = [];
  const pool = (map, n, w, h, last) => {
    const geo = new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2),
      born = new THREE.InstancedBufferAttribute(new Float32Array(n).fill(-99), 1);
    geo.setAttribute('aBorn', born);
    const m = new THREE.InstancedMesh(
        geo,
        new THREE.MeshBasicMaterial({
          color,
          alphaMap: map,
          transparent: true,
          opacity,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
        n,
      ),
      o = new THREE.Object3D();
    // Vom Wind abgewandt hält sich der Abdruck am längsten, zugeweht wird er fleckig
    m.material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uTime: shared.uTime, uNoise: shared.uNoise });
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute float aBorn; uniform float uTime; varying float vAge; varying vec2 vAt;',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\nvAge = (uTime - aBorn) / ${last.toFixed(1)}; vAt = (instanceMatrix * vec4(position, 1.)).xz;`,
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform sampler2D uNoise; varying float vAge; varying vec2 vAt;',
        )
        .replace(
          '#include <alphamap_fragment>',
          `#include <alphamap_fragment>
          float left = texture2D(uNoise, vAt * 1.1).g * .6 + texture2D(uNoise, vAt * 3.3).r * .4;
          diffuseColor.a *= smoothstep(vAge - .3, vAge + .12, left * 1.15) * smoothstep(1., .55, vAge);`,
        );
    };
    m.material.customProgramCacheKey = () => `prints${last}`;
    m.frustumCulled = false;
    o.scale.setScalar(0);
    o.updateMatrix();
    for (let i = 0; i < n; i++) m.setMatrixAt(i, o.matrix);
    m.renderOrder = 1;
    parent.add(m);
    let k = 0;
    mats.push(m.material);
    return (x, z, y, yaw, s, sx = s) => {
      o.position.set(x, y, z);
      o.rotation.set(0, yaw, 0);
      o.scale.set(sx, 1, s);
      o.updateMatrix();
      m.setMatrixAt(k % n, o.matrix);
      m.instanceMatrix.needsUpdate = true;
      born.setX(k++ % n, shared.uTime.value);
      born.needsUpdate = true;
    };
  };
  const f = pool(sole, feet, 0.13, 0.3, life[0]),
    b = pool(dent, balls, 0.2, 0.2, life[1]);
  return {
    foot: (p, yaw, side) => f(p.x + Math.cos(yaw) * side * 0.1, p.z - Math.sin(yaw) * side * 0.1, 0.009, yaw, 1, side),
    strength: (k) => mats.forEach((m) => (m.opacity = opacity * k)),
    ball: (p, s = 1) => b(p.x, p.z, 0.01, Math.random() * 3, s),
  };
}
