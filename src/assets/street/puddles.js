import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceMaterial } from '../../core/materials.js';
import { createMirror, MIRROR_GLSL } from '../../world/mirror.js';
import { clamp } from '../../core/noise.js';
import { createDroplets } from '../droplets.js';

/** Umriss: unregelmäßig wie eine Senke im Pflaster. Rechnung in JS und GLSL gleich, damit der Ball genau dort platscht, wo man Wasser sieht. */
const edge = (t, s) => 1 + 0.15 * Math.sin(2 * t + s) + 0.11 * Math.sin(3 * t + s * 2.3) + 0.035 * Math.sin(5 * t - s);
/** Saatzahl einer Pfütze, und wie viel eher sie austrocknet als die tiefste (0..1). */
const seedOf = (i) => i * 2.1 + 0.7,
  hold = (i) => (seedOf(i) * 3.7) % 1;
const EDGE =
  'float edge(float t, float s){ return 1. + .15 * sin(2. * t + s) + .11 * sin(3. * t + s * 2.3) + .035 * sin(5. * t - s); }';

/**
 * Pfützen auf dem Boden: spiegeln die Lichter, der Regen macht Ringe, und wenn ein Ball oder ein Schuh hineinkommt, spritzt es.
 *   list: [x, z, halbe Breite, halbe Länge] je Pfütze (Meter), rain 0..1: wie dicht die Regenringe sind, glow: Farbe der Lichter ringsum
 *   clear 0..1: wie viel vom Boden durchscheint, tint: Farbe des Spiegelbilds, drying: Füllstand aus `shared.uPool`, trocknen vom Rand her
 *   covers(x, z): liegt dort Wasser?, hit({ x, z }, size, [dx, dz]): Spritzer und ein Ring, der über die Pfütze läuft
 */
export function createPuddles(
  shared,
  list,
  { rain = 1, glow = '#ffb765', clear = 0, tint = '#ffe9cb', drying = false } = {},
) {
  const object = new THREE.Group(),
    drops = createDroplets(),
    mirror = createMirror(),
    pool = drying ? shared.uPool : { value: 1 },
    uRain = { value: rain },
    /** Wie groß die Pfütze gerade ist, 0..1. Tiefe Senken halten sich länger. Rechnung wie im Shader. */
    fill = (i) => Math.sqrt(clamp(pool.value * (1 + 0.5 * hold(i)) - 0.5 * hold(i))),
    // xy: Ort des letzten Treffers, z: Sekunden danach, w: Stärke
    hits = [new THREE.Vector4(0, 0, 99, 0), new THREE.Vector4(0, 0, 99, 0)],
    geo = mergeGeometries(
      list.map(([x, z, w, l], i) => {
        const g = new THREE.PlaneGeometry(w * 2.9, l * 2.9).rotateX(-Math.PI / 2).translate(x, 0, z),
          n = g.attributes.position.count;
        g.setAttribute('pool', new THREE.Float32BufferAttribute(Array(n).fill([x, z, w, l]).flat(), 4));
        g.setAttribute('seed', new THREE.Float32BufferAttribute(Array(n).fill(seedOf(i)), 1));
        return g;
      }),
    ),
    mat = surfaceMaterial(shared, {
      color: '#0d1014',
      roughness: 0.04,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      key: 'puddles',
      uniforms: {
        ...mirror.uniforms,
        uHits: { value: hits },
        uRain,
        uPool: pool,
        uClear: { value: clear },
        uTint: { value: new THREE.Color(tint) },
        uGlow: { value: new THREE.Color(glow) },
      },
      vertexPars: 'attribute vec4 pool; attribute float seed; varying vec4 vPool; varying float vSeed;',
      vertex: 'vPool = pool; vSeed = seed;',
      pars: `varying vec4 vPool; varying float vSeed; uniform vec4 uHits[2]; uniform float uRain; uniform float uPool, uClear; uniform vec3 uGlow, uTint; ${MIRROR_GLSL} ${EDGE}
        vec2 ring(vec2 p, vec2 c, float r, float w, float k){ vec2 d = p - c; float l = length(d) + 1e-4, q = (l - r) / w; return d / l * k * q * exp(-q * q); }
        vec2 drops(vec2 p, float size, float s){ vec2 q = p / size + s, i = floor(q), o = vec2(0.); vec4 h = fract(sin(vec4(dot(i, vec2(12.98, 78.2)), dot(i, vec2(39.3, 11.1)), dot(i, vec2(73.1, 52.2)), dot(i, vec2(27.6, 57.5)))) * 43758.5);
          float t = fract(uTime * (.9 + h.z * .5) + h.w); if (fract(h.z * 7.7 + floor(uTime * (.9 + h.z * .5) + h.w) * .37) < uRain) o = ring(p, (i - s + .3 + .4 * h.xy) * size, t * size * .3, .012, (1. - t) * (1. - t)); return o; }`,
      surface: /* glsl */ `vec2 p = vWPos.xz, e = (p - vPool.xy) / vPool.zw; float hold = fract(vSeed * 3.7), full = sqrt(clamp(uPool * (1. + .5 * hold) - .5 * hold, 0., 1.)); if (full < .04) discard; float far = length(e) / edge(atan(e.y, e.x), vSeed) / full, px = fwidth(far) + .001;
        vec4 n = texture2D(uNoise, p * 1.3); far += (n.g - .5) * .07;
        float water = 1. - smoothstep(1. - px - .03, 1. + px, far), damp = 1. - smoothstep(1., 1.3, far);
        vec2 w = drops(p, .34, 0.) + drops(p, .27, 5.3) * .8 + (texture2D(uNoise, p * .9 + uTime * .05).rg - .5) * .1;
        for (int i = 0; i < 2; i++) { vec4 h = uHits[i]; if (h.z < 2.5) for (int k = 0; k < 3; k++) { float r = h.z * 1.05 - float(k) * .11; if (r > 0.) w += ring(p, h.xy, r, .035, h.w * exp(-h.z * 1.5) * (1. - .28 * float(k)) * 1.6); } }
        vec3 V = normalize(cameraPosition - vWPos); vec3 up = normalize(vec3(-w.x * .5, 1., -w.y * .5)); float fr = .03 + .97 * pow(1. - max(dot(V, up), 0.), 5.);
        col = mix(vec3(.02, .022, .026), vec3(.012, .014, .018), water); rough = mix(.35, .03, water); diffuseColor.a = max(water * mix(.9, .5, uClear), damp * .45 * full);
        // Himmel und beleuchtete Häuserzeilen, wie sie das Wasser an dieser Stelle zeigt: Jede kleine Welle fängt kurz ein Licht
        vec3 R = reflect(-V, up); float house = smoothstep(.08, .5, abs(R.x)), spark = smoothstep(.05, .5, length(w));
        totalEmissiveRadiance += (mirrored(vWPos + vec3(w.x, 0., w.y) * .55, .004) * uTint * min(1., fr * 1.5 + .12) + uGlow * (house * .16 + spark * .5)) * water * mix(1., 1.8, uClear);`,
    }),
    mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.004;
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  mirror.attach(mesh);
  object.add(mesh, drops.object);
  let n = 0;
  return {
    object,
    covers: (x, z) =>
      list.some(([a, b, w, l], i) => {
        const k = fill(i);
        const u = (x - a) / w,
          v = (z - b) / l;
        return Math.hypot(u, v) < edge(Math.atan2(v, u), seedOf(i)) * 0.97 * k;
      }),
    hit({ x, z }, size = 1, dir) {
      hits[n++ % hits.length].set(x, z, 0, Math.min(1.4, 0.55 + 0.5 * size));
      drops.burst({ x, y: 0.01, z }, size, dir);
    },
    /** `wet`: Stärke des Regens, wenn sie sich ändert. */
    update(dt, wet = rain) {
      uRain.value = wet;
      mesh.visible = pool.value > 0;
      for (const h of hits) h.z += dt;
      drops.update(dt);
    },
  };
}
