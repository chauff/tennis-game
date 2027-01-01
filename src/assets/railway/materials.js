import { roomMaterial } from '../interiors.js';
import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';

/** Lack, Messing und Holz der Eisenbahn. `shared` von `createRolling().train`, damit sich lange Züge in Kurven biegen. */
export function railwayMaterials(shared, { glow = 1 } = {}) {
  const m = (key, params, surface = '') =>
    surfaceMaterial(shared, { vertexColors: true, key: `rail-${key}`, surface, ...params });
  return {
    lack: m('lack', { roughness: 0.24, metalness: 0.1, envMapIntensity: 1.25 }, 'vec4 n = texture2D(uNoise, vWPos.xy * .5 + vWPos.z * .4); rough = .2 + .16 * n.r; col *= .92 + .14 * n.g;'), // prettier-ignore
    eisen: m('eisen', { roughness: 0.55, metalness: 0.45 }, 'vec4 n = texture2D(uNoise, vWPos.xy * .8 + vWPos.z * .7); col *= .7 + .55 * n.r; rough = .42 + .4 * n.g;'), // prettier-ignore
    messing: m('messing', { roughness: 0.24, metalness: 0.9 }, 'vec4 n = texture2D(uNoise, vWPos.xy * 1.4 + vWPos.z); rough = .17 + .2 * n.r;'), // prettier-ignore
    dach: m('dach', { roughness: 0.75 }, 'vec4 n = texture2D(uNoise, vWPos.xz * vec2(.7, .12)); col *= .72 + .4 * n.r; float s = abs(fract(vWPos.z / 2.5) - .5) * 2.5; col *= 1. - .25 * smoothstep(.05, .0, s);'), // prettier-ignore
    abteil: roomMaterial(shared, 'coach', glow / 2.6, 1),
    licht: new THREE.MeshStandardMaterial({ vertexColors: true, color: '#201408', emissive: '#ffbd6a', emissiveIntensity: glow, roughness: 0.2 }), // prettier-ignore
  };
}
/** Farben der blauen Schlafwagen mit Messing und Elfenbein. */
export const LIVERY = {
  blue: '#101f4d',
  dark: '#0a1330',
  gold: '#d3a549',
  cream: '#ece0c4',
  black: '#17181b',
  red: '#8e1f1a',
};
