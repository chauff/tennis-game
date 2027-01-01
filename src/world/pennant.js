import * as THREE from 'three';
import { COURT } from './court.js';

// Schmaler Windanzeiger am äußeren Pfosten. Eine feste Kante, zehn bewegliche
// Abschnitte. Gleiche Zeitschritte und Längenkorrekturen auch bei 30 Bildern/s.
const N = 10,
  LENGTH = 0.083,
  STEP = 1 / 90;
export function pennant(air, headwind, color) {
  const geo = new THREE.PlaneGeometry(1, 1, N, 1),
    pos = geo.attributes.position.setUsage(THREE.DynamicDrawUsage),
    colors = [],
    points = Array.from({ length: N + 1 }, (_, i) => new THREE.Vector3(i * LENGTH, 0, 0)),
    previous = points.map((p) => p.clone()),
    d = new THREE.Vector3(),
    delta = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const stripe = i % (N + 1);
    colors.push(...new THREE.Color(stripe === 2 || stripe === 3 ? '#fffaec' : color).toArray());
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.88 }),
  );
  mesh.position.set(COURT.postX, COURT.netPost - 0.02, 0);
  mesh.frustumCulled = false;
  let time = 0,
    lag = 0;
  const advance = () => {
    time += STEP;
    const g = air.gust,
      drift = 5 + g * 32;
    for (let i = 1; i <= N; i++) {
      const p = points[i],
        old = previous[i],
        wave = time * 12 - i * 0.68;
      d.subVectors(p, old).multiplyScalar(0.934);
      old.copy(p);
      p.add(d);
      delta.set(drift, -8 + (3 + 12 * g) * Math.sin(wave), drift * headwind * 0.72 + 9 * Math.sin(wave * 0.84));
      p.addScaledVector(delta, STEP * STEP);
    }
    for (let k = 0; k < 5; k++)
      for (let i = 1; i <= N; i++) {
        const a = points[i - 1],
          b = points[i];
        d.subVectors(b, a);
        d.multiplyScalar((1 - LENGTH / Math.max(1e-6, d.length())) * (i === 1 ? 1 : 0.5));
        if (i > 1) a.add(d);
        b.sub(d);
      }
  };
  function update(dt) {
    lag += Math.min(dt, 0.1);
    while (lag >= STEP) {
      advance();
      lag -= STEP;
    }
    for (let i = 0; i <= N; i++) {
      const p = points[i],
        h = 0.082 - (0.042 * i) / N;
      pos.setXYZ(i, p.x, p.y + h, p.z);
      pos.setXYZ(i + N + 1, p.x, p.y - h, p.z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  update(0);
  return { mesh, update };
}
