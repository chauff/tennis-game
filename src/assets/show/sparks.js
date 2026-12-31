import * as THREE from 'three';
import { quality } from '../../core/quality.js';

const DOT = /* glsl */ `
  uniform float uGain; varying vec4 vC;
  void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = exp(-d * d * 5.) * smoothstep(1., .6, d) * vC.a;
    gl_FragColor = vec4(vC.rgb * a * uGain, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const points = (geo, uniforms, vertexShader) => {
  const o = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: DOT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); // prettier-ignore
  o.frustumCulled = false;
  o.renderOrder = 6;
  return o;
};

/**
 * Funkenfontänen aus Gold. `at`: [[x, y, z, Höhe], …], `power` 0..1 dreht sie auf und zu, die Grafikkarte rechnet die Bahnen.
 */
export function createFountains({ at, color = '#ffb347', spread = 0.16 }) {
  const each = Math.round(230 * quality.scatter),
    tail = 3,
    n = at.length * each * tail,
    geo = new THREE.BufferGeometry(),
    foot = new Float32Array(n * 3),
    v = new Float32Array(n * 3),
    seed = new Float32Array(n * 3);
  let k = 0;
  for (const [x, y, z, high] of at)
    for (let i = 0; i < each; i++) {
      const up = Math.sqrt(2 * 9.8 * high) * (0.62 + 0.42 * Math.random()),
        a = Math.random() * 6.283,
        q = Math.sqrt(Math.random()) * spread * up,
        when = Math.random(),
        hot = Math.random();
      for (let j = 0; j < tail; j++, k++) {
        foot.set([x, y, z], k * 3);
        v.set([Math.cos(a) * q, up, Math.sin(a) * q], k * 3);
        seed.set([when, j * 0.022, hot], k * 3);
      }
    }
  geo.setAttribute('position', new THREE.BufferAttribute(foot, 3));
  geo.setAttribute('speed', new THREE.BufferAttribute(v, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
  const u = {
      uT: { value: 0 },
      uPower: { value: 0 },
      uGain: { value: 1 },
      uColor: { value: new THREE.Color(color) },
    },
    object = points(
      geo,
      u,
      /* glsl */ `
      attribute vec3 speed, seed; uniform float uT, uPower; uniform vec3 uColor; varying vec4 vC;
      void main(){
        float life = speed.y / 9.8 * 1.75, t = fract(uT / life + seed.x) * life - seed.y, push = .55 + .45 * uPower;
        vec3 p = position + vec3(speed.x, speed.y * push, speed.z) * t; p.y -= 4.9 * t * t;
        float on = step(0., t) * step(seed.x * .98, uPower) * step(position.y, p.y), old = t / life;
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        vC = vec4(mix(vec3(1., .86, .6), uColor, smoothstep(0., .5, old)) * (1.6 + 1.6 * step(.8, fract(seed.z * 7. + uT * 9.))), on * (1. - old * old) * (1. - seed.y * 12.));
        gl_PointSize = on > 0. ? max(2., 95. * (.5 + .7 * seed.z) / -mv.z) : 0.;
      }`,
    );
  object.visible = false;
  return {
    object,
    power: 0,
    set gain(k) {
      u.uGain.value = k;
    },
    update(dt) {
      u.uT.value += dt;
      u.uPower.value += (this.power - u.uPower.value) * Math.min(1, dt * (this.power ? 9 : 2.4));
      object.visible = u.uPower.value > 0.01;
    },
  };
}

/** Funkenschweif, der hinter etwas herzieht: `spill(Stelle, Anzahl, Schwung)` streut Funken, die langsam sinken und verglühen. */
export function createTrail({ color = '#ffc864', life = 1.1, fall = 1.6 } = {}) {
  const n = Math.round(520 * Math.max(0.6, quality.scatter)),
    geo = new THREE.BufferGeometry(),
    attr = (name, size) => {
      const a = new THREE.BufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
      return a;
    },
    p = attr('position', 3),
    v = attr('speed', 3),
    born = attr('born', 2);
  born.array.fill(-99);
  const u = { uT: { value: 0 }, uGain: { value: 1 }, uColor: { value: new THREE.Color(color) }, uLife: { value: life }, uFall: { value: fall } }, // prettier-ignore
    object = points(
      geo,
      u,
      /* glsl */ `
      attribute vec3 speed; attribute vec2 born; uniform float uT, uLife, uFall; uniform vec3 uColor; varying vec4 vC;
      void main(){
        float t = uT - born.x, k = t / (uLife * (.5 + .8 * born.y)), on = step(0., t) * step(k, 1.);
        vec3 q = position + speed * (1. - exp(-2.4 * t)) / 2.4; q.y -= uFall * t * t * .5;
        vec4 mv = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * mv;
        vC = vec4(mix(vec3(1., .9, .7), uColor, smoothstep(0., .3, k)) * (1.4 + 2. * step(.7, fract(born.y * 9. + uT * 7.))), on * (1. - k));
        gl_PointSize = on > 0. ? max(2., 120. * (.5 + .7 * born.y) / -mv.z) : 0.;
      }`,
    );
  let next = 0;
  return {
    object,
    set gain(k) {
      u.uGain.value = k;
    },
    spill(at, count, wide = 0.5) {
      const old = next;
      for (let i = 0; i < count; i++) {
        next = (next + 1) % n;
        p.setXYZ(next, at.x, at.y, at.z);
        const r = () => (Math.random() + Math.random() - 1) * wide;
        v.setXYZ(next, r(), r(), r());
        born.setXY(next, u.uT.value, Math.random());
      }
      if (old !== next) p.needsUpdate = v.needsUpdate = born.needsUpdate = true;
    },
    update(dt) {
      u.uT.value += dt;
    },
  };
}

/** Lichtwellen, die als Ringe über den Boden laufen: `hit(x, z, Stärke)`. */
export function createLightWaves({ color = '#ffd27a', reach = 15, y = 0.05 } = {}) {
  const u = {
      uGain: { value: 1 },
      uColor: { value: new THREE.Color(color) },
      uReach: { value: reach },
      uWaves: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, 9, 0)) },
    },
    object = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 40).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: /* glsl */ `
        uniform vec4 uWaves[3]; uniform vec3 uColor; uniform float uReach, uGain; varying vec2 vP;
        void main(){
          float sum = 0.;
          for (int i = 0; i < 3; i++) {
            float t = uWaves[i].z, r = length(vP - uWaves[i].xy), head = uReach * (1. - exp(-1.5 * t)), d = r - head;
            sum += uWaves[i].w * (exp(-d * d * 9.) + .4 * exp(min(d, 0.) * 1.1) * step(d, 0.)) * exp(-t * 1.6) * step(t, 5.);
          }
          vec2 edge = smoothstep(vec2(13., 20.), vec2(9., 15.), abs(vP));
          gl_FragColor = vec4(uColor * sum * edge.x * edge.y * uGain, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }),
    );
  object.position.y = y;
  object.renderOrder = 4;
  let next = 0;
  return {
    object,
    set gain(k) {
      u.uGain.value = k;
    },
    hit(x, z, power = 1) {
      u.uWaves.value[(next = (next + 1) % 3)].set(x, z, 0, power);
    },
    update(dt) {
      for (const w of u.uWaves.value) w.z += dt;
      object.visible = u.uWaves.value.some((w) => w.w && w.z < 4);
    },
  };
}

/** Gleißendes Licht mit Strahlen, das immer zur Kamera schaut: `size` in Metern, `power` Helligkeit. */
export function createFlare({ color = '#ffc864' } = {}) {
  const u = {
      uGain: { value: 1 },
      uSize: { value: 1 },
      uPower: { value: 0 },
      uTurn: { value: 0 },
      uColor: { value: new THREE.Color(color) },
    },
    object = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'uniform float uSize; varying vec2 vP; void main(){ vP = position.xy; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * uSize; gl_Position = projectionMatrix * mv; }',
        fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uGain, uPower, uTurn; varying vec2 vP;
        void main(){
          float r = length(vP), a = atan(vP.y, vP.x) + uTurn, edge = smoothstep(1., .5, r);
          float rays = pow(abs(cos(a * 3.)), 40.) * .55 + pow(abs(cos(a * 5. + 1.3)), 60.) * .3;
          float core = exp(-r * r * 260.) * 5., halo = .5 * exp(-r * 6.5) + .12 * exp(-r * 2.6);
          vec3 c = mix(uColor, vec3(1., .95, .85), exp(-r * r * 90.)) * (core + halo + rays * exp(-r * 4.2)) * edge;
          gl_FragColor = vec4(c * uPower * uGain, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }),
    );
  object.frustumCulled = false;
  object.renderOrder = 8;
  return {
    object,
    size: 1,
    power: 0,
    set gain(k) {
      u.uGain.value = k;
    },
    update(dt) {
      u.uTurn.value += dt * 0.7;
      u.uSize.value = this.size;
      u.uPower.value = this.power;
      object.visible = this.power > 0.01;
    },
  };
}
