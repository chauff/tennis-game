import * as THREE from 'three';
import { smoothstep } from '../core/noise.js';

/**
 * Gefieder je Art als Malfunktion: (y, z, x) auf der Haut, Schnabel bei -z, Rücken oben, alles in Körperlängen von etwa -1 bis 1.
 * `head` ist wahr am Kopf. Liefert eine Farbe.
 */
export const PLUMAGE = {
  blaumeise: {
    wing: '#3f6fa8',
    tip: '#dfe8ee',
    tail: '#3d6ea6',
    beak: '#22242a',
    skin: (y, z, head) =>
      !head
        ? y > 0.35
          ? '#7f9150'
          : '#f0cf3a'
        : y > 0.62
          ? '#3b74b8'
          : Math.abs(y - 0.22) < 0.13 || y < -0.55
            ? '#1c2a4a'
            : '#f6f4ec',
  },
  rotkehlchen: {
    wing: '#6d5b43',
    tip: '#83704f',
    tail: '#6a573f',
    beak: '#2c2620',
    skin: (y, z, head) =>
      head
        ? y > 0.45 || z > 0.35
          ? '#75634a'
          : '#e2622a'
        : y > 0.3
          ? '#75634a'
          : z < -0.1 && y < 0.3
            ? '#e2622a'
            : '#e9e2d2',
  },
  gimpel: {
    wing: '#1d2026',
    tip: '#d9dadb',
    tail: '#15171b',
    beak: '#17181b',
    skin: (y, z, head) =>
      head ? (y > 0.25 || z < -0.55 ? '#15171b' : '#e0503c') : y > 0.35 ? '#8a8f98' : z > 0.6 ? '#eeeae2' : '#e0503c',
  },
};

const tint = new THREE.Color();
/** Kugel, gestreckt auf (rx, ry, rz), mit `paint(y, z)` bemalt. */
export function blob(rx, ry, rz, paint, seg = 22) {
  const g = new THREE.SphereGeometry(1, seg, 16).rotateX(Math.PI / 2),
    p = g.attributes.position,
    c = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      // hinten läuft der Körper spitz zum Schwanz aus
      thin = 1 - 0.55 * smoothstep(0, 1, z) ** 2 * (rz > rx * 1.1 ? 1 : 0);
    c.push(...tint.set(paint(y, z)).toArray());
    p.setXYZ(i, x * rx * thin, y * ry * thin, z * rz);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}
/** Flache Feder- oder Schwanzfläche aus Punkten [x, z], hinten in der Farbe `tip`. */
export function blade(points, color, tip) {
  const s = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z))),
    g = new THREE.ShapeGeometry(s, 6).rotateX(Math.PI / 2),
    p = g.attributes.position,
    c = [],
    end = Math.max(...points.map(([, z]) => z));
  for (let i = 0; i < p.count; i++) c.push(...tint.set(p.getZ(i) > end * 0.75 ? tip : color).toArray());
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}

/**
 * Kleiner Singvogel von etwa 14 cm, Blick nach -z, Füße auf dem Ursprung.
 * `pose({ fold, phase, peck, turn })`: fold 1 = Flügel angelegt, 0 = ausgebreitet, `phase` läuft mit dem Flügelschlag,
 * peck 0..1 beugt ihn nach vorn, `turn` dreht den Kopf. `feather`: eigenes Material für das Gefieder, wenn er riesig im Bild steht.
 */
export function createSongbird(kind = 'blaumeise', { feather: near } = {}) {
  const k = PLUMAGE[kind],
    object = new THREE.Group(),
    trunk = new THREE.Group(),
    head = new THREE.Group(),
    feather = near ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    plain = (color, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness }),
    add = (parent, geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
  trunk.position.y = 0.045;
  object.add(trunk);
  add(
    trunk,
    blob(0.031, 0.034, 0.052, (y, z) => k.skin(y, z, false)),
    feather,
    0,
    0,
    0,
  );
  head.position.set(0, 0.028, -0.035);
  trunk.add(head);
  add(
    head,
    blob(0.024, 0.023, 0.025, (y, z) => k.skin(y, z, true)),
    feather,
    0,
    0,
    0,
  );
  add(head, new THREE.ConeGeometry(0.0055, 0.014, 7).rotateX(-Math.PI / 2), plain(k.beak), 0, -0.002, -0.03);
  for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.0036, 8, 6), plain('#08080a', 0.15), s * 0.0195, 0.005, -0.013); // prettier-ignore
  const legs = plain('#5b4a45');
  for (const s of [-1, 1]) add(object, new THREE.CylinderGeometry(0.0018, 0.0018, 0.024, 5), legs, s * 0.012, 0.012, 0.004); // prettier-ignore
  const tail = add(
    trunk,
    blade(
      [
        [-0.007, 0],
        [-0.013, 0.058],
        [0, 0.053],
        [0.013, 0.058],
        [0.007, 0],
      ],
      k.tail,
      k.tail,
    ),
    feather,
    0,
    0.004,
    0.046,
  );
  // Flügel liegt an der Schulter an: angelegt zeigt er nach hinten, ausgebreitet zur Seite
  const wings = [-1, 1].map((s) => {
    const joint = new THREE.Group();
    joint.position.set(s * 0.024, 0.016, -0.018);
    trunk.add(joint);
    const geo = blade(
      [
        [0, -0.012],
        [0.05, -0.016],
        [0.098, 0.006],
        [0.088, 0.022],
        [0.05, 0.034],
        [0, 0.036],
      ].map(([x, z]) => [s * x, z]),
      k.wing,
      k.tip,
    );
    add(joint, geo, feather, 0, 0, 0);
    return { joint, s };
  });
  return {
    object,
    pose({ fold = 1, phase = 0, peck = 0, turn = 0 }) {
      const beat = Math.sin(phase) * 1.05 * (1 - fold);
      for (const { joint, s } of wings) {
        joint.rotation.order = 'YZX';
        joint.rotation.set(fold * 0.15, -s * fold * 1.42, s * (beat - fold * 1.1));
        joint.scale.set(1 - 0.12 * fold, 1, 1 - 0.1 * fold);
      }
      // Im Sitzen aufrecht, im Flug flach, beim Picken nach vorn gekippt
      trunk.rotation.x = 0.42 * fold - peck * 1.25;
      trunk.position.y = 0.045 - peck * 0.004;
      head.rotation.set(-0.36 * fold + peck * 0.2, turn, 0);
      tail.rotation.x = -0.12 * fold;
    },
  };
}
