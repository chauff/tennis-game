import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';
import { clamp, damp } from '../../core/noise.js';
import { createGlow } from '../glow.js';
import { sometimes } from '../helpers.js';
import { Batch } from '../street/batch.js';

/** Kette: halbe Länge, Höhe, Breite und Abstand ihrer Mitte zur Fahrzeugmitte in Metern. */
const TRACK = { l: 2.15, h: 0.95, w: 1.15, x: 1.2 },
  /** Länge einer Kettenplatte. */
  PLATE = 0.28;

/** Quader, dessen Oberseite schmaler ist: `top` und `shift` verkleinern und verschieben sie. */
function wedge(w, h, d, [tw, td], shift = 0) {
  const g = new THREE.BoxGeometry(w, h, d),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * tw, p.getY(i), p.getZ(i) * td + shift);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Umlaufende Kette als Band, die Textur läuft mit der Fahrt weiter. */
function beltGeometry() {
  const r = TRACK.h / 2,
    straight = TRACK.l - r,
    around = 4 * straight + 2 * Math.PI * r,
    n = 56,
    p = [],
    uv = [],
    ix = [];
  for (let i = 0; i <= n; i++) {
    let s = (i / n) * around,
      y,
      z;
    if (s < 2 * straight) [y, z] = [0, -straight + s];
    else if ((s -= 2 * straight) < Math.PI * r) [y, z] = [r - r * Math.cos(s / r), straight + r * Math.sin(s / r)];
    else if ((s -= Math.PI * r) < 2 * straight) [y, z] = [2 * r, straight - s];
    else [y, z] = [r + r * Math.cos((s - 2 * straight) / r), -straight - r * Math.sin((s - 2 * straight) / r)];
    for (const k of [0, 1]) {
      p.push((k - 0.5) * TRACK.w, y, z);
      uv.push(k, ((i / n) * around) / PLATE);
    }
    if (i < n) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** Pistenraupe mit Schild vorn und Fräse hinten. Blickrichtung ist -z, sie steht auf y = 0. `drive(ds)` dreht die Ketten, `blink(t)` die Rundumleuchte. */
export function createGroomer({ color = '#e39a1c', trim = '#23262b' } = {}) {
  const b = new Batch(),
    object = new THREE.Group(),
    steel = '#8d949c';
  // Wanne, Motorhaube und Pritsche
  b.box('paint', 1.5, 0.6, 3.7, 0, 0.75, 0.05, trim);
  b.box('paint', 2.9, 0.12, 3.1, 0, 1.08, 0.15, color);
  b.add('paint', wedge(1.9, 0.62, 1.2, [0.86, 0.8], 0.1), 0, 1.42, -1.25, color);
  b.box('paint', 1.7, 0.46, 1.35, 0, 1.36, 1.25, color);
  b.box('paint', 1.3, 0.2, 0.9, 0, 1.68, 1.25, trim);
  for (let i = 0; i < 4; i++) b.box('paint', 1.05, 0.045, 0.04, 0, 1.24 + i * 0.1, -1.83 + i * 0.012, trim);
  // Kabine: Scheiben rundum, Holme und Dach
  b.add('glass', wedge(1.96, 1.05, 1.5, [0.86, 0.78], 0.08), 0, 2.02, -0.1);
  for (const x of [-1, 1])
    for (const [z, lean] of [
      [-0.8, 0.17],
      [0.62, -0.06],
    ])
      b.box('paint', 0.075, 1.12, 0.075, x * 0.93, 2.02, z + 0.06, color, { rz: x * 0.13, rx: lean });
  b.box('paint', 1.82, 0.14, 1.36, 0, 2.6, 0, color);
  b.box('snow', 1.6, 0.05, 1.1, 0, 2.69, 0.02);
  for (const x of [-0.62, -0.22, 0.22, 0.62]) b.box('lamp', 0.2, 0.13, 0.06, x, 2.64, -0.7);
  for (const x of [-0.72, 0.72]) b.box('lamp', 0.24, 0.16, 0.05, x, 1.5, -1.8);
  b.add('paint', new THREE.CylinderGeometry(0.06, 0.06, 0.75, 10), 0.72, 2, 1, '#5a5f66');
  // Laufräder hinter den Ketten
  for (const s of [-1, 1])
    for (const z of [-1.55, -0.78, 0, 0.78, 1.55])
      b.add('paint', new THREE.CylinderGeometry(0.33, 0.33, TRACK.w - 0.1, 16).rotateZ(Math.PI / 2), s * TRACK.x, 0.45, z, '#3a3e44'); // prettier-ignore
  // Schild vorn: gewölbt, seitlich nach vorn geklappt
  for (const [w, x, turn] of [
    [2.7, 0, 0],
    [0.95, -1.75, -0.45],
    [0.95, 1.75, 0.45],
  ]) {
    const z = -2.85 - Math.abs(x) * 0.12;
    b.box('paint', w, 0.5, 0.07, x, 0.36, z, steel, { ry: turn, rx: 0.2 });
    b.box('paint', w, 0.42, 0.07, x, 0.79, z - 0.03, color, { ry: turn, rx: -0.22 });
  }
  for (const x of [-0.5, 0.5]) b.box('paint', 0.14, 0.14, 1, x, 0.55, -2.35, trim);
  // Fräse und Glätter hinten
  b.box('paint', 4.3, 0.42, 0.5, 0, 0.35, 2.85, trim);
  b.box('paint', 4.3, 0.08, 0.56, 0, 0.58, 2.85, color);
  b.box('paint', 4.35, 0.05, 0.75, 0, 0.12, 3.4, '#3c4148', { rx: 0.12 });
  for (const x of [-0.4, 0.4]) b.box('paint', 0.12, 0.12, 0.9, x, 0.62, 2.25, steel);

  const map = canvasTexture(64, 64, (c) => {
    c.fillStyle = '#26282c';
    c.fillRect(0, 0, 64, 64);
    c.fillStyle = '#8f969e';
    c.fillRect(0, 8, 64, 16);
    c.fillStyle = '#d8dfe8';
    c.fillRect(0, 8, 64, 5);
    c.fillStyle = '#111214';
    c.fillRect(20, 0, 3, 64);
    c.fillRect(41, 0, 3, 64);
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const belt = beltGeometry(),
    rubber = new THREE.MeshStandardMaterial({ map, roughness: 0.75, side: THREE.DoubleSide }),
    beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.085, 0.15, 12),
      new THREE.MeshBasicMaterial({ color: '#ff9a1c' }),
    ),
    flash = createGlow([[0, 0, 0]], { color: '#ff9420', size: 3.4, strength: 1 });
  object.add(
    b.build({
      paint: new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.45,
        metalness: 0.1,
        side: THREE.DoubleSide,
      }),
      glass: new THREE.MeshStandardMaterial({ color: '#1b2733', roughness: 0.08, metalness: 0.5 }),
      lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0cc').multiplyScalar(1.8) }),
      snow: new THREE.MeshStandardMaterial({ color: '#e4e9ef', roughness: 0.95 }),
    }),
    createGlow([[-0.72, 1.5, -1.95], [0.72, 1.5, -1.95], [0, 2.64, -0.85]], { color: '#ffe9bd', size: 2.4, strength: 0.7 }), // prettier-ignore
    beacon,
    flash,
  );
  beacon.position.set(-0.6, 2.75, 0.4);
  flash.position.copy(beacon.position);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(belt, rubber);
    m.position.x = s * TRACK.x;
    m.castShadow = true;
    object.add(m);
  }
  return {
    object,
    drive: (ds) => (map.offset.y = (map.offset.y + ds / PLATE) % 1),
    blink(t) {
      const on = (t * 1.6) % 1 < 0.35;
      flash.visible = on;
      beacon.material.color.set(on ? '#ffd27a' : '#c8620c');
    },
  };
}

/**
 * Pistenraupe, die ab und zu ihre Runde durch den Hintergrund dreht. Der Ort liefert die Piste als Kurve in `place.piste`.
 *   every, first: Sekunden Pause, speed: Meter pro Sekunde, level: Lautstärke des Motors
 */
export function createGroomerRound(
  { every = [15, 35], first = [4, 8], speed = 4.2, level = 3.4, ...look },
  { place, sound },
) {
  const groomer = createGroomer(look),
    { object } = groomer,
    curve = place.piste,
    length = curve.getLength(),
    clock = sometimes(every, first),
    ahead = new THREE.Vector3(),
    back = new THREE.Vector3(),
    height = (x, z) => place.ground(x, z).y;
  let s = -1,
    v = 0,
    hum = null;
  object.visible = false;
  const start = () => {
    s = 0;
    v = speed;
    object.visible = true;
    hum = sound?.follow('groomer', { level, near: 40 });
  };
  return {
    object,
    start,
    /** Setzt sie an eine Stelle der Runde (0..1), für Bilder und Tests. */
    seek(q) {
      if (s < 0) start();
      s = q * length;
    },
    update(dt, time) {
      if (s < 0) {
        if (!clock.tick(dt)) return;
        start(); // und gleich an den Anfang der Runde, sonst blitzt sie ein Bild lang an der alten Stelle auf
      }
      curve.getPointAt(clamp((s + 1.6) / length), ahead);
      curve.getPointAt(clamp((s - 1.6) / length), back);
      const yaw = Math.atan2(back.x - ahead.x, back.z - ahead.z),
        // In Kurven fährt sie langsamer
        bend =
          Math.abs(Math.atan2(Math.sin(yaw - object.rotation.y), Math.cos(yaw - object.rotation.y))) /
          Math.max(dt, 1e-3);
      v = damp(v, speed * (1 - 0.4 * clamp(bend * 2)), 1, dt);
      s += v * dt;
      if (s > length) {
        s = -1;
        object.visible = false;
        hum?.stop();
        hum = null;
        clock.rest();
        return;
      }
      ahead.y = height(ahead.x, ahead.z);
      back.y = height(back.x, back.z);
      object.position.lerpVectors(ahead, back, 0.5);
      const cx = Math.cos(yaw) * TRACK.x,
        cz = -Math.sin(yaw) * TRACK.x,
        { x, z } = object.position,
        tilt = Math.atan2(height(x + cx, z + cz) - height(x - cx, z - cz), TRACK.x * 2);
      object.rotation.set(Math.atan2(ahead.y - back.y, 3.2), yaw, tilt, 'YXZ');
      groomer.drive(v * dt);
      groomer.blink(time);
      hum?.at(object.position);
    },
    dispose: () => hum?.stop(),
  };
}
