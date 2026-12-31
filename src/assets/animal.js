import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';
import { lerp, clamp } from '../core/noise.js';

/** Bausteine für alle Vierbeiner: Rumpf aus Ringen, Glieder zwischen zwei Gelenken, weicher Bodenschatten. */
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0),
  d = V();

/** Körper aus Ringen [z, y, halbe Breite, halbe Höhe], hinten und vorne geschlossen. */
export function loft(rings, seg = 18) {
  const pts = rings.map((q) => new THREE.Vector4(...q)),
    n = (rings.length - 1) * 4,
    p = [],
    ix = [],
    a = (i, k) => pts[clamp(i, 0, pts.length - 1)].getComponent(k);
  const at = (t, k) => {
    const i = Math.min(pts.length - 2, Math.floor(t)),
      u = t - i,
      [p0, p1, p2, p3] = [-1, 0, 1, 2].map((o) => a(i + o, k));
    return p1 + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0)));
  };
  for (let i = 0; i <= n; i++) {
    const t = i / 4,
      [z, y, w, h] = [0, 1, 2, 3].map((k) => at(t, k));
    for (let j = 0; j < seg; j++) {
      const q = (j / seg) * Math.PI * 2;
      p.push(Math.cos(q) * Math.max(w, 0.001), y + Math.sin(q) * Math.max(h, 0.001), z);
      if (i < n) {
        const A = i * seg + j,
          B = i * seg + ((j + 1) % seg);
        ix.push(A, A + seg, B, B, A + seg, B + seg);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** Glied der Länge 1 entlang +y, r0 am Anfang, r1 am Ende. `cap` rundet die Enden: etwa 1 / Länge des Glieds. */
export function limbGeometry(r0, r1, cap = 8, fine = 1) {
  const g = new THREE.CapsuleGeometry(1, 1, Math.round(5 * fine), Math.round(12 * fine) + 2 * (fine < 1)),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = clamp(p.getY(i) + 0.5, 0, 1),
      over = p.getY(i) + 0.5 - y,
      r = lerp(r0, r1, y);
    p.setXYZ(i, p.getX(i) * r, y + over * r * cap, p.getZ(i) * r);
  }
  g.computeVertexNormals();
  return g;
}
/** Spannt ein Glied von a nach b. */
export const span = (m, a, b) => {
  d.subVectors(b, a);
  const l = d.length();
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(UP, d.divideScalar(l));
  m.scale.set(1, l, 1);
};
/** Gelenk zwischen a und b (Längen l0, l1), bend = Richtung in z. */
export const joint = (a, b, l0, l1, bend) => {
  const D = Math.min(Math.hypot(b.y - a.y, b.z - a.z), (l0 + l1) * 0.999),
    k = (l0 * l0 - l1 * l1 + D * D) / (2 * D),
    h = Math.sqrt(Math.max(0, l0 * l0 - k * k)),
    uy = (b.y - a.y) / D,
    uz = (b.z - a.z) / D,
    s = Math.sign(-uy || 1) * bend;
  return V(lerp(a.x, b.x, 0.5), a.y + uy * k + uz * h * s, a.z + uz * k - uy * h * s);
};

/** Weicher Kontaktschatten, weil dünne Beine im Schatten kaum zu sehen sind. */
export function softShadow(w, l) {
  const map = canvasTexture(64, 64, (g) => {
    const k = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    k.addColorStop(0, 'rgba(0,0,0,.6)');
    k.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = k;
    g.fillRect(0, 0, 64, 64);
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  m.position.y = 0.006;
  return m;
}
