import * as THREE from 'three';
import { damp } from '../../core/noise.js';
import { createGlow } from '../glow.js';
import { afloat, sometimes } from '../helpers.js';
import { signTexture } from '../street/sign.js';
import { Batch } from '../street/batch.js';

const W = 0.92,
  H = 2.14,
  /** So hoch liegt der Boden der Zelle über dem Wasser. */
  AFLOAT = 0.05,
  POST = 0.085,
  /** Höhe des Autoschlauchs, der Boden der Zelle liegt knapp darüber. */
  TYRE = -0.13;

const receiver = () =>
  new THREE.Mesh(
    new THREE.TorusGeometry(0.075, 0.014, 8, 20, 3.3),
    new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.4 }),
  );
/** Telefonhörer am rechten Ohr, gehört an den Kopf einer Person. */
export function createReceiver() {
  const m = receiver();
  m.position.set(0.1, 0, -0.03);
  m.rotation.set(0, Math.PI / 2, 0.9);
  return m;
}

/**
 * Rote Telefonzelle mit Sprossenfenstern und gewölbtem Dach, dazu der Autoreifen, auf dem sie schwimmt. Boden bei y = 0, Tür vorn (-z).
 * userData: door(0..1) öffnet die Tür nach außen, hook: der aufgelegte Hörer
 */
export function createPhoneBox({ color = '#b3121a', lit = 0 } = {}) {
  const b = new Batch(),
    d = new Batch(),
    half = W / 2,
    post = POST;
  for (const x of [-1, 1])
    for (const z of [-1, 1]) b.box('paint', post, H, post, x * (half - post / 2), H / 2, z * (half - post / 2), color);
  b.box('paint', W + 0.05, 0.16, W + 0.05, 0, 0.05, 0, color);
  // Vier Seiten: unten ein Blech, darüber acht Reihen zu drei Scheiben, hinten eine geschlossene Wand
  for (let k = 0; k < 4; k++) {
    b.at = new THREE.Matrix4().makeRotationY((k * Math.PI) / 2);
    // Vorn ist die Seite eine Tür mit eigenem Netz
    const side = k ? b : d,
      z = -half + 0.03,
      low = 0.13,
      high = H - 0.05,
      inner = W - 2 * post;
    side.box('paint', inner, 0.3, 0.035, 0, low + 0.13, z, color);
    side.box('paint', inner, 0.05, 0.05, 0, high, z, color);
    if (k === 2) side.box('paint', inner, H - 0.2, 0.03, 0, H / 2 + 0.05, z, color);
    else {
      const from = low + 0.28,
        row = (high - from) / 8;
      for (let i = 0; i <= 8; i++) side.box('paint', inner, 0.022, 0.034, 0, from + i * row, z, color);
      for (const x of [-0.215, 0.215]) side.box('paint', 0.022, high - from, 0.034, x, (from + high) / 2, z, color);
      side.box('glass', inner, high - from, 0.006, 0, (from + high) / 2, z, '#dfeaea');
    }
    if (!k) d.box('gold', 0.03, 0.16, 0.05, 0.3, 1.02, z - 0.03, '#d2a24a');
    // Schild unter dem Dach und der Giebelbogen darüber
    b.box('paint', W + 0.03, 0.27, 0.05, 0, H + 0.12, -half + 0.005, color);
    b.add('sign', new THREE.PlaneGeometry(0.66, 0.135).rotateY(Math.PI), 0, H + 0.12, -half - 0.024);
    b.add('paint', new THREE.CylinderGeometry(half + 0.03, half + 0.03, 0.05, 32, 1, false, Math.PI / 2 + 0.55, Math.PI - 1.1).rotateX(-Math.PI / 2).scale(1, 0.52, 1), 0, H + 0.03, -half + 0.01, color); // prettier-ignore
  }
  b.at.identity();
  b.box('paint', W + 0.09, 0.045, W + 0.09, 0, H + 0.265, 0, color);
  b.add('paint', new THREE.SphereGeometry(1, 28, 12, 0, 7, 0, 1.57).scale(0.5, 0.22, 0.5), 0, H + 0.28, 0, color);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    b.add('gold', new THREE.SphereGeometry(0.035, 12, 8).scale(1, 1.1, 0.4), Math.sin(a) * (half + 0.005), H + 0.32, Math.cos(a) * (half + 0.005), '#d2a24a', { ry: a }); // prettier-ignore
  }
  // Apparat an der Rückwand, Deckenlampe
  b.box('dark', 0.34, 0.46, 0.16, 0, 1.3, half - 0.13, '#17181a');
  b.box('steel', 0.3, 0.05, 0.02, 0, 1.44, half - 0.22, '#c9cccf');
  b.add(
    'steel',
    new THREE.CylinderGeometry(0.075, 0.075, 0.02, 24).rotateX(Math.PI / 2),
    0,
    1.3,
    half - 0.22,
    '#c9cccf',
  );
  b.add('lamp', new THREE.CylinderGeometry(0.16, 0.16, 0.04, 24), 0, H + 0.02, 0, '#fff0cf');
  // Autoschlauch mit Seil
  b.add('tyre', new THREE.TorusGeometry(0.84, 0.235, 18, 56).rotateX(Math.PI / 2), 0, TYRE, 0, '#1b1c1e');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + 0.39;
    b.add('rope', new THREE.TorusGeometry(0.247, 0.014, 8, 26).rotateY(-a), Math.cos(a) * 0.84, TYRE, Math.sin(a) * 0.84, '#d8c9a4'); // prettier-ignore
  }
  b.add('rope', new THREE.CylinderGeometry(0.74, 0.74, 0.06, 32), 0, -0.05, 0, '#8a6a45');
  const M = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const materials = {
    paint: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.2 }), // prettier-ignore
    glass: M({ transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false }),
    sign: new THREE.MeshStandardMaterial({
      map: signTexture('TELEPHONE', { back: '#f6efdc', ink: '#17130f' }),
      emissive: '#ffe9bd',
      emissiveMap: signTexture('TELEPHONE', { back: '#f6efdc', ink: '#17130f' }),
      emissiveIntensity: 0.12 + lit * 1.1,
      roughness: 0.4,
    }),
    gold: M({ metalness: 0.8, roughness: 0.3 }),
    dark: M({ roughness: 0.45 }),
    steel: M({ metalness: 0.9, roughness: 0.25 }),
    lamp: M({ emissive: '#ffdf9e', emissiveIntensity: 1.5 + lit * 5 }),
    tyre: M({ roughness: 0.72 }),
    rope: M({ roughness: 0.95 }),
  };
  const g = b.build(materials),
    leaf = d.build(materials),
    hinge = new THREE.Group(),
    hook = receiver();
  // Die Angel sitzt am linken Pfosten
  hinge.position.set(-half + post, 0, -half + 0.03);
  leaf.position.set(half - post, 0, half - 0.03);
  hinge.add(leaf);
  hook.position.set(-0.13, 1.5, half - 0.26);
  hook.rotation.set(0, 0, 0.1);
  g.add(hinge, hook);
  g.userData = { hook, door: (k) => (hinge.rotation.y = 1.75 * k) };
  return g;
}

/** Pause zwischen zwei Klingelzeichen, so oft klingelt es, wenn keiner kommt. */
const AGAIN = 4.6,
  RINGS = 3;

/**
 * Eine leere Telefonzelle treibt auf einem Autoschlauch über den See, und ab und zu klingelt es.
 * Wer rangehen will, nutzt `place.phone`: `calling` es klingelt, `answer` jemand ist unterwegs (dann klingelt es weiter und die Zelle hält still),
 *   `lift(an)` nimmt ab oder legt auf, `done()` nach dem Gespräch, `door(0..1)`, `raft`: Lage der Zelle, Tür nach -z.
 *   at: [x, z], drift: so weit treibt sie in Metern, ring: Pause zwischen zwei Anrufen
 */
export function createPhoneBoat({ at, drift = 2.2, ring = [45, 90], first = [18, 28] }, { place, sound, atmosphere }) {
  const object = new THREE.Group(),
    lit = atmosphere.stars > 0 ? 1 : 0,
    box = createPhoneBox({ lit }),
    raft = new THREE.Group(),
    bell = sometimes(ring, first),
    phone = {
      raft,
      calling: false,
      answer: false,
      door: box.userData.door,
      lift(on) {
        box.userData.hook.visible = !on;
        phone.calling = false;
      },
      done() {
        phone.answer = false;
        bell.rest();
      },
    };
  object.add(raft);
  raft.add(box);
  place.phone = phone;
  if (lit) {
    const lamp = new THREE.PointLight('#ffd28a', 9, 9, 1.8);
    lamp.position.set(0, 1.75, 0);
    raft.add(lamp, createGlow([[0, 1.5, 0]], { size: 5, strength: 0.5 }));
  }
  let clock = 0,
    hold = 0,
    t = 0,
    rings = 0;
  return {
    object,
    update(dt, time) {
      // Kommt jemand, hört das Treiben auf und die Tür dreht sich zur Kamera
      hold = damp(hold, phone.answer ? 1 : 0, 0.9, dt);
      clock += dt * (1 - hold);
      raft.position.set(
        at[0] + Math.sin(clock * 0.041) * drift,
        place.waterY + AFLOAT,
        at[1] + Math.cos(clock * 0.033) * drift * 0.6,
      );
      if (bell.tick(dt)) {
        phone.calling = true;
        t = AGAIN;
        rings = 0;
      }
      let shake = 0;
      if (phone.calling) {
        t += dt;
        if (t > AGAIN) {
          t = 0;
          if (!phone.answer && ++rings > RINGS) {
            phone.calling = false;
            bell.rest();
          } else sound?.call('telephone', { at: raft.position, level: 0.42 });
        }
        // Die Glocke lässt die ganze Zelle zittern
        const beat = t % 2.4;
        if (phone.calling && beat < 1.05 && t < 3.6) shake = Math.sin(time * 95) * 0.012;
      }
      afloat(raft, time, {
        calm: 1.1 + 0.8 * hold,
        wind: atmosphere.wind,
        yaw: Math.PI + (0.35 + 0.5 * Math.sin(clock * 0.05)) * (1 - hold),
      });
      raft.rotation.z += shake;
      raft.updateMatrix();
    },
  };
}
