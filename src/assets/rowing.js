import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lerp, smoothstep } from '../core/noise.js';
import { V } from './animal.js';
import { standing } from './people.js';

/** Maße des Ruders: innen bis zum Griff, außen bis zum Blatt, Lage der Dolle am Bootsrand. */
const INNER = 0.62,
  OUTER = 1.75,
  LOCK = V(0.74, 0.36, 0.42);
/** Dauer eines Ruderschlags in Sekunden, davon der Anteil im Wasser. */
export const STROKE = 2.9;
const DRIVE = 0.42;

/** Ruder entlang +x: Griff bei -INNER, Blatt bei +OUTER. */
const oarGeometry = () =>
  mergeGeometries([
    new THREE.CylinderGeometry(0.022, 0.026, INNER + OUTER - 0.4, 8)
      .rotateZ(Math.PI / 2)
      .translate((OUTER - INNER - 0.4) / 2, 0, 0),
    new THREE.BoxGeometry(0.55, 0.15, 0.022).translate(OUTER - 0.2, 0, 0),
  ]);

/** Zwei Ruder und Bodenbretter für ein Boot aus `createRowboat`. */
export function createOars(boat, wood) {
  const oar = oarGeometry(),
    // Ohne Bretter sähe man das Wasser im Boot stehen
    floor = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.03, 2.3).translate(0, -0.13, 0.3), wood);
  boat.add(floor);
  return [-1, 1].map(() => {
    const m = new THREE.Mesh(oar, wood);
    m.castShadow = true;
    boat.add(m);
    return m;
  });
}

const hand = V(),
  foot = V(),
  pole = V(),
  dir = V(),
  axis = V(1, 0, 0);

/** Setzt eine Person ins Boot: `z` Platz der Bank, `turn` Blickrichtung, `lean` Oberkörper nach vorn (Bogenmaß), `up` 1 = steht im Boot. */
export function seat(p, boat, z, turn, lean, up = 0) {
  p.object.position.set(0, lerp(-0.02, -0.115, up), z).applyMatrix4(boat.matrix);
  p.object.rotation.set(0, boat.rotation.y + turn, 0);
  p.trunk.position.set(0, lerp(0.24, standing(p.body) - 0.01, up), 0);
  p.trunk.rotation.set(-lean, 0, 0);
  p.ready();
  for (const s of [0, 1]) {
    const q = s ? 1 : -1;
    foot.set(q * lerp(0.13, 0.11, up), lerp(0.02, 0.088, up), lerp(-0.58, 0, up));
    p.leg(s, foot, pole.set(q * 0.12, lerp(1, 0, up), lerp(-0.4, -1, up)), { toe: -0.25 * (1 - up) });
  }
}

/** Legt die Ruder: `reach` 0 = Blätter vorn, 1 = durchgezogen, `lift` 1 = aus dem Wasser, `ship` 1 = längs ans Boot gelegt. */
export function setOars(oars, reach, lift, ship = 0) {
  const angle = lerp(lerp(0.72, -0.5, reach), 1.4, ship);
  [-1, 1].forEach((q, s) => {
    const m = oars[s];
    dir.set(q * Math.cos(angle), lerp(lerp(-0.26, 0.06, lift), 0.03, ship), -Math.sin(angle)).normalize();
    m.position.set(q * LOCK.x, LOCK.y, LOCK.z);
    m.quaternion.setFromUnitVectors(axis, dir);
  });
}

/** Wo die Hand `s` eines Ruderers, der andersherum im Boot sitzt, den Griff hält (Raum der Person). */
export function onOar(oars, s, out) {
  // Seine rechte Hand ist auf der linken Seite des Boots
  const m = oars[1 - s];
  out
    .copy(axis)
    .applyQuaternion(m.quaternion)
    .multiplyScalar(-INNER + 0.06)
    .add(m.position);
  return out.set(-out.x, out.y + 0.02, -(out.z - 0.02));
}

/** Ein Ruderschlag: `phase` 0..1, der Ruderer sitzt auf der mittleren Bank mit dem Rücken zum Bug. */
export function row(p, boat, oars, phase) {
  const pull = phase < DRIVE,
    // 0 = vorgebeugt, Blätter vorn, 1 = durchgezogen
    reach = pull ? smoothstep(0, DRIVE, phase) : 1 - smoothstep(DRIVE + 0.05, 0.98, phase);
  // Blatt im Wasser beim Durchziehen, beim Ausholen in der Luft
  setOars(oars, reach, pull ? 0 : Math.sin(((phase - DRIVE) / (1 - DRIVE)) * Math.PI));
  seat(p, boat, 0.02, Math.PI, lerp(0.42, -0.2, reach));
  for (const s of [0, 1]) p.arm(s, onOar(oars, s, hand), pole.set((s ? 1 : -1) * 0.5, -0.7, 0.4));
}
