import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { quality } from '../core/quality.js';
import { waveNormals, noiseTexture, rng } from '../core/noise.js';
import { reflecting } from './mirror.js';
import { CLOUD_SHADE_GLSL, noClouds } from './clouds.js';

/** Karte der Wassertiefe für `createWater`: `depth(x, z)` in Metern, rect: [xMin, zMin, Breite, Länge]. */
export function createBed(depth, rect, { stone = '#8d8b80', n = 256 } = {}) {
  const [x0, z0, w, l] = rect,
    data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++)
      data[(j * n + i) * 4] =
        255 * Math.min(1, Math.max(0, depth(x0 + ((i + 0.5) / n) * w, z0 + ((j + 0.5) / n) * l) / 5));
  const map = new THREE.DataTexture(data, n, n);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return { map, rect, stone };
}

/** Spiegelnde Wasserfläche mit Wellen, Regenkringeln und Nebel in der Ferne. `other`: zweite Farbe rechts der Linie `seam` (GLSL-Ausdruck aus p.y = z), wo zwei Meere aufeinandertreffen. `foam` 0..1: Schaumkronen bei Wind. `lamps`: so viele Lampen beleuchten das Wasser, siehe `lamps` im Ergebnis. `bed` aus `createBed`: klares Wasser, am Ufer sieht man die Steine am Grund. */
export function createWater(
  a,
  {
    y = -0.6,
    color = '#0b1a1c',
    size = 12000,
    waves = 1,
    other = null,
    seam = '0.',
    bed = null,
    lamps = 0,
    foam = 0,
  } = {},
) {
  // Der Blick auf den Grund kostet Rechenzeit, auf der niedrigsten Stufe entfällt er
  if (quality.scatter < 0.5) bed = null;
  const water = new Water(new THREE.PlaneGeometry(size, size), {
    textureWidth: quality.mirror,
    textureHeight: quality.mirror,
    waterNormals: waveNormals(),
    sunDirection: a.sunDir,
    sunColor: a.sun,
    waterColor: color,
    fog: true,
  });
  const u = water.material.uniforms;
  if (other) u.uOther = { value: new THREE.Color(other) };
  if (bed) {
    u.uBed = { value: bed.map };
    u.uRect = { value: new THREE.Vector4(...bed.rect) };
    u.uStone = { value: new THREE.Color(bed.stone) };
  }
  // Lampen über dem Wasser: Ort und Stärke, Richtung und Kosinus des Kegels (-1 = leuchtet rundum)
  const lights = Array.from({ length: lamps }, () => ({
    at: new THREE.Vector4(0, 0, 0, 0),
    to: new THREE.Vector4(0, -1, 0, -1),
    color: new THREE.Color('#ffc27a'),
  }));
  if (lamps) {
    u.uLampAt = { value: lights.map((l) => l.at) };
    u.uLampTo = { value: lights.map((l) => l.to) };
    u.uLampCol = { value: lights.map((l) => l.color) };
  }
  Object.assign(u, a.clouds?.uniforms ?? noClouds());
  // So viel Sonne liegt gerade auf dem Wasser, wandernde Wolkenschatten kommen im Shader dazu
  const glitter = a.stars > 0.5 ? 0 : a.dim * (a.glitter ?? 1);
  u.uGlitter = { value: glitter };
  u.uFoam = { value: foam };
  u.uNoise = { value: noiseTexture() };
  u.uRain = { value: a.rain };
  // Der Wind weht nach +x und schiebt die Wellen vor sich her, je stärker, desto schneller
  u.uRush = { value: 1 + 2.6 * Math.max(0, a.wind - 0.3) };
  u.uWaves = { value: waves * (0.75 + a.wind * 0.55) };
  const power = a.sunPower * (1 - a.stars * 0.3);
  u.uSunPow = { value: power };
  u.uSky = { value: a.horizon };
  u.normalSampler.value = waveNormals();
  water.material.fragmentShader = /* glsl */ `
    uniform sampler2D mirrorSampler, normalSampler, uNoise; uniform float time, uRain, uWaves, uRush, uSunPow, uFoam, uGlitter;${lamps ? ` uniform vec4 uLampAt[${lamps}], uLampTo[${lamps}]; uniform vec3 uLampCol[${lamps}];` : ''}
    uniform vec3 sunColor, sunDirection, eye, waterColor, uSky${other ? ', uOther' : ''}; ${bed ? 'uniform sampler2D uBed; uniform vec4 uRect; uniform vec3 uStone;' : ''} varying vec4 mirrorCoord, worldPosition;
    #include <common>
    #include <packing>
    #include <bsdfs>
    #include <fog_pars_fragment>
    #include <logdepthbuf_pars_fragment>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    vec2 nz(vec2 p, float s, vec2 v){ return texture2D(normalSampler, p / s + v * time).xy * 2. - 1.; }
    ${CLOUD_SHADE_GLSL}
    float rings(vec2 p){ vec2 c = floor(p), f = fract(p) - .5; float r = fract(sin(dot(c, vec2(12.9, 78.2))) * 43758.5), t = fract(time * 1.1 + r);
      f += (vec2(r, fract(r * 17.)) - .5) * .5; return sin(clamp((length(f) - t * .4) * 55., -3.14, 3.14)) * (1. - t); }
    ${
      bed
        ? `// Rund geschliffene Kiesel und Brocken: Farbe je Stein, dunkle Ritzen dazwischen
    vec3 pebbles(vec2 p){ vec2 c = floor(p), f = p - c; float a = 9., b = 9.; vec2 id = c;
      for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 o = vec2(float(i), float(j)), k = fract(sin(vec2(dot(c + o, vec2(127.1, 311.7)), dot(c + o, vec2(269.5, 183.3)))) * 43758.5); float d = length(o + .15 + k * .7 - f) * (.8 + .4 * k.x); if (d < a) { b = a; a = d; id = c + o; } else b = min(b, d); }
      return vec3(fract(sin(dot(id, vec2(12.98, 78.2))) * 43758.5), smoothstep(.02, .22, b - a), a); }`
        : ''
    }
    void main(){
      #include <logdepthbuf_fragment>
      vec2 p = worldPosition.xz; vec3 toEye = eye - worldPosition.xyz; float dist = length(toEye); vec3 V = toEye / dist;
      float sunny = uSunPow * cloudShade(p); float gust = smoothstep(.35, .7, texture2D(uNoise, p * .0022 + time * .0015).r);
      vec2 n = nz(p, 3.1, vec2(-.028, .019) * uRush) * .30 * smoothstep(90., 8., dist) + nz(p.yx, 9.7, vec2(-.014, -.017) * uRush) * .42 * smoothstep(420., 40., dist) + nz(p, 37., vec2(-.006, .008) * uRush) * .5 + nz(p.yx, 160., vec2(.0025, -.002) * uRush) * .35;
      n *= uWaves * (.35 + .75 * gust);
      if (uRain > 0. && dist < 60.) n += (rings(p * 2.3) + rings(p * 3.1 + 7.)) * .10 * uRain * (1. - dist / 60.);
      vec3 N = normalize(vec3(n.x * .22, 1., n.y * .22));
      float nv = max(dot(N, V), 0.); float fres = .025 + .975 * pow(1. - nv, 5.);
      vec2 off = N.xz * (.12 + 6. / max(dist, 20.)) * vec2(1.1, 1.6);
      vec2 uv = mirrorCoord.xy / mirrorCoord.w + off * .55;
      // Mehrere Proben, senkrecht verwischt wie auf echtem, leicht bewegtem Wasser
      vec2 sw = min(fwidth(uv), vec2(.02)) * vec2(.6, .5) + vec2(.0004, .0022); vec3 refl = vec3(0.); for (int i = 0; i < 5; i++) { float k = float(i) * .5 - 1.; refl += min(texture2D(mirrorSampler, uv + sw * vec2(k * (i == 1 || i == 3 ? -1. : 1.), k)).rgb, vec3(6.)); } refl /= 5.;
      vec3 H = normalize(V + sunDirection); float spec = pow(max(dot(N, H), 0.), 420.) * 9. + pow(max(dot(N, H), 0.), 70.) * .12;
      ${other ? `float sd = p.x - (${seam}) + (texture2D(uNoise, p * .011).r - .5) * 26.; vec3 tone = mix(waterColor, uOther, smoothstep(-5., 5., sd));` : 'vec3 tone = waterColor;'}
      vec3 body = tone * (.45 + sunny * .28) + uSky * .015;
      ${
        bed
          ? `vec2 bu = (p - uRect.xy) / uRect.zw; float inside = step(0., bu.x) * step(bu.x, 1.) * step(0., bu.y) * step(bu.y, 1.); float dep = mix(5., texture2D(uBed, clamp(bu, 0., 1.)).r * 5., inside);
      if (dep < 4.6) {
        // Der Grund wirkt durch die Brechung näher und schwimmt mit den Wellen
        vec2 gp = p - V.xz / max(V.y, .3) * min(dep, 1.4) * .22 + n * (.08 + .1 * dep); vec4 gn = texture2D(uNoise, gp * .09); float fade = smoothstep(75., 25., dist);
        // Kies, darin einzelne Brocken und Sandbänke
        vec3 s1 = pebbles(gp * 1.25 + gn.rg * .5), s2 = pebbles(gp * 4.2 + gn.gb * .6); float big = step(.66, s1.x) * smoothstep(.55, .48, s1.z);
        vec3 st = mix(vec3(.42 + .5 * s2.x) * mix(.62, 1., s2.y), vec3(.5 + .55 * fract(s1.x * 7.)) * smoothstep(.62, .2, s1.z) * 1.15, big); st = mix(st, vec3(.72 + .2 * gn.r), smoothstep(.5, .62, gn.b) * (1. - big) * .8); st = mix(vec3(.62), st, fade); st *= mix(vec3(1.), vec3(1.12, 1., .82), step(.6, fract(s1.x * 13. + s2.x * 5. * (1. - big)))) * (.55 + .8 * gn.g);
        vec3 through = exp(-dep * vec3(1.05, .34, .42)); body = mix(body, uStone * st * through * (.1 + sunny * .11) + tone * (1. - through) * .9, exp(-dep * .28));
        // Flaches Wasser am Rand ist fast durchsichtig, eine feine helle Kante zieht am Stein entlang
        refl += vec3(.5) * uSky * smoothstep(.16, .05, dep + n.x * .06) * .8;
      }`
          : ''
      }
      vec3 col = mix(body, refl, clamp(fres * 1.1, 0., 1.)) + sunColor * spec * sunny * .35 * getShadowMask();
      if (uGlitter > 0. && dist < 420.) {
        // Glitzern: Auf jeder kleinen Welle blitzt die Sonne kurz auf, zur Sonne hin dichter. Die Punkte sind überall nur ein, zwei Bildpunkte groß und sitzen auf den Schrägen der Wellen
        vec2 cell = exp2(ceil(log2(max(fwidth(p) * 1.6, vec2(.03))))); vec2 gq = p / cell, gc = floor(gq), gf = fract(gq) - .5; vec3 gh = fract(sin(vec3(dot(gc, vec2(127.1, 311.7)), dot(gc, vec2(269.5, 183.3)), dot(gc, vec2(419.2, 371.9)))) * 43758.5);
        float blink = pow(.5 + .5 * sin(time * (1.4 + 2.2 * gh.x) + gh.y * 40.), 26.), towards = .5 + .5 * dot(normalize(-V.xz), normalize(sunDirection.xz + 1e-4));
        float patch_ = smoothstep(.4, .64, texture2D(uNoise, p * .013 + time * .004).g * .6 + gust * .35);
        col += sunColor * blink * step(.55 - .4 * towards, gh.z) * smoothstep(.55, .1, length(gf)) * smoothstep(.12, .5, abs(n.x) + n.y * .6 + .1) * (.25 + .75 * fract(gh.z * 91.)) * patch_ * (.35 + towards) * smoothstep(420., 160., dist) * sunny * uGlitter * .8 * getShadowMask();
      }
      if (uFoam > 0. && dist < 260.) {
        // Schaumkronen: kurze Kämme quer zum Wind, die kommen und zerfallen, dahinter feine Streifen
        vec2 q = p + vec2(-time * 1.1, -time * .35); float crest = texture2D(uNoise, q * vec2(.05, .021)).r, froth = texture2D(uNoise, q * vec2(.42, .2)).g, grain = texture2D(uNoise, q * 1.7).b;
        float life = texture2D(uNoise, p * .017 + time * .02).g; float cap = smoothstep(.6, .72, crest + (life - .5) * .5) * smoothstep(.42, .62, froth) * smoothstep(.2, .6, grain + n.y * .3);
        float streak = smoothstep(.56, .8, texture2D(uNoise, vec2(p.y * .16 + p.x * .02, p.x * .012 - time * .01)).r) * .16;
        col = mix(col, uSky * 1.5 + sunColor * uSunPow * .1, clamp(cap * .85 + streak * gust, 0., 1.) * uFoam * smoothstep(260., 60., dist));
      }
      ${
        lamps
          ? `for (int i = 0; i < ${lamps}; i++) { vec4 at = uLampAt[i]; if (at.w <= 0.) continue; vec3 L = at.xyz - worldPosition.xyz; float d2 = dot(L, L); L /= sqrt(d2);
        float cone = uLampTo[i].w < 0. ? 1. : smoothstep(uLampTo[i].w, mix(uLampTo[i].w, 1., .6), dot(-L, uLampTo[i].xyz)); if (cone <= 0.) continue;
        vec3 M = normalize(vec3(n.x * .5, 1., n.y * .5)); float hit = pow(max(dot(M, normalize(V + L)), 0.), 90.) * 2.2 + max(dot(M, L), 0.) * (.05 + .06 * texture2D(uNoise, p * .8 + n).r);
        col += uLampCol[i] * at.w * cone * hit / (1.5 + d2); }`
          : ''
      }
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;
  // Nebel vor der Tonwertkurve mischen, damit Wasser und Hügel in der Ferne gleich aussehen.
  water.material.fragmentShader = water.material.fragmentShader.replace(
    '#include <tonemapping_fragment>\n      #include <colorspace_fragment>\n      #include <fog_fragment>',
    '#include <fog_fragment>\n      #include <tonemapping_fragment>\n      #include <colorspace_fragment>',
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = y;
  water.receiveShadow = true;
  water.geometry.addEventListener('dispose', () => u.mirrorSampler.value.renderTarget?.dispose());
  // Die Kamera steht im Spiel fest, deshalb reicht es, die Spiegelung in jedem zweiten oder dritten Bild zu zeichnen
  const draw = water.onBeforeRender,
    last = new THREE.Matrix4();
  let n = 0;
  reflecting(water, (renderer, world, camera, force) => {
    // Andere Spiegel im selben Bild schauen von unten herauf
    if (camera.matrixWorld.elements[13] < y) return;
    const moved = !last.equals(camera.matrixWorld);
    if (!force && n++ % (quality.mirrorEvery + (quality.relief ?? 0) * 2) && !(moved && quality.mirrorEvery < 3))
      return;
    last.copy(camera.matrixWorld);
    draw(renderer, world, camera);
  });
  return {
    mesh: water,
    y,
    /** Je Lampe `at` (x, y, z, Stärke), `to` (Richtung, Kosinus des Kegels) und `color`. */
    lamps: lights,
    update(dt) {
      u.time.value += dt;
      u.uSunPow.value = power * (a.clouds?.light ?? 1);
    },
  };
}

/** Spritzer und Ringe, wenn etwas ins Wasser fällt. */
export function createSplashes(parent, waterY) {
  const r = rng(9),
    items = [],
    dropGeo = new THREE.SphereGeometry(0.035, 6, 5),
    ringGeo = new THREE.RingGeometry(0.88, 1, 48).rotateX(-Math.PI / 2);
  const dropMat = new THREE.MeshStandardMaterial({
    color: '#dfeaf0',
    roughness: 0.1,
    transparent: true,
    opacity: 0.85,
  });
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    g.visible = false;
    parent.add(g);
    const rings = [0, 1, 2].map(() => {
      const m = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: '#cfdde2', transparent: true, depthWrite: false }),
      );
      g.add(m);
      return m;
    });
    const drops = Array.from({ length: 26 }, () => {
      const m = new THREE.Mesh(dropGeo, dropMat);
      g.add(m);
      return { m, v: new THREE.Vector3() };
    });
    items.push({ g, rings, drops, t: 9 });
  }
  let next = 0;
  return {
    at(x, z, size = 1) {
      const s = items[next++ % items.length];
      s.t = 0;
      s.g.visible = true;
      s.g.position.set(x, waterY, z);
      s.g.scale.setScalar(size);
      for (const d of s.drops) {
        const a = r() * 7,
          k = r() * 1.3;
        d.v.set(Math.cos(a) * k, 2 + r() * 3, Math.sin(a) * k);
        d.m.position.set(0, 0, 0);
        d.m.visible = true;
      }
    },
    update(dt) {
      for (const s of items)
        if (s.g.visible) {
          s.t += dt;
          if (s.t > 2.6) s.g.visible = false;
          for (const d of s.drops) {
            d.v.y -= 9.8 * dt;
            d.m.position.addScaledVector(d.v, dt);
            d.m.visible = d.m.position.y > -0.02;
          }
          s.rings.forEach((m, i) => {
            const t = Math.max(0, s.t - i * 0.28);
            m.scale.setScalar(0.1 + t * 1.3);
            m.position.y = 0.02 + i * 0.002;
            m.material.opacity = t > 0 ? Math.max(0, 0.55 - t * 0.27) : 0;
          });
        }
    },
  };
}
