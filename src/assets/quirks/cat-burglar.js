import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { attach, onCheer } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric, standing } from '../people.js';
import { canvasTexture } from '../../core/materials.js';

const THIEF = { top: '#16151a', pants: '#16151a', shoes: '#0e0d10', gloves: '#0e0d10', beanie: '#16151a', band: '#26242c', skin: '#e0b494', sleeve: 'long', hair: '#1a1210' }, // prettier-ignore
  COP = { top: '#23407a', pants: '#1a2440', shoes: '#0e0d10', gloves: '#f4f2ea', skin: '#e2b494', hair: '#5a3a22', beard: true, bulk: 1.22, sleeve: 'long' }, // prettier-ignore
  STRIDE = 0.86;

/** Das gestohlene Bild: ein Huhn mit Perlenkette in einem viel zu großen Goldrahmen. */
function loot() {
  const g = new THREE.Group(),
    gold = new THREE.MeshStandardMaterial({ color: '#d9a838', roughness: 0.35, metalness: 0.4 }),
    art = canvasTexture(128, 160, (c) => {
      c.fillStyle = '#4a5a44';
      c.fillRect(0, 0, 128, 160);
      const blob = (color, x, y, a, b, r = 0) => {
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(x, y, a, b, r, 0, 7);
        c.fill();
      };
      blob('#f3ead4', 62, 122, 46, 40);
      blob('#f3ead4', 66, 66, 20, 34, 0.1);
      blob('#c8322c', 62, 30, 8, 10);
      blob('#c8322c', 73, 32, 7, 9);
      blob('#e8a02c', 90, 58, 12, 5);
      blob('#1a1512', 72, 52, 4, 4);
      for (let i = 0; i < 9; i++) blob('#ffffff', 44 + i * 5.4, 88 + 7 * Math.sin((i / 8) * Math.PI), 4, 4);
    });
  attach(g, new THREE.BoxGeometry(0.86, 1.06, 0.05), gold);
  for (const q of [-1, 1]) attach(g, new THREE.PlaneGeometry(0.66, 0.86), new THREE.MeshStandardMaterial({ map: art, roughness: 0.6 }), 0, 0, q * 0.027).rotation.y = q < 0 ? Math.PI : 0; // prettier-ignore
  return g;
}

/**
 * Ein Bilderdieb schleicht auf Zehenspitzen am Platz vorbei, dicht hinter ihm im gleichen Schritt ein Polizist mit einem Schornsteintopf.
 * Dreht der Dieb sich um, stülpt sich der Polizist den Topf über und ist ein Schornstein.
 *   path: [[x, y, z], …] Weg am Boden, Anfang und Ende liegen, wo man sie nicht sieht
 */
export function createCatBurglar({ path, first = 5, every = 14, speed = 0.9 }, { place, sound }) {
  const object = new THREE.Group(),
    limbs = createLimbs([THIEF, COP]),
    fabric = peopleFabric(),
    way = new THREE.CatmullRomCurve3(path.map((q) => V(...q)), false, 'centripetal'), // prettier-ignore
    long = way.getLength(),
    [thief, cop] = [THIEF, COP].map((l, i) => {
      const p = createPerson(l, i, limbs, fabric, i ? 1.04 : 1);
      object.add(p.object);
      return { ...p, phase: 0, yaw: 0 };
    }),
    picture = loot(),
    pot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.23, 0.66, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#b5562c', roughness: 0.85, side: THREE.DoubleSide })), // prettier-ignore
    rim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.025, 8, 22).rotateX(Math.PI / 2), pot.material),
    kepi = new THREE.Group(),
    navy = new THREE.MeshStandardMaterial({ color: '#1c2a52', roughness: 0.7 }),
    at = V(),
    next = V(),
    hand = V(),
    pole = V(),
    foot = V();
  // Augenmaske und Mütze
  attach(thief.head, new THREE.CylinderGeometry(0.099, 0.099, 0.042, 22, 1, true, Math.PI - 1.1, 2.2).scale(0.86, 1, 1.12), new THREE.MeshStandardMaterial({ color: '#0c0b0e', side: THREE.DoubleSide }), 0, 0.035, 0); // prettier-ignore
  attach(kepi, new THREE.CylinderGeometry(0.102, 0.112, 0.1, 24), navy, 0, 0.05, 0);
  attach(kepi, new THREE.CylinderGeometry(0.114, 0.114, 0.022, 24), new THREE.MeshStandardMaterial({ color: '#e8c050', roughness: 0.4 }), 0, 0.012, 0); // prettier-ignore
  attach(kepi, new THREE.CylinderGeometry(0.1, 0.1, 0.01, 20, 1, false, Math.PI - 1.1, 2.2), new THREE.MeshStandardMaterial({ color: '#0c0b0e', roughness: 0.3 }), 0, 0, -0.045); // prettier-ignore
  kepi.position.set(0, 0.12, 0.005);
  cop.head.add(kepi);
  rim.position.y = 0.33;
  pot.add(rim);
  cop.object.add(pot);
  thief.object.add(picture);
  object.add(limbs.object);
  let s = 0,
    wait = first,
    look = 0,
    peek = 4,
    turn = 0,
    hide = 0,
    jump = 0;
  onCheer(place, () => {
    jump = 1;
    if (wait <= 0 && peek > 0.4) peek = 0.4;
  });

  /** Schleichen: hohe Knie, spitze Füße, der Oberkörper vorgebeugt. */
  function sneak(p, d, go, crouch) {
    const w = p.phase * Math.PI * 2,
      u = clamp(d / long);
    way.getPointAt(u, at);
    way.getTangentAt(u, next);
    p.yaw = Math.atan2(-next.x, -next.z);
    const hop = p === thief ? 0.22 * Math.sin(Math.PI * clamp(1 - jump)) * (jump > 0 ? 1 : 0) : 0;
    p.object.position.copy(at);
    p.object.position.y += hop;
    p.object.rotation.y = p.yaw;
    p.trunk.position.set(0, standing(p.body) - 0.08 - 0.34 * crouch + 0.03 * go * Math.abs(Math.sin(w)), 0.02);
    p.trunk.rotation.set(-0.26 * (1 - crouch), 0, 0.04 * Math.sin(w) * go);
    p.ready();
    for (const k of [0, 1]) {
      const a = w + (k ? 0 : Math.PI),
        q = k ? 1 : -1,
        up = Math.max(0, Math.sin(a)) * go;
      foot.set(q * 0.09, 0.115 + 0.36 * up, -0.24 * Math.cos(a) * go - 0.13 * up);
      p.leg(k, foot, pole.set(q * 0.2, 0.3, -1), { toe: -0.55 });
    }
  }
  return {
    object,
    update(dt, time) {
      jump = Math.max(0, jump - dt * 2.2);
      if (wait > 0) {
        wait -= dt;
        s = 0;
        peek = 3.5;
      } else {
        peek -= dt;
        // Alle paar Schritte bleibt der Dieb stehen und schaut sich um
        if (peek < 0) turn = 1;
        if (peek < -2.3) turn = 0;
        if (peek < -3) {
          peek = 3.2 + Math.random() * 2;
          if (Math.random() < 0.5) sound?.call('giggle', { at: thief.object.position, level: 0.12, far: 0.6 });
        }
        const v = turn || peek < 0 ? 0 : speed;
        s += v * dt;
        for (const p of [thief, cop]) p.phase = (p.phase + (v * dt) / STRIDE) % 1;
        if (s > long + 1.4) wait = every;
      }
      look = damp(look, turn, turn ? 5 : 7, dt);
      hide = damp(hide, turn && peek < -0.12 ? 1 : 0, 9, dt);
      const go = peek < 0 ? 0 : 1;
      sneak(thief, s, damp(thief.go ?? 1, go, 6, dt), 0);
      thief.go = damp(thief.go ?? 1, go, 6, dt);
      thief.head.rotation.set(-0.05, 1.25 * look, 0);
      thief.trunk.rotation.y = 0.5 * look;
      thief.ready();
      picture.position.set(0.31, 0.98, 0.02);
      picture.rotation.set(0, Math.PI / 2, 0.03 * Math.sin(thief.phase * 6.283));
      thief.arm(1, hand.set(0.33, 0.52, -0.06), pole.set(1, -0.4, 0.2));
      // Die linke Hand tastet voraus, beim Umschauen liegt der Finger auf dem Mund
      hand.set(-0.14, 1.28 + 0.05 * Math.sin(time * 3), -0.48).lerp(foot.set(-0.1, 1.5, -0.06), look * 0.6);
      thief.arm(0, hand, pole.set(-0.8, -0.6, 0));

      sneak(cop, Math.max(0, s - 1.25), thief.go, hide);
      cop.head.rotation.set(-0.08, 0, 0);
      const e = smoothstep(0, 1, hide),
        low = standing(cop.body) - 0.08 - 0.34 * e + cop.body.head.y;
      pot.position.set(0, lerp(1.02, low + 0.02, e), lerp(-0.42, 0, e));
      pot.position.y += 0.4 * Math.sin(Math.PI * e) * (1 - e);
      pot.rotation.set(0.12 * (1 - e), 0, 0.05 * Math.sin(time * 14) * e * (jump > 0 ? 1 : 0));
      for (const k of [0, 1]) {
        const q = k ? 1 : -1;
        cop.arm(k, hand.set(q * lerp(0.24, 0.2, e), pot.position.y - 0.18 * (1 - e) - 0.24 * e, pot.position.z - 0.05), pole.set(q, -0.6, 0.3)); // prettier-ignore
      }
      limbs.flush();
    },
  };
}
