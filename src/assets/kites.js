import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';
import { clamp, damp, lerp } from '../core/noise.js';
import { gustAt } from '../world/gusts.js';
import { V, span } from './animal.js';
import { between } from './helpers.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';

/** Sommerkleidung der Kinder. */
const CHILDREN = [
  { top: '#e0523a', shorts: '#2f5f8a', shoes: '#dba883', sleeve: 'short', hair: '#b07a3e', cap: '#f0e6cf' },
  { top: '#2f9a8f', skirt: '#f2d06a', shoes: '#e2b490', sleeve: 'short', hair: '#6a3f22', long: true, skin: '#e2b490' },
];
const KITES = [
  ['#e23b2e', '#f6c22d', '#2d6fc4'],
  ['#7a3fb0', '#27b3a6', '#f58a2a'],
];

/** Rautendrachen, 1,3 m hoch, mit vier Farbfeldern. Spitze nach +y, Vorderseite nach +z. */
function createKite([a, b, c]) {
  const g = new THREE.Group(),
    map = canvasTexture(256, 256, (x, r, w) => {
      const field = (color, ...p) => {
        x.fillStyle = color;
        x.beginPath();
        for (const [X, Y] of p) x.lineTo(X * w, Y * w);
        x.fill();
      };
      field(a, [0.5, 0], [0, 0.34], [0.5, 0.34]);
      field(b, [0.5, 0], [1, 0.34], [0.5, 0.34]);
      field(b, [0, 0.34], [0.5, 1], [0.5, 0.34]);
      field(c, [1, 0.34], [0.5, 1], [0.5, 0.34]);
      x.strokeStyle = 'rgba(30,20,10,.75)';
      x.lineWidth = 5;
      x.beginPath();
      x.moveTo(w / 2, 0);
      x.lineTo(w / 2, w);
      x.moveTo(0, w * 0.34);
      x.lineTo(w, w * 0.34);
      x.stroke();
    }),
    geo = new THREE.BufferGeometry(),
    // Die Seiten biegen sich im Wind nach hinten
    p = [0, 0.45, 0, -0.5, 0, -0.12, 0, -0.85, 0, 0.5, 0, -0.12, 0, 0, 0.03];
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 1, 0, 0.66, 0.5, 0, 1, 0.66, 0.5, 0.66], 2));
  geo.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]);
  geo.computeVertexNormals();
  const cloth = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      map,
      side: THREE.DoubleSide,
      roughness: 0.8,
      emissive: '#ffffff',
      emissiveMap: map,
      emissiveIntensity: 0.22,
    }),
  );
  cloth.castShadow = true;
  g.add(cloth);
  g.scale.setScalar(1.45);
  return { object: g, colors: [a, b, c] };
}

const TAIL = 9;
/**
 * Kinder, die Drachen steigen lassen. Der Wind weht nach +x, dorthin stehen die Drachen. Ab und zu laufen die Kinder ein Stück, damit er steigt.
 * spots: Plätze [x, z], line: Länge der Schnur in Metern, roam: so weit laufen sie nach links und rechts.
 */
export function createKiteChildren({ spots, line = 15, roam = 2.2, size = 0.72 }, { place }) {
  const object = new THREE.Group(),
    looks = spots.map((_, i) => CHILDREN[i % CHILDREN.length]),
    limbs = createLimbs(looks),
    fabric = peopleFabric(),
    thread = new THREE.MeshBasicMaterial({ color: '#f4f0e6', transparent: true, opacity: 0.75 }),
    string = new THREE.CylinderGeometry(0.012, 0.012, 1, 4, 1, true).translate(0, 0.5, 0),
    bow = new THREE.ConeGeometry(0.075, 0.16, 5).rotateZ(Math.PI / 2),
    hand = V(),
    grip = V(),
    pole = V(),
    dir = V(),
    q = V(),
    w = V();
  object.add(limbs.object);
  const kids = spots.map(([x, z], i) => {
    const p = createPerson(looks[i], i, limbs, fabric, size * (1 - i * 0.07)),
      kite = createKite(KITES[i % KITES.length]),
      cord = new THREE.Mesh(string, thread),
      ribbon = Array.from({ length: TAIL }, (_, k) => {
        const m = new THREE.Mesh(bow, new THREE.MeshStandardMaterial({ color: kite.colors[k % 3], roughness: 0.8 }));
        object.add(m);
        return { m, at: V() };
      });
    cord.frustumCulled = false;
    object.add(p.object, kite.object, cord);
    return {
      p,
      kite,
      cord,
      ribbon,
      x,
      z,
      home: x,
      v: 0,
      goal: x,
      wait: between([2, 6]),
      phase: i * 0.4,
      turn: -1.2,
      seed: i * 4.7,
      pull: 0,
      at: V(x + 8, 9, z),
    };
  });
  return {
    object,
    kids,
    update(dt, time) {
      kids.forEach((k, i) => {
        const { p, seed } = k;
        // Ein Stück laufen, dann wieder stehen und lenken
        if ((k.wait -= dt) < 0) {
          k.goal = k.home + (Math.random() * 2 - 1) * roam;
          k.wait = between([5, 12]);
        }
        const d = k.goal - k.x,
          want = Math.abs(d) < 0.15 ? 0 : clamp(d * 2, -1, 1) * 1.9;
        k.v = damp(k.v, want, 5, dt);
        k.x += k.v * dt;
        const go = clamp(Math.abs(k.v) / 0.9),
          t = time + seed,
          // Der Drachen steht im Wind und tanzt, manchmal zieht er eine Schleife
          // In einer Böe drückt es ihn mit dem Wind nach +x, lässt sie nach, steigt er wieder
          gust = (k.gust = damp(k.gust ?? 0.5, gustAt(time - i * 0.4), 2, dt)),
          high = 0.98 - 0.4 * gust + 0.07 * Math.sin(t * 0.7) + 0.05 * Math.sin(t * 1.9),
          round = (-0.3 + 0.24 * Math.sin(t * 0.43 + 1) + 0.09 * Math.sin(t * 2.3)) * (1.15 - 0.5 * gust),
          y = place.ground(k.x, k.z).y;
        dir.set(Math.cos(high) * Math.cos(round), Math.sin(high), Math.cos(high) * Math.sin(round));
        k.pull = damp(k.pull, 0.2 + 0.8 * gust, 5, dt);
        // Beim Laufen in Laufrichtung, sonst mit Blick zum Drachen
        const look = Math.atan2(-dir.x, -dir.z),
          face = go > 0.4 ? (k.v > 0 ? -1.45 : 1.45) : look + 0.25;
        k.turn += Math.atan2(Math.sin(face - k.turn), Math.cos(face - k.turn)) * (1 - Math.exp(-6 * dt));
        p.object.position.set(k.x, y, k.z);
        p.object.rotation.y = k.turn;
        k.phase += (Math.abs(k.v) * dt) / (1.5 * size);
        p.walk(k.phase, go, go * 0.55);
        const turn = Math.atan2(Math.sin(look - k.turn), Math.cos(look - k.turn));
        p.head.rotation.set(lerp(0.5, 0.25, go), clamp(turn, -1.1, 1.1), 0, 'YXZ');
        for (const s of [0, 1]) {
          const side = s ? 1 : -1;
          hand.set(
            side * 0.07 - Math.sin(turn) * 0.12,
            p.trunk.position.y + 0.42 + 0.16 * k.pull + side * 0.04,
            -0.34 + 0.12 * k.pull,
          );
          p.arm(s, hand, pole.set(side * 0.7, -1, 0.2));
          if (s) grip.copy(hand).applyMatrix4(p.object.matrix);
        }
        // Der Drachen folgt der Hand etwas träge
        q.copy(grip).addScaledVector(dir, line * (1 - i * 0.12));
        k.at.lerp(q, 1 - Math.exp(-2.4 * dt));
        k.kite.object.position.copy(k.at);
        k.kite.object.lookAt(q.copy(grip).add(w.set(0, line * 0.25, 0)));
        k.kite.object.rotateZ(0.35 * Math.sin(t * 1.9 + 0.6) - 0.25);
        k.kite.object.updateMatrix();
        span(k.cord, grip, q.set(0, 0, 0.03).applyMatrix4(k.kite.object.matrix));
        // Schwanz mit Schleifen
        q.set(0, -0.85, 0).applyMatrix4(k.kite.object.matrix);
        k.ribbon.forEach((r, n) => {
          w.set(
            0.15 + 0.1 * gust + 0.03 * Math.sin(t * 3 - n * 0.7),
            -0.15 + 0.1 * gust + 0.05 * Math.sin(t * 3.6 - n * 0.8),
            0.07 * Math.sin(t * 4.2 - n * 0.9),
          );
          q.add(w);
          if (!n) r.at.copy(q);
          else r.at.lerp(q, 1 - Math.exp(-9 * dt));
          r.m.position.copy(r.at);
          r.m.rotation.set(t * 2 + n, 0, 0.5 * Math.sin(t * 5 - n));
        });
      });
      limbs.flush();
    },
  };
}
