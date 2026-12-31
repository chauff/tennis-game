import * as THREE from 'three';
import { canvasTexture, surfaceMaterial } from '../../core/materials.js';

let hairs;
/** Kachel aus kurzen, übereinander liegenden Haaren, Wuchsrichtung ist senkrecht. */
function hairTexture() {
  if (hairs) return hairs;
  hairs = canvasTexture(256, 256, (g, r) => {
    g.fillStyle = '#6a6a6a';
    g.fillRect(0, 0, 256, 256);
    g.lineCap = 'round';
    for (let i = 0; i < 3400; i++) {
      const x = r() * 256,
        y = r() * 256,
        l = 14 + r() * 34,
        k = (60 + r() * 170) | 0,
        s = (r() - 0.5) * 9;
      g.strokeStyle = `rgba(${k},${k},${k},.55)`;
      g.lineWidth = 0.7 + r() * 1.3;
      for (const ox of [0, x > 128 ? -256 : 256])
        for (const oy of [0, y > 128 ? -256 : 256]) {
          g.beginPath();
          g.moveTo(x + ox, y + oy);
          g.quadraticCurveTo(x + ox + s * 0.2, y + oy + l * 0.5, x + ox + s, y + oy + l);
          g.stroke();
        }
    }
  });
  hairs.wrapS = hairs.wrapT = THREE.RepeatWrapping;
  hairs.colorSpace = THREE.NoColorSpace;
  hairs.userData.shared = true;
  return hairs;
}

/**
 * Fell mit Strich und hellem Flaum im Gegenlicht. Die Lage kommt aus dem Attribut `rest` und heißt im Muster `vL`.
 *   pattern: GLSL, das `col` färbt; dort gibt es `n` (große Flecken), `f` (feine Flecken) und `h` (Haare 0..1)
 *   flow: 'z' = Haare liegen entlang des Rumpfs, 'y' = entlang der Beine
 *   hair: Kacheln je Meter, relief: Höhe der Haare in Metern, down: Stärke des Flaums
 */
export function furMaterial(
  shared,
  {
    key,
    pattern = '',
    flow = 'z',
    hair = 2.4,
    relief = 0.004,
    down = 0.5,
    shift = 0,
    uniforms = {},
    pars = '',
    ...params
  },
) {
  const lay = flow === 'z' ? ['p.yz', 'p.xz', 'g.y'] : ['p.zy', 'p.xy', 'g.z'];
  return surfaceMaterial(shared, {
    roughness: 0.85,
    ...params,
    key: `fur-${key}-${flow}${hair}`,
    uniforms: { uHair: { value: hairTexture() }, uShift: { value: shift }, ...uniforms },
    vertexPars: 'attribute vec3 rest; varying vec3 vL;',
    vertex: 'vL = rest;',
    pars: `varying vec3 vL; uniform sampler2D uHair; uniform float uShift; ${pars}
    float hairs(vec3 p, float k){ vec3 g = abs(normalize(cross(dFdx(p), dFdy(p)) + 1e-9)); return mix(texture2D(uHair, ${lay[0]} * k).r, texture2D(uHair, ${lay[1]} * k).r, smoothstep(.45, .85, ${lay[2]})); }`,
    surface: /* glsl */ `vec4 n = texture2D(uNoise, vL.zy * .6 + vL.x * .3 + uShift), f = texture2D(uNoise, vL.zy * 3.1 + vL.x * 2.); float h = hairs(vL, ${hair.toFixed(1)});
    ${pattern}
    col *= .62 + .72 * h; float edge = 1. - abs(dot(normalize(cameraPosition - vWPos), normalize(vWNor))); col += (col * .8 + .03) * edge * edge * edge * ${down.toFixed(2)};
    bump = h * ${relief.toFixed(4)};`,
  });
}

/** Gibt einer Form ihre Ruhelage für das Fellmuster. */
export function atRest(geometry, x = 0, y = 0, z = 0) {
  const g = geometry.attributes.position.clone();
  for (let i = 0; i < g.count; i++) g.setXYZ(i, g.getX(i) + x, g.getY(i) + y, g.getZ(i) + z);
  geometry.setAttribute('rest', g);
  return geometry;
}
