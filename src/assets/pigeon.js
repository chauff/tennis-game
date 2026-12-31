import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lerp } from '../core/noise.js';
import { blade, blob } from './songbird.js';

const GREY = '#98a2ae',
  SLATE = '#525c6b',
  DARK = '#343a45',
  RED = '#b8483e';

const tint = new THREE.Color();
const painted = (g, color) => {
  const n = g.attributes.position.count,
    c = tint.set(color).toArray();
  g.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
      Float32Array.from({ length: n * 3 }, (_, i) => c[i % 3]),
      3,
    ),
  );
  return g;
};
const merged = (...list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));

/** Alle Teile einer Stadttaube von 33 cm Länge, Blick nach -z. Drehpunkte: Rumpfmitte, Halsansatz, Schulter, Hüfte. */
const parts = () => ({
  body: merged(
    blob(0.056, 0.058, 0.118, (y, z) => (z < -0.62 ? '#5f6f78' : y < -0.3 ? '#8b95a1' : GREY)),
    // Schwanz mit dunkler Binde
    blade([[-0.022, 0.08], [-0.036, 0.196], [0.036, 0.196], [0.022, 0.08]], '#8d97a4', '#2b3039').translate(0, 0.008, 0), // prettier-ignore
  ),
  /** Angelegte Flügel: zwei Schalen mit den beiden dunklen Binden. */
  folded: merged(
    ...[-1, 1].map((s) =>
      blob(0.02, 0.043, 0.112, (y, z) => ((z > 0.12 && z < 0.27) || (z > 0.42 && z < 0.56) ? DARK : z > 0.72 ? '#454c58' : '#a7b0bb')) // prettier-ignore
        .rotateX(-0.08)
        .translate(s * 0.044, 0.012, 0.03),
    ),
  ),
  head: merged(
    // Hals schillert grün und violett
    blob(0.031, 0.034, 0.056, (y, z) => (z < -0.1 ? '#4f6a63' : y < 0 ? '#6d5674' : '#567068'), 16)
      .rotateX(0.98)
      .translate(0, 0.036, -0.018),
    blob(0.0235, 0.024, 0.029, () => SLATE, 16).translate(0, 0.081, -0.048),
    painted(new THREE.ConeGeometry(0.0062, 0.026, 7).rotateX(-Math.PI / 2 - 0.15), '#2a2628').translate(
      0,
      0.077,
      -0.085,
    ),
    painted(new THREE.SphereGeometry(0.0062, 8, 6), '#e9e6e0').translate(0, 0.083, -0.076),
    ...[-1, 1].map((s) => painted(new THREE.SphereGeometry(0.0052, 8, 6), '#d9632a').translate(s * 0.0205, 0.086, -0.056)), // prettier-ignore
  ),
  /** Ausgebreiteter Flügel nach rechts, links wird gespiegelt. */
  wing: blade([[0, -0.05], [0.13, -0.066], [0.29, -0.005], [0.32, 0.05], [0.2, 0.066], [0.09, 0.075], [0, 0.07]], '#a3adb8', DARK), // prettier-ignore
  leg: merged(
    painted(new THREE.CylinderGeometry(0.0045, 0.0045, 0.062, 5), RED).translate(0, -0.031, 0),
    painted(new THREE.BoxGeometry(0.022, 0.006, 0.04), RED).translate(0, -0.063, -0.008),
  ),
});
const HIP = 0.066,
  NECK = new THREE.Vector3(0, 0.03, -0.078);

/** Eine Schar Tauben, je Körperteil ein Instanz-Netz. `pose(i, …)` stellt Taube `i` hin, danach einmal `flush()`. */
export function createPigeons(count) {
  const object = new THREE.Group(),
    mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }),
    geo = parts(),
    mesh = {};
  for (const k in geo) {
    const m = new THREE.InstancedMesh(geo[k], mat, count * (k === 'wing' || k === 'leg' ? 2 : 1));
    m.castShadow = true;
    m.frustumCulled = false;
    mesh[k] = m;
    object.add(m);
  }
  // Die meisten sind grau, ein paar dunkel, eine rotbraun, eine fast weiß
  const tones = ['#ffffff', '#f2f4f8', '#8f95a0', '#ffffff', '#e8b89a', '#dfe4ea', '#a0a6b0', '#ffffff', '#ffffff'];
  for (let i = 0; i < count; i++)
    for (const k of ['body', 'folded', 'head']) mesh[k].setColorAt(i, tint.set(i % 11 === 5 ? '#ffffff' : tones[i % tones.length])); // prettier-ignore
  const root = new THREE.Matrix4(),
    trunk = new THREE.Matrix4(),
    m = new THREE.Matrix4(),
    o = new THREE.Object3D(),
    base = new THREE.Object3D();
  o.rotation.order = 'YZX';
  const put = (k, n, parent) => {
    o.updateMatrix();
    mesh[k].setMatrixAt(n, m.multiplyMatrices(parent, o.matrix));
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0, 0);
    o.scale.setScalar(1);
  };
  return {
    object,
    /**
     * pos, yaw, size: Lage; `fly` 0 = am Boden, 1 = in der Luft; `beat` läuft mit dem Flügelschlag, `step` mit den Schritten,
     * `peck` 0..1 neigt den Schnabel zum Boden, `look` dreht den Kopf, `size` 0 blendet sie aus.
     */
    pose(i, { pos, yaw = 0, size = 1, fly = 0, beat = 0, step = 0, peck = 0, look = 0 }) {
      base.position.copy(pos);
      base.rotation.set(0, yaw, 0);
      base.scale.setScalar(size);
      base.updateMatrix();
      root.copy(base.matrix);
      base.position.set(0, lerp(0.118, 0.1, peck), 0);
      base.rotation.set(lerp(0.16 - peck * 0.72, 0.1, fly), 0, 0);
      base.scale.setScalar(1);
      base.updateMatrix();
      trunk.multiplyMatrices(root, base.matrix);
      put('body', i, trunk);
      o.scale.setScalar(fly > 0.5 ? 0 : 1);
      put('folded', i, trunk);
      // Beim Gehen ruckt der Kopf nach vorn und bleibt dann in der Luft stehen, während der Körper nachkommt
      const f = (step * 2) % 1,
        nod = (f < 0.3 ? f / 0.3 : 1 - (f - 0.3) / 0.7) - 0.5;
      o.position.copy(NECK);
      o.position.z -= nod * 0.03 * (1 - peck);
      o.rotation.set(-peck * 1.5 - fly * 0.75, look * (1 - peck), 0);
      put('head', i, trunk);
      const flap = Math.sin(beat) * 0.95 + 0.15;
      for (const s of [0, 1]) {
        const q = s ? 1 : -1;
        o.position.set(q * 0.035, 0.03, -0.03);
        o.rotation.set(0, 0, q * flap);
        o.scale.set(fly > 0.5 ? q : 0, fly > 0.5 ? 1 : 0, fly > 0.5 ? 1 : 0);
        put('wing', i * 2 + s, trunk);
        o.position.set(q * 0.022, HIP, 0.012);
        o.rotation.set(fly > 0.5 ? 1.3 : 0.55 * Math.sin(step * Math.PI * 2 + (s ? 0 : Math.PI)), 0, 0);
        put('leg', i * 2 + s, root);
      }
    },
    flush() {
      for (const k in mesh) mesh[k].instanceMatrix.needsUpdate = true;
    },
  };
}
