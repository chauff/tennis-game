import * as THREE from 'three';

/** Mützen für besondere Leute. Maße wie bei den Kappen in body.js: Der Kopf ist 0,079 breit und 0,098 tief (halbe Maße), Augen in der Höhe 0. */
const std = (color, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide }),
  build = (parts) => {
    const g = new THREE.Group();
    for (const [geo, m] of parts) {
      const o = new THREE.Mesh(geo, m);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
    }
    return g;
  },
  lathe = (points, n = 40) =>
    new THREE.LatheGeometry(new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(24), n).scale(0.88, 1, 1.08); // prettier-ignore

/** Fliegerhaube aus Leder: reicht über die Ohren, die Brille sitzt auf der Stirn. */
export function createFlyer({ color = '#5a3520', glass = '#9fc7cf', strap = '#2c1a10' } = {}) {
  const hide = std(color, 0.5),
    dark = std(strap, 0.6),
    brass = std('#c99a3f', 0.3, 0.8),
    lens = std(glass, 0.06, 0.5),
    dome = new THREE.SphereGeometry(0.103, 40, 26, 0, 6.2832, 0, 2.15),
    p = dome.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    // Vorn hört sie über den Brauen auf, an den Seiten geht sie über die Ohren
    const low = z < 0 ? Math.max(y, 0.034 - 0.12 * Math.max(0, Math.abs(x) / 0.09 - 0.62)) : y;
    p.setXYZ(i, x * 0.89, low * 1.22 + 0.012, z * 1.09);
  }
  dome.computeVertexNormals();
  const parts = [
    [dome, hide],
    [new THREE.TorusGeometry(0.1, 0.006, 6, 40).rotateX(Math.PI / 2).scale(0.93, 1.6, 1.1).rotateX(-0.1).translate(0, 0.074, 0), dark], // prettier-ignore
  ];
  for (const s of [-1, 1]) {
    const at = (g) =>
      g
        .rotateX(0.32)
        .rotateY(-s * 0.36)
        .translate(s * 0.035, 0.077, -0.105);
    parts.push(
      [at(new THREE.TorusGeometry(0.026, 0.0065, 8, 24)), brass],
      [at(new THREE.CylinderGeometry(0.025, 0.025, 0.006, 24).rotateX(Math.PI / 2)), lens],
      [new THREE.SphereGeometry(0.03, 14, 10).scale(0.45, 1.15, 1).translate(s * 0.084, -0.012, 0.004), hide],
    );
  }
  parts.push([new THREE.CylinderGeometry(0.004, 0.004, 0.02, 6).rotateZ(1.57).translate(0, 0.08, -0.116), brass]);
  return build(parts);
}

/** Baskenmütze, schief aufgesetzt. */
export function createBeret(color = '#1d2a44') {
  const m = std(color, 0.95),
    g = build([
      [lathe([[0.1, 0], [0.105, 0.012], [0.142, 0.03], [0.146, 0.048], [0.118, 0.07], [0.06, 0.082], [0, 0.084]]), m], // prettier-ignore
      [new THREE.TorusGeometry(0.099, 0.008, 8, 40).rotateX(Math.PI / 2).scale(0.9, 1.4, 1.09), std(new THREE.Color(color).multiplyScalar(0.7), 0.9)], // prettier-ignore
      [new THREE.CylinderGeometry(0.004, 0.005, 0.024, 8).translate(0, 0.092, 0), m],
    ]);
  g.position.set(0.012, 0.062, 0.012);
  g.rotation.set(0.16, 0, -0.2);
  return g;
}

/** Schaffnermütze: steifer Deckel, Band, Schirm und Abzeichen. */
export function createKepi({ color = '#1c2742', band = '#c99a3f', badge = '#e0b04a' } = {}) {
  const m = std(color, 0.85),
    gold = std(band, 0.45, 0.4),
    peak = new THREE.RingGeometry(0.094, 0.152, 28, 4, Math.PI * 0.18, Math.PI * 0.64),
    p = peak.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i), p.getY(i)],
      out = Math.hypot(x, y) - 0.094;
    p.setXYZ(i, x * 0.92, -out * 0.42 - x * x * 1.2, -y * 1.09);
  }
  peak.computeVertexNormals();
  const g = build([
    [new THREE.CylinderGeometry(0.108, 0.1, 0.058, 40, 1, true).scale(0.89, 1, 1.09).translate(0, 0.029, 0), m],
    [lathe([[0.108, 0.056], [0.13, 0.066], [0.128, 0.074], [0.09, 0.08], [0, 0.082]]), m], // prettier-ignore
    [new THREE.CylinderGeometry(0.103, 0.1015, 0.02, 40, 1, true).scale(0.9, 1, 1.1).translate(0, 0.013, 0), gold],
    [peak, std('#0c0d10', 0.18)],
    [new THREE.SphereGeometry(0.013, 14, 10).scale(1, 1, 0.4).translate(0, 0.043, -0.114), std(badge, 0.25, 0.8)],
  ]);
  g.position.y = 0.054;
  g.rotation.x = -0.05;
  return g;
}

/** Hohe, gefältelte Kochmütze. */
export function createToque(color = '#fbfaf5') {
  const puff = new THREE.SphereGeometry(0.128, 56, 20),
    p = puff.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i)),
      k = 1 + 0.06 * Math.sin(a * 14) * Math.max(0, 1 - Math.abs(p.getY(i)) / 0.14);
    p.setXYZ(i, p.getX(i) * k * 0.95, p.getY(i) * 0.72 + 0.14, p.getZ(i) * k * 1.05);
  }
  puff.computeVertexNormals();
  const g = build([
    [new THREE.CylinderGeometry(0.103, 0.1, 0.1, 40, 1, true).scale(0.9, 1, 1.09).translate(0, 0.05, 0), std(color, 0.9)], // prettier-ignore
    [puff, std(color, 0.95)],
  ]);
  g.position.y = 0.05;
  return g;
}
