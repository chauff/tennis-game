import * as THREE from 'three';
import { BONES } from '../../assets/human/data.js';
import { clamp, lerp } from '../../core/noise.js';
import { collarTurn } from './shoulder.js';

/**
 * Skelett einer Figur. Die Lage jedes Knochens steht direkt in Figurkoordinaten, es gibt keine Kette von Objekten.
 * `pose` rechnet sie aus den Gelenken aus, die figure.js schon kennt: Verdrehungen verteilen sich über Ober- und Unterarm, Finger schließen sich um den Griff.
 */
const ID = Object.fromEntries(BONES.map((b, i) => [b, i])),
  Q = () => new THREE.Quaternion(),
  V = (a) => (a ? new THREE.Vector3(...a) : new THREE.Vector3()),
  ONE = V([1, 1, 1]),
  SIDES = ['R', 'L'],
  [qa, qb, qc, qd, qe, qf] = [Q(), Q(), Q(), Q(), Q(), Q()],
  [va, vb, vc, vd] = [V(), V(), V(), V()],
  m = new THREE.Matrix4(),
  m2 = new THREE.Matrix4();
/** Umkehrung der Ruhelage aus drei Achsen. */
const unturn = ([x, y, z]) =>
  Q()
    .setFromRotationMatrix(m.makeBasis(V(x), V(y), V(z)))
    .invert();

/** Beugung von Grund-, Mittel- und Endgelenk der Finger (Radiant): locker und um den Griff geschlossen. */
const LOOSE = [0.22, 0.38, 0.2],
  CLOSED = [0.95, 1.15, 0.75],
  /** Daumen: [Beugung zur Handfläche, Schwenk nach innen] je Gelenk. */
  THUMB = { loose: [0.1, 0.1, 0.1], closed: [0.55, 0.45, 0.5] };

/** Skelett, dessen Matrizen von außen kommen. */
class Skeleton extends THREE.Skeleton {
  update() {
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }
}

export class Rig {
  constructor(build) {
    this.build = build;
    this.skeleton = new Skeleton(BONES.map(() => new THREE.Bone()));
    this.sides = build.rest.sides.map((r) => ({
      r,
      upper: unturn(r.upperAxes),
      fore: unturn(r.foreAxes),
      thigh: unturn(r.thighAxes),
      shank: unturn(r.shankAxes),
      hand: unturn(r.handAxes),
      along: V(r.elbow).sub(V(r.shoulder)).normalize(),
      fingers: this.fingers(r),
      // Verdrehung von Oberarm und Unterarm, wächst stetig weiter statt umzuspringen
      twist: [0, 0],
      slack: [0, 0],
      collar: Q(),
    }));
    this.lag = {};
    /** Dauer des Bilds, von figure.js gesetzt. */
    this.dt = 0;
  }
  /** Drehachsen der Finger in Ruhelage: Beugen führt zur Handfläche hin. */
  fingers(r) {
    const palm = V(r.palm);
    return [1, 2, 3, 4, 5].map((f) =>
      [1, 2, 3].map((k) => {
        const at = V(r[`finger${f}${k}`]),
          dir = V(r[k < 3 ? `finger${f}${k + 1}` : `tip${f}`])
            .sub(at)
            .normalize(),
          // Der Daumen beugt sich quer über die Finger
          goal = f === 1 ? V(r.handAxes[2]).multiplyScalar(0.75).add(palm) : palm;
        return { at, axis: V().crossVectors(dir, goal).normalize() };
      }),
    );
  }
  /** Netz, das den Knochen folgt. */
  mesh(geometry, material) {
    const o = new THREE.SkinnedMesh(geometry, material);
    o.bindMode = THREE.DetachedBindMode;
    o.bind(this.skeleton, new THREE.Matrix4());
    o.boundingSphere = new THREE.Sphere(V([0, 1.1, 0]), 2);
    o.castShadow = o.receiveShadow = true;
    return o;
  }
  /** Setzt einen Knochen: gedreht gegenüber der Ruhehaltung, der Punkt `from` der Ruhehaltung liegt bei `to`. */
  set(name, turn, from, to) {
    m.compose(to, turn, ONE).multiply(m2.makeTranslation(-from[0], -from[1], -from[2]));
    m.toArray(this.skeleton.boneMatrices, ID[name] * 16);
  }
  /** Wo ein Punkt der Ruhehaltung liegt, wenn er dem Knochen `name` folgt. */
  follow(name, point, out = V()) {
    return out.set(...point).applyMatrix4(m2.fromArray(this.skeleton.boneMatrices, ID[name] * 16));
  }
  /** Winkel, um den `b` gegenüber `a` um `axis` verdreht ist. Schließt an den letzten Wert an; wird die Haut zu weit verdreht, wickelt sie sich in wenigen Bildern eine Runde zurück. */
  twist(a, b, axis, side, k) {
    qe.copy(a).invert().premultiply(b);
    let w = 2 * Math.atan2(qe.x * axis.x + qe.y * axis.y + qe.z * axis.z, qe.w);
    w -= Math.PI * 2 * Math.round((w - side.twist[k]) / (Math.PI * 2));
    if (Math.abs(w) > 4) {
      side.slack[k] += Math.sign(w) * Math.PI * 2;
      w -= Math.sign(w) * Math.PI * 2;
    }
    side.twist[k] = w;
    side.slack[k] *= Math.exp(-14 * this.dt);
    return w + side.slack[k];
  }

  /** Becken, Rücken und Kopf. `hips`, `chest`, `head`: Drehungen, `hipsAt`, `chestAt`: Lage. */
  spine({ hips, chest, head, hipsAt, chestAt }) {
    const O = [0, 0, 0],
      { rest } = this.build;
    this.set('hips', hips, [0, -0.05, 0], hipsAt);
    this.set('belly', qa.copy(hips).slerp(chest, 0.35), O, chestAt);
    this.set('waist', qa.copy(hips).slerp(chest, 0.7), O, chestAt);
    this.set('chest', chest, O, chestAt);
    this.set('neck', qa.copy(chest).slerp(head, 0.3), rest.neck, this.follow('chest', rest.neck, va));
    this.set('throat', qa.copy(chest).slerp(head, 0.65), rest.throat, this.follow('neck', rest.throat, va));
    this.set('head', head, rest.head, this.follow('throat', rest.head, va));
    this.chest = (this.chest ?? Q()).copy(chest);
  }
  /** Schultergelenk der Seite `i`. Hebt sich der Arm, geht das Schlüsselbein mit. `dir`: Richtung zur Hand in Figurkoordinaten. */
  shoulder(i, dir, out) {
    const s = this.sides[i],
      { r } = s;
    collarTurn(r.s, vb.copy(dir).applyQuaternion(qb.copy(this.chest).invert()), s.collar);
    s.collar.premultiply(this.chest);
    this.set(`clavicle${SIDES[i]}`, s.collar, r.collar, this.follow('chest', r.collar, va));
    return this.follow(`clavicle${SIDES[i]}`, r.shoulder, out);
  }
  /** Arm: `from`, `joint`, `wrist`: Gelenke, `up`, `low`, `hand`: Drehungen, `curl` 0..1: wie fest die Finger greifen. */
  arm(i, { from, joint, wrist, up, low, hand, curl }) {
    const s = this.sides[i],
      { r } = s,
      k = SIDES[i],
      dir = vc.subVectors(joint, from).normalize();
    // Oberarm: erst nur schwenken, die Verdrehung verteilt sich bis zum Ellbogen
    qb.copy(s.collar).invert();
    qa.setFromUnitVectors(s.along, vb.copy(dir).applyQuaternion(qb));
    this.set(`shoulder${k}`, qb.identity().slerp(qa, 0.5).premultiply(s.collar), r.shoulder, from);
    qa.premultiply(s.collar);
    qc.copy(up).multiply(s.upper);
    const w = this.twist(qa, qc, dir, s, 0);
    this.set(`upper${k}`, qb.setFromAxisAngle(dir, w * 0.4).multiply(qa), r.shoulder, from);
    this.set(`upperLow${k}`, qb.setFromAxisAngle(dir, w * 0.9).multiply(qa), r.shoulder, from);
    // Unterarm dreht sich mit der Hand mit
    qd.copy(low).multiply(s.fore);
    this.set(`fore${k}`, qd, r.elbow, joint);
    qf.copy(hand).multiply(s.hand);
    vb.subVectors(wrist, joint).normalize();
    const h = this.twist(qd, qf, vb, s, 1);
    this.set(`foreLow${k}`, qb.setFromAxisAngle(vb, h * 0.6).multiply(qd), r.elbow, joint);
    this.set(`hand${k}`, qf, r.wrist, wrist);
    s.fingers.forEach((bones, f) => {
      let last = `hand${k}`;
      qa.copy(qf);
      bones.forEach(({ at, axis }, n) => {
        const bend = f ? lerp(LOOSE[n], CLOSED[n], curl) : lerp(THUMB.loose[n], THUMB.closed[n], curl),
          name = `finger${f + 1}${n + 1}${k}`;
        qa.multiply(qb.setFromAxisAngle(axis, bend));
        this.set(name, qa, at.toArray(), this.follow(last, at.toArray(), va));
        last = name;
      });
    });
  }
  /** Bein: `from`, `joint`, `at`: Hüfte, Knie, Knöchel, `foot`: Drehung des Fußes, `flat`: Drehung der Zehen, die am Boden bleiben. */
  leg(i, { from, joint, at, up, low, foot, flat }) {
    const s = this.sides[i],
      { r } = s,
      k = SIDES[i];
    qa.copy(up).multiply(s.thigh);
    this.set(`thigh${k}`, qa, r.hip, from);
    this.set(`thighLow${k}`, qa, r.hip, from);
    this.set(`shank${k}`, qa.copy(low).multiply(s.shank), r.knee, joint);
    this.set(`foot${k}`, foot, r.ankle, at);
    this.set(`toes${k}`, flat, r.ball, this.follow(`foot${k}`, r.ball, va));
  }

  /** Feder für alles, was nachschwingt. Liefert den Versatz gegenüber dem Punkt `at`, dem sie folgt. */
  spring(name, at, dt, { stiff, damping, limit }) {
    const s = (this.lag[name] ??= { off: V(), speed: V(), last: V(), set: false }),
      step = Math.min(dt, 0.033);
    if (!s.set || dt <= 0 || s.last.distanceToSquared(at) > 0.2) {
      s.set = true;
      s.off.set(0, 0, 0);
      s.speed.set(0, 0, 0);
    } else {
      s.off.sub(vd.subVectors(at, s.last));
      s.speed.addScaledVector(s.off, -stiff * step).multiplyScalar(Math.exp(-damping * step));
      s.off.addScaledVector(s.speed, step).clampLength(0, limit);
    }
    s.last.copy(at);
    return s.off;
  }
  /** Saum und Haare schwingen nach. `head`: Drehung des Kopfs. */
  swing({ hips, hipsAt, head }, dt) {
    const saum = this.spring('hem', hipsAt, dt, { stiff: 190, damping: 9, limit: 0.03 });
    this.set('hem', hips, [0, -0.05, 0], vb.copy(hipsAt).add(saum));
    const { eye } = this.build.rest,
      root = [0, eye[1] + 0.02, 0.1],
      end = [0, eye[1] - 0.2, 0.13],
      top = this.follow('head', root, va),
      tip = this.follow('head', end, vb);
    // Das Ende hängt halb am Kopf, halb zieht es die Schwerkraft nach unten
    tip.lerp(
      vc
        .copy(top)
        .add({ x: 0, y: -0.24, z: 0 })
        .addScaledVector(vd.set(0, 0, 0.05).applyQuaternion(head), 1),
      0.5,
    );
    tip.add(this.spring('tail', tip, dt, { stiff: 85, damping: 4.5, limit: 0.16 }));
    qa.copy(head).invert();
    qb.setFromUnitVectors(
      vc.set(end[0] - root[0], end[1] - root[1], end[2] - root[2]).normalize(),
      tip.sub(top).normalize().applyQuaternion(qa),
    );
    this.set('tail', qb.premultiply(head), root, this.follow('head', root, va));
  }
}
