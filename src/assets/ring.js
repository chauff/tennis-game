import * as THREE from 'three';

/**
 * Ring für runde und gebogene Bauten: Winkel in Grad, 0 = hinten (-z), 90 = rechts (+x), 180 = vorn.
 * `d` ist der Abstand nach außen, innen negativ. `inward`: die Fassaden blicken zur Mitte statt nach außen.
 */
export class Ring {
  constructor(rx, rz, { inward = false } = {}) {
    Object.assign(this, { rx, rz, inward });
  }
  at(deg, d = 0) {
    const a = (deg * Math.PI) / 180;
    return [Math.sin(a) * (this.rx + d), -Math.cos(a) * (this.rz + d)];
  }
  /** Teilt den Bogen in Felder. Jedes liefert Lage, Breite und mittleren Winkel, `lay(y)` macht daraus `Batch.at`. */
  bays(from, to, d, width) {
    const n = Math.max(1, Math.round(((((to - from) * Math.PI) / 180) * ((this.rx + this.rz) / 2 + d)) / width));
    return Array.from({ length: n }, (_, i) => {
      const a = from + ((to - from) * i) / n,
        b = from + ((to - from) * (i + 1)) / n,
        p = this.at(this.inward ? a : b, d),
        q = this.at(this.inward ? b : a, d);
      return {
        i,
        deg: (a + b) / 2,
        w: Math.hypot(q[0] - p[0], q[1] - p[1]),
        lay: (y) =>
          new THREE.Matrix4().makeRotationY(Math.atan2(-(q[1] - p[1]), q[0] - p[0])).setPosition(p[0], y, p[1]),
      };
    });
  }
}

/** Zieht eine Form nach hinten zu einer Wand, vorn ist z = 0. `uv`: UVGenerator, ohne ihn zählen die Koordinaten in Metern. */
export const extrude = (s, depth, uv, curveSegments = 9) =>
  new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: false,
    curveSegments,
    ...(uv && { UVGenerator: uv }),
  }).translate(0, 0, -depth);

/** Öffnung als Pfad: { x Mitte, y Unterkante, w, h, square: gerader Sturz statt Rundbogen }. */
function opening({ x, y = 0.02, w, h, square }) {
  const p = new THREE.Path(),
    a = x - w / 2,
    b = x + w / 2;
  p.moveTo(a, y);
  if (square) {
    p.lineTo(a, y + h);
    p.lineTo(b, y + h);
  } else {
    p.lineTo(a, y + h - w / 2);
    p.absarc(x, y + h - w / 2, w / 2, Math.PI, 0, true);
  }
  p.lineTo(b, y);
  p.closePath();
  return p;
}

/** Wandfeld mit Bögen oder Fenstern. `holes`: eine Öffnung (in der Mitte) oder eine Liste. `top(x)`: Höhe der Oberkante, wenn sie ausgebrochen ist. */
export function panel(w, h, depth, holes, { top, uv } = {}) {
  const s = new THREE.Shape(),
    n = top ? 7 : 1;
  s.moveTo(-0.06, 0);
  s.lineTo(w + 0.06, 0);
  for (let i = n; i >= 0; i--) {
    const x = -0.06 + ((w + 0.12) * i) / n;
    s.lineTo(x, top ? top(x) : h);
    if (top && i) s.lineTo(x - w / n / 2, top(x));
  }
  for (const o of [holes ?? []].flat()) s.holes.push(opening({ x: w / 2, ...o }));
  return extrude(s, depth, uv);
}
