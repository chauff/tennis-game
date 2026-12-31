import * as THREE from 'three';
import { createGlow } from './glow.js';

/** Warmes Weiß und Weihnachtsfarben, abwechselnd aufgereiht. */
export const FESTIVE = ['#ffd58a', '#ff3b2a', '#ffd58a', '#2fd05a', '#ffd58a', '#3f8cff'];

/** Leuchtende Lämpchen an den Punkten [x, y, z]. Jede Farbe atmet in ihrem eigenen Takt. */
export function createBulbs(points, { colors = FESTIVE, size = 0.055, glow = 0.8, strength = 0.5 } = {}) {
  const object = new THREE.Group(),
    geo = new THREE.SphereGeometry(size, 8, 6).scale(1, 1.35, 1),
    m = new THREE.Matrix4(),
    sets = [...new Set(colors)].map((color) => {
      const at = points.filter((_, i) => colors[i % colors.length] === color),
        base = new THREE.Color(color).multiplyScalar(1.7),
        bulbs = new THREE.InstancedMesh(
          geo,
          new THREE.MeshBasicMaterial({ color: base, toneMapped: false }),
          at.length,
        );
      at.forEach((p, i) => bulbs.setMatrixAt(i, m.makeTranslation(...p)));
      bulbs.frustumCulled = false;
      object.add(bulbs, createGlow(at, { color, size: glow, strength }));
      return { bulbs, base };
    });
  return {
    object,
    update(time) {
      sets.forEach(({ bulbs, base }, i) =>
        bulbs.material.color.copy(base).multiplyScalar(0.86 + 0.22 * Math.sin(time * 1.5 + i * 1.9)),
      );
    },
  };
}

/** Lichterkette, die frei zwischen zwei Punkten [x, y, z] hängt, zum Beispiel von Haus zu Haus. */
export function createFestoon({
  from,
  to,
  sag = 1,
  gap = 0.55,
  colors = ['#ffc987'],
  size = 0.05,
  glow = 0.9,
  strength = 0.5,
}) {
  const a = new THREE.Vector3(...from),
    b = new THREE.Vector3(...to),
    at = (t, drop = 0) => {
      const p = a.clone().lerp(b, t);
      p.y -= sag * 4 * t * (1 - t) + drop;
      return p;
    },
    n = Math.max(2, Math.round(a.distanceTo(b) / gap)),
    bulbs = createBulbs(
      Array.from({ length: n }, (_, i) => at((i + 0.5) / n, 0.08).toArray()),
      { colors, size, glow, strength },
    ),
    cord = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(Array.from({ length: 21 }, (_, i) => at(i / 20))),
        40,
        0.011,
        4,
      ),
      new THREE.MeshStandardMaterial({ color: '#15130f', roughness: 0.9 }),
    );
  bulbs.object.add(cord);
  return bulbs;
}

/**
 * Lichterketten von Pfosten zu Pfosten. `lines`: Reihen aus [x, z], `ground(x, z)`: Bodenhöhe, `gap`: Abstand der Lämpchen in Metern.
 * Die Pfosten tragen Schneehauben, wenn `snow` an ist.
 */
export function createLightChains(
  lines,
  { ground = () => 0, height = 3, sag = 0.5, gap = 0.42, snow = true, colors } = {},
) {
  const object = new THREE.Group(),
    points = [],
    posts = lines.flat(),
    wood = new THREE.MeshStandardMaterial({ color: '#5a3d28', roughness: 0.95 }),
    white = new THREE.MeshStandardMaterial({ color: '#e4ebf4', roughness: 0.95 }),
    cord = new THREE.MeshStandardMaterial({ color: '#1d2a20', roughness: 0.9 }),
    o = new THREE.Object3D(),
    row = (geo, mat, y) => {
      const mesh = new THREE.InstancedMesh(geo, mat, posts.length);
      posts.forEach(([x, z], i) => {
        o.position.set(x, ground(x, z) + y, z);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      object.add(mesh);
    };
  row(new THREE.CylinderGeometry(0.05, 0.065, height + 0.4, 10), wood, (height - 0.4) / 2);
  if (snow) row(new THREE.SphereGeometry(0.095, 12, 8).scale(1, 0.75, 1), white, height + 0.03);
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]].map(([x, z]) => new THREE.Vector3(x, ground(x, z) + height - 0.06, z)),
        at = (t) => {
          const p = a.clone().lerp(b, t);
          p.y -= sag * 4 * t * (1 - t);
          return p;
        },
        n = Math.max(2, Math.round(a.distanceTo(b) / gap));
      object.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, k) => at(k / 12))),
            20,
            0.011,
            4,
          ),
          cord,
        ),
      );
      for (let k = 0; k < n; k++)
        points.push(
          at((k + 0.5) / n)
            .add(new THREE.Vector3(0, -0.07, 0))
            .toArray(),
        );
    }
  const bulbs = createBulbs(points, { colors });
  object.add(bulbs.object);
  return { object, update: bulbs.update };
}

/** Lichterkette, die sich um einen Baum wickelt: Fuß bei [x, y, z], Höhe `h`, `wide`: Radius unten im Verhältnis zur Höhe. */
export function createTreeLights([x, y, z], h, { turns = 7, count = 90, wide = 0.2, colors } = {}) {
  const points = Array.from({ length: count }, (_, i) => {
    const t = 1 - Math.sqrt(1 - ((i + 0.5) / count) * 0.96),
      a = t * turns * 6.283,
      r = h * wide * (1 - t) + 0.06;
    return [x + Math.cos(a) * r, y + h * (0.12 + 0.84 * t), z + Math.sin(a) * r];
  });
  return createBulbs(points, { colors, size: 0.05 });
}
