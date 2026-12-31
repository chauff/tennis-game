import * as THREE from 'three';
import { noiseTexture } from '../core/noise.js';
import { AURORA_GLSL } from './aurora.js';
import { BANKS, CLOUD_GLSL, createClouds } from './clouds.js';
import { quality } from '../core/quality.js';

const f = (v) => v.toFixed(4);

/**
 * Himmelskuppel mit ziehenden Wolken, Sonne oder Mond und Sternen. Wie die Wolken ziehen, steht in `clouds.js`.
 * `veil(dir, grad)`: nur die Wolken als durchsichtige Schicht rund um eine Richtung, für einen Mond, der als eigenes Bild vor dem Himmel steht.
 */
export function createSky(a) {
  const clouds = a.clouds ?? createClouds(a),
    banks = quality.clouds > 1 ? BANKS : BANKS.slice(1);
  const uniforms = {
    ...clouds.uniforms,
    uFrom: { value: new THREE.Vector3() },
    uTo: { value: new THREE.Vector3() },
    uFall: { value: new THREE.Vector3() },
    uNoise: { value: noiseTexture() },
    uTime: { value: 0 },
    uSun: { value: a.sunDir },
    uSunCol: { value: a.sun },
    uZen: { value: a.zenith },
    uHor: { value: a.horizon },
    uLit: { value: a.cloudLight },
    uDark: { value: a.cloudDark },
    uStars: { value: a.stars },
    uDisc: { value: a.dim },
    uGlare: { value: a.glare },
    uBody: { value: a.disc === false ? 0 : 1 },
    uHalo: { value: a.halo },
    // Wie schnell das Blau über dem Horizont beginnt: höher = schmaleres Abendrot
    uBand: { value: a.band ?? 3.2 },
    uHaze: { value: a.haze },
    uFleece: { value: a.fleece * (1 - a.stars) },
    uAurora: { value: a.aurora * a.stars * (1 - Math.max(0, a.cover - 0.5) * 1.6) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    defines: {
      ...(a.stars > 0.5 && { NIGHT: 1 }),
      ...(a.aurora && { AURORA: 1 }),
      ...(a.fleece && { FLEECE: 1 }),
      ...(a.banks && { BANKS: 1 }),
      ...(a.cover > 0.7 && { SCUD: 1 }),
    },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader:
      'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `
      varying vec3 vD; uniform sampler2D uNoise; uniform float uTime, uStars, uDisc, uBody, uGlare, uHalo, uBand, uHaze; uniform vec3 uSun, uSunCol, uZen, uHor, uLit, uDark;
      ${CLOUD_GLSL}
      float deck(vec2 p){ p = deckWarp(p); vec2 m = uWay.z * vec2(-1.6, 1.9); return deckMass(p) + texture2D(uNoise, p * .9 + m).g * .11 + texture2D(uNoise, p * 1.3 - m).b * .05; }
      #ifdef NIGHT
      uniform vec3 uFrom, uTo, uFall;
      #endif
      #ifdef AURORA
      uniform float uAurora;
      ${AURORA_GLSL}
      #endif
      #ifdef FLEECE
      uniform float uFleece;
      // Schäfchenwolken: hohe, feine Tupfen in Reihen, die vom Horizont aus auffächern
      vec4 fleece(vec3 d, float s){
        vec2 q = (d.xz / (d.y + .16) - uWay.xy * .55) ; q = mat2(.8, -.6, .6, .8) * q; vec2 w = texture2D(uNoise, q * .11 + uWay.z * .3).rg - .5; q += w * .22;
        float patches = texture2D(uNoise, q * .045 + .21).r * .7 + texture2D(uNoise, q * .1).g * .3, rows = texture2D(uNoise, q * vec2(.9, 1.7)).r * .4 + texture2D(uNoise, q * vec2(2.2, 3.6) + .4 + uWay.z).g * .38 + texture2D(uNoise, q * 6.5).b * .22;
        float a = smoothstep(.5, .68, patches) * smoothstep(.42, .58, rows) * smoothstep(.03, .14, d.y); return vec4(mix(uLit, uLit * vec3(.86, .9, 1.), smoothstep(.55, .75, rows) * .6) + uSunCol * pow(s, 8.) * .3, a * .95); }
      #endif
      #ifdef BANKS
      uniform float uKind;
      // Wie schnell sich die Richtung von Bildpunkt zu Bildpunkt ändert. Selbst gerechnet, denn der Winkel springt an der Naht hinter dem Betrachter,
      // und in Verzweigungen liefern manche Grafikkarten (Apple) sonst ein grobes Pixelmuster
      vec2 stepX, stepY;
      vec2 turning(vec3 d, vec3 e){ return vec2((d.x * e.z - d.z * e.x) / (dot(d.xz, d.xz) * 6.2832 + 1e-5), e.y / sqrt(max(1. - d.y * d.y, .01))); }
      // Haufenwolken am Horizont: unten flach, oben aufgequollen. \`q\`: Richtung (Umdrehungen, Radiant), Ergebnis: Dichte und Umriss
      vec2 bank(vec2 q, float base, float tall, float rnd, float speed, float seed){
        float y = (q.y - base) / tall; vec2 uv = vec2((q.x - uWay.w * speed) * rnd, q.y / 6.2832 * rnd + seed + uKind);
        vec2 e = vec2(rnd, rnd / 6.2832), gx = stepX * e, gy = stepY * e;
        vec4 a = textureGrad(uNoise, uv, gx, gy), b = textureGrad(uNoise, vec2(uv.x * 2. + uWay.z, uv.y * 2. - seed), gx * 2., gy * 2.); float n = a.r * .25 + (1. - a.a) * .4 + (1. - b.a) * .25 + b.b * .1;
        float lump = smoothstep(.66 - .4 * uDeck.y, .98 - .4 * uDeck.y, textureLod(uNoise, vec2(uv.x * .5, seed * 3.7 + uKind), 4.).r), d = lump * 1.42 - .22 - y * 1.25 + (n - .42) * (.5 + .7 * min(lump * 2., 1.)) * (1. - .45 * clamp(y, 0., 1.));
        return vec2(d, smoothstep(0., .2, d) * smoothstep(-.12, .1, y + (n - .42) * .3)); }
      #endif
      void main(){
        vec3 d = normalize(vD); float s = max(dot(d, uSun), 0.);
        // col wird Schicht für Schicht übermalt, seen: so viel vom Himmel dahinter ist noch zu sehen
        float seen = 1.; vec3 col = vec3(0.);
        #define OVER(c, k) { float o = k; col = mix(col, c, o); seen *= 1. - o; }
        #ifndef VEIL
        float h = max(d.y, 0.);
        col = mix(uHor, uZen, 1. - pow(1. - h, uBand));
        col += uSunCol * (pow(s, 6.) * .10 * uHalo + pow(s, 60.) * .25) * uDisc * (1. - uStars * .8);
        col += uSunCol * (pow(s, 90.) * .35 + pow(s, 700.) * 1.1 + pow(s, 5000.) * 3.) * uGlare * uDisc * uBody * (1. - uStars);
        vec3 c3 = floor(d * 260.); float st = fract(sin(dot(c3, vec3(12.99, 78.23, 37.7))) * 43758.5);
        vec3 f3 = fract(d * 260.) - .5;
        // Sterne funkeln, jeder in seinem Takt
        col += uStars * uDisc * step(.9965, st) * smoothstep(.45, .1, length(f3)) * smoothstep(.02, .3, d.y) * (1.1 + .75 * sin(uTime * (1.5 + 3. * fract(st * 3571.)) + st * 9e4));
        col += uSunCol * smoothstep(.99985 - uStars * .0003, .9999, s) * mix(14., 2.2, uStars) * uDisc * uBody;
        #ifdef NIGHT
        if (uFall.x > 0.) {
          // Sternschnuppe: läuft von uFrom nach uTo und zieht einen verblassenden Schweif nach
          vec3 way = uTo - uFrom; float k = dot(d - uFrom, way) / dot(way, way), tail = (uFall.x * 1.35 - k) / .5; vec3 off = d - uFrom - way * k;
          if (tail > 0. && tail < 1. && k > 0.) col += vec3(.85, .92, 1.) * exp(-dot(off, off) * 2.6e6) * pow(1. - tail, 2.) * sin(uFall.x * 3.1416) * 2.4;
        }
        #endif
        #ifdef AURORA
        if (d.y > .01) col += aurora(d) * uAurora;
        #endif
        #endif
        #ifdef FLEECE
        vec4 fl = fleece(d, s); OVER(fl.rgb, fl.a * uFleece * uDisc)
        #endif
        float day = 1. - uStars;
        vec2 p = d.xz / (d.y + ${f(0.13)}) * .9;
        float n = deck(p), n2 = deck(p + uSun.xz * .22);
        float a = smoothstep(uDeck.x, uDeck.x + .17, n) * smoothstep(uDeck.y * .06, .09 + uDeck.y * .12, d.y);
        float lit = clamp(.55 + (n - n2) * 5., 0., 1.) * mix(1., .55, smoothstep(uDeck.x + .1, uDeck.x + .4, n));
        vec3 cc = mix(uDark, uLit, lit) + uSunCol * pow(s, 10.) * .35 * uDisc * (1. - a * .5) * day;
        cc = mix(uHor, cc, smoothstep(0., .16, d.y));
        OVER(cc, a * .94)
        #ifdef BANKS
        stepX = turning(d, dFdx(d)); stepY = turning(d, dFdy(d));
        if (d.y > 0. && d.y < .3) {
          float t0 = atan(d.x, -d.z) / 6.2832, sunTurn = atan(uSun.x, -uSun.z) / 6.2832; vec2 q = vec2(t0, asin(d.y));
          vec2 to = vec2(1.2 * sin((sunTurn - t0) * 6.2832), asin(clamp(uSun.y, 0., 1.)) - q.y + .12); to /= length(to) + .05;
          float near = smoothstep(.86, 1., s) * day * uDisc; vec2 b; float l;
          ${banks
            .map(
              (
                b,
              ) => `if (q.y < ${f(b.base + b.tall * 1.5)}) { b = bank(q, ${f(b.base)}, ${f(b.tall)}, ${f(b.round)}, ${f(b.speed)}, ${f(b.seed)});
            if (b.y > .003) {
              l = bank(q + to * vec2(${f((0.22 * b.tall) / 6.2832)}, ${f(0.22 * b.tall)}), ${f(b.base)}, ${f(b.tall)}, ${f(b.round)}, ${f(b.speed)}, ${f(b.seed)}).x;
              l = clamp(.56 + (b.x - l) * .95, 0., 1.) * mix(.3, 1., smoothstep(-.05, .42, (q.y - ${f(b.base)}) / ${f(b.tall)})) + .12; l *= 1. - near * .75 * smoothstep(.1, .7, b.x);
              l *= 1. - .5 * uStars; vec3 cb = mix(uDark, uLit, l * l * (3. - 2. * l)); cb = mix(cb, uHor, ${f(b.haze)});
              // Gegen die Sonne leuchten die dünnen Ränder auf
              cb += uSunCol * near * pow(1. - smoothstep(0., .55, b.x), 2.) * 1.5 + uSunCol * pow(s, 10.) * .22 * uDisc * day;
              OVER(cb, (1. - (1. - b.y) * (1. - b.y * near)) * ${f(1 - b.haze * 0.12)}) } }`,
            )
            .join('\n          ')}
        }
        #endif
        #ifdef SCUD
        // Bei schlechtem Wetter jagen dunkle Fetzen unter der grauen Decke entlang
        vec2 r = d.xz / (d.y + .2) * 1.5 - uWay.xy * 2.6; r += (texture2D(uNoise, r * .2).rg - .5) * .5; float rag = texture2D(uNoise, r * vec2(.2, .3)).r * .6 + texture2D(uNoise, r * vec2(.6, .8) + uWay.z * 2.).g * .4;
        OVER(mix(uDark, uHor, .25) * .82, smoothstep(.5, .72, rag) * smoothstep(.03, .2, d.y) * .5)
        #endif
        // Nebel am Boden verschluckt den Himmel dicht über dem Horizont
        OVER(uHor, uHaze * smoothstep(.2, .05, d.y + (texture2D(uNoise, vec2(atan(d.x, -d.z) * .3 + uTime * .002, .3)).r - .5) * .13))
        #ifdef VEIL
        gl_FragColor = vec4(col, 1. - seen);
        #else
        gl_FragColor = vec4(col, 1.);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(8000, 48, 24), mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  const domes = [mesh],
    towards = (turn, el) => [Math.sin(turn) * Math.cos(el), Math.sin(el), -Math.cos(turn) * Math.cos(el)];
  let wait = 5 + Math.random() * 8;
  /** Alle halbe Minute fällt dort eine Sternschnuppe, wo man beim Spielen hinschaut. */
  const fall = (dt) => {
    const k = uniforms.uFall.value;
    if ((wait -= dt) > 0) return;
    if (!k.x) {
      const turn = (Math.random() - 0.5) * 0.5,
        side = Math.random() < 0.5 ? -1 : 1,
        el = 0.15 + Math.random() * 0.07;
      uniforms.uFrom.value.set(...towards(turn, el));
      uniforms.uTo.value.set(...towards(turn + side * (0.12 + Math.random() * 0.1), el - 0.05 - Math.random() * 0.04));
    }
    k.x += dt / 0.9;
    if (k.x < 1) return;
    k.x = 0;
    wait = 16 + Math.random() * 22;
  };
  return {
    mesh,
    uniforms,
    clouds,
    veil(dir, size = 12) {
      const v = mat.clone(),
        cap = new THREE.SphereGeometry(6000, 24, 12, 0, 2 * Math.PI, 0, (size * Math.PI) / 360),
        o = new THREE.Mesh(cap, v);
      cap.applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()),
      );
      v.uniforms = uniforms;
      v.defines = { ...mat.defines, VEIL: 1 };
      delete v.defines.AURORA;
      Object.assign(v, { transparent: true, premultipliedAlpha: true, blending: THREE.NormalBlending });
      o.renderOrder = -7;
      o.frustumCulled = false;
      domes.push(o);
      return o;
    },
    update(dt, camera) {
      uniforms.uTime.value += dt;
      clouds.update(dt);
      if (a.stars > 0.5) fall(dt);
      for (const o of domes) o.position.copy(camera.position);
    },
  };
}
