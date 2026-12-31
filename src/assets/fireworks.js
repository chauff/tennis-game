import * as THREE from 'three';
import { quality } from '../core/quality.js';
import { between, sometimes } from './helpers.js';

/** Arten von Bomben: `drag` bremst die Sterne, `fall` zieht sie herunter, `tail` Länge der Schweife, `long` Brenndauer. */
const SHELLS = {
    kugel: { drag: 1.9, fall: 2.2, tail: 0.16, long: 2, speed: 1 },
    weide: { drag: 1.15, fall: 4.6, tail: 0.55, long: 3.6, speed: 0.72 },
    ring: { drag: 1.9, fall: 2, tail: 0.1, long: 1.7, speed: 1 },
    palme: { drag: 1.4, fall: 5, tail: 0.42, long: 2.4, speed: 1.05 },
    knister: { drag: 2.1, fall: 2, tail: 0.08, long: 2.6, speed: 0.9 },
  },
  GOLD = '#ffb85a';
export const SHELL_COLORS = ['#ff4a3a', '#ffcf6b', '#6fd0ff', '#ff6fb4', '#7dff9a', '#b48cff', '#fff1d0'];
const WHITE = new THREE.Color('#fff1d8'),
  TAIL = 7,
  pick = (list) => list[Math.floor(Math.random() * list.length)];

/**
 * Sterne einer Bombe. Alle Bewegung rechnet die Grafikkarte aus Richtung, Schweif und Zeit.
 * `fire(Stelle, Art aus SHELLS, Radius, Farbe, Farbe beim Verglühen)`, `light`: wie hell sie gerade leuchtet, `gain`: gleicht dunkle Belichtung aus.
 * `dot`: Größe der Sterne, für Bomben ganz in der Nähe kleiner.
 */
export function createBurst(stars, scale, dot = 1) {
  const n = stars * TAIL,
    geo = new THREE.BufferGeometry(),
    dir = new Float32Array(n * 3),
    seed = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) seed.set([(i % TAIL) / TAIL, Math.random()], i * 2);
  geo.setAttribute('position', new THREE.BufferAttribute(dir, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 2));
  const u = {
      uT: { value: 0 },
      uA: { value: new THREE.Color() },
      uB: { value: new THREE.Color() },
      uShell: { value: new THREE.Vector4() },
      uLong: { value: 2 },
      uSparkle: { value: 0 },
      uSize: { value: 1 },
      uGain: { value: 1 },
    },
    mesh = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
        attribute vec2 seed; uniform float uT, uLong, uSparkle, uSize; uniform vec4 uShell; varying float vA, vHot;
        void main(){
          float back = seed.x * uShell.z * (1. + .6 * seed.y), t = max(0., uT - back), k = uShell.x;
          float lasts = uLong * (.72 + .4 * fract(seed.y * 7.3));
          vec3 p = position * (1. - exp(-k * t)) / k; p.y -= uShell.y * (t / k - (1. - exp(-k * t)) / (k * k));
          float life = clamp(1. - uT / lasts, 0., 1.); vA = pow(life, .8) * pow(1. - seed.x, 1.5) * step(back, uT + .02);
          float blink = step(.45, fract(sin(floor(uT * 24.) * 12.9 + seed.y * 311.) * 43758.5)); vA *= mix(1., blink * 1.8, uSparkle * smoothstep(.35, .6, uT / uLong));
          vHot = exp(-uT * 3.2);
          vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.6, uSize * (1. - .55 * seed.x) / -mv.z);
        }`,
        fragmentShader: /* glsl */ `
        uniform vec3 uA, uB; uniform float uT, uLong, uGain; varying float vA, vHot;
        void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = (exp(-d * d * 5.) * 1.2) * smoothstep(1., .7, d) * vA;
          vec3 c = mix(uA, uB, smoothstep(.25, .6, uT / uLong)); c = mix(c * c * 5., vec3(5., 4.4, 3.6), vHot * .45); gl_FragColor = vec4(c * a * uGain, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }),
    );
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 6;
  return {
    mesh,
    t: 0,
    long: 0,
    light: 0,
    color: u.uA.value,
    set gain(k) {
      u.uGain.value = k;
    },
    fire(at, kind, size, a, b) {
      const s = SHELLS[kind],
        v = new THREE.Vector3(),
        tilt = new THREE.Euler(between([-1, 1]), 0, between([-1, 1])),
        arms = 9 + Math.floor(Math.random() * 4);
      for (let i = 0; i < stars; i++) {
        if (kind === 'ring') {
          const q = (i / stars) * 6.283;
          v.set(Math.cos(q), (Math.random() - 0.5) * 0.06, Math.sin(q)).applyEuler(tilt);
        } else if (kind === 'palme') {
          const q = ((i % arms) / arms) * 6.283,
            up = 0.25 + 0.5 * ((i % 3) / 2);
          v.set(Math.cos(q) * (1 - up * 0.5), up, Math.sin(q) * (1 - up * 0.5));
          v.x += (Math.random() - 0.5) * 0.09;
          v.z += (Math.random() - 0.5) * 0.09;
        } else {
          // gleichmäßig verteilt, damit die Kugel rund wird
          const y = 1 - ((i + 0.5) / stars) * 2,
            q = i * 2.39996;
          v.set(Math.cos(q) * Math.sqrt(1 - y * y), y, Math.sin(q) * Math.sqrt(1 - y * y));
        }
        v.multiplyScalar(size * scale * s.drag * s.speed * between([0.93, 1.05]));
        const r = Math.random();
        for (let j = 0; j < TAIL; j++) {
          v.toArray(dir, (i * TAIL + j) * 3);
          seed[(i * TAIL + j) * 2 + 1] = r;
        }
      }
      geo.attributes.position.needsUpdate = geo.attributes.seed.needsUpdate = true;
      mesh.position.copy(at);
      u.uA.value.set(a);
      u.uB.value.set(b);
      u.uShell.value.set(s.drag, s.fall * scale, s.tail, 0);
      u.uLong.value = this.long = s.long;
      u.uSparkle.value = kind === 'knister' ? 1 : kind === 'weide' ? 0.4 : 0;
      u.uSize.value = 2100 * scale * dot * (kind === 'weide' ? 0.8 : 1.1);
      this.t = 0;
      mesh.visible = true;
    },
    update(dt) {
      if (!mesh.visible) return (this.light = 0);
      this.t += dt;
      u.uT.value = this.t;
      this.light = Math.exp(-this.t * 2.4) * Math.min(1, this.t * 14);
      if (this.t > this.long * 1.15) mesh.visible = false;
    },
  };
}

/**
 * Feuerwerk in der Ferne. Es leuchtet auf den ganzen Ort, und der Knall kommt später an als das Licht.
 *   from: Abschussstellen [x, y, z], height: Höhe der Bomben [min, max] in Metern, size: Radius der Kugeln [min, max]
 *   every: Pause zwischen zwei Gruppen in Sekunden, flash: wie hell es auf den Platz scheint
 */
export function createFireworks(
  { from, height = [60, 100], size = [16, 26], every = [2.5, 7], first = [1, 3], flash = 1, level = 0.3 },
  { sound },
) {
  const object = new THREE.Group(),
    stars = quality.scatter < 0.5 ? 70 : 130,
    bursts = Array.from({ length: 7 }, () => createBurst(stars, 1)),
    // Aufstieg: ein goldener Funkenschweif
    climbs = Array.from({ length: 4 }, () => ({ burst: createBurst(1, 1), t: -1 })),
    light = new THREE.DirectionalLight('#ffffff', 0),
    trip = sometimes(every, first),
    q = new THREE.Vector3(),
    glow = new THREE.Color();
  for (const b of [...bursts, ...climbs.map((c) => c.burst)]) object.add(b.mesh);
  light.position.set(from[0][0], height[1], from[0][2]).normalize().multiplyScalar(50);
  object.add(light, light.target);
  let next = 0;
  const waiting = [];

  /** Eine Gruppe: einzelne Bombe, ein Fächer aus dreien oder zwei Farben kurz nacheinander. */
  function salvo() {
    const n = pick([1, 1, 2, 3, 3]),
      kind = pick(['kugel', 'kugel', 'weide', 'ring', 'palme', 'knister']),
      a = pick(SHELL_COLORS);
    for (let i = 0; i < n; i++)
      waiting.push({ in: i * between([0.12, 0.5]), spot: pick(from), kind: n > 1 && i === 1 ? 'kugel' : kind, a: n > 1 && i % 2 ? pick(SHELL_COLORS) : a, fan: n > 1 ? (i - (n - 1) / 2) * 0.3 : between([-0.12, 0.12]) }); // prettier-ignore
  }
  return {
    object,
    bursts,
    update(dt) {
      if (trip.tick(dt)) {
        salvo();
        trip.rest();
      }
      for (let i = waiting.length; i--;) {
        const w = waiting[i],
          c = climbs.find((o) => o.t < 0);
        if ((w.in -= dt) > 0 || !c) continue;
        waiting.splice(i, 1);
        const up = between(height);
        Object.assign(c, w, { t: 0, at: new THREE.Vector3(...w.spot), to: new THREE.Vector3(w.spot[0] + w.fan * up, w.spot[1] + up, w.spot[2]), rise: 1.3 }); // prettier-ignore
        c.burst.mesh.visible = false;
        const far = Math.hypot(w.spot[0], w.spot[2]);
        if (Math.random() < 0.6)
          sound?.call('rocket', { level: level * 0.35, far: 0.5, side: Math.max(-1, Math.min(1, w.spot[0] / far)) });
      }
      for (const c of climbs) {
        if (c.t < 0) continue;
        c.t += dt / c.rise;
        const k = Math.min(1, c.t),
          e = 1 - (1 - k) ** 2;
        q.lerpVectors(c.at, c.to, e);
        if (!c.burst.mesh.visible) {
          c.burst.fire(q, 'weide', 0.01, GOLD, GOLD);
          c.burst.long = 9;
        }
        c.burst.t = 0.05;
        c.burst.update(0);
        c.burst.mesh.position.copy(q);
        if (k < 1) continue;
        c.t = -1;
        c.burst.mesh.visible = false;
        const b = bursts[next++ % bursts.length],
          far = q.length(),
          gold = c.kind === 'weide' || c.kind === 'palme',
          tone = gold ? GOLD : c.a;
        b.fire(q, c.kind, between(size), tone, gold ? '#ff7a2a' : Math.random() < 0.5 ? tone : pick(SHELL_COLORS));
        const heard = { far: 0.6, side: Math.max(-1, Math.min(1, q.x / far)), delay: far / 340 };
        sound?.call('boom', { ...heard, level });
        if (c.kind === 'knister' || c.kind === 'weide')
          sound?.call('crackle', { ...heard, level: level * 0.6, delay: heard.delay + 0.9 });
      }
      glow.setRGB(0, 0, 0);
      let sum = 0;
      for (const b of bursts) {
        b.update(dt);
        sum += b.light;
        glow.r += b.color.r * b.light;
        glow.g += b.color.g * b.light;
        glow.b += b.color.b * b.light;
      }
      // Zur Hälfte weiß, sonst färbt eine rote Rakete Bäume und Felsen knallrot
      if (sum > 0.001)
        light.color
          .copy(glow)
          .multiplyScalar(1 / sum)
          .lerp(WHITE, 0.5);
      light.intensity = Math.min(0.8, sum * 0.6) * flash;
    },
  };
}
