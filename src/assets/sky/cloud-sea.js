import * as THREE from 'three';
import { noiseTexture, clamp } from '../../core/noise.js';
import { quality } from '../../core/quality.js';

/** Höhe der Wolkendecke am Punkt p (Meter): große Wogen, darauf runde Quellwolken mit Furchen dazwischen, 0..1. */
const HEIGHT_GLSL = /* glsl */ `
  uniform sampler2D uNoise; uniform vec2 uDrift; uniform float uSwell;
  // Quellwolken: umgekehrte Grate geben runde Ballen mit weichen Furchen. \`l\`: je größer, desto weicher
  float billow(vec2 p, float l){ float a = 1. - textureLod(uNoise, p, l).a; return a * a * (3. - 2. * a); }
  float puffs(vec2 p, float far){ vec2 q = p + uDrift; q += (textureLod(uNoise, q * .0009, 3.).gb - .5) * 34.;
    return textureLod(uNoise, q * .00055, 2.).r * .4 + billow(q * .0011, 2.9 + far) * .36 + billow(q * .0037 + .3, 2.8 + far) * .18 + textureLod(uNoise, q * .0085 + .7, 2.6 + far).g * .1; }`;

/**
 * Meer aus Wolken, von oben gesehen. Eine gewölbte Decke, die langsam zieht, darüber ein paar durchsichtige Schichten, damit ihre Ränder flauschig sind.
 *   y: mittlere Höhe, swell: Höhenunterschied in Metern, size: Ausdehnung, color/shade: Farbe im Licht und in den Furchen
 *   flash(x, z, power): Blitz im Innern der Wolken, zum Beispiel für ein Gewitter unter dem Platz
 *   puff(x, z): kleines Loch mit aufsteigendem Wölkchen, wo etwas hineinfällt
 */
export function createCloudSea(a, { y = -14, swell = 22, size = 5200, color, shade, speed = 1 } = {}) {
  const group = new THREE.Group(),
    flashes = [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 160)),
    uniforms = {
      uNoise: { value: noiseTexture() },
      uDrift: { value: new THREE.Vector2(310, 90) },
      uSwell: { value: swell },
      uLift: { value: 0 },
      uTime: { value: 0 },
      uSun: { value: a.lightDir },
      uSunCol: { value: a.sun.clone().multiplyScalar(a.sunPower) },
      uLit: { value: new THREE.Color(color ?? a.cloudLight) },
      uShade: { value: new THREE.Color(shade ?? a.cloudDark) },
      uHor: { value: a.horizon },
      uAmb: { value: a.ambient },
      uFlash: { value: flashes },
    };
  const n = Math.round(200 * quality.grid),
    warp = (t) => Math.sign(t) * (0.035 * Math.abs(t) + 0.965 * Math.abs(t) ** 3),
    pos = [],
    ix = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      pos.push(warp((i / n) * 2 - 1) * size, 0, -70 + warp((j / n) * 2 - 1) * size);
      if (i < n && j < n) {
        const k = j * (n + 1) + i;
        ix.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
      }
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(ix);
  const layer = (i, layers) =>
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uShell: { value: i } },
      transparent: i > 0,
      depthWrite: i === 0,
      fog: false,
      vertexShader: /* glsl */ `
        ${HEIGHT_GLSL} uniform float uShell; varying vec3 vP;
        void main(){ vec3 p = position; float near = smoothstep(1500., 200., length(p.xz));
          p.y = (puffs(p.xz, .4) - .5) * uSwell * 2. + uShell * mix(2.2, .85, near); vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        ${HEIGHT_GLSL} uniform float uShell, uAmb, uTime; uniform vec3 uSun, uSunCol, uLit, uShade, uHor; uniform vec4 uFlash[3]; varying vec3 vP;
        void main(){
          vec3 V = cameraPosition - vP; float dist = length(V); V /= dist;
          float e = clamp(dist * .02, 1.6, 26.), far = clamp(dist / 900., 0., 2.), h = puffs(vP.xz, far), hx = puffs(vP.xz + vec2(e, 0.), far), hz = puffs(vP.xz + vec2(0., e), far);
          vec3 N = normalize(vec3(h - hx, e / (uSwell * 2.), h - hz));
          float alpha = 1.;
          ${
            i
              ? `vec2 q = (vP.xz + uDrift) * .024; float f = texture2D(uNoise, q + uTime * .0012).g * .6 + texture2D(uNoise, q * 2.7 - uTime * .002).r * .4;
          alpha = smoothstep(${(0.36 + (i / layers) * 0.3).toFixed(2)}, ${(0.62 + (i / layers) * 0.3).toFixed(2)}, f) * ${(0.62 - 0.1 * i).toFixed(2)} * smoothstep(2600., 700., dist);
          if (alpha < .01) discard;`
              : ''
          }
          vec2 g = (vP.xz + uDrift) * .017; float wool = texture2D(uNoise, g).g * .5 + texture2D(uNoise, g * 3.1).r * .3 + texture2D(uNoise, g * 7.).g * .2; N = normalize(N + vec3(wool - .5, 0., texture2D(uNoise, g + .37).g - .5) * .55 * smoothstep(900., 60., dist));
          // Wolken streuen das Licht im Innern: Auch die abgewandte Seite bleibt hell, nur die Furchen sind dunkel
          float wrap = clamp((dot(N, uSun) + .55) / 1.55, 0., 1.), deep = smoothstep(.3, .66, h + uShell * .012), sun = max(dot(-V, uSun), 0.);
          vec3 col = mix(uShade, uLit, .18 + .82 * deep * (.35 + .65 * wrap)) * (.35 + uAmb * .55);
          col += uLit * uSunCol * wrap * wrap * mix(.1, .3, deep);
          // dünne Ränder leuchten gegen die Sonne auf
          col += uSunCol * pow(sun, 5.) * pow(1. - max(dot(N, V), 0.), 2.) * .32 * deep;
          for (int k = 0; k < 3; k++) { vec4 f = uFlash[k]; if (f.z <= 0.) continue; float d = length(vP.xz - f.xy); col += vec3(.72, .8, 1.) * f.z * (exp(-d * d / (f.w * f.w)) * (1.35 - deep * .7) + .12 * exp(-d / (f.w * 2.6))); }
          col = mix(col, uHor, 1. - exp(-pow(dist / 2300., 1.6)));
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
  const layers = quality.clouds > 1 ? 5 : 3;
  for (let i = 0; i < layers; i++) {
    const m = new THREE.Mesh(geo, layer(i, layers));
    m.frustumCulled = false;
    m.renderOrder = i ? 1 + i * 0.01 : 0;
    group.add(m);
  }
  group.position.y = y;

  // Wölkchen, wo ein Ball verschwindet
  const puffs = Array.from({ length: 7 }, () => {
    const g = new THREE.Group(),
      u = { uNoise: uniforms.uNoise, uAge: { value: 9 }, uCol: uniforms.uLit, uSeed: { value: Math.random() } },
      m = new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        vertexShader: `uniform float uAge; varying vec2 vU; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * length(modelMatrix[0].xyz) * (1. + uAge * 1.9); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform sampler2D uNoise; uniform float uAge, uSeed; uniform vec3 uCol; varying vec2 vU;
          void main(){ vec2 p = vU - .5; float n = texture2D(uNoise, p * .35 + uSeed + uAge * .02).g; float d = length(p) * 2. + (n - .5) * 1.1;
            gl_FragColor = vec4(uCol, smoothstep(1., .25, d) * .75 * smoothstep(1.9, .3, uAge));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), m);
    q.renderOrder = 3;
    g.add(q);
    g.visible = false;
    group.add(g);
    return { g, u };
  });
  let next = 0;

  /** So hell sind die Wolken im Mittel, für Nebel vor anderen Dingen. */
  const haze = uniforms.uLit.value.clone().multiplyScalar(0.8).add(uniforms.uShade.value.clone().multiplyScalar(0.2));
  haze
    .multiplyScalar(0.35 + a.ambient * 0.55)
    .add(uniforms.uLit.value.clone().multiply(uniforms.uSunCol.value).multiplyScalar(0.1));

  return {
    group,
    y,
    haze,
    uniforms,
    flash(x, z, power = 1, wide = 160) {
      const f = flashes.reduce((p, q) => (q.z < p.z ? q : p));
      f.set(x, z, power, wide);
    },
    puff(x, z, up = 0, size = 1) {
      const p = puffs[next++ % puffs.length];
      p.g.position.set(x, up, z);
      p.g.scale.setScalar(size);
      p.g.visible = true;
      p.u.uAge.value = 0;
    },
    update(dt) {
      uniforms.uTime.value += dt;
      uniforms.uDrift.value.x += dt * 1.5 * speed;
      uniforms.uDrift.value.y += dt * 0.7 * speed;
      // Blitze flackern und verglimmen
      for (const f of flashes)
        if (f.z > 0) f.z = clamp(f.z - dt * (2.2 + f.z * 3) * (Math.random() < 0.12 ? -1.1 : 1), 0, 3);
      for (const p of puffs) {
        if (!p.g.visible) continue;
        p.u.uAge.value += dt;
        p.g.position.y += dt * 0.7;
        if (p.u.uAge.value > 1.9) p.g.visible = false;
      }
    },
  };
}
