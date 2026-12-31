import * as THREE from 'three';
import { quality } from '../../core/quality.js';

const a = new THREE.Vector3(),
  up = new THREE.Vector3(0, 1, 0),
  m = new THREE.Matrix4(),
  q = new THREE.Quaternion(),
  s = new THREE.Vector3();

/**
 * Traube aus Luftballons. Alle Schnüre laufen zu `knot` (Vector3, in den Koordinaten des Eltern-Objekts).
 * `lift`: wie hoch sie über dem Knoten schwebt, `sway`: Schwanken im Wind.
 */
export function createBalloons({
  count = 26,
  colors = ['#ffc21f', '#ffe45c', '#f29a00', '#fff3c4'],
  size = 0.27,
} = {}) {
  const shape = [[0, -1.24], [0.1, -1.22], [0.05, -1.14], [0.2, -1.02], [0.55, -0.74], [0.86, -0.3], [1, 0.12], [0.94, 0.5], [0.7, 0.82], [0.36, 0.98], [0, 1.02]], // prettier-ignore
    fine = quality.scatter < 0.5 ? 14 : 24,
    skin = new THREE.InstancedMesh(
      new THREE.LatheGeometry(new THREE.SplineCurve(shape.map((p) => new THREE.Vector2(...p))).getPoints(fine), fine),
      new THREE.MeshStandardMaterial({ roughness: 0.16, metalness: 0.25, emissive: '#ff9d1c', emissiveIntensity: 0.35, side: THREE.DoubleSide }), // prettier-ignore
      count,
    ),
    lines = new THREE.BufferGeometry(),
    ends = new THREE.BufferAttribute(new Float32Array(count * 6), 3).setUsage(THREE.DynamicDrawUsage),
    strings = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: '#f4e6c8', transparent: true, opacity: 0.7 })), // prettier-ignore
    object = new THREE.Group(),
    spots = [];
  lines.setAttribute('position', ends);
  // Dicht gepackte Traube: goldener Winkel auf einer nach oben gewölbten Kugel, in zwei Schalen
  for (let i = 0; i < count; i++) {
    const inner = i % 3 === 0,
      r = (inner ? 0.62 : 1.12) * size * 2.6,
      y = 1 - ((i + 0.5) / count) * 1.55,
      w = i * 2.39996,
      k = Math.sqrt(1 - Math.min(1, y * y));
    spots.push({ at: new THREE.Vector3(Math.cos(w) * k * r, y * r * 1.1, Math.sin(w) * k * r), size: size * (0.88 + 0.26 * Math.random()), t: Math.random() * 6 }); // prettier-ignore
    skin.setColorAt(i, new THREE.Color(colors[i % colors.length]));
  }
  skin.castShadow = strings.frustumCulled = skin.frustumCulled = false;
  object.add(skin, strings);
  return {
    object,
    knot: new THREE.Vector3(),
    lift: 1.45,
    sway: 1,
    time: 0,
    update(dt) {
      this.time += dt;
      spots.forEach((b, i) => {
        const t = this.time + b.t;
        a.copy(b.at);
        a.x += Math.sin(t * 1.1) * 0.05 * this.sway + Math.sin(this.time * 0.8) * 0.12 * this.sway;
        a.y += this.lift + Math.sin(t * 1.7) * 0.03;
        a.z += Math.cos(t * 0.9) * 0.05 * this.sway;
        ends.setXYZ(i * 2, this.knot.x, this.knot.y, this.knot.z);
        q.setFromUnitVectors(up, s.copy(a).normalize());
        a.add(this.knot);
        m.compose(a, q, s.setScalar(b.size));
        skin.setMatrixAt(i, m);
        a.set(0, -1.2, 0).applyMatrix4(m);
        ends.setXYZ(i * 2 + 1, a.x, a.y, a.z);
      });
      skin.instanceMatrix.needsUpdate = ends.needsUpdate = true;
    },
  };
}
