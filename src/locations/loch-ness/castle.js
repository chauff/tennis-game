import * as THREE from 'three';
import { stoneMaterial } from '../../core/materials.js';
import { rng, fbm } from '../../core/noise.js';

/** Burgruine frei nach Urquhart Castle: Wohnturm mit eingestürzter Seite, Torhaus, Mauerreste. */
export function createCastle(shared, ground) {
  const g = new THREE.Group(),
    mat = stoneMaterial(shared, '#8d8372'),
    dark = new THREE.MeshStandardMaterial({ color: '#0b0b0b', roughness: 1 }),
    r = rng(8);
  mat.side = THREE.DoubleSide;
  /** Mauer von a nach b mit gebrochener Oberkante. h0/h1: Höhe am Anfang und Ende. */
  const wall = (ax, az, bx, bz, h0, h1, { thick = 1.6, rough = 2, windows = [], seed = 1, base = ground } = {}) => {
    const len = Math.hypot(bx - ax, bz - az),
      s = new THREE.Shape(),
      n = Math.ceil(len / 0.7);
    s.moveTo(0, -4);
    s.lineTo(len, -4);
    for (let i = n; i >= 0; i--) {
      const t = i / n,
        h = Math.max(0.4, h0 + (h1 - h0) * t + rough * fbm(t * len * 0.17, seed * 3.3, 3, 256, seed));
      const hh = Math.round(h / 0.42) * 0.42;
      s.lineTo(t * len + 0.01, hh);
      if (i > 0) s.lineTo((t - 1 / n) * len + 0.02, hh);
    }
    for (const [x, y, w, h] of windows) {
      const q = new THREE.Path();
      q.moveTo(x, y);
      q.lineTo(x, y + h * 0.75);
      q.quadraticCurveTo(x + w / 2, y + h * 1.15, x + w, y + h * 0.75);
      q.lineTo(x + w, y);
      s.holes.push(q);
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
    geo.translate(0, 0, -thick / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(ax, base, az);
    m.rotation.y = -Math.atan2(bz - az, bx - ax);
    g.add(m);
    return m;
  };
  const drum = (x, z, rad, h, cut = 0) => {
    const n = 28,
      geo = new THREE.CylinderGeometry(rad, rad * 1.06, h + 4, n, 1, true),
      p = geo.attributes.position;
    for (let i = 0; i <= n; i++) p.setY(i, p.getY(i) - cut * Math.max(0, fbm(i * 0.35, x, 3) + 0.25) * 4);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, ground + h / 2 - 2, z);
    g.add(m);
  };
  // Grant Tower (Nordende, zum See)
  const T = 11,
    tx = -6,
    tz = 20,
    x0 = tx - T / 2,
    x1 = tx + T / 2,
    z0 = tz - T / 2,
    z1 = tz + T / 2,
    win = (a) => [
      [a, 3.5, 0.8, 1.7],
      [a + 4.4, 7.4, 1, 1.9],
      [a, 11.2, 0.9, 1.8],
    ];
  wall(x0, z1, x1, z1, 17.5, 16.6, { windows: win(2.6), rough: 1, seed: 2 });
  wall(x0, z0, x0, z1, 10, 17.5, { windows: win(3), rough: 2.4, seed: 3 });
  wall(x1, z0, x1, z1, 7, 16.6, { windows: win(4.2), rough: 3, seed: 5 });
  wall(x0, z0, x1, z0, 9, 6, { rough: 3, seed: 6 });
  for (const [x, z, h] of [
    [x0, z1, 20],
    [x1, z1, 19],
    [x0, z0, 12.6],
  ]) {
    drum(x, z, 1.25, h, 0.25);
  }
  const core = new THREE.Mesh(new THREE.BoxGeometry(T - 2, 7, T - 2), dark);
  core.position.set(tx, ground + 2, tz);
  g.add(core);
  // Palas und Ringmauer am Wasser
  wall(x0, z0, -10, -8, 6.5, 5, {
    windows: [
      [4, 2, 0.8, 1.6],
      [9, 2, 0.8, 1.6],
      [14, 2, 0.8, 1.6],
    ],
    seed: 7,
  });
  wall(-10, -8, -16, -30, 5, 3.6, { seed: 8, rough: 3 });
  wall(-16, -30, 4, -40, 4, 6, { seed: 9, rough: 3 });
  wall(4, -40, 20, -24, 4.5, 2.5, { seed: 10 });
  wall(x1, z0, 14, 4, 5, 4, { seed: 11, rough: 3 });
  wall(14, 4, 20, -24, 3.6, 3, { seed: 12, rough: 3 });
  wall(-10, -8, 6, -10, 3.4, 2, { seed: 13 });
  // Torhaus
  drum(18, 6, 3.3, 7.5, 0.8);
  drum(24, -2, 3.3, 5.6, 1);
  wall(17, 8, 25, -4, 5, 4, { seed: 14, thick: 4, rough: 2 });
  for (let i = 0; i < 26; i++) {
    const s = 0.4 + r() * 1.1,
      m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mat);
    m.position.set(-16 + r() * 38, ground + s * 0.1, -38 + r() * 60);
    m.rotation.set(r() * 3, r() * 3, 0);
    g.add(m);
  }
  return g;
}
