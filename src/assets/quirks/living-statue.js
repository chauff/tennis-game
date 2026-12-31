import * as THREE from 'three';
import { damp, smoothstep } from '../../core/noise.js';
import { V, limbGeometry, span } from '../animal.js';
import { bend } from '../people.js';
import { Batch } from '../street/batch.js';

const UPPER = 0.5,
  FORE = 0.56;
/** Hand (relativ zur Schulter) und Richtung des Schlägers im Lauf eines Schlags: Ruhe, ausholen, treffen, ausschwingen, Ruhe. */
const STROKE = [
  [0, [-0.46, -0.56, 0.52], [-0.25, 1, 0.35]],
  [0.3, [-0.72, -0.2, -0.42], [-0.7, 0.75, -0.55]],
  [0.48, [-0.62, -0.34, 0.74], [-0.95, 0.1, 0.45]],
  [0.68, [0.3, 0.1, 0.72], [0.7, 0.75, 0.25]],
  [1, [-0.46, -0.56, 0.52], [-0.25, 1, 0.35]],
].map(([t, hand, dir]) => ({ t, hand: V(...hand), dir: V(...dir).normalize() }));

/** Moderner Schläger, Griff im Ursprung, Kopf bei +y. */
function giantRacket({ frame = '#1c56d8', strings = '#ffffff', grip = '#15171c' } = {}) {
  const b = new Batch();
  b.add('frame', new THREE.CylinderGeometry(0.034, 0.04, 0.34, 12), 0, 0.01, 0, grip);
  b.add('frame', new THREE.CylinderGeometry(0.03, 0.034, 0.12, 12), 0, 0.22, 0, frame);
  b.add('frame', new THREE.TorusGeometry(0.2, 0.027, 10, 40).scale(0.88, 1.18, 1), 0, 0.56, 0, frame);
  for (const s of [-1, 1]) b.add('frame', new THREE.CylinderGeometry(0.018, 0.022, 0.2, 8), s * 0.05, 0.3, 0, frame, { rz: -s * 0.42 }); // prettier-ignore
  for (let i = -3; i <= 3; i++) {
    const u = i / 3.6,
      w = Math.sqrt(1 - u * u);
    b.box('strings', 0.012, 0.46 * w, 0.014, u * 0.176, 0.56, 0, strings);
    b.box('strings', 0.35 * w, 0.012, 0.014, 0, 0.56 + u * 0.236, 0, strings);
  }
  return b.build({
    frame: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }),
    strings: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
  });
}

/**
 * Das Standbild spielt mit: Es hält einen viel zu großen, modernen Schläger, und sooft jemand auf dem Platz den Ball schlägt, schwingt es mit.
 * Der Ort liefert `place.statue`: { matrix, shoulder, color, material }, siehe `electorStatue`.
 */
export function createLivingStatue({ racket: racketLook }, { place }) {
  const { matrix, shoulder, color, material } = place.statue,
    object = new THREE.Group(),
    tint = (g) => {
      const c = new THREE.Color(color),
        n = g.attributes.position.count;
      g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); // prettier-ignore
      return g;
    },
    part = (g) => {
      const m = new THREE.Mesh(tint(g), material);
      m.castShadow = m.receiveShadow = true;
      object.add(m);
      return m;
    },
    upper = part(limbGeometry(0.115, 0.095, 2)),
    fore = part(limbGeometry(0.095, 0.058, 2)),
    fist = part(new THREE.SphereGeometry(0.078, 16, 12)),
    racket = giantRacket(racketLook),
    hand = V(),
    dir = V(),
    pole = V(-0.6, -0.8, -0.35),
    elbow = V(),
    UP = V(0, 1, 0);
  object.applyMatrix4(matrix);
  // So groß, dass man ihn auch auf dem Telefon sieht
  racket.scale.setScalar(2.3);
  object.add(racket);
  let t = 1,
    last = null,
    speed = 0;
  const pose = (k) => {
    let i = 0;
    while (i < STROKE.length - 2 && STROKE[i + 1].t < k) i++;
    const a = STROKE[i],
      b = STROKE[i + 1],
      u = smoothstep(a.t, b.t, k);
    hand.lerpVectors(a.hand, b.hand, u).add(shoulder);
    dir.lerpVectors(a.dir, b.dir, u).normalize();
    bend(shoulder, hand, UPPER, FORE, pole, elbow);
    span(upper, shoulder, elbow);
    span(fore, elbow, hand);
    fist.position.copy(hand);
    racket.position.copy(hand);
    racket.quaternion.setFromUnitVectors(UP, dir);
  };
  pose(0);
  return {
    object,
    swing: () => (t = 0),
    update(dt) {
      // Kehrt der Ball seine Richtung zwischen den Grundlinien um, hat ihn jemand geschlagen
      const z = place.focus?.z;
      if (z !== undefined && place.playing?.() && dt > 0) {
        const v = last === null ? 0 : (z - last) / dt;
        if (Math.abs(v) < 80) {
          if (Math.sign(v) !== Math.sign(speed) && Math.abs(v) > 5 && t >= 1) t = 0;
          speed = damp(speed, v, 25, dt);
        }
        last = z;
      } else last = null;
      if (t < 1) {
        t = Math.min(1, t + dt / 1.25);
        pose(t);
      }
    },
  };
}
