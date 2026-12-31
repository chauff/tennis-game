import * as THREE from 'three';

const v = new THREE.Vector3(),
  n3 = new THREE.Matrix3(),
  col = new THREE.Color();

/** Quader mit Texturkoordinaten in Metern, damit Steine und Bretter überall gleich groß sind. */
export function box(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d),
    p = g.attributes.position,
    n = g.attributes.normal,
    t = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const X = Math.abs(n.getX(i)) > 0.5,
      Y = Math.abs(n.getY(i)) > 0.5;
    t.setXY(i, X ? p.getZ(i) : p.getX(i), Y ? p.getZ(i) : p.getY(i));
  }
  return g;
}

/**
 * Sammelt viele kleine Körper und macht daraus je Material ein einziges Netz. So bleibt eine ganze Häuserzeile schnell.
 * `at` ist die aktuelle Lage (z. B. einer Fassade), `add` setzt relativ dazu.
 */
export class Batch {
  constructor() {
    this.parts = new Map();
    this.at = new THREE.Matrix4();
    this.o = new THREE.Object3D();
  }

  add(key, geo, x = 0, y = 0, z = 0, color = '#ffffff', { rx = 0, ry = 0, rz = 0, s = 1 } = {}) {
    if (!this.parts.has(key)) this.parts.set(key, { p: [], n: [], u: [], c: [], ix: [] });
    const q = this.parts.get(key),
      o = this.o;
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    o.scale.setScalar(s);
    o.updateMatrix();
    const m = o.matrix.premultiply(this.at);
    n3.getNormalMatrix(m);
    const P = geo.attributes.position,
      N = geo.attributes.normal,
      U = geo.attributes.uv,
      base = q.p.length / 3;
    col.set(color);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m);
      q.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize();
      q.n.push(v.x, v.y, v.z);
      q.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
      q.c.push(col.r, col.g, col.b);
    }
    if (geo.index) for (const i of geo.index.array) q.ix.push(base + i);
    else for (let i = 0; i < P.count; i++) q.ix.push(base + i);
  }
  /** Quader mit Mittelpunkt (x, y, z). */
  box(key, w, h, d, x, y, z, color, turn) {
    this.add(key, box(w, h, d), x, y, z, color, turn);
  }

  build(materials, { shadow = true } = {}) {
    const g = new THREE.Group();
    for (const [key, q] of this.parts) {
      if (!materials[key]) throw new Error(`Material fehlt: ${key}`);
      const geo = new THREE.BufferGeometry();
      for (const [k, a, s] of [
        ['position', q.p, 3],
        ['normal', q.n, 3],
        ['uv', q.u, 2],
        ['color', q.c, 3],
      ])
        geo.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
      geo.setIndex(q.ix);
      const m = new THREE.Mesh(geo, materials[key]);
      m.castShadow = shadow && !materials[key].transparent;
      m.receiveShadow = true;
      g.add(m);
    }
    this.parts.clear();
    return g;
  }
}
