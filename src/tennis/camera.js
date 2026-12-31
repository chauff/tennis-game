import * as THREE from 'three';
import { COURT } from '../world/court.js';

/** Punkte, die immer im Bild sein müssen: der ganze Platz, beide Grundlinien und die Figuren dahinter. */
const KEEP = [
  [4.2, 0, 11.95],
  [4.2, 0, -11.95],
  [4.85, 0, 13],
  [4.85, 2, 13],
  [0, 0, 13.9],
  [3, 2.2, -14],
].flatMap(([x, y, z]) => [new THREE.Vector3(x, y, z), new THREE.Vector3(-x, y, z)]);
/** Hochformat: Blickwinkel, und wie hoch der Platz reichen darf, ohne unter die Punktetafel zu geraten. */
const UPRIGHT = { pitch: 19, top: 0.4 };
/** Auf dem Handy sind die Figuren nur gut einen Zentimeter groß, darum stehen sie dort etwas größer im Bild. */
const FIGURES = { upright: 1.17, wide: 1.05 };
const v = new THREE.Vector3();

/**
 * Feste Kamera für Match und Minispiel. Sie steht mittig hinter der Grundlinie und bewegt sich nie.
 * Nur wenn sich das Fenster ändert, wird der Abstand neu berechnet, damit der ganze Platz hineinpasst.
 * Im Hochformat blickt sie steiler, damit der Platz die Höhe ausfüllt.
 * `pitch`: Blick nach unten in Grad, `top`: wie hoch der Platz im Bild höchstens reicht (0 = Mitte, 1 = oberer Rand).
 * `upright`: eigene Werte fürs Hochformat, wenn an einem Ort hinten etwas Hohes steht, das zu sehen sein soll.
 * Minispiele benutzen dieselbe Kamera wie das Match am selben Ort. Was hinten flach liegt, kommt auf eine Schräge (`src/assets/incline.js`).
 */
export class FixedCamera {
  constructor(camera, { pitch = 13, top = 0.3, upright } = {}) {
    this.camera = camera;
    this.pitch = (pitch * Math.PI) / 180;
    this.top = top;
    this.upright = { ...UPRIGHT, ...upright };
    this.aspect = 0;
    this.update();
  }

  update() {
    const c = this.camera;
    if (c.aspect === this.aspect) return;
    this.aspect = c.aspect;
    const upright = c.fov > 50,
      pitch = upright ? (this.upright.pitch * Math.PI) / 180 : this.pitch,
      top = upright ? Math.min(this.upright.top, c.userData.below ?? 1) : this.top;
    /** Größe der Figuren, siehe `Figure.resize`. */
    this.figures = upright ? FIGURES.upright : FIGURES.wide;
    c.rotation.set(-pitch, 0, 0);
    let best = null;
    // kleinster Abstand, bei dem alles hineinpasst; die Höhe wird jeweils passend gesucht
    for (let z = 17; z < 60 && !best; z += 0.25)
      for (let y = 3; y < 24; y += 0.25) {
        c.position.set(0, y, z);
        c.updateMatrixWorld();
        if (
          KEEP.every((p) => {
            v.copy(p);
            v.x *= COURT.k;
            v.project(c);
            return Math.abs(v.x) < 0.97 && v.y > -0.92 && v.y < top && v.z < 1;
          })
        ) {
          best = [y, z];
          break;
        }
      }
    c.position.set(0, ...(best ?? [9, 30]));
    c.updateMatrixWorld();
  }
}
