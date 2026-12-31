import * as THREE from 'three';
import { unzlibSync } from 'three/addons/libs/fflate.module.js';

/**
 * Physik für Dinge, die fallen, kippen und sich stapeln. Rechnet mit Rapier (vendor/rapier, Apache-2.0).
 * Der Ball gehört nicht dazu, seine Flugbahn steht in src/tennis/ball.js.
 * Geladen wird sie einmal, während der erste Ort aufgebaut wird.
 */
let rapier = null,
  loading = null;
export const physics = () => rapier;
/** Lädt die Engine einmal. Geht das in einem Browser nicht, bleibt `physics()` null und alles bewegt sich einfacher, siehe `createPlain`. */
export function loadPhysics() {
  loading ??= (async () => {
    try {
      const [engine, { CORE }] = await Promise.all([
        import('../../vendor/rapier/rapier.js'),
        import('../../vendor/rapier/core.js'),
      ]);
      await engine.init(unzlibSync(Uint8Array.from(atob(CORE), (c) => c.charCodeAt(0))).buffer);
      rapier = engine;
      rehearse();
    } catch (e) {
      console.warn('Ohne Physik-Engine', e);
    }
  })();
  return loading;
}

/** Einmal vorspielen, solange noch der Ladeschirm steht: Beim ersten Rechnen braucht der Browser viel länger, das würde im Spiel ruckeln. */
function rehearse() {
  const all = createBodies({ ground: () => FLAT }),
    shapes = [{ box: [0.2, 0.2, 0.2] }, { ball: 0.1 }, { can: [0.2, 0.1] }];
  for (let i = 0; i < 90; i++)
    all.add({ shape: shapes[i % 3], at: { x: (i % 5) * 0.3, y: 0.3 + i * 0.1, z: (i % 4) * 0.3 }, alone: i % 2 });
  for (let i = 0; i < 40; i++) all.update(STEP);
  all.dispose();
}

/** Längster Rechenschritt. Bei 60 Bildern pro Sekunde und mehr rechnet jedes Bild einmal. */
const STEP = 1 / 60,
  /** Boden, durch den nichts fällt, so weit das Auge reicht. */
  FLOOR = [-200, -2, -200, 200, 0, 200],
  FLAT = { y: 0, kind: 'stone' };

/**
 * Lose Dinge, die fallen, aneinanderstoßen, rollen und liegen bleiben. Was ruht, kostet keine Rechenzeit.
 *   ground(x, z)   Boden wie bei einem Ort ({ y, kind }): Auf festem bleibt alles liegen, in Wasser geht es unter und `onWater(body)` meldet es
 *   solids         stattdessen feste Kästen [x0, y0, z0, x1, y1, z1]
 * `add({ shape, at, turn, v, spin, density, friction, bounce, drag, rest, fast, alone, mesh })` liefert einen Körper:
 *   shape { box: [x, y, z] } halbe Kanten, { ball: r } oder { can: [halbe Höhe, r] }; rest: schläft, bis ihn etwas berührt; fast: fliegt auch schnell nirgends hindurch;
 *   alone: stößt erst nach dem ersten Aufschlag mit anderen zusammen, für vieles, das auf einmal am selben Fleck entsteht
 *   `p`, `q`, `v` folgen der Bewegung, `mesh` auch. `hit(speed)` läuft bei jedem Aufschlag. `kick(v, spin)` stößt an, `remove()` nimmt ihn weg
 * `fixed(parts, place)` baut etwas Festes aus { shape, at, turn, bounce } um den Punkt `place` und liefert { enable(on), move(p) }.
 */
export function createBodies(options = {}) {
  return rapier ? createReal(options) : createPlain(options);
}

const shapeOf = (R, { box, ball, can }) =>
  box ? R.ColliderDesc.cuboid(...box) : ball ? R.ColliderDesc.ball(ball) : R.ColliderDesc.cylinder(...can);
const low = ({ box, ball, can }) => (box ? Math.min(...box) : (ball ?? Math.min(...can)));

/** Ein Körper ohne Rechenwerk: was `createReal` und `createPlain` gemeinsam haben. */
const thing = ({ shape, at, turn, v, mesh }) => ({
  shape,
  mesh,
  p: new THREE.Vector3().copy(at),
  q: turn ? new THREE.Quaternion().copy(turn) : new THREE.Quaternion(),
  v: v ? new THREE.Vector3().copy(v) : new THREE.Vector3(),
  hit: null,
  moved: null,
  show() {
    this.moved?.();
    if (!this.mesh) return;
    this.mesh.position.copy(this.p);
    this.mesh.quaternion.copy(this.q);
  },
});

/** Bits für Zusammenstöße: Gruppe in den oberen 16, womit sie zusammenstößt in den unteren. */
const GROUND = 1,
  THING = 2,
  groups = (own, hits) => (own << 16) | hits,
  /** Womit ein Körper gerade zusammenstößt: Über Wasser (`deep`) gibt es keinen Boden, `alone` meidet andere Dinge. */
  filter = (e) => groups(THING, (e.deep ? 0 : GROUND) | (e.alone ? 0 : THING));

function createReal({ ground, solids, onWater, gravity = 9.8, friction = 0.6, bounce = 0.15 }) {
  const R = rapier,
    world = new R.World({ x: 0, y: -gravity, z: 0 }),
    bodies = new Set();
  let awake = 0,
    over = null;
  for (const [x0, y0, z0, x1, y1, z1] of solids ?? [FLOOR])
    world.createCollider(
      R.ColliderDesc.cuboid((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2)
        .setTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
        .setCollisionGroups(groups(GROUND, THING))
        .setFriction(friction)
        .setRestitution(bounce),
    );

  /** Wo der Ort nicht eben ist: Wasser, Mauern, Wälle. */
  const uneven = (e) => {
    const g = ground(e.p.x, e.p.z) ?? FLAT,
      deep = g.kind === 'water' || g.y < -0.02;
    if (deep !== e.deep) {
      e.deep = deep;
      e.collider.setCollisionGroups(filter(e));
    }
    if (g.kind === 'water') {
      if (e.p.y < g.y) over.push(e);
      return;
    }
    const sunk = g.y + low(e.shape) - e.p.y;
    if (sunk <= 0 || (!deep && g.y < 0.02)) return;
    if (g.kind === 'wall' && e.last) {
      // Seitlich gegen eine Mauer: zurück, wo er herkam
      e.p.set(e.last.x, e.p.y, e.last.z);
      e.v.set(e.v.x * -0.2, e.v.y, e.v.z * -0.2);
    } else {
      e.p.y += sunk;
      e.v.set(e.v.x * 0.6, Math.abs(e.v.y) > 1 ? -e.v.y * 0.2 : 0, e.v.z * 0.6);
    }
    e.body.setTranslation(e.p, true);
    e.body.setLinvel(e.v, true);
  };
  const follow = (b) => {
    const e = b.userData,
      vy = e.v.y;
    awake++;
    (e.last ??= new THREE.Vector3()).copy(e.p);
    e.p.copy(b.translation());
    e.q.copy(b.rotation());
    e.v.copy(b.linvel());
    if (vy < -1.2 && e.v.y > vy * 0.4) {
      e.hit?.(-vy);
      if (e.alone) {
        e.alone = false;
        e.collider.setCollisionGroups(filter(e));
      }
    }
    if (ground) uneven(e);
    e.show();
  };

  return {
    bodies,
    get awake() {
      return awake;
    },
    add(o) {
      const e = thing(o),
        d = R.RigidBodyDesc.dynamic()
          .setTranslation(e.p.x, e.p.y, e.p.z)
          .setRotation(e.q)
          .setLinvel(e.v.x, e.v.y, e.v.z)
          .setLinearDamping(0.03)
          .setAngularDamping(o.drag ?? 0.3)
          .setCcdEnabled(!!o.fast);
      if (o.spin) d.setAngvel(o.spin);
      e.deep = false;
      e.alone = !!o.alone;
      e.body = world.createRigidBody(d);
      e.collider = world.createCollider(
        shapeOf(R, o.shape)
          .setCollisionGroups(filter(e))
          .setFriction(o.friction ?? friction)
          .setRestitution(o.bounce ?? bounce)
          .setDensity(o.density ?? 1),
        e.body,
      );
      e.body.userData = e;
      if (o.rest) e.body.sleep();
      else awake++;
      Object.assign(e, {
        kick(v, spin) {
          e.v.add(v);
          e.body.setLinvel(e.v, true);
          if (spin) {
            const w = e.body.angvel();
            e.body.setAngvel({ x: w.x + spin.x, y: w.y + spin.y, z: w.z + spin.z }, true);
          }
          awake++;
        },
        weigh(g) {
          e.body.setGravityScale(g / gravity, true);
        },
        remove() {
          if (!bodies.delete(e)) return;
          world.removeRigidBody(e.body);
        },
      });
      bodies.add(e);
      e.show();
      return e;
    },
    fixed(parts, { x, y, z } = { x: 0, y: 0, z: 0 }) {
      const b = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z));
      let on = true;
      for (const { shape, at, turn, bounce = 0.45 } of parts) {
        const c = shapeOf(R, shape).setTranslation(at.x, at.y, at.z).setFriction(friction).setRestitution(bounce);
        if (turn) c.setRotation(turn);
        world.createCollider(c.setCollisionGroups(groups(GROUND, THING)), b);
      }
      return {
        enable(now) {
          if (on !== now) b.setEnabled((on = now));
        },
        move: (p) => b.setNextKinematicTranslation(p),
      };
    },
    /** Zieht alles zusätzlich zur Seite (m/s²), zum Beispiel in einer Kurve. */
    tilt(x, z = 0) {
      world.gravity = { x, y: -gravity, z };
      if (Math.hypot(x, z) > gravity * 0.12) this.wake();
    },
    /** Weckt alles, zum Beispiel wenn eine Stütze fehlt. */
    wake() {
      for (const e of bodies) e.body.wakeUp();
      awake = bodies.size;
    },
    /** Rechnet beim Laden ein paar Schritte, sonst ruckelt der erste Treffer. */
    warm() {
      const asleep = [...bodies].filter((e) => e.body.isSleeping());
      for (const e of bodies) e.body.wakeUp();
      for (let k = 0; k < 20; k++) world.step();
      for (const e of asleep) e.body.sleep();
      awake = 0;
    },
    update(dt) {
      if (!awake) return;
      const n = Math.min(3, Math.ceil(dt / STEP - 0.01)) || 1;
      world.timestep = Math.min(dt / n, STEP);
      for (let i = 0; i < n; i++) {
        awake = 0;
        over = [];
        world.step();
        world.forEachActiveRigidBody((b) => b.userData && follow(b));
        for (const e of over) {
          e.remove();
          onWater?.(e);
        }
      }
    },
    dispose: () => world.free(),
  };
}

const spinner = new THREE.Quaternion(),
  axis = new THREE.Vector3();
/** Ohne Engine: Alles fällt, springt einmal ab und bleibt liegen, stößt aber nicht aneinander. */
function createPlain({ ground = () => FLAT, onWater, gravity = 9.8, bounce = 0.15 }) {
  const bodies = new Set();
  return {
    bodies,
    get awake() {
      let n = 0;
      for (const e of bodies) n += e.on;
      return n;
    },
    add(o) {
      const e = Object.assign(thing(o), {
        on: !o.rest,
        g: gravity,
        w: new THREE.Vector3().copy(o.spin ?? { x: 0, y: 0, z: 0 }),
        kick(v, spin) {
          e.on = true;
          e.v.add(v);
          if (spin) e.w.add(spin);
        },
        weigh: (g) => (e.g = g),
        remove: () => bodies.delete(e),
      });
      bodies.add(e);
      e.show();
      return e;
    },
    fixed: () => ({ enable() {}, move() {} }),
    tilt() {},
    wake() {},
    warm() {},
    update(dt) {
      for (const e of bodies) {
        if (!e.on) continue;
        e.v.y -= e.g * dt;
        e.p.addScaledVector(e.v, dt);
        const g = ground(e.p.x, e.p.z) ?? FLAT,
          y = g.y + low(e.shape),
          l = e.w.length();
        if (l > 0.01) e.q.premultiply(spinner.setFromAxisAngle(axis.copy(e.w).divideScalar(l), l * dt));
        if (g.kind === 'water' ? e.p.y < g.y : false) {
          e.remove();
          onWater?.(e);
        } else if (g.kind !== 'water' && e.p.y < y && e.v.y < 0) {
          e.p.y = y;
          if (e.v.y < -1.2) e.hit?.(-e.v.y);
          e.v.set(e.v.x * 0.6, -e.v.y * Math.max(bounce, 0.2), e.v.z * 0.6);
          e.w.multiplyScalar(0.5);
          if (e.v.y < 0.4) e.on = false;
        }
        e.show();
      }
    },
    dispose() {},
  };
}
