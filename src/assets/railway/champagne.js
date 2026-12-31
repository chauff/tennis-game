import * as THREE from 'three';
import { clamp } from '../../core/noise.js';
import { canvasTexture } from '../../core/materials.js';
import { inkFigure, inkLine } from '../../map/ink.js';
import { brushed, INK } from '../../map/paint.js';

/** Gläser je Kante der untersten Etage, Höhe und Abstand der Gläser, Höhe der Platte (Meter). */
const SIDE = 4,
  /** Vergrößerung gegenüber einem echten Glas, damit man sie über den Platz sieht. */
  BIG = 1.5,
  TALL = 0.162 * BIG,
  PITCH = 0.185 * BIG,
  TOP = 0.74,
  HALF = 0.62,
  G = 9.8,
  /** So nah muss der Ball an die Mitte eines Glases kommen, und so weit springen die Nachbarn weg. */
  TOUCH = 0.19,
  SHOVE = 0.33;
/** So viele Gläser stehen auf einem Wagen. */
export const GLASSES = (SIDE * (SIDE + 1) * (2 * SIDE + 1)) / 6;

/** Gemalte Champagnerschalen für `n` Türme: Glas und Champagner je ein Netz für alle. */
function createGlasses(count) {
  const p = (list) => list.map(([x, y]) => new THREE.Vector2(x * BIG, y * BIG)),
    glass = new THREE.LatheGeometry(p([[0.001, 0], [0.056, 0.004], [0.05, 0.012], [0.011, 0.022], [0.009, 0.085], [0.045, 0.1], [0.082, 0.128], [0.088, 0.162], [0.08, 0.162], [0.074, 0.134], [0.001, 0.106]]), 14), // prettier-ignore
    wine = new THREE.LatheGeometry(p([[0.011, 0.088], [0.05, 0.099], [0.087, 0.127], [0.091, 0.146], [0.001, 0.148]]), 14), // prettier-ignore
    make = (geo, mat) => {
      const m = new THREE.InstancedMesh(geo, mat, count);
      m.frustumCulled = false;
      m.castShadow = true;
      return m;
    },
    group = new THREE.Group(),
    meshes = [
      make(glass, new THREE.MeshStandardMaterial({ color: '#f2ffff' })),
      make(wine, new THREE.MeshStandardMaterial({ color: '#ffc52e' })),
    ];
  group.add(...meshes);
  inkFigure(group, inkLine(0.011));
  return { group, meshes };
}

/** Gemalter Servierwagen mit Tischdecke, Messinggriff und Rollen. */
function createTrolley(color) {
  const o = new THREE.Group(),
    add = (geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      o.add(m);
      return m;
    },
    brass = new THREE.MeshStandardMaterial({ color: '#f2b63a' }),
    cloth = canvasTexture(512, 256, (g, r, w, h) => {
      g.fillStyle = '#fff3dc';
      g.fillRect(0, 0, w, h);
      brushed(g, 0, 0, w, h, ['#ffffff', '#f0dcc0', '#fff8ea'], { count: 60, len: 90, wide: 20, alpha: 0.4, seed: 4 });
      g.fillStyle = INK;
      g.fillRect(0, h * 0.62, w, h * 0.2);
      g.fillStyle = color;
      g.fillRect(0, h * 0.65, w, h * 0.14);
    }),
    white = new THREE.MeshStandardMaterial({ color: '#fff3dc' }),
    side = new THREE.MeshStandardMaterial({ map: cloth });
  add(new THREE.BoxGeometry(HALF * 2, 0.42, HALF * 2), [side, side, white, white, side, side], 0, TOP - 0.21);
  add(
    new THREE.BoxGeometry(HALF * 1.8, 0.05, HALF * 1.8),
    new THREE.MeshStandardMaterial({ color: '#8a4a24' }),
    0,
    0.2,
  );
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8), brass, x * (HALF - 0.09), 0.28, z * (HALF - 0.09));
      add(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 14).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2b2230' }), x * (HALF - 0.09), 0.075, z * (HALF - 0.09)); // prettier-ignore
    }
  const bar = new THREE.TorusGeometry(0.17, 0.022, 8, 18, Math.PI).rotateX(Math.PI / 2).rotateY(-Math.PI / 2);
  add(bar, brass, HALF, TOP - 0.06, 0);
  return inkFigure(o, inkLine(0.02));
}

/**
 * Türme aus Champagnergläsern auf Servierwagen. Wo ein Ball durchfliegt, gehen Gläser zu Bruch, und was keinen Halt mehr hat, fällt nach.
 *   carts: [{ x, z, color }], onBreak(point): ein Glas ist zerbrochen (Weltkoordinaten)
 * `strike(ball, before)`: Ball flog von `before` nach `ball.pos`, liefert die Zahl der Gläser, die er selbst getroffen hat; er wird dabei langsamer.
 */
export function createChampagne(carts, { onBreak }) {
  const object = new THREE.Group(),
    { group, meshes } = createGlasses(carts.length * GLASSES),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    one = new THREE.Vector3(1, 1, 1),
    none = new THREE.Matrix4().makeScale(0, 0, 0),
    a = new THREE.Vector3(),
    towers = carts.map((c, n) => {
      const trolley = createTrolley(c.color),
        glasses = [],
        at = {};
      object.add(trolley);
      for (let k = 0; k < SIDE; k++)
        for (let i = 0; i < SIDE - k; i++)
          for (let j = 0; j < SIDE - k; j++) {
            const e = (at[[k, i, j]] = {
              id: n * GLASSES + glasses.length,
              p: new THREE.Vector3((i - (SIDE - k - 1) / 2) * PITCH, TOP + k * TALL, (j - (SIDE - k - 1) / 2) * PITCH),
              v: new THREE.Vector3(),
              turn: new THREE.Euler(),
              spin: new THREE.Vector3(),
              state: 'stands',
              wait: 0,
              under: k
                ? [at[[k - 1, i, j]], at[[k - 1, i + 1, j]], at[[k - 1, i, j + 1]], at[[k - 1, i + 1, j + 1]]]
                : [],
            });
            glasses.push(e);
          }
      return { trolley, glasses, x: c.x, z: c.z, shake: 0 };
    });
  object.add(group);
  let left = carts.length * GLASSES;

  const smash = (t, e) => {
    if (e.state === 'gone') return;
    e.state = 'gone';
    left--;
    onBreak(a.set(e.p.x + (e.free ? 0 : t.x), e.p.y + 0.12, e.p.z + (e.free ? 0 : t.z)));
  };
  const loosen = (t, e, x, y, z) => {
    e.state = 'falls';
    // Ab jetzt zählt die Lage in der Welt, nicht mehr die auf dem Wagen
    e.free = true;
    e.p.x += t.x;
    e.p.z += t.z;
    e.v.set(x, y, z);
    e.spin.set((Math.random() - 0.5) * 9, 0, (Math.random() - 0.5) * 9);
  };

  return {
    object,
    towers,
    get left() {
      return left;
    },
    strike(ball, before) {
      const { pos: b, vel: v } = ball;
      let hits = 0;
      for (const t of towers) {
        if (Math.abs(b.z - t.z) > 1.6 && Math.abs(before.z - t.z) > 1.6) continue;
        const dx = b.x - before.x,
          dy = b.y - before.y,
          dz = b.z - before.z,
          l2 = dx * dx + dy * dy + dz * dz || 1;
        for (const e of t.glasses) {
          if (e.state !== 'stands') continue;
          const x = t.x + e.p.x,
            y = e.p.y + 0.13,
            z = t.z + e.p.z,
            k = clamp(((x - before.x) * dx + (y - before.y) * dy + (z - before.z) * dz) / l2),
            d = Math.hypot(before.x + dx * k - x, before.y + dy * k - y, before.z + dz * k - z);
          if (d < TOUCH) {
            smash(t, e);
            hits++;
            v.multiplyScalar(0.93);
          } else if (d < SHOVE && Math.random() < 0.6)
            loosen(t, e, v.x * 0.1 + (x - b.x) * 5, 0.6 + Math.random() * 1.4, v.z * (0.08 + 0.12 * Math.random()));
        }
        // In die Tischdecke: Der Wagen bekommt einen Stoß
        if (Math.abs(b.x - t.x) < HALF + 0.04 && Math.abs(b.z - t.z) < HALF + 0.04 && b.y < TOP && b.y > 0.16) {
          v.set(v.x * -0.15, Math.abs(v.y) * 0.3 + 0.8, -v.z * 0.2);
          b.z = t.z + Math.sign(before.z - t.z || 1) * (HALF + 0.06);
          t.shake = 1;
          for (const e of t.glasses)
            if (e.state === 'stands' && Math.random() < 0.08) loosen(t, e, (Math.random() - 0.5) * 1.6, 0.5, -0.4);
        }
        if (hits) t.shake = Math.max(t.shake, 0.6);
      }
      return hits;
    },
    /** `place(i)`: wo der Wagen `i` gerade steht, seitlich. */
    update(dt, place) {
      towers.forEach((t, n) => {
        t.x = place(n);
        t.shake = Math.max(0, t.shake - dt * 2.2);
        const lean = t.shake * 0.035 * Math.sin(t.shake * 30);
        t.trolley.position.set(t.x, 0, t.z);
        t.trolley.rotation.z = lean * 0.4;
        for (const e of t.glasses) {
          if (e.state === 'stands') {
            // Fehlt die Hälfte der Gläser darunter, kippt es kurz darauf
            if (e.under.length && e.under.filter((u) => u.state === 'stands').length < 3 && (e.wait += dt) > 0.09)
              loosen(t, e, (Math.random() - 0.5) * 1.2, 0, (Math.random() - 0.5) * 1.2);
          } else if (e.state === 'falls') {
            e.v.y -= G * dt;
            e.p.addScaledVector(e.v, dt);
            e.turn.x += e.spin.x * dt;
            e.turn.z += e.spin.z * dt;
            for (const o of t.glasses)
              if (
                o.state === 'stands' &&
                e.v.y < -0.8 &&
                Math.abs(t.x + o.p.x - e.p.x) < 0.12 &&
                Math.abs(t.z + o.p.z - e.p.z) < 0.18 &&
                Math.abs(o.p.y + 0.18 - e.p.y) < 0.09
              ) {
                // prettier-ignore
                smash(t, e);
                if (Math.random() < 0.45) smash(t, o);
                break;
              }
            const table = Math.abs(e.p.x - t.x) < HALF && Math.abs(e.p.z - t.z) < HALF ? TOP : 0;
            if (e.state === 'falls' && e.p.y < table + 0.02) smash(t, e);
          }
          if (e.state === 'gone') m.copy(none);
          else if (e.free) m.compose(e.p, q.setFromEuler(e.turn), one);
          else m.makeTranslation(t.x + e.p.x - lean * e.p.y, e.p.y, t.z + e.p.z);
          for (const i of meshes) i.setMatrixAt(e.id, m);
        }
      });
      for (const i of meshes) i.instanceMatrix.needsUpdate = true;
    },
  };
}
