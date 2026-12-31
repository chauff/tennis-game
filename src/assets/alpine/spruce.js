import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';
import { quality } from '../../core/quality.js';
import { rng } from '../../core/noise.js';
import { NEEDLES, paintBranch } from './needles.js';

/** Eine Fichte aus gemalten Zweigen in Kränzen um den Stamm: unten hängen sie, oben zeigen sie zur Sonne. Höhe 1. */
export function spruceShape(seed, whorls, around) {
  const r = rng(seed),
    p = [],
    n = [],
    uv = [],
    c = [],
    ix = [];
  const vertex = (x, y, z, nx, ny, nz, u, v, l) => {
    p.push(x, y, z);
    n.push(nx, ny, nz);
    uv.push(u, v);
    c.push(l, l, l);
    return p.length / 3 - 1;
  };
  for (let w = 0; w < whorls; w++) {
    const q = w / (whorls - 1),
      y = 0.075 + q * 0.885,
      R = (0.016 + 0.219 * (1 - q) ** 0.82) * (0.9 + r() * 0.2),
      off = r() * 6.283,
      rise = -0.12 + 0.75 * q ** 1.4,
      count = Math.max(4, Math.round(around * (1 - q * 0.35)));
    for (let k = 0; k < count; k++) {
      const a = off + ((k + (r() - 0.5) * 0.5) / count) * 6.283,
        L = R * (0.82 + r() * 0.32),
        wide = L * (0.4 + 0.12 * q),
        ca = Math.cos(a),
        sa = Math.sin(a),
        y0 = y + (r() - 0.5) * 0.02,
        rows = [];
      for (let i = 0; i <= 2; i++) {
        const t = i / 2,
          d = t * L,
          // Der Zweig hängt durch und hebt an der Spitze wieder an
          Y = y0 + rise * d - (0.62 - 0.3 * q) * L * t * t * (1.25 - 0.45 * t),
          light = (0.5 + 0.55 * t) * (0.8 + 0.25 * q);
        rows.push(
          [-1, 0, 1].map((s) => {
            const sag = Math.abs(s) * wide * 0.42;
            return vertex(ca * d - sa * s * wide, Y - sag, sa * d + ca * s * wide, ca * 0.62 - sa * s * 0.35, 0.78, sa * 0.62 + ca * s * 0.35, 0.5 + s * 0.5, t, light); // prettier-ignore
          }),
        );
      }
      for (let i = 0; i < 2; i++)
        for (let s = 0; s < 2; s++) {
          const [A, B] = [rows[i], rows[i + 1]];
          ix.push(A[s], A[s + 1], B[s], A[s + 1], B[s + 1], B[s]);
        }
    }
  }
  // Spitze: drei schmale aufrechte Triebe über Kreuz
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI,
      x = Math.cos(a) * 0.011,
      z = Math.sin(a) * 0.011,
      v = [[-x, 0.9, -z, 0.2, 0], [x, 0.9, z, 0.8, 0], [x * 0.35, 1.01, z * 0.35, 0.7, 1], [-x * 0.35, 1.01, -z * 0.35, 0.3, 1]].map(([X, Y, Z, U, V]) => vertex(X, Y, Z, 0.3, 0.9, 0.3, U, V, 1)); // prettier-ignore
    ix.push(v[0], v[1], v[2], v[0], v[2], v[3]);
  }
  const crown = ix.length;
  for (let i = 0; i <= 7; i++) {
    const a = (i / 7) * 6.2832;
    vertex(Math.cos(a) * 0.0125, 0, Math.sin(a) * 0.0125, Math.cos(a), 0, Math.sin(a), 0.5, 0, 1);
    vertex(Math.cos(a) * 0.004, 0.9, Math.sin(a) * 0.004, Math.cos(a), 0, Math.sin(a), 0.5, 0, 0.6);
    if (i) {
      const b = p.length / 3 - 4;
      ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  g.addGroup(0, crown, 0);
  g.addGroup(crown, ix.length - crown, 1);
  return g;
}

/** Zweige von beiden Seiten gleich beleuchten und in der Ferne nicht ausdünnen lassen. */
function branchMaterial(dress) {
  const m = new THREE.MeshStandardMaterial({
    map: canvasTexture(512, 512, (g, r, w, h) => paintBranch(g, r, w, h, NEEDLES[dress])),
    vertexColors: true,
    alphaTest: 0.42,
    alphaToCoverage: quality.msaa,
    side: THREE.DoubleSide,
    roughness: 0.95,
  });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 px = fwidth(vMapUv) * 512.; diffuseColor.a *= 1. + .32 * max(0., log2(max(px.x, px.y)));
        diffuseColor.rgb /= max(texture2D(map, vMapUv).a, .25);`,
      )
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  m.customProgramCacheKey = () => 'spruce-branch';
  return m;
}

/** Fichten für die Nähe, verschneit oder mit `dress: 'sommer'` grün. `trees`: Liste aus { x, y, z, h }. `shadow`: Schatten werfen, `fine`: mehr Zweige für einzelne Bäume in der Nähe. Für weiter weg gibt es `world/forest.js`. */
export function createSpruces(trees, seed = 3, { shadow = false, fine = false, dress = 'winter' } = {}) {
  const group = new THREE.Group(),
    kinds = 4,
    mat = [branchMaterial(dress), new THREE.MeshStandardMaterial({ color: '#4a382a', roughness: 1 })],
    o = new THREE.Object3D(),
    tint = new THREE.Color(),
    r = rng(seed);
  for (let k = 0; k < kinds; k++) {
    const list = trees.filter((_, i) => i % kinds === k);
    if (!list.length) continue;
    const m = new THREE.InstancedMesh(spruceShape(seed + k * 7, ...(fine ? [25, 11] : [14, 7])), mat, list.length);
    list.forEach((t, i) => {
      o.position.set(t.x, t.y - 0.15, t.z);
      o.rotation.set((r() - 0.5) * 0.06, r() * 6.3, (r() - 0.5) * 0.06);
      const w = t.h * (0.8 + r() * 0.35);
      o.scale.set(w, t.h, w);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      const l = 0.82 + r() * 0.36;
      m.setColorAt(i, tint.setRGB(l * (0.94 + r() * 0.12), l, l * 0.98));
    });
    m.castShadow = shadow;
    m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
  }
  return group;
}
