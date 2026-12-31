import * as THREE from 'three';
import { inkLine, toon } from '../../map/ink.js';
import { COLORS } from '../../map/paint.js';

/** Gemalte Dinge vom Frühstück, die eine Ameise tragen kann. Jedes liefert { object, shape } mit der Form für die Physik. */
const LOADS = {
  erdbeere: () => [
    [new THREE.SphereGeometry(0.4, 18, 14).scale(1, 1.12, 1), '#e8252f'],
    [new THREE.ConeGeometry(0.28, 0.16, 7), '#4fa33a', [0, 0.45, 0]],
    [new THREE.CylinderGeometry(0.03, 0.04, 0.2, 6), '#3c7d2c', [0, 0.58, 0]],
    { ball: 0.42 },
  ],
  zucker: () => [[new THREE.BoxGeometry(0.66, 0.6, 0.66), '#fff8ea'], { box: [0.33, 0.3, 0.33] }],
  macaron: () => [
    [new THREE.SphereGeometry(0.46, 40, 10, 0, 6.2832, 0, 1.45).scale(1, 0.62, 1), '#f58fb0', [0, 0.06, 0]],
    [new THREE.SphereGeometry(0.46, 40, 10, 0, 6.2832, 1.69, 1.45).scale(1, 0.62, 1), '#f58fb0', [0, -0.06, 0]],
    [new THREE.CylinderGeometry(0.41, 0.41, 0.14, 40), '#fff2dc'],
    { can: [0.33, 0.46] },
  ],
  heidelbeere: () => [
    [new THREE.SphereGeometry(0.38, 18, 14), '#4456b0'],
    [new THREE.ConeGeometry(0.13, 0.08, 5, 1, true).rotateX(Math.PI), '#26305e', [0, 0.38, 0]],
    { ball: 0.38 },
  ],
  croissant: () => [
    ...[-2, -1, 0, 1, 2].map((i) => [new THREE.SphereGeometry(0.3 - Math.abs(i) * 0.055, 12, 10), i % 2 ? '#c9772a' : '#e39a3f', [i * 0.21, 0.02 - Math.abs(i) * 0.02, Math.abs(i) ** 1.7 * 0.09 - 0.1]]), // prettier-ignore
    { box: [0.55, 0.26, 0.3] },
  ],
  kaese: () => [
    [new THREE.CylinderGeometry(0.62, 0.62, 0.44, 3, 1).scale(0.78, 1, 1), COLORS.yellow],
    [new THREE.SphereGeometry(0.09, 10, 8), '#c98a1e', [0.2, 0.05, 0.28]],
    [new THREE.SphereGeometry(0.07, 10, 8), '#c98a1e', [-0.1, 0.22, 0.05]],
    { box: [0.42, 0.22, 0.45] },
  ],
};
export const TREATS = Object.keys(LOADS);

const line = inkLine(0.035);
const inked = (geo, color, at = [0, 0, 0]) => {
  const m = new THREE.Mesh(geo, toon({ color }));
  m.position.set(...at);
  m.castShadow = true;
  m.add(new THREE.Mesh(geo, line));
  return m;
};

export function createTreat(kind) {
  const parts = LOADS[kind](),
    shape = parts.pop(),
    object = new THREE.Group();
  for (const p of parts) object.add(inked(...p));
  const [low] = [shape.ball ?? shape.box?.[1] ?? shape.can[0]];
  return { object, shape, low };
}

/**
 * Gemalte Ameise mit Knopfaugen, Blickrichtung -z, etwa 1,2 m lang. `carry`: hier hängt die Last. `pose({ walk, joy, load, time })`:
 * walk läuft mit dem Weg, load 0..1 = trägt etwas, shock 0..1 = erschrickt.
 */
export function createAnt(color = '#7a2f1c') {
  const object = new THREE.Group(),
    body = new THREE.Group(),
    dark = toon({ color: '#2a0f12' }),
    white = toon({ color: '#fffaf0' });
  object.add(body);
  body.add(
    inked(new THREE.SphereGeometry(0.27, 18, 14).scale(1, 0.9, 1.3), color, [0, 0.4, 0.46]),
    inked(new THREE.SphereGeometry(0.17, 16, 12).scale(1, 0.95, 1.25), color, [0, 0.36, 0.02]),
  );
  const head = new THREE.Group();
  head.position.set(0, 0.42, -0.24);
  head.add(inked(new THREE.SphereGeometry(0.22, 18, 14).scale(1.08, 0.95, 1), color, [0, 0.03, -0.1]));
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), white);
    eye.position.set(s * 0.13, 0.12, -0.24);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), dark);
    dot.position.set(s * 0.14, 0.13, -0.305);
    head.add(eye, dot);
  }
  const rod = (l, r = 0.022) => new THREE.CapsuleGeometry(r, l, 3, 7).translate(0, l / 2, 0),
    feelers = [-1, 1].map((s) => {
      const g = new THREE.Group();
      g.position.set(s * 0.09, 0.2, -0.17);
      const a = new THREE.Mesh(rod(0.26), dark),
        tip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), dark);
      tip.position.y = 0.3;
      g.add(a, tip);
      head.add(g);
      return { g, s };
    });
  body.add(head);
  const legs = [-1, 1].flatMap((s) =>
      [-0.12, 0.03, 0.18].map((z, i) => {
        const hip = new THREE.Group(),
          knee = new THREE.Group();
        hip.position.set(s * 0.12, 0.34, z);
        hip.add(new THREE.Mesh(rod(0.26, 0.028), dark), knee);
        knee.position.y = 0.27;
        knee.add(new THREE.Mesh(rod(0.4, 0.024), dark));
        object.add(hip);
        return { hip, knee, s, i };
      }),
    ),
    carry = new THREE.Group();
  object.add(carry);
  return {
    object,
    carry,
    pose({ walk = 0, load = 1, shock = 0, time = 0 }) {
      const bob = Math.abs(Math.sin(walk)) * 0.04;
      body.position.y = bob + shock * 0.5;
      body.rotation.x = -0.12 * load + shock * 0.3;
      head.rotation.set(0.1 * load - shock * 0.4, (1 - load) * 0.35 * Math.sin(time * 7), 0);
      carry.position.set(0, 0.62 + bob * 1.4, 0.06);
      carry.rotation.z = 0.07 * Math.sin(walk);
      for (const { g, s } of feelers) g.rotation.set(-0.7 + 0.25 * Math.sin(time * 6 + s) + shock, 0, -s * (0.45 + 0.2 * Math.sin(time * 5 + s * 2))); // prettier-ignore
      for (const { hip, knee, s, i } of legs) {
        const w = walk + (i % 2 ? 0 : Math.PI) + (s > 0 ? Math.PI : 0),
          up = Math.max(0, Math.cos(w));
        hip.rotation.set(0, 0, 0);
        hip.rotation.order = 'YZX';
        hip.rotation.y = s * ((1 - i) * 0.55 + 0.34 * Math.sin(w));
        hip.rotation.z = -s * (0.95 - 0.35 * up - shock * 0.6);
        knee.rotation.z = -s * (1.55 + 0.2 * up);
      }
    },
  };
}
