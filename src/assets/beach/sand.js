import * as THREE from 'three';
import { quality, thin } from '../../core/quality.js';
import { surfaceMaterial, canvasTexture } from '../../core/materials.js';
import { LINES_GLSL } from '../../world/court.js';
import { fbm, rng, smoothstep } from '../../core/noise.js';

/**
 * Sandstrand aus einer Höhenfunktion, in der Mitte fein, außen grob. Das Spielfeld ist mit einem Stock in den Sand gezogen.
 * area: [xMin, xMax, zMin, zMax], waterY: bis dorthin wird der Sand nass, drift: Sandfahnen im Wind 0..1.
 */
export function createBeach(shared, { height, area, ...look }) {
  const axis = (lo, hi, from, near) => {
    const a = [];
    for (let v = from; v <= near; v += 0.6) a.push(v);
    let s = 0.6;
    for (let v = near + s; v < hi; v += s) {
      a.push(v);
      s *= 1.06;
    }
    a.push(hi);
    s = 0.6;
    for (let v = from - s; v > lo; v -= s) {
      a.unshift(v);
      s *= 1.06;
    }
    a.unshift(lo);
    return a;
  };
  const xs = axis(area[0], area[1], -26, 26),
    zs = axis(area[2], area[3], Math.max(-84, area[2]), 40),
    pos = [],
    ix = [],
    n = xs.length;
  zs.forEach((z, j) =>
    xs.forEach((x, i) => {
      pos.push(x, height(x, z), z);
      if (i && j) {
        const a = (j - 1) * n + i - 1;
        ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    }),
  );
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, beachMaterial(shared, look));
  m.receiveShadow = true;
  return m;
}

/** Aufgeworfener Sand unter einer Schräge aus `createIncline`, an den Seiten und hinten weich abfallend. `look` wie bei `createBeach`. */
export function createMound(shared, { from, end, half, height }, look) {
  const side = 3,
    back = 4,
    geo = new THREE.PlaneGeometry(2 * (half + side), from + 1 - (end - back), 72, 72).rotateX(-Math.PI / 2);
  geo.translate(0, 0, (from + 1 + end - back) / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      out = smoothstep(half + side - 0.3, half, Math.abs(x) + (fbm(z * 0.5, x > 0 ? 3 : 9, 2) - 0.2) * 0.8),
      h = height(z) * (Math.abs(x) < half ? 1 : out) * smoothstep(end - back + 0.2, end - 0.3, z);
    // Am Rand taucht der Hang in den Strand ein
    p.setY(i, h - 0.08 * (1 - smoothstep(0, 0.12, h)));
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, beachMaterial(shared, look));
  m.castShadow = m.receiveShadow = true;
  return m;
}

function beachMaterial(
  shared,
  { waterY, sand = '#d9c49a', wet = '#8f7a58', line = '#6e573a', drift = 0.5, court = true },
) {
  const c = (v) => ({ value: new THREE.Color(v) });
  return surfaceMaterial(shared, {
    roughness: 0.95,
    key: `beach${court}`,
    uniforms: { cSand: c(sand), cWet: c(wet), cLine: c(line), uWaterY: { value: waterY }, uDrift: { value: drift } },
    pars: `uniform vec3 cSand, cWet, cLine; uniform float uWaterY, uDrift;\n${LINES_GLSL}`,
    surface: /* glsl */ `
      vec2 p = vWPos.xz, w = max(fwidth(p), vec2(.002)); float px = max(w.x, w.y), nearF = smoothstep(.09, .015, px), midF = smoothstep(.4, .06, px);
      vec4 big = texture2D(uNoise, p * .021), mid = texture2D(uNoise, p * .17 + .2), fine = texture2D(uNoise, p * 1.3), grain = texture2D(uNoise, p * 6.);
      col = cSand * (.80 + .22 * big.r + .16 * mid.g); col *= mix(1., .82 + .36 * grain.b, nearF);
      // zertretener Sand: weiche Mulden, rund ums Feld mehr
      float trod = smoothstep(11., 7., abs(p.x)) * smoothstep(20., 15., abs(p.y)), pit = smoothstep(.5, .72, fine.r * .55 + mid.r * .5); col *= 1. - pit * .16 * midF * (.4 + .6 * trod);
      // Windrippeln quer zum Wind, wo niemand läuft
      float rip = sin(p.x * 24. + mid.r * 11. + big.g * 26.) * .5 + .5; rip *= (1. - trod * .85) * smoothstep(.3, .55, big.g + mid.b * .2); col *= 1. - rip * .2 * midF; col = mix(col, cSand * 1.2, smoothstep(.75, 1., rip) * .25 * midF);
      // helle, trockene Verwehungen und dunklere, festere Stellen, dazu Muschelbruch
      col *= .9 + .28 * smoothstep(.3, .7, texture2D(uNoise, p * vec2(.05, .09) + .7).g); vec2 sc = floor(p * 9.); float sh = fract(sin(dot(sc, vec2(12.98, 78.2))) * 43758.5); vec2 so = (fract(p * 9.) - .5 - (vec2(fract(sh * 57.), fract(sh * 91.)) - .5) * .6); float shell = step(.965, sh) * smoothstep(.17, .1, length(so * vec2(1., 1.5))) * smoothstep(.05, .012, px) * smoothstep(5., 7.5, max(abs(p.x), abs(p.y) - 8.)); col = mix(col, mix(vec3(.82, .76, .68), vec3(.34, .27, .24), step(.5, fract(sh * 33.))), shell * .85);
      ${
        court
          ? `vec2 q = p + (vec2(texture2D(uNoise, p * .23).r, texture2D(uNoise, p.yx * .23 + .5).r) - .5) * .11 + (fine.rg - .5) * .016;
      float groove = courtLinesWide(q, w, .035), rim = max(courtLinesWide(q, w * 1.5, .1) - groove, 0.); float bury = smoothstep(.44, .68, texture2D(uNoise, vec2(p.x * .13 - uTime * .035, p.y * .4)).b) * uDrift; groove *= 1. - bury * .6; rim *= 1. - bury * .5; col = mix(col, cLine * (.8 + .4 * grain.b), groove * (.86 - .2 * fine.b)); col = mix(col, col * 1.2 + .03, rim * .75);`
          : 'float groove = 0., rim = 0.;'
      }
      // Sand, der im Wind über den Boden zieht: lange, schnelle Schleier in Böen, auch quer über die Linien
      float gust = smoothstep(.36, .6, texture2D(uNoise, vec2(p.x * .016 - uTime * .1, p.y * .03 + uTime * .006)).g);
      vec2 sway = vec2(0., sin(p.x * .35 + uTime * .9) * .03 + sin(p.x * .11 - uTime * .5) * .05);
      float fly = smoothstep(.57, .76, texture2D(uNoise, vec2(p.x * .035 - uTime * .27, p.y * .3) + sway).r * .62 + texture2D(uNoise, vec2(p.x * .1 - uTime * .62, p.y * 1.1) + sway * 2.).g * .45);
      col = mix(col, cSand * 1.5 + .04, fly * uDrift * (.2 + .8 * gust));
      float damp_ = smoothstep(.62, .12, vWPos.y - uWaterY + (big.r - .5) * .3 + (mid.r - .5) * .12); col = mix(col, cWet * (.85 + .3 * mid.g), damp_ * .85); float shine = smoothstep(.3, .02, vWPos.y - uWaterY);
      // Spülsaum aus Tang und Muschelstückchen
      float wrack = smoothstep(.12, .0, abs(vWPos.y - uWaterY - .42 + (mid.r - .5) * .22)) * smoothstep(.62, .86, texture2D(uNoise, p * vec2(.7, 1.9)).a) * smoothstep(.42, .6, mid.g) * midF; col = mix(col, vec3(.13, .11, .06), wrack * .6);
      rough = mix(.96, .22, max(shine, damp_ * .25)); col *= 1. - uWet * .3; bump = (fine.r * .022 + mid.r * .05 * (.4 + trod) - pit * .02 + rip * .012 - groove * .011 + rim * .006) * midF * (1. - damp_ * .7);`,
  });
}

/**
 * Körner, die der Wind von links nach rechts dicht über den Boden treibt. Bewegt sich ganz auf der Grafikkarte.
 * area: [xMin, xMax, zMin, zMax], speed: Meter pro Sekunde.
 */
export function createSandStream(shared, { area, count = 700, speed = 7, color = '#efdcb4', opacity = 0.75 } = {}) {
  const n = Math.round(count * Math.max(0.5, quality.scatter)),
    r = rng(31),
    g = new THREE.InstancedBufferGeometry(),
    seeds = new Float32Array(n * 4),
    [x0, x1, z0, z1] = area;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < seeds.length; i++) seeds[i] = r();
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  g.instanceCount = n;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: shared.uTime,
        uNoise: shared.uNoise,
        uColor: { value: new THREE.Color(color) },
        uA: { value: opacity },
      },
      vertexShader: /* glsl */ `attribute vec4 aSeed; uniform float uTime; uniform sampler2D uNoise; varying float vA; varying vec2 vU;
        void main(){
          float w = ${(x1 - x0).toFixed(1)}, v = ${speed.toFixed(1)} * (.7 + .6 * aSeed.z), u = fract(aSeed.x + uTime * v / w), x = ${x0.toFixed(1)} + u * w;
          float z = ${z0.toFixed(1)} + aSeed.y * ${(z1 - z0).toFixed(1)} + sin(x * .4 + aSeed.w * 6.) * .3;
          // Die meisten hüpfen knapp über dem Boden, in Böen sind es mehr
          float hop = .015 + aSeed.w * aSeed.w * .32 * abs(sin(x * (.9 + aSeed.z) + aSeed.y * 40.));
          float gust = smoothstep(.3, .62, textureLod(uNoise, vec2(x * .016 - uTime * .1, z * .03 + uTime * .006), 0.).g);
          vA = smoothstep(0., .1, u) * smoothstep(1., .9, u) * (.25 + .75 * gust); vU = position.xy + vec2(.5, 0.);
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(x + position.x * (.25 + .5 * aSeed.z), hop + position.y * .022, z, 1.);
        }`,
      fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uA; varying float vA; varying vec2 vU;
        void main(){ gl_FragColor = vec4(uColor, uA * vA * smoothstep(0., .6, vU.x) * smoothstep(1., .85, vU.x));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 2;
  return m;
}

/** Büschel aus Strandhafer oder Wiesengras, die sich im Wind biegen. `places`: [x, y, z], `size`: Höhe in Metern, `dry` 0..1: wie viel davon vertrocknet ist, `blades`: Halme je Büschel. */
export function createDuneGrass(shared, all, { color = '#a3a268', wind = 1, size = 1, dry = 0.6, blades = 16 } = {}) {
  const places = thin(all, quality.scatter),
    r = rng(12),
    p = [],
    ix = [],
    up = [];
  for (let i = 0; i < blades; i++) {
    const a = r() * 6.283,
      l = 0.55 + r() * 0.5,
      b = 0.12 + r() * 0.35,
      w = 0.012 * Math.max(1, 16 / blades / size ** 0.5),
      k = p.length / 3;
    for (let s = 0; s <= 3; s++) {
      const t = s / 3,
        d = 0.07 + b * t * t;
      for (const e of [-1, 1]) {
        p.push(
          Math.cos(a) * d - Math.sin(a) * e * w * (1 - t * 0.9),
          l * t,
          Math.sin(a) * d + Math.cos(a) * e * w * (1 - t * 0.9),
        );
        up.push(0, 1, 0);
      }
      if (s) ix.push(k + s * 2 - 2, k + s * 2 - 1, k + s * 2, k + s * 2 - 1, k + s * 2 + 1, k + s * 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3));
  g.setIndex(ix);
  const m = new THREE.InstancedMesh(
      g,
      surfaceMaterial(shared, {
        color,
        roughness: 0.9,
        side: THREE.DoubleSide,
        key: `dune-grass${wind.toFixed(2)}${dry}`,
        vertex: `{ float k = position.y * position.y; vec3 at = instanceMatrix[3].xyz; transformed.x += k * ${(0.28 * wind).toFixed(2)} * (1. + .45 * sin(uTime * 4.2 + at.x * .7 + at.z * .4)); }`,
        surface:
          'vec4 n = texture2D(uNoise, vWPos.xz * .3); col *= .62 + .6 * n.r; col = mix(col, vec3(.55, .46, .26), smoothstep(.45, .7, n.g) * ' +
          dry.toFixed(2) +
          ');',
      }),
      places.length,
    ),
    o = new THREE.Object3D();
  places.forEach(([x, y, z], i) => {
    o.position.set(x, y - 0.04, z);
    o.rotation.y = r() * 0.6;
    o.scale.setScalar((0.8 + r() * 0.8) * size);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.frustumCulled = false;
  return m;
}
