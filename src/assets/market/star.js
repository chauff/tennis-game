import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createGlow } from '../glow.js';

/** Papierstern mit vielen Zacken, wie er im Advent in Türen und Bögen hängt. Radius 1. */
function starGeometry() {
  const base = new THREE.IcosahedronGeometry(0.42, 1),
    p = base.attributes.position,
    parts = [],
    a = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    tip = new THREE.Vector3();
  // Auf jeder fünften Fläche eine lange, sonst kurze Zacken
  for (let i = 0; i < p.count; i += 3) {
    a.forEach((v, k) => v.fromBufferAttribute(p, i + k));
    tip
      .copy(a[0])
      .add(a[1])
      .add(a[2])
      .normalize()
      .multiplyScalar(i % 12 === 9 ? 1 : 0.72);
    const q = [];
    for (let k = 0; k < 3; k++) q.push(...a[k].toArray(), ...a[(k + 1) % 3].toArray(), ...tip.toArray());
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
    parts.push(g);
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}

/** Leuchtende Sterne. `places`: [x, y, z, Radius]. `cord`: Länge der Schnur darüber. */
export function createStars(places, { color = '#ffb24a', edge = '#d8371e', cord = 0.6, strength = 0.7 } = {}) {
  const object = new THREE.Group(),
    geo = starGeometry(),
    mat = new THREE.MeshStandardMaterial({ color: edge, roughness: 0.8, emissive: color, emissiveIntensity: 1.5 }),
    line = new THREE.MeshStandardMaterial({ color: '#1a1512' });
  // Innen heller als an den Spitzen, dort ist das Papier doppelt
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vFar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFar = length(position);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFar;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= mix(1.5, .5, smoothstep(.4, .95, vFar));');
  };
  mat.customProgramCacheKey = () => 'paper-star';
  const stars = places.map(([x, y, z, r], i) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.setScalar(r);
    m.rotation.set(0.3, i * 1.7, 0.2);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, cord, 5), line);
    c.position.set(x, y + r * 0.6 + cord / 2, z);
    object.add(m, c);
    return m;
  });
  object.add(createGlow(places, { color, size: (places[0]?.[3] ?? 0.4) * 9, strength }));
  return {
    object,
    update: (time) => stars.forEach((s, i) => (s.rotation.y = i * 1.7 + 0.35 * Math.sin(time * 0.4 + i))),
  };
}
