import * as THREE from 'three';
import { canvas, dab, INK, COLORS } from '../map/paint.js';
import { toon, inkLine } from '../map/ink.js';
import { clamp, rng, fbm, smoothstep } from '../core/noise.js';
import { createBodies } from '../core/physics.js';

/** Von unten nach oben: Radius, Höhe der Mitte, wie viel die Kugel aushält. */
const PARTS = [
  { name: 'Bauch', r: 1.12, y: 0.98, hp: 5 },
  { name: 'Brust', r: 0.84, y: 2.45, hp: 4 },
  { name: 'Kopf', r: 0.6, y: 3.6, hp: 3 },
];
export const SNOWMAN_HP = PARTS.reduce((s, p) => s + p.hp, 0);

const texture = (c) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
/** Weiß mit blauen und violetten Pinselstrichen. */
const paintSnow = () => {
  const [c, g] = canvas(512, 256),
    r = rng(6);
  g.fillStyle = '#eef3fa';
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 210; i++)
    dab(
      g,
      r() * 512,
      r() * 256,
      60 + r() * 50,
      16,
      -0.5 + r() * 0.5,
      ['#ffffff', '#cddcf0', '#b7c8e6', '#fff6e6'][(r() * 4) | 0],
      0.45,
      r,
    );
  return texture(c);
};

/**
 * Gemalter Schneemann, Blick nach +z, der Treffer für Treffer zerbröselt.
 * `hit(point, power)` bekommt die Stelle relativ zum Schneemann und meldet { part, gone, done } oder null.
 */
export function createSnowman() {
  const object = new THREE.Group(),
    coat = paintSnow(),
    snow = toon({ map: coat, color: '#e3e9f4' }),
    body = toon({ map: coat, color: '#e3e9f4', vertexColors: true }),
    line = inkLine(0.045),
    thin = inkLine(0.022),
    coal = toon({ color: '#2b2030' }),
    wood = toon({ color: '#8a5230' }),
    chunkGeo = [0, 1, 2].map((k) => {
      const g = new THREE.IcosahedronGeometry(1, 1),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const q = 0.8 + 0.4 * Math.abs(fbm(p.getX(i) * 2 + k * 7, p.getY(i) * 2 + p.getZ(i), 2)) * 1.6;
        p.setXYZ(i, p.getX(i) * q, p.getY(i) * q, p.getZ(i) * q);
      }
      g.computeVertexNormals();
      return g;
    });
  const inked = (geo, mat, ink = thin) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      m.add(new THREE.Mesh(geo, ink));
      return m;
    },
    v = new THREE.Vector3(),
    w = new THREE.Vector3();

  const parts = PARTS.map((d, i) => {
    const g = new THREE.Group(),
      geo = new THREE.SphereGeometry(d.r, 40, 28),
      p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k);
      const q = 1 + 0.035 * fbm(v.x * 2.2 + i * 5, v.y * 2.2 + v.z * 1.7, 2);
      p.setXYZ(k, v.x * q, v.y * q * 0.94, v.z * q);
    }
    geo.computeVertexNormals();
    geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
    g.position.y = d.y;
    g.add(inked(geo, body, line));
    object.add(g);
    return { ...d, g, geo, left: d.hp, vy: 0, extras: [] };
  });
  /** Setzt etwas auf die Oberfläche einer Kugel. `hold`: so viel Schaden hält es aus, bevor es abfällt. */
  const stick = (part, mesh, x, y, z, hold = 99) => {
    mesh.position.set(x, y, z);
    parts[part].g.add(mesh);
    parts[part].extras.push({ mesh, hold });
    return mesh;
  };
  const face = (part, a, e, out = 0) => {
      const R = PARTS[part].r + out;
      return [Math.sin(a) * Math.cos(e) * R, Math.sin(e) * R * 0.94, Math.cos(a) * Math.cos(e) * R];
    },
    stone = (s) => inked(new THREE.SphereGeometry(s, 12, 9).scale(1, 1, 0.7), coal);
  for (const s of [-1, 1]) {
    stick(2, stone(0.085), ...face(2, s * 0.38, 0.3));
    const brow = stick(
      2,
      inked(new THREE.CapsuleGeometry(0.03, 0.17, 4, 8).rotateZ(Math.PI / 2), coal),
      ...face(2, s * 0.4, 0.62),
    );
    brow.rotation.set(-0.5, s * 0.4, s * 0.35);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i - 2.5) * 0.17;
    stick(2, stone(0.042), ...face(2, a, -0.5 + 0.22 * (Math.abs(i - 2.5) / 2.5) ** 2), 2.2);
  }
  const carrot = stick(
    2,
    inked(new THREE.ConeGeometry(0.1, 0.62, 14).rotateX(Math.PI / 2), toon({ color: '#f0762a' })),
    ...face(2, 0, 0.04, 0.24),
    1.7,
  );
  carrot.rotation.y = 0.12;
  const hat = new THREE.Group();
  for (const [r0, r1, h, y, c] of [
    [0.62, 0.62, 0.07, 0, '#3a2440'],
    [0.4, 0.44, 0.58, 0.3, '#3a2440'],
    [0.425, 0.43, 0.13, 0.1, COLORS.orange],
  ]) {
    const m = inked(new THREE.CylinderGeometry(r0, r1, h, 28), toon({ color: c }));
    m.position.y = y;
    hat.add(m);
  }
  stick(2, hat, 0.05, PARTS[2].r * 0.8, 0, 0.7);
  hat.rotation.z = -0.14;
  for (const y of [0.45, 0.08, -0.3]) stick(1, stone(0.07), ...face(1, 0, y));
  const scarf = new THREE.Group(),
    red = toon({ color: '#c9274a' }),
    ring = inked(new THREE.TorusGeometry(0.52, 0.13, 12, 36).rotateX(Math.PI / 2), red);
  scarf.add(ring);
  const end = inked(new THREE.BoxGeometry(0.24, 0.75, 0.08), red);
  end.position.set(0.32, -0.36, 0.62);
  end.rotation.set(-0.2, 0.4, 0.1);
  scarf.add(end);
  stick(1, scarf, 0, 0.72, 0, 2.6);
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(),
      rod = (l, r0, x, y, a) => {
        const m = inked(new THREE.CylinderGeometry(r0 * 0.6, r0, l, 8).translate(0, l / 2, 0), wood);
        m.position.set(x, y, 0);
        m.rotation.z = a;
        arm.add(m);
      };
    rod(1.15, 0.055, 0, 0, -s * 1.05);
    rod(0.32, 0.035, s * 0.75, 0.43, -s * 0.3);
    rod(0.3, 0.035, s * 0.78, 0.44, -s * 1.75);
    stick(1, arm, s * 0.72, 0.18, 0.1, 1.4 + s * 0.6);
  }

  // Brocken, Hut und Möhre fallen, prallen an den Kugeln ab und bleiben liegen. Gerechnet wird im Maß des Schneemanns
  const loose = createBodies({ friction: 0.9, bounce: 0.05 }),
    stands = parts.map((p) => loose.fixed([{ shape: { ball: p.r * 0.9 }, at: { x: 0, y: 0, z: 0 } }], p.g.position)),
    half = new THREE.Vector3();
  /** Lässt etwas herumfliegen und liegen bleiben. */
  const fling = (mesh, vel) => {
    object.attach(mesh);
    let box = [0.1, 0.07, 0.1];
    if (mesh.geometry) {
      mesh.geometry.computeBoundingBox();
      mesh.geometry.boundingBox.getSize(half).multiply(mesh.scale).multiplyScalar(0.42);
      box = half.toArray().map((x) => clamp(Math.abs(x), 0.03, 0.6));
    }
    loose.add({
      shape: { box },
      at: mesh.position,
      turn: mesh.quaternion,
      v: vel,
      spin: { x: Math.random() * 8 - 4, y: Math.random() * 6 - 3, z: Math.random() * 8 - 4 },
      drag: 1.2,
      mesh,
    });
  };
  const chunk = (at, size, push) => {
    const m = inked(chunkGeo[(Math.random() * 3) | 0], snow, thin);
    m.scale.setScalar(size);
    m.position.copy(at);
    object.add(m);
    fling(
      m,
      new THREE.Vector3(
        (Math.random() - 0.5) * 4.5 * push,
        1.2 + Math.random() * 3 * push,
        (Math.random() - 0.35) * 4 * push,
      ),
    );
    if (loose.bodies.size > 70)
      for (const e of loose.bodies)
        if (e.v.lengthSq() < 0.01) {
          object.remove(e.mesh);
          e.remove();
          break;
        }
  };
  const lose = (x) =>
    fling(x.mesh, new THREE.Vector3((Math.random() - 0.5) * 3, 2.2 + Math.random() * 1.5, -0.5 + Math.random() * 2));
  let shake = 0,
    time = 0;

  return {
    object,
    parts,
    radius: PARTS[0].r,
    get left() {
      return parts.reduce((s, p) => s + Math.max(0, p.left), 0);
    },
    /** Unterste Kugel, die noch steht, ist der letzte Halt; hier die Mitte des obersten Rests zum Zielen. */
    get height() {
      const p = parts.filter((q) => q.left > 0).at(-1);
      return p ? p.g.position.y + p.r : 0;
    },
    /** Trifft die Strecke von `a` nach `b` (relativ zum Schneemann) eine Kugel? Liefert die Stelle auf der Oberfläche. */
    trace(a, b) {
      let best = null;
      for (const p of parts)
        if (p.left > 0) {
          v.subVectors(b, a);
          w.copy(a).sub(p.g.position);
          const A = v.lengthSq(),
            B = w.dot(v),
            R = p.r * 0.97,
            D = B * B - A * (w.lengthSq() - R * R);
          if (D < 0) continue;
          const t = (-B - Math.sqrt(D)) / A;
          if (t >= 0 && t <= 1 && (!best || t < best.t)) best = { t, part: p, point: a.clone().addScaledVector(v, t) };
        }
      return best;
    },
    hit({ part: p, point }, power) {
      p.left -= power;
      shake = 1;
      time = 0;
      const local = point.clone().sub(p.g.position),
        n = local.clone().normalize(),
        pos = p.geo.attributes.position,
        tint = p.geo.attributes.color,
        reach = p.r * (0.46 + power * 0.14);
      // Delle: Schnee rund um die Stelle nach innen drücken, am Rand rau; innen mit blauem Schatten gemalt. Die ganze Kugel wird dabei kleiner.
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const q = v.distanceTo(local) / reach;
        if (q >= 1) {
          v.multiplyScalar(1 - 0.035 * power);
          pos.setXYZ(i, v.x, v.y, v.z);
          continue;
        }
        const rough = 0.75 + 0.6 * Math.abs(fbm(v.x * 6, v.y * 6 + v.z * 4, 2)),
          deep = p.r * 0.46 * power ** 0.5 * smoothstep(1, 0.25, q) * rough,
          l = v.length(),
          along = Math.max(0, v.dot(n)) / l;
        v.multiplyScalar((1 - 0.035 * power) * Math.max(0.3, (l - deep * (0.45 + 0.55 * along)) / l));
        pos.setXYZ(i, v.x, v.y, v.z);
        const k = smoothstep(0.86, 0.5, q) * (0.75 + 0.25 * rough);
        tint.setXYZ(
          i,
          Math.min(tint.getX(i), 1 - 0.74 * k),
          Math.min(tint.getY(i), 1 - 0.6 * k),
          Math.min(tint.getZ(i), 1 - 0.24 * k),
        );
      }
      pos.needsUpdate = tint.needsUpdate = true;
      p.geo.computeVertexNormals();
      for (let i = 0; i < 4 + power * 3; i++) chunk(point, 0.07 + Math.random() * 0.12, 1);
      const hurt = p.hp - p.left;
      p.extras = p.extras.filter((x) => {
        if (x.hold > hurt && x.mesh.position.distanceTo(local) > 0.2 + power * 0.08) return true;
        lose(x);
        return false;
      });
      if (p.left > 0.05) return { part: p, gone: false, done: false };
      p.left = 0;
      stands[parts.indexOf(p)].enable(false);
      loose.wake();
      for (const x of p.extras) lose(x);
      p.extras = [];
      for (let i = 0; i < 20; i++)
        chunk(
          w
            .copy(p.g.position)
            .add(v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(p.r * 1.5)),
          p.r * (0.14 + Math.random() * 0.2),
          1.1,
        );
      object.remove(p.g);
      return { part: p, gone: true, done: parts.every((q) => q.left <= 0) };
    },
    /** Liefert, wie hart eine Kugel gerade aufgekommen ist (0 = gar nicht). */
    update(dt) {
      time += dt;
      shake *= Math.exp(-4 * dt);
      object.rotation.z = 0.025 * shake * Math.sin(time * 26);
      object.rotation.x = -0.05 * shake * Math.cos(time * 19);
      let floor = 0,
        last = null,
        thud = 0;
      for (const p of parts)
        if (p.left > 0) {
          const rest = last ? last.g.position.y + (last.r + p.r) * 0.72 : p.r * 0.87;
          if (p.g.position.y > rest + 0.002) {
            p.vy -= 12 * dt;
            p.g.position.y = Math.max(rest, p.g.position.y + p.vy * dt);
            if (p.g.position.y === rest) {
              thud = Math.max(thud, -p.vy);
              p.vy = 0;
            }
          }
          last = p;
          floor = p.g.position.y;
        }
      parts.forEach((p, i) => p.left > 0 && stands[i].move(p.g.position));
      loose.update(dt);
      return thud;
    },
    dispose: () => loose.dispose(),
  };
}

/** Gemalter Schneeball. */
export function createSnowball(r = 0.11) {
  const g = new THREE.IcosahedronGeometry(r, 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const q = 1 + 0.12 * fbm(p.getX(i) * 22, p.getY(i) * 22 + p.getZ(i) * 15, 2);
    p.setXYZ(i, p.getX(i) * q, p.getY(i) * q, p.getZ(i) * q);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, toon({ color: '#ffffff', emissive: '#8fa8c8', emissiveIntensity: 0.4 }));
  m.castShadow = true;
  m.add(new THREE.Mesh(g, inkLine(0.022, INK)));
  return m;
}
