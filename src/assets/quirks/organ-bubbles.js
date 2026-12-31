import * as THREE from 'three';
import { damp } from '../../core/noise.js';
import { sometimes } from '../helpers.js';

const G = new THREE.Vector3();

/** Haut einer Seifenblase: durchsichtig, am Rand schillernd, mit zwei Glanzlichtern. */
const filmMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float seed; varying vec3 vN; varying vec3 vV; varying float vS; varying vec3 vP;
      void main(){ vS = seed; vP = position; vec4 w = instanceMatrix * vec4(position, 1.); vec4 mv = modelViewMatrix * w;
        vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying float vS; varying vec3 vP; uniform float uTime;
      void main(){ float f = 1. - abs(dot(normalize(vN), normalize(vV))), rim = pow(f, 2.2);
        float d = f * 2.2 + .35 * sin(vP.y * 5. + vS * 9. + uTime * .6) + .2 * sin(vP.x * 7. - uTime * .4);
        vec3 film = .5 + .5 * cos(6.283 * (d + vec3(0., .33, .67)));
        float shine = pow(max(0., dot(normalize(vN), normalize(vec3(-.45, .65, .6)))), 60.) + .6 * pow(max(0., dot(normalize(vN), normalize(vec3(.5, -.4, .7)))), 40.);
        gl_FragColor = vec4(mix(vec3(1., .95, .88), film, .75) * (rim * 1.25 + .07) + shine * 1.6, 1.); }`,
  });

/**
 * Seifenblasen quellen aus den Orgelpfeifen: nach jedem Punkt ein ganzer Schwall, dazwischen nur ein paar.
 *   from: [x, y, z, halbe Breite, Höhe] der Pfeifen (außen niedriger als innen), count: höchstens so viele zugleich
 */
export function createOrganBubbles(
  { from: [x, y, z, half, rise], count = 90, every = [9, 20], first = [2, 4] },
  { place, sound },
) {
  // prettier-ignore
  const geo = new THREE.SphereGeometry(1, 24, 16),
    material = filmMaterial(),
    mesh = new THREE.InstancedMesh(geo, material, count),
    all = Array.from({ length: count }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0, age: 1, life: 0, wait: 0 })), // prettier-ignore
    o = new THREE.Object3D(),
    puff = sometimes(every, first);
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count }, Math.random), 1));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  o.scale.setScalar(0);
  o.updateMatrix();
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, o.matrix);
  let next = 0;
  /** `n` Blasen, über `time` Sekunden verteilt. */
  const blow = (n, time) => {
    for (let i = 0; i < n; i++) {
      const b = all[next++ % count],
        u = Math.random() * 2 - 1;
      b.p.set(x + u * half, y + rise * (1 - 0.55 * Math.abs(u)), z + 0.15);
      b.v.set(u * 0.5 + (Math.random() - 0.5) * 0.5, 0.5 + Math.random() * 0.9, 1.2 + Math.random() * 1.9);
      b.r = 0.1 + 0.3 * Math.random() ** 1.6;
      b.age = 0;
      b.life = 6 + Math.random() * 7;
      b.wait = Math.random() * time;
    }
    sound?.call('bubbles', { at: G.set(x, y, z), level: n > 12 ? 0.42 : 0.2, far: 0.25 });
  };
  const cheer = place.cheer;
  place.cheer = () => {
    cheer?.();
    blow(Math.round(count * 0.6), 1.5);
  };
  return {
    object: mesh,
    blow,
    update(dt, time) {
      material.uniforms.uTime.value = time;
      if (puff.tick(dt)) {
        blow(7, 1.6);
        puff.rest();
      }
      all.forEach((b, i) => {
        if (b.age >= b.life) return;
        if ((b.wait -= dt) > 0) return;
        b.age += dt;
        const s = time + i * 1.7;
        b.v.x = damp(b.v.x, 0.28 * Math.sin(s * 0.7), 1.1, dt);
        b.v.y = damp(b.v.y, 0.12 + 0.14 * Math.sin(s * 0.9), 1.2, dt);
        b.v.z = damp(b.v.z, 0.2, 0.9, dt);
        b.p.addScaledVector(b.v, dt);
        // Sie wächst aus der Pfeife, schwabbelt und platzt auf einen Schlag
        const grow = Math.min(1, b.age * 3),
          r = b.age >= b.life ? 0 : b.r * grow,
          w = 0.09 * Math.exp(-b.age * 0.8) + 0.02;
        o.position.copy(b.p);
        o.scale.set(r * (1 + w * Math.sin(s * 9)), r * (1 - w * Math.sin(s * 9)), r);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
