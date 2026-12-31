import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { quality } from '../../core/quality.js';
import { rng } from '../../core/noise.js';

/** Schirm, Mundarme und Fäden als ein Netz. uv.y: 0 am Scheitel, 1 am Rand, darüber hängende Teile bis 3. uv.x: Kennzahl des Fadens. */
function jellyGeometry() {
  const parts = [],
    bell = new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    t = bell.attributes.uv,
    r = rng(8);
  for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i), 1 - t.getY(i));
  // PlaneGeometry der Kugel zählt v von oben nach unten rückwärts, deshalb oben 0
  parts.push(bell);
  const ribbon = (a, R, w, l, id) => {
    const g = new THREE.PlaneGeometry(w, l, 1, 14).translate(0, -l / 2, 0),
      q = g.attributes.uv,
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) q.setXY(i, id, 1.001 + (-p.getY(i) / 3.4) * 2);
    g.rotateY(a);
    g.computeVertexNormals();
    return g.translate(Math.sin(a) * R, -0.12, Math.cos(a) * R);
  };
  for (let i = 0; i < 20; i++) parts.push(ribbon((i / 20) * 6.283, 0.86, 0.03, 1.8 + r() * 1.6, i / 20));
  for (let i = 0; i < 5; i++) parts.push(ribbon((i / 5) * 6.283 + 0.3, 0.16, 0.26, 1.5 + r() * 0.8, i / 5));
  return mergeGeometries(parts.map((g) => g.toNonIndexed()));
}

/**
 * Leuchtende Quallen, die langsam pulsierend durchs Wasser steigen und sinken.
 * `areas`: [x, y, z, Radius, Höhe], `count`: insgesamt, `size`: [min, max] Radius des Schirms, `colors`: Leuchtfarben.
 */
export function createJellyfish(
  { areas, count = 18, size = [0.3, 0.8], colors = ['#ff7ad0', '#7ad8ff', '#b48cff', '#7affd9'] },
  { shared },
) {
  const n = Math.round(count * (0.5 + quality.scatter / 2)),
    r = rng(21),
    geo = jellyGeometry(),
    seed = new Float32Array(n);
  const mesh = new THREE.InstancedMesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uNoise: shared.uNoise },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aSeed; uniform float uTime; varying vec2 vT; varying vec3 vC, vN, vV; varying float vDim;
        void main(){
          vec3 p = position; float ph = uTime * (1.3 + aSeed * .6) + aSeed * 40., pulse = sin(ph), rim = uv.y < 1.0005 ? smoothstep(.15, 1., uv.y) : 1.; vT = uv;
          // Der Schirm zieht sich zusammen und streckt sich dabei, der Rand ist gewellt
          float tight = 1. - .2 * rim * max(pulse, -.3); p.xz *= tight; p.y *= .72 + .1 * pulse; if (uv.y < 1.0005) p.y -= .07 * rim * (.5 + .5 * sin(uv.x * 100.)) ;
          float hang = max(uv.y - 1., 0.); p.xz += hang * hang * .22 * vec2(sin(uTime * .8 - hang * 3.5 + aSeed * 30. + uv.x * 6.), cos(uTime * .7 - hang * 3. + aSeed * 20. + uv.x * 4.)) + hang * .06 * sin(ph - hang * 5.);
          vec4 w = modelViewMatrix * instanceMatrix * vec4(p, 1.); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-w.xyz); vC = instanceColor;
          vDim = exp(-pow(-w.z * .011, 2.)) * (.75 + .25 * sin(ph + .6)); gl_Position = projectionMatrix * w; }`,
      fragmentShader: /* glsl */ `
        varying vec2 vT; varying vec3 vC, vN, vV; varying float vDim; uniform sampler2D uNoise;
        void main(){
          float edge = pow(1. - abs(dot(normalize(vN), vV)), 1.7); vec3 c;
          if (vT.y < 1.0005) {
            float veins = pow(.5 + .5 * cos(vT.x * 100.5), 6.) * smoothstep(.1, .5, vT.y), heart = exp(-pow((vT.y - .28) * 5., 2.)) * pow(abs(cos(vT.x * 12.566)), 2.), hem = smoothstep(.9, 1., vT.y);
            c = vC * (.05 + .42 * edge + .14 * veins + .22 * hem) + mix(vC, vec3(1.), .4) * heart * .3; }
          else c = vC * (.55 - .24 * (vT.y - 1.)) * .5;
          gl_FragColor = vec4(c * vDim * max(0., 1. - max(vT.y - 2.4, 0.) * 1.6), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
    n,
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  const o = new THREE.Object3D(),
    c = new THREE.Color(),
    list = Array.from({ length: n }, (_, i) => {
      const [x, y, z, R, h] = areas[i % areas.length],
        a = r() * 6.283,
        q = Math.sqrt(r()) * R;
      seed[i] = r();
      mesh.setColorAt(i, c.set(colors[Math.floor(r() * colors.length)]));
      return { x: x + Math.cos(a) * q, z: z + Math.sin(a) * q, y: y + r() * h, low: y, h, s: size[0] + r() ** 2 * (size[1] - size[0]), k: r() * 20, f: 0.6 + r() * 0.5 }; // prettier-ignore
    });
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
  return {
    object: mesh,
    update(dt, t) {
      list.forEach((j, i) => {
        const w = t * 0.05 * j.f + j.k;
        o.position.set(j.x + Math.sin(w * 1.7) * 1.6, j.low + j.h * (0.5 + 0.5 * Math.sin(w * 2.1)) + 0.12 * Math.sin(t * 1.6 + j.k), j.z + Math.cos(w * 1.3) * 1.6); // prettier-ignore
        o.rotation.set(0.2 * Math.sin(w * 3), w, 0.2 * Math.cos(w * 2.6));
        o.scale.setScalar(j.s);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
