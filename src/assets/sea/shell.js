import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { createGlow } from '../glow.js';
import { PEARL_GLSL } from './pearl-court.js';

/** Schale einer Jakobsmuschel, Gelenk im Ursprung, Fächer nach +y, Höhlung nach +z. `size`: Höhe in Metern. */
export function scallopGeometry(size = 1, { ribs = 11, depth = 0.26, nu = 132, nv = 26 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv),
    p = g.attributes.position,
    spread = 1.16;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2,
      v = 0.5 - p.getY(i),
      a = u * spread,
      wave = Math.cos(u * ribs * Math.PI),
      rim = 1 + 0.035 * wave - 0.16 * Math.abs(u) ** 3.2,
      l = v * rim * size,
      x = Math.sin(a) * l * 0.92,
      y = Math.cos(a) * l,
      hollow =
        -Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.02)) * depth * (1 - 0.55 * u * u) +
        (v > 0.86 ? (v - 0.86) * 0.5 : 0);
    p.setXYZ(i, x, y, (hollow + wave * 0.028 * v) * size);
  }
  // Durch das Umklappen zeigen die Dreiecke nach hinten, die Innenseite soll aber nach +z schauen
  const ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  g.computeVertexNormals();
  return g;
}

/** Offene Riesenmuschel mit einer Perle, die langsam pulsiert. Steht bei y = 0 und schaut nach +z. */
export function createPearlShell(shared, { size = 6, outside = '#e8a7b8', inside = '#ffb3c4', glow = '#ffb8dc' } = {}) {
  const g = new THREE.Group(),
    material = surfaceMaterial(shared, {
      color: inside,
      roughness: 0.28,
      side: THREE.DoubleSide,
      key: 'shell',
      uniforms: { uOut: { value: new THREE.Color(outside) }, uGlow: { value: new THREE.Color(glow) } },
      vertexPars: 'varying vec2 vS;',
      vertex: 'vS = vec2(uv.x * 2. - 1., 1. - uv.y);',
      pars: `varying vec2 vS; uniform vec3 uOut, uGlow; ${PEARL_GLSL}`,
      surface: /* glsl */ `
        vec3 V = normalize(cameraPosition - vWPos); float view = 1. - abs(dot(V, normalize(vWNor))), grow = .5 + .5 * sin(vS.y * 46. + sin(vS.x * 9.) * .6);
        vec3 mother = col * (.72 + .5 * pearl(view * .9 + vS.y * .55 + vS.x * .15)); mother = mix(mother, uOut, smoothstep(.55, 1., vS.y) * .55);
        vec3 crust = uOut * (.55 + .35 * grow) * (.7 + .6 * texture2D(uNoise, vS * 1.7).r); col = gl_FrontFacing ? mother : crust; rough = gl_FrontFacing ? .22 : .7;
        // Das Licht der Perle fällt in die Schale
        if (gl_FrontFacing) totalEmissiveRadiance += uGlow * col * (.62 + .1 * sin(uTime * 1.1)) * exp(-pow((vS.y - .2) * 1.7, 2.));`,
    }),
    add = (geo, m) => {
      const o = new THREE.Mesh(geo, m);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
      return o;
    },
    back = add(scallopGeometry(size), material),
    front = add(scallopGeometry(size * 0.96, { depth: 0.13 }), material);
  back.rotation.x = -0.24;
  back.position.y = 0.1;
  // Die untere Schale liegt mit der Höhlung nach oben am Boden, der Rand zeigt nach vorn
  front.rotation.x = -Math.PI / 2 - 0.02;
  front.rotation.order = 'YXZ';
  front.rotation.y = Math.PI;
  front.position.set(0, size * 0.145, 0.05);
  const R = size * 0.17,
    pearl = add(
      new THREE.SphereGeometry(R, 48, 32),
      surfaceMaterial(shared, {
        color: '#fff7f2',
        roughness: 0.12,
        key: 'pearl',
        pars: `uniform vec3 uGlow; ${PEARL_GLSL}`,
        uniforms: { uGlow: { value: new THREE.Color(glow) } },
        surface: `vec3 V = normalize(cameraPosition - vWPos); float view = 1. - max(dot(V, normalize(vWNor)), 0.); col = mix(col, pearl(view * .8 + vWNor.y * .2), .3); totalEmissiveRadiance += uGlow * (.8 + .2 * sin(uTime * 1.1)) * (.6 + .6 * view);`,
      }),
    );
  // Das Wasser schluckt sonst das Leuchten
  material.fog = pearl.material.fog = false;
  pearl.position.set(0, size * 0.04 + R, size * 0.5);
  const halo = createGlow([pearl.position], { color: glow, size: size * 2.6, strength: 0.75 }),
    lamp = new THREE.PointLight(glow, size * 11, size * 4, 1.5);
  lamp.position.set(0, size * 1.05, size * 0.75);
  g.add(halo, lamp);
  g.userData = { pearl, halo, lamp };
  return g;
}
