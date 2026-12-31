import * as THREE from 'three';
import { fbm, lerp, smoothstep } from '../../core/noise.js';
import { attach, onCheer, sometimes } from '../helpers.js';

/** Umriss von der Schnauze (0) bis zur Schwanzwurzel (1): [Stelle, Breite, oben, unten] in Anteilen der Länge. */
const SHAPE = [[0, 0.008, 0.012, -0.012], [0.03, 0.05, 0.03, -0.045], [0.1, 0.082, 0.052, -0.085], [0.22, 0.104, 0.075, -0.112], [0.36, 0.108, 0.088, -0.112], [0.5, 0.092, 0.084, -0.09], [0.64, 0.066, 0.066, -0.06], [0.78, 0.04, 0.045, -0.036], [0.9, 0.02, 0.03, -0.024], [1, 0.01, 0.016, -0.014]]; // prettier-ignore
const at = (u, k) => {
  const i = Math.min(SHAPE.length - 2, (SHAPE.findIndex((s) => s[0] > u) - 1) >>> 0),
    a = SHAPE[i < 0 ? SHAPE.length - 2 : i],
    b = SHAPE[(i < 0 ? SHAPE.length - 2 : i) + 1];
  return lerp(a[k], b[k], smoothstep(0, 1, (u - a[0]) / (b[0] - a[0])));
};

/** Buckelwal, Länge 1, Schnauze bei -z, Mitte im Ursprung. */
function createWhale() {
  const g = new THREE.Group(),
    rows = 84,
    cols = 56,
    pos = [],
    col = [],
    ix = [],
    [dark, pale, spot] = ['#2c3a52', '#e9e6dc', '#c9cfd2'].map((c) => new THREE.Color(c)),
    c = new THREE.Color();
  for (let j = 0; j <= rows; j++) {
    const u = Math.min(0.9999, j / rows),
      [w, t, b] = [at(u, 1), at(u, 2), at(u, 3)];
    for (let i = 0; i <= cols; i++) {
      const a = (i / cols) * Math.PI * 2,
        s = Math.sin(a),
        k = Math.cos(a),
        under = smoothstep(-0.12, -0.45, k) * smoothstep(0.62, 0.45, u),
        pleat = Math.sin(a * 34) * 0.0022 * under;
      // Der Unterkiefer ist breiter als der schmale Oberkiefer
      const wide = w * (1 + 0.14 * smoothstep(0, -0.4, k) * smoothstep(0.32, 0.1, u));
      pos.push(s * (wide + pleat), (k > 0 ? t * k : -b * k) + pleat, u - 0.42);
      const n = fbm(u * 9 + 3, a * 1.6, 4),
        light = smoothstep(-0.18, -0.4, k + n * 0.35) * smoothstep(0.78, 0.5, u + n * 0.2);
      c.copy(dark)
        .multiplyScalar(0.8 + 0.5 * (n + 0.4))
        .lerp(pale, light * (0.75 + 0.25 * Math.sin(a * 34)));
      if (fbm(u * 60, a * 12, 2) > 0.3) c.lerp(spot, 0.55);
      if (Math.abs(k + 0.12 - (u < 0.24 ? 0 : 9)) < 0.045 && u > 0.012) c.multiplyScalar(0.3);
      col.push(c.r, c.g, c.b);
      if (i < cols && j < rows) {
        const q = j * (cols + 1) + i;
        ix.push(q, q + 1, q + cols + 1, q + 1, q + cols + 2, q + cols + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.05, side: THREE.DoubleSide, emissive: '#5a7fb8', emissiveIntensity: 0.1 }), // prettier-ignore
    fin = (points, thick) => {
      const s = new THREE.Shape(new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40)),
        f = new THREE.ExtrudeGeometry(s, { depth: thick, bevelSize: thick * 0.9, bevelThickness: thick * 0.6, bevelSegments: 4, curveSegments: 4 }).translate(0, 0, -thick / 2), // prettier-ignore
        p = f.attributes.position,
        k = [];
      for (let i = 0; i < p.count; i++) {
        c.copy(dark).lerp(pale, smoothstep(0.1, -0.5, p.getZ(i) / thick + fbm(p.getX(i) * 20, p.getY(i) * 20, 2)));
        k.push(c.r, c.g, c.b);
      }
      f.setAttribute('color', new THREE.Float32BufferAttribute(k, 3));
      return f;
    };
  attach(g, geo, skin);
  const flukes = new THREE.Group(),
    half = [[0, -0.02], [0.06, 0], [0.13, 0.035], [0.17, 0.085], [0.12, 0.07], [0.06, 0.066], [0.006, 0.05]]; // prettier-ignore
  for (const s of [-1, 1])
    attach(
      flukes,
      fin(half, 0.006)
        .rotateX(Math.PI / 2)
        .scale(s, 1, 1),
      skin,
    );
  flukes.position.set(0, 0, 0.575);
  g.add(flukes);
  const arms = [-1, 1].map((s) => {
    const o = new THREE.Group();
    attach(o, fin([[0, -0.02], [0.08, -0.03], [0.2, -0.012], [0.29, 0.03], [0.22, 0.03], [0.1, 0.03], [0, 0.03]], 0.007).rotateX(Math.PI / 2).scale(s, 1, 1), skin); // prettier-ignore
    o.position.set(s * 0.09, -0.055, -0.17);
    g.add(o);
    return o;
  });
  attach(g, new THREE.ConeGeometry(0.02, 0.035, 12).scale(0.4, 1, 1.6), skin, 0, 0.085, 0.24);
  for (const s of [-1, 1])
    attach(g, new THREE.SphereGeometry(0.0055, 12, 10), new THREE.MeshStandardMaterial({ color: '#0a0a0c', roughness: 0.08 }), s * 0.1, -0.012, -0.235); // prettier-ignore
  return { object: g, flukes, arms };
}

/**
 * Ein Wal springt aus dem Wolkenmeer, dreht sich und taucht wieder ein. Meist lässt er sich Zeit, bei einem Punkt kommt er gern gleich.
 *   at: [x, z], length: Meter, high: So hoch springt er über die Wolken
 */
export function createCloudWhale({ at: [x, z], length = 25, high = 21 }, { place, sound }) {
  const object = new THREE.Group(),
    whale = createWhale(),
    next = sometimes([22, 38], [9, 14]);
  whale.object.scale.setScalar(length);
  whale.object.visible = false;
  object.add(whale.object);
  const low = place.waterY - 24;
  let t = -1,
    side = 1,
    rest = 0;
  const jump = () => {
    if (t >= 0 || rest > 0) return;
    t = 0;
    side = -side;
    sound?.call('whale', { level: 0.5, far: 0.55, side: side * 0.2 });
  };
  onCheer(place, () => Math.random() < 0.7 && jump());
  return {
    object,
    update(dt, time) {
      rest -= dt;
      if (next.tick(dt)) {
        jump();
        next.rest();
      }
      whale.object.visible = t >= 0;
      if (t < 0) return;
      const was = t;
      t += dt / 5.2;
      const q = t,
        up = 4 * q * (1 - q),
        y = lerp(low, place.waterY + high, up),
        // Die Schnauze zeigt entlang der Bahn
        rise = Math.atan2((high + 24) * 4 * (1 - 2 * q), 34);
      whale.object.position.set(x + side * (q - 0.5) * 34, y - (place.lifted ?? 0), z + Math.sin(q * 3) * 5);
      whale.object.rotation.set(0, -side * Math.PI * 0.5 * 0.86, 0, 'YXZ');
      whale.object.rotateX(rise * 0.92);
      whale.object.rotateZ(side * smoothstep(0.25, 0.85, q) * 2.3);
      whale.flukes.rotation.x = 0.35 * Math.sin(time * 3.1);
      whale.arms.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * (0.2 + 0.75 * up) + 0.12 * Math.sin(time * 2.3)));
      // Beim Auftauchen und Eintauchen stieben Wolkenfetzen
      const level = (k) => was < k && t >= k;
      for (const k of [0.17, 0.2, 0.24, 0.74, 0.78, 0.82, 0.87])
        if (level(k)) place.burst?.(whale.object.position.x + (Math.random() - 0.5) * 9, z + 3, 5 + Math.random() * 3);
      if (level(0.8)) sound?.call('whump', { level: 0.5, far: 0.5 });
      if (t >= 1) {
        t = -1;
        rest = 7;
      }
    },
  };
}
