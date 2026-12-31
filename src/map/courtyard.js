import { ballTexture } from '../assets/tennis-ball.js';
import { createBunting } from '../assets/bunting.js';
import * as THREE from 'three';
import { MAP } from '../campaign/projection.js';
import { rng, fbm, clamp, damp } from '../core/noise.js';
import { quality } from '../core/quality.js';
import { canvasTexture } from '../core/materials.js';
import { Figure } from '../tennis/figure.js';
import { muralSize } from './mural.js';
import { brushed, COLORS } from './paint.js';
import { inkFigure, inkLine, toon } from './ink.js';

/** Wandbild in Metern: Breite, Höhe und Unterkante. */
const WIDE = 9.8,
  HIGH = (WIDE * MAP.height) / MAP.width,
  FOOT = 2.25;
/** Kartenpunkt → Stelle auf der Wand. */
export const onWall = ([x, y]) =>
  new THREE.Vector3((x / MAP.width - 0.5) * WIDE, FOOT + (1 - y / MAP.height) * HIGH, 0.03);
/** Was die Kamera mindestens zeigen muss: links, rechts, unten, oben (auf der Wand). */
export const FRAME = [-6.5, 6.5, -0.45, FOOT + HIGH + 0.35];
/** Auf hohen, schmalen Bildschirmen füllt das Wandbild allein die Fläche. */
export const CLOSE = [-WIDE / 2 - 0.1, WIDE / 2 + 0.1, FOOT - 0.12, FOOT + HIGH + 0.12];

const concrete = (seed, base, tones, joints = true) => {
  const t = canvasTexture(
    1024,
    1024,
    (g, r, w) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, w);
      brushed(g, -60, -60, w + 120, w + 120, tones, {
        count: 520,
        len: 170,
        wide: 44,
        angle: -0.6,
        spread: 1.1,
        alpha: 0.2,
        seed,
      });
      for (let i = 0; i < 60; i++) {
        const x = r() * w,
          y = r() * w,
          l = 60 + r() * 300;
        const q = g.createLinearGradient(0, y, 0, y + l);
        q.addColorStop(0, 'rgba(74,36,44,.2)');
        q.addColorStop(1, 'rgba(74,36,44,0)');
        g.fillStyle = q;
        g.fillRect(x, y, 3 + r() * 22, l);
      }
      if (joints) {
        for (const p of [0, 512]) {
          g.fillStyle = 'rgba(58,26,40,.5)';
          g.fillRect(0, p, w, 4);
          g.fillRect(p, 0, 4, w);
          g.fillStyle = 'rgba(255,232,196,.4)';
          g.fillRect(0, p + 4, w, 3);
          g.fillRect(p + 4, 0, 3, w);
        }
        g.fillStyle = 'rgba(58,26,40,.55)';
        for (const x of [90, 420, 602, 932])
          for (const y of [90, 420, 602, 932]) {
            g.beginPath();
            g.arc(x, y, 7, 0, 7);
            g.fill();
          }
      }
      g.strokeStyle = 'rgba(58,26,40,.6)';
      g.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        let x = r() * w,
          y = r() * w,
          a = r() * 6;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 14; k++) {
          a += (r() - 0.5) * 1.1;
          g.lineTo((x += Math.cos(a) * 14), (y += Math.sin(a) * 14));
        }
        g.stroke();
      }
    },
    seed,
  );
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const box = (w, h, d, uv = 0.2) => {
  const g = new THREE.BoxGeometry(w, h, d),
    p = g.attributes.position,
    n = g.attributes.normal,
    t = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const X = Math.abs(n.getX(i)) > 0.5,
      Y = Math.abs(n.getY(i)) > 0.5;
    t.setXY(i, (X ? p.getZ(i) : p.getX(i)) * uv, (Y ? p.getZ(i) : p.getY(i)) * uv);
  }
  return g;
};

/** Dreht den Kopf eines Zuschauers weich zum Ball, so weit ein Hals das mitmacht. */
const gaze = new THREE.Vector3();
function watch(figure, ball, dt) {
  figure.root.worldToLocal(gaze.copy(ball.position));
  figure.glance = damp(figure.glance ?? 0, clamp(Math.atan2(-gaze.x, -gaze.z), -1.25, 1.25), 9, dt);
  figure.update(dt);
}

/** Der Innenhof mit dem Wandbild. `mural` ist die Leinwand, auf die die Karte gemalt wird. */
export function createCourtyard(playerLook, opponentLook) {
  const scene = new THREE.Scene(),
    r = rng(9),
    updaters = [];
  scene.background = new THREE.Color('#d98a5a');
  scene.fog = new THREE.Fog('#e0935e', 30, 90);
  scene.add(new THREE.HemisphereLight('#e6b8c8', '#84507c', 2.1));
  const sun = new THREE.DirectionalLight('#ffd29c', 4);
  sun.position.set(11, 21, 19);
  sun.target.position.set(0, 5, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(quality.shadow);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 2.5;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 2, far: 60 });
  scene.add(sun, sun.target);
  const mesh = (geo, mat, x = 0, y = 0, z = 0, shadow = true) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.castShadow = shadow;
    o.receiveShadow = true;
    scene.add(o);
    return o;
  };
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.95, ...o });

  // Wand und Boden
  const wallMap = concrete(3, '#cdb39c', ['#dcc4a8', '#b3978a', '#e6d0b2', '#9d8080']),
    sideMap = concrete(8, '#c2a48e', ['#d3b69a', '#a0817a', '#dfc4a4', '#8a686c'], false);
  const wall = std({ map: wallMap }),
    side = std({ map: sideMap }),
    dark = std({ color: '#4a2436' });
  mesh(box(60, 26, 1, 0.24), wall, 0, 13, -0.5);
  const ground = canvasTexture(
    1024,
    1024,
    (g, q, w) => {
      g.fillStyle = '#b5493c';
      g.fillRect(0, 0, w, w);
      brushed(g, -50, -50, w + 100, w + 100, ['#c9584a', '#9a3a3a', '#d96c50', '#8a3240'], {
        count: 600,
        len: 200,
        wide: 34,
        angle: 0.05,
        spread: 0.3,
        alpha: 0.3,
        seed: 4,
      });
    },
    4,
  );
  ground.wrapS = ground.wrapT = THREE.RepeatWrapping;
  mesh(box(70, 1, 40, 0.1), std({ map: ground, roughness: 0.8 }), 0, -0.5, 14);
  const strip = std({ color: '#2a8f8c' }),
    white = std({ color: '#ffeed2' });
  mesh(new THREE.PlaneGeometry(40, 2.1).rotateX(-Math.PI / 2), strip, 0, 0.005, 1.1, false);
  for (const z of [2.2, 8.4]) mesh(new THREE.PlaneGeometry(40, 0.12).rotateX(-Math.PI / 2), white, 0, 0.01, z, false);
  mesh(new THREE.PlaneGeometry(0.12, 6.2).rotateX(-Math.PI / 2), white, 0, 0.01, 5.3, false);

  // Wandbild
  const mural = document.createElement('canvas');
  [mural.width, mural.height] = muralSize;
  const map = new THREE.CanvasTexture(mural);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  mesh(
    new THREE.PlaneGeometry(WIDE, HIGH),
    std({ map, transparent: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 }),
    0,
    FOOT + HIGH / 2,
    0.02,
    false,
  );

  // Laubengänge links und rechts
  const cloth = [COLORS.orange, COLORS.cream, '#c46a9c', COLORS.teal, COLORS.yellow, '#8aa7c8', '#c9384f'].map((c) =>
      std({ color: c, side: THREE.DoubleSide }),
    ),
    leaf = std({ color: '#5f8a35', side: THREE.DoubleSide }),
    pot = std({ color: '#b8502e' }),
    blade = new THREE.PlaneGeometry(0.16, 0.6, 1, 3).translate(0, 0.3, 0);
  {
    const p = blade.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      p.setZ(i, y * y * 0.7);
      p.setX(i, p.getX(i) * (1 - (y / 0.6) ** 2 * 0.85));
    }
    blade.computeVertexNormals();
  }
  const leaves = [],
    plant = (x, y, z, s) => {
      for (let i = 0; i < 16; i++) leaves.push([x, y, z, s * (0.7 + r() * 0.6), r() * 6.283, 0.15 + r() * 0.9]);
    };
  for (const [sx, floors, X] of [
    [-1, 6, -8.1],
    [1, 3, 8.3],
  ]) {
    mesh(box(1, floors * 2.9 + 1.3, 24), dark, X + sx * 2.3, (floors * 2.9) / 2, 11.9);
    for (let f = 0; f <= floors; f++) {
      const y = f * 2.9 + (f ? 0 : -0.1);
      if (f) mesh(box(2.2, 0.28, 24), side, X + sx * 0.95, y - 0.3, 11.9);
      if (f) mesh(box(0.2, 1.05, 24), side, X, y + 0.1, 11.9);
    }
    for (let z = 0.2; z < 24; z += 4.6) mesh(box(0.55, floors * 2.9, 0.5), side, X + sx * 0.35, floors * 1.45, z + 0.2);
    for (let f = 1; f < floors; f++)
      for (let z = 1.1; z < 12; z += 0.62) {
        if (r() < 0.34) continue;
        const h = 0.55 + r() * 0.5,
          o = mesh(
            new THREE.PlaneGeometry(0.5, h).translate(0, -h / 2, 0),
            cloth[(r() * cloth.length) | 0],
            X - sx * 0.42,
            f * 2.9 + 0.55,
            z,
          );
        o.rotation.y = Math.PI / 2;
        const a = r() * 6;
        updaters.push((t) => {
          o.rotation.x = 0.1 * Math.sin(t * 1.3 + a);
        });
      }
    for (let f = 1; f < floors; f++)
      for (let k = 0; k < 2; k++) plant(X - sx * 0.05, f * 2.9 + 0.62, 1.5 + r() * 9, 0.75);
  }
  for (const [x, z, s] of [
    [-7, 1.1, 1.7],
    [-6.3, 0.7, 1.2],
    [6.9, 0.9, 1.7],
    [6, 0.7, 1.1],
  ]) {
    mesh(new THREE.CylinderGeometry(0.3 * s * 0.7, 0.2 * s * 0.7, 0.5, 14), pot, x, 0.25, z);
    plant(x, 0.45, z, s);
  }
  const bush = new THREE.InstancedMesh(blade, leaf, leaves.length),
    M = new THREE.Object3D();
  M.rotation.order = 'YXZ';
  leaves.forEach(([x, y, z, s, a, tilt], i) => {
    M.position.set(x, y, z);
    M.rotation.set(tilt, a, 0);
    M.scale.setScalar(s);
    M.updateMatrix();
    bush.setMatrixAt(i, M.matrix);
    bush.setColorAt(i, new THREE.Color().setHSL(0.24 + r() * 0.07, 0.5, 0.42 + r() * 0.25));
  });
  bush.castShadow = bush.receiveShadow = true;
  scene.add(bush);

  // Zaun
  const wire = canvasTexture(128, 128, (g, q, w) => {
    g.strokeStyle = '#5b3440';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, w);
    g.moveTo(w, 0);
    g.lineTo(0, w);
    g.stroke();
  });
  wire.wrapS = wire.wrapT = THREE.RepeatWrapping;
  wire.repeat.set(66, 8);
  const steel = std({ color: '#5a3342', roughness: 0.5, metalness: 0.3 });
  const net = mesh(
    new THREE.PlaneGeometry(16.4, 2),
    new THREE.MeshStandardMaterial({ map: wire, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.6 }),
    0,
    1.02,
    1.5,
  );
  net.receiveShadow = false;
  for (let x = -8; x <= 8; x += 2.667) mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.12, 8), steel, x, 1.06, 1.5);
  for (const y of [2.06, 0.08])
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 16.4, 8).rotateZ(Math.PI / 2), steel, 0, y, 1.5);

  // Scheinwerfer
  const glow = canvasTexture(128, 128, (g, q, w) => {
    const k = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    k.addColorStop(0, 'rgba(255,236,190,1)');
    k.addColorStop(0.25, 'rgba(255,190,110,.5)');
    k.addColorStop(1, 'rgba(255,150,70,0)');
    g.fillStyle = k;
    g.fillRect(0, 0, w, w);
  });
  for (const s of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.6, 10), steel, s * 6.75, 2.8, 2.4);
    const head = mesh(new THREE.BoxGeometry(0.62, 0.44, 0.24), steel, s * 6.7, 5.7, 2.5);
    head.rotation.set(0.35, -s * 0.3, 0);
    const lamp = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.32).translate(0, 0, 0.13),
      new THREE.MeshBasicMaterial({ color: '#fff2cf', toneMapped: false }),
    );
    head.add(lamp);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    halo.scale.setScalar(2.6);
    halo.position.set(s * 6.65, 5.7, 2.9);
    scene.add(halo);
  }

  // Wimpelketten
  const paint = [COLORS.orange, COLORS.cream, COLORS.teal, COLORS.yellow, '#c9384f'];
  for (const [from, to, sag, count] of [
    [[-8, 15.4, 3.4], [8.2, 14.6, 1.6], 0.9, 36],
    [[-8, 12.6, 6.5], [-4.2, 15.6, 1], 0.6, 14],
  ]) {
    const b = createBunting({ from, to, sag, count, colors: paint });
    // Ihr Schatten läge mitten auf der Karte
    b.object.traverse((o) => (o.castShadow = false));
    scene.add(b.object);
    updaters.push(b.update);
  }

  // Zwei spielen sich ein, andere schauen zu
  const line = inkLine(0.016),
    P = new Figure(playerLook),
    Q = new Figure(opponentLook);
  for (const [f, x, turn] of [
    [P, -4.7, -1],
    [Q, 4.4, 1],
  ]) {
    inkFigure(f.root, line);
    f.root.position.set(x, 0, 5.4);
    f.root.rotation.y = turn * 1.25;
    scene.add(f.root);
  }
  const crowd = [
    [{ shirt: '#e0a13a', bottom: '#5a2f52', skin: '#8a5638', hair: '#1d1014' }, -2.3, 2.1, 2.6, 'annoyed'],
    [{ shirt: '#2f9a94', bottom: '#e9d7b4', skin: '#d9a684', hair: '#6b3a22', long: true }, -1.55, 2.2, 3.5, 'clap'],
    [{ shirt: '#c9384f', bottom: '#2f3560', skin: '#c08560', hair: '#2a1622' }, 1.9, 2.1, 3.3, 'annoyed'],
  ];
  const people = crowd.map(([look, x, z, turn, mood]) => {
    const f = new Figure(look);
    f.racket.removeFromParent();
    f.idle = x * 3;
    f.feel(mood);
    inkFigure(f.root, line);
    f.root.position.set(x, 0, z);
    f.root.rotation.y = turn;
    scene.add(f.root);
    f.root.updateMatrixWorld();
    for (let i = 0; i < 30; i++) f.update(0.03);
    return f;
  });
  const ball = mesh(new THREE.SphereGeometry(0.055, 16, 12), toon({ map: ballTexture('#e2f23c', { fuzz: 0 }) }));
  ball.add(new THREE.Mesh(ball.geometry, inkLine(0.014)));
  const hits = [P, Q].map((f) => {
      f.root.updateMatrixWorld(true);
      return {
        f,
        local: new THREE.Vector3(0.72, 1, -0.45),
        world: f.root.localToWorld(new THREE.Vector3(0.72, 1, -0.45)),
      };
    }),
    TIME = 1.5,
    LEAD = 0.42;
  let clock = 0,
    leg = 0,
    swung = false;

  return {
    scene,
    mural,
    map,
    sun,
    update(dt, time) {
      for (const f of updaters) f(time);
      clock += dt;
      if (clock > TIME) {
        clock -= TIME;
        leg = 1 - leg;
        swung = false;
      }
      const from = hits[leg],
        to = hits[1 - leg],
        t = clock / TIME;
      if (!swung && clock > TIME - LEAD) {
        swung = true;
        to.f.startSwing(to.local, LEAD);
      }
      ball.position.lerpVectors(from.world, to.world, t);
      ball.position.y += t < 0.72 ? 4 * 0.95 * (t / 0.86) * (1 - t / 0.86) - (t / 0.72) ** 2 * 1.3 * 0.72 : 0;
      if (t >= 0.72) {
        const q = (t - 0.72) / 0.28;
        ball.position.y = 0.06 + q * (to.world.y - 0.06) + 0.35 * 4 * q * (1 - q);
      }
      ball.position.y = Math.max(0.06, ball.position.y);
      for (const p of people) watch(p, ball, dt);
      P.update(dt);
      Q.update(dt);
    },
  };
}
