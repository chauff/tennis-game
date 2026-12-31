import { REST } from '../../assets/human/data.js';

/** Maße der beiden Körper, gelesen aus dem Skelett in Ruhehaltung. Ursprung ist der Drehpunkt des Rumpfs, 5 cm über den Hüftgelenken, Blickrichtung -z. */
const sub = (a, b) => a.map((v, i) => v - b[i]),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k),
  long = (a) => Math.hypot(...a),
  unit = (a) => a.map((v) => v / long(a));
export { add, cross, dot, long, sub, unit };

/** Dicke der Schuhsohle unter dem Fuß. */
const SOLE = 0.016;
/** Achsen [x, y, z] eines Glieds: y zeigt zum oberen Gelenk, -z zu `pole` (Knie oder Ellbogen). */
export const axes = (from, to, pole) => {
  const y = unit(sub(from, to)),
    z = unit(add(pole, y, -dot(pole, y)).map((v) => -v));
  return [cross(y, z), y, z];
};

function measure(sex) {
  const r = REST[sex];
  const sides = r.sides.map((j, i) => {
    const s = i ? -1 : 1,
      line = unit(sub(j.wrist, j.shoulder)),
      out = sub(j.elbow, j.shoulder),
      elbowPole = unit(add(out, line, -dot(out, line))),
      knuckles = [2, 3, 4, 5].reduce((a, f) => add(a, j[`finger${f}1`], 0.25), [0, 0, 0]),
      y = unit(sub(j.wrist, knuckles)),
      across = sub(j.finger51, j.finger21),
      z = unit(add(across, y, -dot(across, y))),
      x = cross(y, z);
    return {
      ...j,
      s,
      elbowPole,
      upperAxes: axes(j.shoulder, j.elbow, elbowPole),
      foreAxes: axes(j.elbow, j.wrist, elbowPole),
      thighAxes: axes(j.hip, j.knee, [0, 0, -1]),
      shankAxes: axes(j.knee, j.ankle, [0, 0, -1]),
      // Hand: y zum Handgelenk, -z zum Daumen, die Handfläche liegt bei -x * s
      handAxes: [x, y, z],
      palm: x.map((v) => -v * s),
      /** Vom Handgelenk zur Mitte des Griffs, gemessen in den Achsen der Hand. */
      grip: [-s * 0.03, -long(sub(knuckles, j.wrist)) * 0.93, 0],
    };
  });
  const [R] = sides,
    wrist = long(sub(R.wrist, R.elbow));
  return {
    sex,
    rest: { ...r, sides },
    hip: { x: Math.abs(R.hip[0]), y: r.stand + SOLE },
    shoulder: { x: Math.abs(R.shoulder[0]), y: R.shoulder[1], z: R.shoulder[2] },
    upper: long(sub(R.elbow, R.shoulder)),
    /** Ellbogen bis Handgelenk, `fore` reicht bis zur Mitte des Griffs. */
    wrist,
    fore: wrist + long(R.grip) - 0.006,
    thigh: long(sub(R.knee, R.hip)),
    shank: long(sub(R.ankle, R.knee)),
    /** Knöchel über dem Boden und Abstand des Ballens davor. */
    ankle: R.ankle[1] + 0.05 + r.stand + SOLE,
    toe: R.ankle[2] - R.ball[2] + 0.03,
    head: { y: r.eye[1] },
    /** Dicke der Oberschenkel, über die ein Rock fällt. */
    thick: sex === 'f' ? 0.096 : 0.11,
  };
}
export const HUMANS = { f: measure('f'), m: measure('m') };
/** Körper zu einem Aussehen: `build` 'f' oder 'm', ohne Angabe weiblich bei langen Haaren. */
export const humanOf = (look = {}) => HUMANS[look.build ?? (look.long ? 'f' : 'm')];
