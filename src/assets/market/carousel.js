import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';
import { V, limbGeometry, loft, softShadow, span } from '../animal.js';
import { createBulbs } from '../fairy-lights.js';
import { Batch } from '../street/batch.js';

/** Farben der Holzpferde: Fell, Mähne, Sattel, Decke. */
const HORSES = [
    ['#f1ebdf', '#d8c08a', '#a3262c', '#d9a53c'],
    ['#2a211e', '#8d7a5c', '#1f5a78', '#e9dcc0'],
    ['#9a5a30', '#efe2c4', '#2f6a4a', '#d9a53c'],
    ['#d9d4cc', '#5a5550', '#5a2f6a', '#d9a53c'],
  ],
  GOLD = '#d9a53c',
  /** Höhe des Bodens, der Traufe und Zahl der Felder im Dach. */
  FLOOR = 0.42,
  EAVES = 3.35,
  FIELDS = 12;

const ball = (x, y, z) => new THREE.SphereGeometry(1, 12, 8).scale(x, y, z);
/** Glied zwischen zwei Punkten als fertige Geometrie. */
function rod(a, b, r0, r1, cap = 3) {
  const m = new THREE.Mesh();
  span(m, V(...a), V(...b));
  m.updateMatrix();
  return limbGeometry(r0, r1, cap, 0.7).applyMatrix4(m.matrix);
}

/** Geschnitztes Pferd im Sprung, Blick nach -z, Sattel etwa auf 1 m. */
function horse(b, [fur, mane, saddle, cloth]) {
  const put = (geo, c, key = 'paint') => b.add(key, geo, 0, 0, 0, c);
  put(
    loft(
      [
        [0.52, 0.86, 0, 0],
        [0.47, 0.85, 0.12, 0.14],
        [0.32, 0.83, 0.17, 0.19],
        [0.05, 0.79, 0.165, 0.18],
        [-0.22, 0.82, 0.16, 0.2],
        [-0.4, 0.88, 0.12, 0.17],
        [-0.5, 0.92, 0, 0],
      ],
      16,
    ),
    fur,
  );
  put(rod([0, 0.86, -0.32], [0, 1.27, -0.52], 0.145, 0.082, 1.6), fur);
  put(
    loft(
      [
        [0.1, 0, 0, 0],
        [0.06, 0, 0.07, 0.085],
        [-0.08, -0.01, 0.07, 0.085],
        [-0.24, -0.03, 0.045, 0.055],
        [-0.33, -0.035, 0.046, 0.05],
        [-0.36, -0.035, 0, 0],
      ],
      14,
    )
      .rotateX(-0.85)
      .translate(0, 1.33, -0.54),
    fur,
  );
  for (const s of [-1, 1]) {
    put(rod([s * 0.045, 1.38, -0.49], [s * 0.06, 1.5, -0.47], 0.024, 0.006), fur);
    put(ball(0.014, 0.016, 0.014).translate(s * 0.066, 1.29, -0.6), '#15100e');
    // Vorderbeine im Sprung angezogen, Hinterbeine gestreckt
    const f = s > 0 ? 0.1 : 0;
    put(rod([s * 0.1, 0.78, -0.33], [s * 0.1, 0.6 + f, -0.62], 0.075, 0.042), fur);
    put(rod([s * 0.1, 0.6 + f, -0.62], [s * 0.1, 0.36 + f, -0.5], 0.04, 0.028), fur);
    put(rod([s * 0.1, 0.36 + f, -0.5], [s * 0.1, 0.27 + f, -0.55], 0.032, 0.042, 2), '#241a14');
    put(rod([s * 0.11, 0.82, 0.34], [s * 0.11, 0.55, 0.54 - f], 0.1, 0.05), fur);
    put(rod([s * 0.11, 0.55, 0.54 - f], [s * 0.11, 0.28, 0.72 - f], 0.046, 0.028), fur);
    put(rod([s * 0.11, 0.28, 0.72 - f], [s * 0.11, 0.18, 0.7 - f], 0.032, 0.042, 2), '#241a14');
    put(rod([s * 0.172, 0.92, -0.02], [s * 0.19, 0.62, -0.04], 0.012, 0.012), GOLD, 'gold');
    put(new THREE.TorusGeometry(0.045, 0.009, 6, 14).rotateY(1.57).translate(s * 0.19, 0.58, -0.04), GOLD, 'gold');
  }
  // Mähne und Schweif aus geschwungenen Strähnen
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    put(
      rod([0.02, 1.42 - 0.42 * t, -0.45 + 0.2 * t], [0.075, 1.27 - 0.42 * t, -0.31 + 0.22 * t], 0.034, 0.012, 3),
      mane,
    );
  }
  for (const s of [-0.05, 0, 0.05])
    put(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(0, 0.93, 0.48), V(s, 1.06, 0.78), V(s * 2, 0.5, 0.86)), 8, 0.03, 6), mane); // prettier-ignore
  // Decke, Sattel, Zaumzeug
  const hug = (r, k) => new THREE.CylinderGeometry(r, r, k, 18, 1, true, -1.9, 3.8).rotateX(-Math.PI / 2);
  put(hug(0.187, 0.44).scale(1, 1.06, 1).translate(0, 0.81, 0), cloth, 'cloth');
  put(hug(0.196, 0.3).scale(1, 1.06, 1).translate(0, 0.82, 0), saddle, 'cloth');
  put(ball(0.1, 0.05, 0.07).translate(0, 1.03, 0.14), saddle);
  put(ball(0.05, 0.05, 0.05).translate(0, 1.05, -0.12), saddle);
  put(new THREE.TorusGeometry(0.15, 0.014, 6, 24).rotateX(-0.5).translate(0, 0.96, -0.37), saddle);
  put(new THREE.TorusGeometry(0.068, 0.009, 6, 18).rotateX(0.7).translate(0, 1.22, -0.68), GOLD, 'gold');
  // Gedrehte Messingstange
  put(new THREE.CylinderGeometry(0.02, 0.02, 3.2, 10).translate(0, 1.5, 0), GOLD, 'gold');
}

/** Gemaltes Dachfeld mit Winterlandschaft in goldenem Rahmen, für Blende und Mittelsäule. */
const panels = () =>
  canvasTexture(1024, 128, (g) => {
    for (let i = 0; i < 8; i++) {
      const x = i * 128,
        sky = g.createLinearGradient(0, 0, 0, 128);
      sky.addColorStop(0, ['#274a78', '#5a2f5c', '#1f5a6a', '#7a3a2c'][i % 4]);
      sky.addColorStop(1, '#f2c48a');
      g.fillStyle = sky;
      g.fillRect(x, 0, 128, 128);
      for (const [y, c, a] of [
        [78, '#8fa6c4', 22],
        [94, '#c9d6e6', 14],
        [108, '#f4f6fa', 8],
      ]) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(x, 128);
        for (let q = 0; q <= 128; q += 8)
          g.lineTo(x + q, y + Math.sin(q * 0.05 + i * 2 + a) * a * 0.6 - ((q * 7) % 11) * 0.3);
        g.lineTo(x + 128, 128);
        g.fill();
      }
      for (let k = 0; k < 5; k++) {
        const tx = x + 18 + ((k * 37 + i * 23) % 92),
          h = 22 + ((k * 13) % 18);
        g.fillStyle = '#1d3a30';
        g.beginPath();
        g.moveTo(tx, 104 - h);
        g.lineTo(tx - h * 0.3, 106);
        g.lineTo(tx + h * 0.3, 106);
        g.fill();
      }
      g.strokeStyle = '#d9a53c';
      g.lineWidth = 9;
      g.strokeRect(x + 4, 4, 120, 120);
      g.strokeStyle = '#7a1c22';
      g.lineWidth = 3;
      g.strokeRect(x + 11, 11, 106, 106);
    }
  });

/**
 * Altes Karussell mit Holzpferden, die beim Fahren auf und ab gehen, bemalter Blende und vielen Lämpchen.
 *   at: [x, z], radius: des Bodens in Metern, turn: Umdrehungen pro Minute, snowy: Schnee auf dem Dach
 */
export function createCarousel({ at: [x, z], y = 0, radius = 3, rpm = 5, snowy = true, light = 40 }) {
  const object = new THREE.Group(),
    disc = new THREE.Group(),
    still = new Batch(),
    b = new Batch(),
    R = radius,
    TAU = Math.PI * 2;
  object.position.set(x, y, z);
  const plain = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, ...o }),
    art = panels(),
    glowing = { emissive: '#ff9a45', emissiveIntensity: 0.12 },
    mats = {
      paint: plain({ roughness: 0.34, ...glowing }),
      cloth: plain({ roughness: 0.75, side: THREE.DoubleSide }),
      gold: plain({ roughness: 0.28, metalness: 0.7, emissive: '#ff9a30', emissiveIntensity: 0.12 }),
      wood: plain({ roughness: 0.6 }),
      picture: new THREE.MeshStandardMaterial({ map: art, roughness: 0.4, emissive: '#ffffff', emissiveMap: art, emissiveIntensity: 0.3 }), // prettier-ignore
      mirror: plain({ roughness: 0.08, metalness: 0.9, emissive: '#ffb45e', emissiveIntensity: 0.35 }),
      snow: plain({ roughness: 0.95 }),
    };

  // Fester Unterbau mit Stufe
  still.add('wood', new THREE.CylinderGeometry(R + 0.35, R + 0.4, 0.18, 48), 0, 0.09, 0, '#5a2320');
  still.add('gold', new THREE.TorusGeometry(R + 0.36, 0.025, 6, 64).rotateX(Math.PI / 2), 0, 0.18, 0, GOLD);
  object.add(still.build(mats));

  // Drehender Boden aus Dielen, Mittelsäule mit Spiegeln und Bildern
  for (let i = 0; i < FIELDS * 2; i++)
    b.add('wood', new THREE.CylinderGeometry(R, R, 0.12, 2, 1, false, (i / FIELDS / 2) * TAU, TAU / FIELDS / 2), 0, FLOOR - 0.06, 0, i % 2 ? '#8a5a34' : '#7a4c2a'); // prettier-ignore
  b.add('paint', new THREE.CylinderGeometry(R, R, 0.2, 48, 1, true), 0, FLOOR - 0.13, 0, '#8c2a2a');
  b.add('gold', new THREE.TorusGeometry(R, 0.03, 6, 64).rotateX(Math.PI / 2), 0, FLOOR, 0, GOLD);
  b.add('picture', new THREE.CylinderGeometry(0.78, 0.78, 0.95, 16, 1, true), 0, FLOOR + 0.55, 0);
  b.add('mirror', new THREE.CylinderGeometry(0.74, 0.74, 1.5, 8, 1, true), 0, FLOOR + 1.8, 0, '#8f7a4c');
  for (const h of [0.08, 1.03, 2.55]) b.add('gold', new THREE.TorusGeometry(0.78, 0.035, 8, 32).rotateX(Math.PI / 2), 0, FLOOR + h, 0, GOLD); // prettier-ignore

  // Dach aus Stoffbahnen in Rot und Creme, Blende mit Bildern, Zacken am Rand
  const top = EAVES + 1.35;
  for (let i = 0; i < FIELDS; i++) {
    const a = (i / FIELDS) * TAU,
      w = TAU / FIELDS,
      c = i % 2 ? '#a3262c' : '#efe2c4';
    b.add('cloth', new THREE.CylinderGeometry(0.2, R + 0.28, 1.1, 4, 4, true, a, w), 0, EAVES + 0.85, 0, c);
    b.add('cloth', new THREE.CylinderGeometry(0.75, R + 0.2, 0.25, 4, 1, true, a, w), 0, EAVES + 0.3, 0, i % 2 ? '#7a1f24' : '#cdbf9f'); // prettier-ignore
    for (const k of [0.25, 0.75]) {
      const q = a + w * k,
        g = new THREE.CircleGeometry(0.2, 12, Math.PI, Math.PI);
      b.add('cloth', g, Math.sin(q) * (R + 0.31), EAVES + 0.02, Math.cos(q) * (R + 0.31), k > 0.5 ? c : GOLD, {
        ry: q,
      });
    }
    // Zierknauf zwischen den Bildern
    b.add('gold', ball(0.06, 0.1, 0.06), Math.sin(a) * (R + 0.31), EAVES + 0.36, Math.cos(a) * (R + 0.31), GOLD);
  }
  const frieze = new THREE.CylinderGeometry(R + 0.29, R + 0.29, 0.42, 48, 1, true);
  for (let i = 0, u = frieze.attributes.uv; i < u.count; i++) u.setX(i, u.getX(i) * 2);
  b.add('picture', frieze, 0, EAVES + 0.22, 0);
  for (const h of [0.01, 0.44]) b.add('gold', new THREE.TorusGeometry(R + 0.3, 0.035, 8, 64).rotateX(Math.PI / 2), 0, EAVES + h, 0, GOLD); // prettier-ignore
  b.add('gold', ball(0.17, 0.17, 0.17), 0, top + 0.14, 0, GOLD);
  b.add('gold', new THREE.ConeGeometry(0.06, 0.5, 10), 0, top + 0.5, 0, GOLD);
  if (snowy) {
    const g = new THREE.LatheGeometry(
      [
        [R + 0.24, 0],
        [R + 0.2, 0.1],
        [R * 0.6, 0.62],
        [0.5, 1.1],
        [0.12, 1.2],
      ].map(([r, h]) => new THREE.Vector2(r, h)),
      48,
    );
    b.add('snow', g, 0, EAVES + 0.42, 0, '#dfe7f2');
  }
  disc.add(b.build(mats));

  // Pferde in zwei Ringen, je Fell ein gemeinsames Netz
  const spots = [
      ...Array.from({ length: 8 }, (_, i) => [R - 0.55, (i / 8) * TAU, 1]),
      ...Array.from({ length: 5 }, (_, i) => [R - 1.45, (i / 5) * TAU + 0.35, 0.82]),
    ],
    o = new THREE.Object3D(),
    nets = HORSES.map((look, k) => {
      const h = new Batch(),
        mine = spots.map((s, i) => [...s, i]).filter((s) => s[3] % HORSES.length === k);
      horse(h, look);
      const parts = h.build(mats).children.map((m) => {
        const q = new THREE.InstancedMesh(m.geometry, m.material, mine.length);
        q.castShadow = true;
        q.frustumCulled = false;
        disc.add(q);
        return q;
      });
      return { mine, parts };
    });
  object.add(disc);

  const bulbs = createBulbs(
    [
      ...Array.from({ length: 36 }, (_, i) => [Math.sin((i / 36) * TAU) * (R + 0.36), EAVES + 0.45, Math.cos((i / 36) * TAU) * (R + 0.36)]), // prettier-ignore
      ...Array.from({ length: FIELDS * 4 }, (_, i) => {
        const a = (Math.floor(i / 4) / FIELDS) * TAU,
          t = ((i % 4) + 0.6) / 4.4;
        return [
          Math.sin(a) * (R + 0.22) * (1 - t * 0.9),
          EAVES + 0.42 + t * 1.22,
          Math.cos(a) * (R + 0.22) * (1 - t * 0.9),
        ];
      }),
      ...Array.from({ length: 16 }, (_, i) => [Math.sin((i / 16) * TAU) * 0.82, FLOOR + 2.62, Math.cos((i / 16) * TAU) * 0.82]), // prettier-ignore
    ],
    { colors: ['#ffcf8a'], size: 0.04, glow: 0.55, strength: 0.5 },
  );
  disc.add(bulbs.object);
  if (light) {
    const l = new THREE.PointLight('#ffb668', light, 13, 1.6);
    l.position.set(0, EAVES - 0.5, 0);
    object.add(l);
  }
  const shade = softShadow(R * 2.9, R * 2.9);
  shade.position.y = 0.01;
  object.add(shade);

  let t = 0;
  return {
    object,
    radius: R + 0.4,
    update(dt, time) {
      t += dt;
      disc.rotation.y = -((t * rpm) / 60) * TAU;
      for (const { mine, parts } of nets)
        mine.forEach(([r, a, s, i], k) => {
          const up = Math.sin(t * 1.9 + i * 2.1);
          o.position.set(Math.sin(a) * r, FLOOR + 0.1 + 0.17 * up, Math.cos(a) * r);
          // Blick in Fahrtrichtung, beim Steigen hebt sich der Kopf ein wenig
          o.rotation.set(0.07 * Math.cos(t * 1.9 + i * 2.1), a + Math.PI / 2, 0, 'YXZ');
          o.scale.setScalar(s);
          o.updateMatrix();
          for (const q of parts) q.setMatrixAt(k, o.matrix);
        });
      for (const { parts } of nets) for (const q of parts) q.instanceMatrix.needsUpdate = true;
      bulbs.update(time);
    },
  };
}
