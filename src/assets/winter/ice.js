import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { LINES_GLSL } from '../../world/court.js';
import { createMirror, MIRROR_GLSL } from '../../world/mirror.js';
import { AURORA_SHINE_GLSL } from '../../world/aurora.js';
import { createGlow } from '../glow.js';
import { fbm, smoothstep } from '../../core/noise.js';

/** Schneehöhe rund um eine freigeschaufelte Fläche (halbe Breite X, halbe Länge Z): erst ein Wall, dann flacher. */
export function snowHeight(x, z, X, Z) {
  const dx = Math.abs(x) - X,
    dz = Math.abs(z) - Z,
    d = Math.max(dx, dz) < 0 ? Math.max(dx, dz) : Math.hypot(Math.max(dx, 0), Math.max(dz, 0));
  if (d < 0) return -0.03;
  const lump = fbm(x * 0.7, z * 0.7, 3),
    bank = smoothstep(0, 0.75, d) * (0.72 + lump * 0.5) * (1 - 0.62 * smoothstep(1.2, 4, d));
  return -0.03 + bank + smoothstep(0, 1, d) * fbm(x * 0.12, z * 0.12, 3) * 0.28;
}

/**
 * Eisfläche mit eingelassenen Linien und Schneewall darum. halfX/halfZ: freigeschaufelter Bereich.
 * ice/deep: Farbe des Eises rund ums Feld, court/courtDeep: Farbe im Feld, snow: 0..1, wie viel Schnee darauf liegt. Die Flecken liegen jedes Mal woanders.
 */
export function createIceRink(
  shared,
  {
    halfX = 6.6,
    halfZ = 16.2,
    ice = '#0c2229',
    deep = '#1d5560',
    court = ice,
    courtDeep = deep,
    snow: cover = 0.35,
    line = '#eef3f4',
    reach = 60,
  } = {},
) {
  const g = new THREE.Group(),
    mirror = createMirror(),
    c = (v) => ({ value: new THREE.Color(v) });
  const mat = surfaceMaterial(shared, {
    roughness: 0.12,
    key: shared.uShine ? 'ice-aurora' : 'ice',
    uniforms: {
      cIce: c(ice),
      cDeep: c(deep),
      cCourt: c(court),
      cCourtDeep: c(courtDeep),
      uCover: { value: cover },
      uShift: { value: new THREE.Vector2(Math.random() * 40, Math.random() * 40) },
      cLine: c(line),
      uHalf: { value: new THREE.Vector2(halfX, halfZ) },
      ...mirror.uniforms,
    },
    pars: `uniform vec3 cIce, cDeep, cCourt, cCourtDeep, cLine; uniform float uCover; uniform vec2 uShift; uniform vec2 uHalf;\n${LINES_GLSL} ${MIRROR_GLSL} ${shine(shared)}`,
    surface: /* glsl */ `
      vec2 p = vWPos.xz, w = max(fwidth(p), vec2(.002)); float nearF = smoothstep(.12, .02, max(w.x, w.y));
      vec4 big = texture2D(uNoise, p * .043), mid = texture2D(uNoise, p * .21 + .3), fine = texture2D(uNoise, p * 1.4);
      float inside = cov(p.x, 4.115, w.x) * cov(p.y, 11.885, w.y), depth = smoothstep(.3, .8, big.r * .7 + mid.g * .35) * .75;
      col = mix(mix(cIce, cDeep, depth), mix(cCourt, cCourtDeep, depth), inside);
      // helle Risse in zwei Tiefen und eingeschlossene Bläschen
      float cr = smoothstep(.93, .995, texture2D(uNoise, p * .06 + mid.rg * .02).a) , cr2 = smoothstep(.94, .99, texture2D(uNoise, p * .15 + .4).a); col += vec3(.42, .56, .6) * (cr * .3 + cr2 * .09);
      col += vec3(.3, .42, .45) * smoothstep(.7, .8, fine.r) * smoothstep(.52, .7, mid.r) * .35 * nearF;
      // Kratzer und hingewehter Schnee
      float scr = smoothstep(.62, .75, texture2D(uNoise, vec2(p.x * 1.9 + p.y * .5, p.y * .07)).g) * .5; float dust = smoothstep(.5, .78, big.g * .6 + mid.r * .45) * .5; // liegen gebliebener Schnee: weiche Flecken mit ausgefranstem Rand
      float lay = texture2D(uNoise, (p + uShift) * vec2(.05, .038)).g * .62 + texture2D(uNoise, (p + uShift) * .19).r * .3 + fine.g * .14, patchy = smoothstep(.0, .11, lay - mix(.78, .42, uCover)); dust *= .45;
      dust = max(dust, smoothstep(.9, .0, min(uHalf.x - abs(p.x), uHalf.y - abs(p.y)) + (mid.r - .5) * .9));
      col = mix(col, vec3(.62, .7, .76), clamp(dust + scr * .16 * nearF, 0., 1.) * .85);
      col = mix(col, vec3(.74, .79, .86) * (.86 + .22 * fine.b), patchy * .93); dust = max(dust, patchy);
      float ln = courtLines(p, w) * (1. - patchy * .55); col = mix(col, cLine * (.86 + .2 * fine.r), ln * (.96 - .2 * smoothstep(.6, .8, mid.r)));
      rough = mix(.07 + .16 * mid.b + scr * .12, .85, clamp(dust + ln * .75, 0., 1.)); bump = (fine.b * .0008 + big.r * .006) * (1. - dust) + dust * fine.r * .008;
      float fr = (.12 + 1.2 * pow(1. - normalize(cameraPosition - vWPos).y, 3.)) * (1. - clamp(dust + ln * .6, 0., 1.)) * mix(1., .22, inside); totalEmissiveRadiance += mirrored(vWPos + vec3(mid.r - .5, 0., big.g - .5) * .12, .006 + .02 * mid.b) * fr;
      totalEmissiveRadiance += shineOn(p + (mid.rg - .5) * 1.5) * mix(.26, .07, inside);`,
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(halfX * 2 + 1.6, halfZ * 2 + 1.6).rotateX(-Math.PI / 2), mat);
  top.receiveShadow = true;
  g.add(mirror.attach(top));

  g.add(createSnowBank(shared, { halfX, halfZ, reach }));
  return g;
}

/** Schneewall und Schneefeld rund um eine freigeschaufelte Fläche, am Wall fein unterteilt, nach außen gröber. `height`: Höhe des Schnees, wenn das Gelände nicht eben ist. */
export function createSnowBank(
  shared,
  { halfX, halfZ, reach = 60, height = (x, z) => snowHeight(x, z, halfX, halfZ) },
) {
  const axis = (H, far) => {
    const a = [];
    for (let d = 0; d < 4; d += 0.22) a.push(H + d);
    for (let d = 4; d <= far; d *= 1.14) a.push(H + d);
    a.push(H + far);
    const inner = [];
    for (let i = 0; i <= 26; i++) inner.push(-H + (2 * H * i) / 26);
    return [...a.map((v) => -v).reverse(), ...inner.slice(1, -1), ...a];
  };
  const xs = axis(halfX, reach),
    zs = axis(halfZ, reach),
    pos = [],
    ix = [],
    n = xs.length;
  zs.forEach((z, j) =>
    xs.forEach((x, i) => {
      pos.push(x, height(x, z), z);
      if (i && j) {
        const a = (j - 1) * n + i - 1,
          mx = (xs[i] + xs[i - 1]) / 2,
          mz = (z + zs[j - 1]) / 2;
        if (Math.abs(mx) > halfX || Math.abs(mz) > halfZ) ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    }),
  );
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  const snow = new THREE.Mesh(geo, snowMaterial(shared));
  snow.castShadow = snow.receiveShadow = true;
  return snow;
}

/** GLSL `shineOn(p)`: Widerschein der Nordlichter, an Orten ohne sie einfach schwarz. */
const shine = (shared) =>
  shared.uShine
    ? `uniform float uShine; ${AURORA_SHINE_GLSL} vec3 shineOn(vec2 p){ return auroraShine(p) * uShine; }`
    : 'vec3 shineOn(vec2 p){ return vec3(0.); }';

/** Schneefläche mit weichen Wehen und einzelnen Glitzerpunkten. */
export const snowMaterial = (shared, color = '#c3cfde') =>
  surfaceMaterial(shared, {
    color,
    roughness: 0.92,
    key: shared.uShine ? 'snowfield-aurora' : 'snowfield',
    pars: shine(shared),
    surface: /* glsl */ `
      vec2 p = vWPos.xz; float px = max(fwidth(p.x), fwidth(p.y)); vec4 b = texture2D(uNoise, p * .12), f = texture2D(uNoise, p * 1.1); col *= .84 + .2 * b.r + .1 * f.r; vec2 cell = floor(p * 45.); float gl = step(.992, fract(sin(dot(cell, vec2(12.98, 78.23))) * 43758.5)) * smoothstep(.03, .008, px); col += gl * .9; rough = mix(.95, .3, gl); bump = (b.g * .05 + f.b * .008) * smoothstep(.3, .05, px);
      totalEmissiveRadiance += col * shineOn(p) * .4;`,
  });

/** Von Hand geformter Schneeball mit Dellen. */
const snowball = (r) => {
  const g = new THREE.IcosahedronGeometry(r, 3),
    p = g.attributes.position,
    s = 9 / r;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k =
        1 +
        0.09 * Math.sin(x * s * 0.35 + 1) * Math.sin(y * s * 0.4) +
        0.05 * Math.sin(z * s + x * s * 0.6) * Math.sin(y * s * 0.9);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
};

/** Schneelaternen: kleine Türme aus Schneebällen mit einer Kerze darin, wie man sie in Finnland baut. `places`: [x, y, z], `glow`: wie stark das Licht durch den Schnee scheint. */
export function createSnowLanterns(places, size = 1, glow = 0.4) {
  const g = new THREE.Group(),
    spots = [];
  places.forEach(([x, y, z], q) => {
    for (let k = 0; k < 4; k++) {
      const n = [8, 6, 4, 1][k],
        R = [0.32, 0.24, 0.15, 0][k];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + k * 0.4 + q;
        spots.push([x + Math.cos(a) * R * size, y + (0.1 + k * 0.17) * size, z + Math.sin(a) * R * size, a]);
      }
    }
  });
  const m = new THREE.InstancedMesh(
      snowball(0.118 * size),
      new THREE.MeshStandardMaterial({
        color: '#dfe6ee',
        roughness: 0.95,
        emissive: '#ff8f35',
        emissiveIntensity: glow,
      }),
      spots.length,
    ),
    o = new THREE.Object3D();
  spots.forEach(([x, y, z, a], i) => {
    o.position.set(x, y, z);
    o.rotation.set(a, i, 0);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  g.add(m);
  const f = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.15 * size, 10, 8).scale(1, 1.6, 1),
    new THREE.MeshBasicMaterial({ color: '#ffd27a', toneMapped: false }),
    places.length,
  );
  places.forEach(([x, y, z], i) => {
    o.position.set(x, y + 0.26 * size, z);
    o.rotation.set(0, 0, 0);
    o.updateMatrix();
    f.setMatrixAt(i, o.matrix);
  });
  g.add(
    f,
    createGlow(
      places.map(([x, y, z]) => [x, y + 0.4 * size, z]),
      { color: '#ff9a45', size: 2.6 * size, strength: 0.75 },
    ),
  );
  return g;
}
