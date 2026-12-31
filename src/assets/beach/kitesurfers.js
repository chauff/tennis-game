import * as THREE from 'three';
import { clamp, damp, lerp } from '../../core/noise.js';
import { V, span } from '../animal.js';
import { createBursts } from '../burst.js';
import { between } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric, standing } from '../people.js';

const RIDERS = [
    { top: '#15181f', pants: '#15181f', shoes: '#15181f', hair: '#c79a5a', long: true },
    { top: '#1f2a3c', pants: '#15181f', shoes: '#15181f', hair: '#3a2418', beard: true },
    { top: '#1b1b20', pants: '#1b1b20', shoes: '#15181f', hair: '#8c4a24' },
  ],
  SAILS = [
    ['#ff5a1f', '#ffd23c', '#1c2333'],
    ['#17b0a6', '#f4f1e6', '#1c2333'],
    ['#e0307a', '#ffb03a', '#2a1c40'],
  ];

/** Aufgeblasener Lenkdrachen: ein Bogen von 9 m Spannweite, der Wind fährt von unten hinein. Die Nase zeigt nach -z, oben ist +y. */
function createSail([a, b, c]) {
  const N = 24,
    M = 5,
    p = [],
    col = [],
    ix = [],
    q = new THREE.Color();
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= M; j++) {
      const u = i / N - 0.5,
        v = j / M,
        bend = u * 2.5,
        chord = 2.1 * Math.sqrt(Math.max(0.05, 1 - (u * 2) ** 2 * 0.82));
      p.push(Math.sin(bend) * 3.6, (Math.cos(bend) - 1) * 3.6 + 0.35 * Math.sin(v * 3), (v - 0.35) * chord);
      q.set(j === 0 ? c : Math.floor(i / 3) % 4 === 1 ? b : a);
      col.push(q.r, q.g, q.b);
      if (i < N && j < M) {
        const k = i * (M + 1) + j;
        ix.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const m = new THREE.Mesh(
    g,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.05 }), // prettier-ignore
  );
  return m;
}

/**
 * Kitesurfer auf dem Meer: Sie rasen quer zum Wind hin und her, wenden an den Enden und springen ab und zu hoch aus den Wellen. Der Wind weht nach +x.
 *   lanes: Strecken als [x, z von, z bis], speed: Meter pro Sekunde. Der Ort braucht `place.waterY`.
 */
export function createKitesurfers({ lanes, speed = 9, size = 1.15 }, { place, sound }) {
  const object = new THREE.Group(),
    looks = lanes.map((_, i) => RIDERS[i % RIDERS.length]),
    limbs = createLimbs(looks),
    fabric = peopleFabric(),
    foam = createBursts(object, { color: '#f2f6f7', glow: '#8fa2ac', count: 240 }),
    thread = new THREE.MeshBasicMaterial({ color: '#d8dcdc', transparent: true, opacity: 0.6 }),
    string = new THREE.CylinderGeometry(0.014, 0.014, 1, 4, 1, true).translate(0, 0.5, 0),
    bar = new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6).rotateZ(Math.PI / 2),
    boardGeo = new THREE.CapsuleGeometry(0.21, 1.05, 6, 14).rotateZ(Math.PI / 2).scale(1, 0.12, 1),
    hand = V(),
    pole = V(),
    foot = V(),
    q = V(),
    w = V(),
    aim = V();
  object.add(limbs.object);
  const riders = lanes.map(([x, z0, z1], i) => {
    const p = createPerson(looks[i], i, limbs, fabric, size),
      board = new THREE.Mesh(
        boardGeo,
        new THREE.MeshStandardMaterial({ color: SAILS[i % SAILS.length][1], roughness: 0.3 }),
      ),
      sail = createSail(SAILS[i % SAILS.length]),
      grip = new THREE.Mesh(bar, new THREE.MeshStandardMaterial({ color: '#22262c', roughness: 0.5 })),
      cords = [0, 1].map(() => new THREE.Mesh(string, thread));
    p.object.children[1].visible = false;
    p.object.add(board, grip);
    object.add(p.object, sail, ...cords);
    return {
      p,
      board,
      sail,
      grip,
      cords,
      x,
      ends: [z0, z1],
      z: lerp(z0, z1, 0.3 + 0.4 * Math.random()),
      dir: i % 2 ? 1 : -1,
      v: 0,
      air: -1,
      wait: between([3, 8]),
      seed: i * 3.1,
      at: V(x + 8, 14, z0),
      puff: 0,
    };
  });
  return {
    object,
    riders,
    update(dt, time) {
      foam.update(dt);
      riders.forEach((r, i) => {
        const { p } = r,
          t = time + r.seed,
          [lo, hi] = r.ends;
        if ((r.z < lo && r.dir < 0) || (r.z > hi && r.dir > 0)) r.dir = -r.dir;
        r.v = damp(r.v, r.dir * speed * (0.92 + 0.12 * Math.sin(t * 0.6)), 1.3, dt);
        r.z += r.v * dt;
        const go = clamp(Math.abs(r.v) / speed);
        // Sprünge: hoch hinaus und langsam wieder herunter, der Drachen trägt mit
        if (r.air < 0 && (r.wait -= dt) < 0 && go > 0.9) r.air = 0;
        let up = 0;
        if (r.air >= 0) {
          r.air += dt / 2.3;
          up = Math.sin(Math.min(1, r.air) * Math.PI) ** 0.9;
          if (r.air >= 1) {
            r.air = -1;
            r.wait = between([7, 16]);
            foam.at(q.set(r.x, place.waterY + 0.1, r.z), 2);
            sound?.call('splash', { at: q, level: 0.25 });
          }
        }
        const lean = lerp(0.35, 0.62, go) * (1 - 0.55 * up),
          y = place.waterY + 0.16 + 0.22 * Math.sin(t * 2.2) * (1 - up) + up * 4.2;
        p.object.position.set(r.x + Math.sin(t * 0.4) * 1.5, y, r.z);
        // Blick zum Drachen (+x), das Brett zeigt in Fahrtrichtung, der Körper hängt gegen den Zug
        p.object.rotation.set(0, -Math.PI / 2, 0);
        p.object.rotateY(clamp(r.v / speed, -1, 1) * -0.35);
        p.object.rotateX(lean);
        const hip = standing(p.body) - 0.16;
        p.trunk.position.set(0, hip, 0.1);
        p.trunk.rotation.set(-0.12, 0, 0);
        p.ready();
        r.board.position.set(0, 0.0, 0);
        r.board.rotation.set(-lean * 0.4, 0, 0.12 * Math.sin(t * 2) - up * 0.3 * r.dir);
        for (const s of [0, 1]) {
          const side = s ? 1 : -1;
          p.leg(s, foot.set(side * 0.34, 0.1, 0), pole.set(side * 0.7, 0, -1), { turn: 0.3 });
          p.arm(s, hand.set(side * 0.2, hip + 0.42, -0.44), pole.set(side * 0.8, -1, 0.1));
        }
        r.grip.position.set(0, hip + 0.42, -0.47);
        p.object.updateMatrix();
        // Der Drachen steht im Wind und zieht in Fahrtrichtung
        const high = 0.72 + 0.12 * Math.sin(t * 0.9) + up * 0.45,
          side = clamp(r.v / speed, -1, 1) * 0.55;
        aim.set(Math.cos(high) * Math.cos(side), Math.sin(high), Math.cos(high) * Math.sin(side));
        q.copy(p.object.position).addScaledVector(aim, 15);
        r.at.lerp(q, 1 - Math.exp(-3 * dt));
        r.sail.position.copy(r.at);
        // Oben zeigt vom Fahrer weg, die Nase in Fahrtrichtung
        w.copy(r.at).sub(p.object.position).normalize();
        // Beim Wenden schwenkt er über oben herum
        const nose = q
          .set(-0.25, 0.35, clamp((r.v / speed) * 1.5, -1, 1))
          .addScaledVector(w, -w.dot(q))
          .normalize();
        r.sail.matrix.makeBasis(pole.crossVectors(w, nose.negate()).normalize(), w, nose);
        r.sail.quaternion.setFromRotationMatrix(r.sail.matrix);
        r.sail.updateMatrix();
        r.cords.forEach((c, k) => {
          const s = k ? 1 : -1;
          span(c, w.set(s * 0.22, hip + 0.42, -0.47).applyMatrix4(p.object.matrix), q.set(s * 3.4, -2.3, 0).applyMatrix4(r.sail.matrix)); // prettier-ignore
        });
        if (up < 0.05 && go > 0.6 && (r.puff -= dt) < 0) {
          r.puff = 0.06;
          foam.at(q.set(r.x - 0.2, place.waterY + 0.05, r.z - r.dir * 0.7), 0.42);
        }
      });
      limbs.flush();
    },
  };
}
