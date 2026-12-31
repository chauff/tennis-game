import * as THREE from 'three';
import { quality } from '../core/quality.js';

const PER = 340;

/**
 * Gischt: Bei Sturm schlagen Wellen an den Rand einer schwimmenden Plattform (halbe Maße `x`, `z`, Wasser bei `y`).
 * Nur an den Seiten und hinten, damit nie etwas vor Spieler und Platz steht.
 */
export function createSpray({ x, z, y, every = 0.75, color = '#dfeaf2' } = {}) {
  const n = Math.round(PER * quality.scatter),
    bursts = 6,
    object = new THREE.Group(),
    geo = new THREE.BufferGeometry(),
    seed = new Float32Array(n * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const waves = Array.from({ length: bursts }, () => {
    const uniforms = {
        uT: { value: 9 },
        uOut: { value: new THREE.Vector2() },
        uPower: { value: 1 },
        uCol: { value: new THREE.Color(color) },
        uDim: { value: 0.55 },
      },
      m = new THREE.Points(
        geo,
        new THREE.ShaderMaterial({
          uniforms,
          transparent: true,
          depthWrite: false,
          vertexShader: `uniform float uT, uPower; uniform vec2 uOut; varying float vA;
          void main(){ vec3 s = position; float along = (s.x - .5) * 2.6; vec2 side = vec2(uOut.y, uOut.x);
            float up = (3. + 3.6 * s.y * s.y) * uPower * (1. - .5 * abs(s.x - .5)); vec2 v = -uOut * (.25 + s.z * 1.1) * uPower;
            vec3 p = vec3(side.x * along + v.x * uT, up * uT - 4.9 * uT * uT, side.y * along + v.y * uT) + vec3(uOut.x, 0., uOut.y) * .3;
            vA = smoothstep(1.15, .25, uT) * smoothstep(0., .05, uT) * (.35 + .65 * s.z); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
            gl_PointSize = (5. + 26. * s.z * s.z * s.z + 34. * uT) / max(1., -mv.z) * projectionMatrix[1][1] * 1.6; }`,
          fragmentShader: `varying float vA; uniform vec3 uCol; uniform float uDim; void main(){ float a = smoothstep(.5, .05, length(gl_PointCoord - .5)); gl_FragColor = vec4(uCol * uDim, a * vA * .5);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        }),
      );
    m.frustumCulled = false;
    m.visible = false;
    m.position.y = y;
    object.add(m);
    return { m, u: uniforms };
  });
  let wait = 0.5,
    next = 0;
  return {
    object,
    update(dt) {
      wait -= dt;
      if (wait < 0) {
        wait = every * (0.4 + Math.random() * 1.4);
        const w = waves[next++ % bursts],
          q = Math.random();
        // Der Wind kommt von links, dort schlägt es öfter und höher
        const [ox, oz] = q < 0.62 ? [-1, 0] : q < 0.82 ? [0, -1] : [1, 0];
        w.m.position.set(
          ox ? ox * x : (Math.random() * 2 - 1) * x * 0.8,
          y,
          oz ? oz * z : -z + Math.random() * z * 1.75,
        );
        w.u.uOut.value.set(ox, oz);
        w.u.uPower.value = (ox < 0 ? 1.05 : 0.75) * (0.7 + Math.random() * 0.5);
        w.u.uT.value = 0;
        w.m.visible = true;
      }
      for (const w of waves)
        if (w.m.visible) {
          w.u.uT.value += dt;
          if (w.u.uT.value > 1.2) w.m.visible = false;
        }
    },
  };
}
