import * as THREE from 'three';
import { createGlow } from './glow.js';
import { rubble, stoneMaterial } from '../core/materials.js';
import { Batch } from './street/batch.js';

/**
 * Alte Steinbrücke mit geschwungenem Rücken. `arches`: { x, w, y, rise } mit Mitte, lichter Weite, Fußhöhe und Stichhöhe, `back`: Stützpunkte [x, y] der Fahrbahn.
 * `lights` hängt kleine Lampen an beide Brüstungen; `lamps` in der Rückgabe sind ihre Plätze (lokal).
 */
export function createStoneBridge(
  shared,
  { arches, back, width = 2.6, base = -3, color = '#8b8374', lights = 0.8, glow = 1 },
) {
  const g = new THREE.Group(),
    mat = rubble(shared, color),
    curve = new THREE.SplineCurve(back.map(([x, y]) => new THREE.Vector2(x, y))),
    top = curve.getPoints(90),
    s = new THREE.Shape();
  const arc = ({ x, w, y, rise }, grow = 0, n = 34) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = Math.PI * (i / n);
      return new THREE.Vector2(x + Math.cos(a) * (w / 2 + grow), y + Math.sin(a) ** 0.92 * (rise + grow));
    });
  s.moveTo(back[0][0], base);
  for (const a of [...arches].sort((p, q) => p.x - q.x)) {
    s.lineTo(a.x - a.w / 2, base);
    for (const p of arc(a).reverse()) s.lineTo(p.x, p.y);
    s.lineTo(a.x + a.w / 2, base);
  }
  s.lineTo(back.at(-1)[0], base);
  for (const p of [...top].reverse()) s.lineTo(p.x, p.y);
  s.closePath();
  const add = (geo, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.z = z;
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  add(new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: false, curveSegments: 8 }), -width / 2);
  // Brüstungen folgen dem Rücken, Keilsteine säumen die Bögen
  const rail = new THREE.Shape();
  top.forEach((p, i) => (i ? rail.lineTo(p.x, p.y) : rail.moveTo(p.x, p.y)));
  for (const p of [...top].reverse()) rail.lineTo(p.x, p.y + 0.62);
  for (const side of [-1, 1])
    add(
      new THREE.ExtrudeGeometry(rail, { depth: 0.3, bevelEnabled: false }),
      side > 0 ? width / 2 - 0.28 : -width / 2 - 0.02,
    );
  const b = new Batch();
  for (const a of arches) {
    const pts = arc(a, 0.24, 40);
    for (let i = 0; i < 40; i++) {
      const p = pts[i],
        q = pts[i + 1],
        len = p.distanceTo(q);
      for (const side of [-1, 1])
        b.box(
          's',
          len * 0.93,
          0.52,
          0.3,
          (p.x + q.x) / 2,
          (p.y + q.y) / 2,
          side * (width / 2 - 0.08),
          i % 2 ? '#8b877e' : '#6f6b63',
          { rz: Math.atan2(q.y - p.y, q.x - p.x) },
        );
    }
  }
  const ring = b.build({ s: stoneMaterial(shared, '#8d8980') });
  g.add(ring);
  // Lampenketten an beiden Brüstungen
  const lamps = [],
    len = curve.getLength(),
    n = lights ? Math.floor(len / lights) : 0;
  for (let i = 0; n && i <= n; i++) {
    const p = curve.getPointAt(i / n);
    for (const side of [-1, 1])
      lamps.push(new THREE.Vector3(p.x, p.y + 0.78 + (i % 2) * 0.05, side * (width / 2 + 0.02)));
  }
  if (n) {
    const bulbs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.085, 10, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffae45').multiplyScalar(1 + 0.9 * glow), fog: false }),
      lamps.length,
    );
    lamps.forEach((p, i) => bulbs.setMatrixAt(i, new THREE.Matrix4().setPosition(p)));
    bulbs.frustumCulled = false;
    g.add(bulbs, createGlow(lamps, { color: '#ffb35a', size: 1.7, strength: 0.4 * glow }));
  }
  return {
    object: g,
    lamps,
    topAt: (x) => {
      let d = 1e9,
        y = 0;
      for (const p of top)
        if (Math.abs(p.x - x) < d) {
          d = Math.abs(p.x - x);
          y = p.y;
        }
      return y;
    },
  };
}
