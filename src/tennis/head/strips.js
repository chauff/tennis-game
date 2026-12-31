import * as THREE from 'three';

/** Sammelt Punkte und Dreiecke eines Netzes. `row(points, uvs)` verbindet eine Reihe mit der vorigen, `fresh()` beginnt einen neuen Streifen, `shades` sind Helligkeiten je Punkt. */
export function createStrips() {
  const pos = [],
    uv = [],
    color = [],
    ix = [];
  let last = -1;
  return {
    pos,
    uv,
    fresh: () => (last = -1),
    row(points, uvs, flip, shades) {
      const o = pos.length / 3,
        n = points.length;
      for (let i = 0; i < n; i++) {
        pos.push(...points[i]);
        uv.push(...uvs[i]);
        const k = shades ? shades[i] : 1;
        color.push(k, k, k);
      }
      if (last >= 0)
        for (let i = 0; i < n - 1; i++) {
          const a = last + i,
            b = a + 1,
            c = o + i,
            d = c + 1;
          if (flip) ix.push(a, c, b, b, c, d);
          else ix.push(a, b, c, b, d, c);
        }
      last = o;
    },
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      g.setIndex(ix);
      g.computeVertexNormals();
      return g;
    },
  };
}
