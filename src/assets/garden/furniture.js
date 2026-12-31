import * as THREE from 'three';

/** Gartenmöbel für einen `Batch`. Materialien: `plain` (Holz, Metall, Farbe je Teil) und `cloth` (Stoff). */
const rod = (b, x0, y0, z0, x1, y1, z1, r, color) => {
  const a = new THREE.Vector3(x0, y0, z0),
    d = new THREE.Vector3(x1, y1, z1).sub(a),
    l = d.length(),
    g = new THREE.CylinderGeometry(r, r, l, 8).applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()),
    );
  b.add('plain', g, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, color);
};

/** Schiedsrichterstuhl aus Teak, Blick nach +x. */
export function umpireChair(b, x, z, { wood = '#9a6a3c', cloth = '#f3eee2' } = {}) {
  for (const s of [-1, 1]) {
    rod(b, x + 0.42, 0, z + s * 0.42, x + 0.18, 1.75, z + s * 0.28, 0.03, wood);
    rod(b, x - 0.5, 0, z + s * 0.42, x - 0.24, 2.75, z + s * 0.28, 0.03, wood);
    rod(b, x - 0.27, 2.08, z + s * 0.31, x + 0.28, 2.08, z + s * 0.31, 0.025, wood);
    rod(b, x + 0.2, 1.75, z + s * 0.29, x + 0.25, 2.08, z + s * 0.31, 0.02, wood);
  }
  for (let i = 0; i < 4; i++) {
    const t = 0.16 + i * 0.22,
      q = 0.42 - t * 0.24;
    rod(b, x + q, t * 1.75, z - 0.42 + t * 0.14, x + q, t * 1.75, z + 0.42 - t * 0.14, 0.022, wood);
  }
  b.box('plain', 0.5, 0.05, 0.6, x - 0.02, 1.76, z, wood);
  b.box('cloth', 0.46, 0.08, 0.54, x - 0.02, 1.82, z, cloth);
  b.box('cloth', 0.05, 0.62, 0.54, x - 0.24, 2.35, z, cloth, { rz: 0.1 });
}

/** Teakliege mit dickem Polster und gerolltem Handtuch. Kopfende bei -z, `turn` dreht sie. */
export function lounger(b, x, z, turn = 0, { wood = '#a87445', cloth = '#f6f2e8', towel = '#1f3a5f' } = {}) {
  const keep = b.at.clone();
  b.at.multiply(new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z));
  for (const s of [-1, 1]) {
    b.box('plain', 0.05, 0.08, 1.95, s * 0.33, 0.3, 0, wood);
    for (const k of [-0.8, 0.8]) b.box('plain', 0.06, 0.3, 0.06, s * 0.33, 0.15, k, wood);
  }
  b.box('cloth', 0.64, 0.11, 1.3, 0, 0.39, 0.32, cloth);
  b.box('cloth', 0.64, 0.11, 0.75, 0, 0.58, -0.62, cloth, { rx: 0.62 });
  b.add('cloth', new THREE.CylinderGeometry(0.09, 0.09, 0.5, 14).rotateZ(Math.PI / 2), 0, 0.54, 0.72, towel);
  b.at.copy(keep);
}

/** Runder Sonnenschirm mit Volant. */
export function sunshade(b, x, z, { cloth = '#f6f0e2', trim = '#1f3a5f', r = 1.7, h = 2.75 } = {}) {
  b.add('plain', new THREE.CylinderGeometry(0.035, 0.035, h, 10), x, h / 2, z, '#a87445');
  b.add('plain', new THREE.CylinderGeometry(0.3, 0.34, 0.09, 20), x, 0.045, z, '#d8cfbc');
  b.add('cloth', new THREE.ConeGeometry(r, 0.62, 10, 1, true), x, h + 0.02, z, cloth);
  b.add('cloth', new THREE.CylinderGeometry(r, r, 0.17, 10, 1, true), x, h - 0.37, z, cloth);
  b.add('cloth', new THREE.CylinderGeometry(r * 1.004, r * 1.004, 0.035, 10, 1, true), x, h - 0.45, z, trim);
  b.add('plain', new THREE.SphereGeometry(0.06, 12, 8), x, h + 0.36, z, '#c9a03c');
}

/** Stellt etwas an [x, z] auf und dreht es, `make` baut es um den Ursprung mit Blick nach -z. */
const placed = (b, x, z, turn, make) => {
  const keep = b.at.clone();
  b.at.multiply(new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z));
  make();
  b.at.copy(keep);
};

/** Bistrostuhl aus weißem Metall mit Kissen und geschwungener Lehne. Wer darauf sitzt, schaut nach -z. */
export function bistroChair(b, x, z, turn = 0, { metal = '#f4f1e8', cushion = '#1f3a5f' } = {}) {
  placed(b, x, z, turn, () => {
    for (const s of [-1, 1]) {
      rod(b, s * 0.2, 0, -0.2, s * 0.17, 0.43, -0.16, 0.012, metal);
      rod(b, s * 0.21, 0, 0.24, s * 0.18, 0.43, 0.17, 0.012, metal);
      rod(b, s * 0.18, 0.43, 0.17, s * 0.17, 0.78, 0.25, 0.012, metal);
      rod(b, s * 0.07, 0.43, 0.19, s * 0.07, 0.84, 0.262, 0.007, metal);
    }
    b.add('plain', new THREE.TorusGeometry(0.17, 0.012, 6, 18, Math.PI).rotateX(0.22), 0, 0.78, 0.25, metal);
    b.add('plain', new THREE.CylinderGeometry(0.215, 0.215, 0.018, 22), 0, 0.435, 0, metal);
    b.add('cloth', new THREE.CylinderGeometry(0.2, 0.205, 0.045, 22), 0, 0.465, 0, cushion);
  });
}

/** Runder Bistrotisch mit weißer Decke, goldenem Fuß, einer kleinen Vase und einem Schälchen Oliven. */
export function bistroTable(b, x, z, height, { r = 0.36, flower = '#e88ab0' } = {}) {
  b.add('cloth', new THREE.CylinderGeometry(r, r, 0.02, 32), x, height - 0.01, z, '#fbf8f0');
  b.add('cloth', new THREE.CylinderGeometry(r * 1.003, r * 1.07, 0.17, 32, 1, true), x, height - 0.1, z, '#f5f0e4');
  b.add('plain', new THREE.CylinderGeometry(0.025, 0.025, height - 0.03, 10), x, height / 2 - 0.015, z, '#c9a553');
  b.add('plain', new THREE.CylinderGeometry(0.2, 0.23, 0.03, 24), x, 0.015, z, '#c9a553');
  b.add('plain', new THREE.CylinderGeometry(0.022, 0.03, 0.09, 14), x + 0.16, height + 0.045, z, '#dfe9ec');
  for (const [dx, dy, dz] of [
    [0, 0.15, 0],
    [0.035, 0.125, 0.02],
    [-0.03, 0.13, 0.025],
    [0.005, 0.12, -0.035],
  ])
    b.add('plain', new THREE.IcosahedronGeometry(0.027, 1), x + 0.16 + dx, height + dy, z + dz, flower);
  b.add('plain', new THREE.CylinderGeometry(0.055, 0.035, 0.03, 18), x + 0.02, height + 0.015, z, '#f7f4ec');
  for (let i = 0; i < 7; i++)
    b.add('plain', new THREE.SphereGeometry(0.012, 8, 6), x + 0.02 + 0.03 * Math.cos(i * 0.9), height + 0.034, z + 0.03 * Math.sin(i * 0.9), i % 3 ? '#5f6f2c' : '#3a2a34'); // prettier-ignore
}
