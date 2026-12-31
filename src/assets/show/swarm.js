import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { pixelsHigh } from '../../core/screen.js';
import { clamp } from '../../core/noise.js';
import { lights } from './emblems.js';

/**
 * Schwarm aus leuchtenden Punkten, der am Himmel Bilder formt. Alle Bewegung rechnet die Grafikkarte.
 *   `burst([x, y, z])`: der Schwarm sprengt aus einem Punkt (in eigenen Einheiten) und sammelt sich im nächsten Bild
 *   `show(Bild, Sekunden)`: fließt in ein Bild aus `EMBLEMS` oder eine Malfunktion, siehe emblems.js
 *   `flap`: 0..1, das Bild schlägt mit den Flügeln (für Figuren, die von oben gemalt sind), `gain`: Helligkeit
 * Das Bild ist eine Einheit groß, die Größe macht `object.scale`.
 */
export function createSwarm() {
  const n = quality.scatter < 0.5 ? 620 : 1100,
    geo = new THREE.BufferGeometry(),
    attr = (name, size) => {
      const a = new THREE.BufferAttribute(new Float32Array(n * size), size);
      geo.setAttribute(name, a);
      return a;
    },
    from = attr('position', 3),
    to = attr('goal', 3),
    old = attr('tone', 3),
    tone = attr('nextTone', 3),
    seed = attr('seed', 4);
  for (let i = 0; i < n * 4; i++) seed.array[i] = Math.random();
  const u = {
      uK: { value: 1 },
      uT: { value: 0 },
      uBlast: { value: 0 },
      uFlap: { value: 0 },
      uGain: { value: 1 },
      uShow: { value: 0 },
      uSize: { value: 0.016 },
      uPixel: { value: 900 },
      uFlash: { value: 0 },
    },
    object = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
        attribute vec3 goal, tone, nextTone; attribute vec4 seed;
        uniform float uK, uT, uBlast, uFlap, uShow, uSize, uPixel, uFlash; varying vec3 vC; varying float vCore;
        void main(){
          float k = clamp(uK * 1.45 - seed.w * .45, 0., 1.), e = k * k * (3. - 2. * k), mid = sin(k * 3.1416);
          vec3 p = mix(position, goal, e), way = normalize(seed.xyz - .5);
          // unterwegs: erst auseinander, dann im Wirbel an den Platz
          float open = uBlast > 0. ? (1. - exp(-k * 9.)) * (1. - e) : mid; vec3 d = goal - position;
          p += way * open * (uBlast > 0. ? uBlast * (.5 + .7 * seed.w) : .1 + .1 * seed.w) + vec3(-d.y, d.x, 0.) * mid * .22 * (seed.x > .5 ? 1. : -1.);
          p += .0035 * vec3(sin(uT * 1.7 + seed.x * 40.), sin(uT * 1.3 + seed.y * 40.), sin(uT * 1.1 + seed.z * 40.));
          float wing = abs(p.x); p.z += uFlap * e * (sin(uT * 6.2 - wing * 3.) * .85 + .25) * wing * wing * 1.5; p.x *= 1. - uFlap * .12 * (1. + sin(uT * 6.2));
          float blink = .82 + .18 * sin(uT * (5. + 5. * seed.y) + seed.z * 50.) + step(.985, fract(seed.x * 9. + uT * .23)) * 1.6;
          vC = mix(tone, nextTone, e) * blink * uShow * (1. + mid * .5 + uFlash);
          vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
          float s = length(modelMatrix[0].xyz) * uSize * projectionMatrix[1][1] * uPixel / -mv.z;
          // der Lichthof ist viermal so groß wie das Licht, auf kleinen Schirmen bleibt es mindestens zwei Punkte breit
          vCore = max(s, 1.5); gl_PointSize = min(vCore * 4.5, 220.);
          if (-mv.z < .4) gl_PointSize = 0.;
        }`,
        fragmentShader: /* glsl */ `
        uniform float uGain; varying vec3 vC; varying float vCore;
        void main(){
          float d = length(gl_PointCoord - .5) * 2., core = 1. - smoothstep(.14, .3, d), halo = exp(-d * d * 7.) * smoothstep(1., .6, d);
          vec3 c = vC * uGain * (core * 1.7 + halo * .3) + uGain * core * .12 * dot(vC, vec3(.33));
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }),
    );
  object.frustumCulled = false;
  object.renderOrder = 7;
  object.onBeforeRender = (r) => {
    u.uPixel.value = pixelsHigh(r) / 2;
    object.material.uniformsNeedUpdate = true;
  };
  const known = new Map();
  let time = 1,
    left = 0;
  const settle = () => {
    from.array.set(to.array);
    old.array.set(tone.array);
    from.needsUpdate = old.needsUpdate = true;
  };
  return {
    object,
    flap: 0,
    gain: 1,
    flash: 0,
    /** Größe der Lichter, 1 = normal. */
    dots: 1,
    burst([x, y, z] = [0, 0, 0], wide = 1.1) {
      for (let i = 0; i < n; i++) to.array.set([x, y, z], i * 3);
      tone.array.fill(1);
      settle();
      u.uBlast.value = wide;
      u.uShow.value = 1;
    },
    /** Rechnet Bilder im Voraus aus, damit die Show nicht stockt. */
    learn(pictures) {
      for (const p of pictures) if (p && !known.has(p)) known.set(p, lights(p, n));
    },
    show(picture, seconds = 1.6) {
      if (u.uK.value >= 1 && !left) settle();
      this.learn([picture]);
      const { at, color } = known.get(picture);
      to.array.set(at);
      tone.array.set(color);
      to.needsUpdate = tone.needsUpdate = true;
      time = left = seconds;
      u.uK.value = 0;
    },
    update(dt) {
      u.uT.value += dt;
      if (left > 0) {
        left = Math.max(0, left - dt);
        u.uK.value = clamp(1 - left / time);
        if (!left) {
          settle();
          u.uBlast.value = 0;
        }
      }
      this.flash = Math.max(0, this.flash - dt * 1.4);
      u.uFlap.value += (this.flap - u.uFlap.value) * Math.min(1, dt * 3);
      u.uGain.value = this.gain;
      u.uSize.value = 0.016 * this.dots;
      u.uFlash.value = this.flash * 1.6;
    },
  };
}
