import * as THREE from 'three';
import { clamp, lerp } from '../core/noise.js';
import { HUMANS } from './human/build.js';
import { shoulderAt } from './human/shoulder.js';

/**
 * Bewegungsablauf der Schläge als Schlüsselhaltungen, dazwischen wird weich überblendet. Alle Figuren sind Rechtshänder und blicken nach -z.
 * Eine Haltung besteht aus:
 *  hip, chest  Drehung von Hüfte und Schultern in Radiant (negativ = rechte Schulter nach hinten)
 *  lean, roll  Vorbeuge und Seitneigung (positiv = rechte Schulter hoch)
 *  crouch, rise  Kniebeuge und Absprung in Metern, shift: [x, z] Gewichtsverlagerung der Hüfte, look: Blick nach oben
 *  hand   Schlaghand, gemessen von der rechten Schulter bei einer Armlänge von `ARM` (jede Figur rechnet auf ihre eigene um), elbow: wohin der Ellbogen zeigt
 *  racket Richtung vom Griff zum Schlägerkopf, face: wohin die Saiten zeigen
 *  free   linke Hand, gemessen von der linken Schulter, freeElbow: Ellbogen dazu
 *  grip   [wie fest die linke Hand am Schläger liegt (0..1), wie weit vom Griffende (Meter)]
 *  right, left  Füße: [x, z, Drehung, Höhe, Fersenhub]
 */
const PARTS = {
  hip: 1,
  chest: 1,
  lean: 1,
  roll: 1,
  crouch: 1,
  rise: 1,
  look: 1,
  shift: 2,
  hand: 3,
  elbow: 3,
  racket: 3,
  face: 3,
  free: 3,
  freeElbow: 3,
  grip: 2,
  right: 5,
  left: 5,
};
const AT = {};
let size = 0;
for (const k in PARTS) {
  AT[k] = size;
  size += PARTS[k];
}
export const POSE_SIZE = size;
/** Trägt benannte Werte in eine Haltung ein. Was fehlt, bleibt wie in `base`. */
export function pose(values, base = new Float32Array(size)) {
  const p = Float32Array.from(base);
  for (const k in values) {
    const v = values[k];
    if (PARTS[k] === 1) p[AT[k]] = v;
    else for (let i = 0; i < v.length; i++) p[AT[k] + i] = v[i];
  }
  return p;
}
export const num = (p, k, i = 0) => p[AT[k] + i];
export const vec = (p, k, out = new THREE.Vector3()) => out.fromArray(p, AT[k]);
export const mix = (a, b, t, out = a) => {
  for (let i = 0; i < size; i++) out[i] = lerp(a[i], b[i], t);
  return out;
};

/** Von der Griffmitte bis zur Mitte der Saiten. */
export const RACKET = 0.44;
/** Armlänge, für die die Handpositionen der Haltungen gelten. Gestreckt wird der Arm höchstens bis `REACH`. */
const ARM = 0.56,
  REACH = 0.545,
  euler = new THREE.Euler(),
  spine = new THREE.Quaternion();
/** Umrechnung der Handpositionen auf die Armlänge eines Körperbaus. */
export const armScale = (body) => (body.upper + body.fore) / ARM;

/** Höhe der Hüfte über dem Boden. Weiter hoch, als die Beine bis zu den Füßen am Boden reichen, geht es nicht. */
export const hipHeight = (p, body = HUMANS.m) => {
  let y = body.hip.y - num(p, 'crouch') + num(p, 'rise');
  const cos = Math.cos(num(p, 'hip')),
    sin = Math.sin(num(p, 'hip')),
    leg = body.thigh + body.shank - 0.006;
  for (const [side, name] of [
    [1, 'right'],
    [-1, 'left'],
  ]) {
    const heel = num(p, name, 4),
      turn = num(p, name, 2),
      back = body.toe * (Math.cos(heel) - 1) - body.ankle * Math.sin(heel),
      dx = num(p, name, 0) + back * Math.sin(turn) - num(p, 'shift', 0) - side * body.hip.x * cos,
      dz = num(p, name, 1) + back * Math.cos(turn) - num(p, 'shift', 1) + side * body.hip.x * sin,
      // im Sprung (Fuß in der Luft) hängen die Beine einfach mit
      ankle = 5 * num(p, name, 3) + body.ankle * Math.cos(heel) + body.toe * Math.sin(heel);
    y = Math.min(y, ankle + Math.sqrt(Math.max(0.09, leg * leg - dx * dx - dz * dz)));
  }
  return y;
};
export const spineTurn = (p, out = spine) =>
  out.setFromEuler(euler.set(-num(p, 'lean'), num(p, 'chest'), num(p, 'roll'), 'YXZ'));
/** Schulter in Figurkoordinaten, `side` 1 = rechts. Sie kommt der Hand entgegen. */
export const shoulder = (p, side, body = HUMANS.m, out = new THREE.Vector3()) => {
  const turn = spineTurn(p),
    dir = vec(p, side > 0 ? 'hand' : 'free').applyQuaternion(turn.clone().invert());
  return shoulderAt(body, side > 0 ? 0 : 1, dir, out)
    .applyQuaternion(turn)
    .add({ x: num(p, 'shift', 0), y: hipHeight(p, body) + 0.05, z: num(p, 'shift', 1) });
};

// ---- Grundhaltungen ----

/** Bereitschaft: Füße gut schulterbreit, Knie leicht gebeugt, Oberkörper etwas vorgeneigt, Schläger vor dem Körper, linke Hand am Schlägerhals. */
export const READY = pose({
  lean: 0.27,
  crouch: 0.075,
  hand: [-0.06, -0.29, -0.3],
  elbow: [0.75, -0.75, 0.25],
  racket: [-0.3, 0.52, -0.8],
  face: [-0.9, -0.1, 0.25],
  free: [0.05, -0.28, -0.35],
  freeElbow: [-0.75, -0.75, 0.25],
  grip: [1, 0.17],
  right: [0.185, 0.03, -0.17, 0, 0.12],
  left: [-0.185, 0, 0.17, 0, 0.12],
});
/** Wer auf den Ball wartet, steht nie still: Das Gewicht wechselt von einem Fuß auf den anderen, die freie Ferse hebt sich. */
export const READY_SWAY = [1, -1].map((s) =>
  pose(
    {
      shift: [0.055 * s, 0],
      roll: -0.035 * s,
      hip: 0.07 * s,
      chest: 0.1 * s,
      crouch: 0.1,
      hand: [-0.06 + 0.025 * s, -0.27, -0.31],
      racket: [-0.3 + 0.12 * s, 0.56, -0.78],
      right: [0.185, 0.03, -0.17, 0, s > 0 ? 0.04 : 0.5],
      left: [-0.185, 0, 0.17, 0, s > 0 ? 0.5 : 0.04],
    },
    READY,
  ),
);

/** Aufschläger vor dem Ballwurf: seitlich zum Netz, Ball und Schläger vor dem Körper. */
export const SERVE_READY = pose({
  hip: -1.0,
  chest: -1.15,
  lean: 0.1,
  crouch: 0.03,
  shift: [0.02, -0.03],
  hand: [0.1, -0.4, -0.06],
  elbow: [0.5, -0.6, 0.7],
  racket: [0.24, 0.3, -0.92],
  face: [-0.95, 0, 0.2],
  // Der Ball liegt vorn auf der offenen Hand, frei neben dem Körper
  free: [0.4, -0.2, -0.2],
  freeElbow: [-0.1, -0.95, 0.2],
  grip: [0, 0.2],
  right: [0.1, 0.26, -1.45, 0, 0],
  left: [-0.04, -0.24, -0.75, 0, 0],
});

// ---- Aufschlag und Überkopfball ----

/** Zeiten ab dem Beginn des Aufschlags: Loslassen des Balls und Ende des Ausholens (Sekunden). */
export const TOSS = { release: 0.6, loaded: 0.98 };
const down = pose(
    {
      chest: -1.2,
      hip: -1.05,
      lean: 0.14,
      crouch: 0.05,
      hand: [0.13, -0.53, 0.02],
      elbow: [0.6, -0.2, 0.7],
      racket: [0.1, -0.86, -0.1],
      free: [0.2, -0.47, -0.12],
    },
    SERVE_READY,
  ),
  lift = pose(
    {
      chest: -1.3,
      hip: -1.0,
      lean: 0,
      roll: -0.12,
      look: 0.45,
      crouch: 0.09,
      shift: [0.01, -0.07],
      hand: [0.16, -0.24, 0.45],
      elbow: [0.5, -0.5, 0.6],
      racket: [0.3, -0.12, 0.95],
      face: [0.2, 0.95, 0],
      free: [0.12, 0.47, -0.24],
      freeElbow: [-0.6, -0.2, 0.7],
    },
    down,
  ),
  /** Pokalhaltung: linker Arm zeigt zum Ball, rechter Ellbogen hinten auf Schulterhöhe, Knie gebeugt. */
  trophy = pose(
    {
      chest: -1.42,
      hip: -0.95,
      lean: -0.08,
      roll: -0.32,
      look: 0.75,
      crouch: 0.2,
      shift: [0.03, -0.12],
      hand: [0.14, 0.2, 0.27],
      elbow: [0.15, -0.55, 0.85],
      racket: [-0.02, 0.86, -0.42],
      face: [-0.95, 0, -0.2],
      free: [0.1, 0.52, -0.12],
      right: [0.02, 0.14, -1.3, 0, 0.5],
      left: [-0.04, -0.24, -0.75, 0, 0.15],
    },
    lift,
  ),
  /** Der Schlägerkopf kippt hinter dem Kopf nach hinten weg. */
  tip = pose(
    {
      chest: -1.2,
      hip: -0.62,
      lean: -0.06,
      roll: -0.12,
      crouch: 0.13,
      shift: [0.01, -0.14],
      hand: [0.2, 0.22, 0.25],
      elbow: [0.5, -0.3, 0.75],
      racket: [-0.62, 0.3, 0.72],
      face: [0.55, 0.75, 0.2],
      free: [0.06, 0.42, -0.28],
    },
    trophy,
  ),
  /** Der Schläger fällt hinter den Rücken, während Beine und Hüfte schon nach oben drehen. */
  drop = pose(
    {
      chest: -0.72,
      hip: -0.3,
      lean: 0,
      roll: 0.12,
      look: 0.7,
      crouch: 0.03,
      rise: 0.04,
      shift: [-0.02, -0.16],
      hand: [0.2, 0.14, 0.2],
      elbow: [0.85, 0.25, 0.1],
      racket: [-0.12, -0.94, 0.32],
      face: [0.95, 0, 0.2],
      free: [0, 0.2, -0.4],
      right: [0.05, 0.16, -0.9, 0.05, 0.9],
      left: [-0.05, -0.22, -0.55, 0.04, 0.9],
    },
    tip,
  ),
  /** Ellbogen voran nach oben, der Schläger folgt mit der Kante. */
  throwUp = pose(
    {
      chest: -0.3,
      hip: -0.1,
      lean: 0.1,
      roll: 0.38,
      look: 0.6,
      crouch: 0,
      rise: 0.13,
      hand: [0.2, 0.36, 0.06],
      elbow: [0.6, 0.2, -0.75],
      racket: [0.72, 0.08, 0.68],
      face: [0.6, 0.3, -0.6],
      free: [0.02, -0.12, -0.36],
      right: [0.08, 0.2, -0.7, 0.13, 1],
      left: [-0.05, -0.24, -0.4, 0.11, 1],
    },
    drop,
  ),
  top = pose(
    {
      chest: 0.12,
      hip: 0.1,
      lean: 0.22,
      roll: 0.5,
      look: 0.5,
      rise: 0.2,
      shift: [-0.03, -0.2],
      elbow: [0.5, -0.2, -0.8],
      racket: [0.03, 0.98, -0.14],
      face: [0.05, -0.12, -1],
      free: [0.1, -0.26, -0.18],
      right: [0.1, 0.24, -0.5, 0.2, 1],
      left: [-0.06, -0.26, -0.3, 0.17, 1],
    },
    throwUp,
  ),
  pronate = pose(
    {
      chest: 0.42,
      hip: 0.25,
      lean: 0.34,
      roll: 0.36,
      look: 0.25,
      rise: 0.17,
      hand: [0.1, 0.32, -0.42],
      elbow: [0.8, 0.1, -0.1],
      racket: [0.12, 0.3, -0.95],
      face: [0.8, -0.55, -0.1],
      free: [0.12, -0.3, -0.1],
      right: [0.12, 0.34, -0.4, 0.2, 1.1],
      left: [-0.06, -0.32, -0.2, 0.1, 0.7],
    },
    top,
  ),
  across = pose(
    {
      chest: 0.85,
      hip: 0.45,
      lean: 0.52,
      roll: 0.05,
      look: 0,
      rise: 0.03,
      crouch: 0.05,
      shift: [-0.04, -0.27],
      hand: [-0.2, -0.24, -0.43],
      elbow: [0.6, 0.1, -0.5],
      racket: [-0.3, -0.75, -0.6],
      face: [0.3, 0.5, -0.8],
      free: [0.16, -0.26, 0.02],
      right: [0.12, 0.42, -0.3, 0.3, 1.2],
      left: [-0.06, -0.44, -0.1, 0, 0.1],
    },
    pronate,
  ),
  /** Der Schläger schwingt am linken Bein vorbei, das rechte Bein pendelt nach hinten. */
  past = pose(
    {
      chest: 1.05,
      hip: 0.55,
      lean: 0.48,
      roll: 0,
      rise: 0,
      crouch: 0.12,
      hand: [-0.42, -0.33, -0.08],
      elbow: [0.5, 0.2, -0.8],
      racket: [-0.5, -0.5, 0.7],
      face: [0.8, 0, 0.5],
      free: [0.14, -0.3, 0.06],
      right: [0.12, 0.4, -0.3, 0.22, 1.1],
      left: [-0.06, -0.44, -0.1, 0, 0],
    },
    across,
  );

const OVERHEAD = {
  swing: 0.28,
  prep: [[1, trophy]],
  swinging: [
    [0.27, tip],
    [0.56, drop],
    [0.82, throwUp],
  ],
  hit: top,
  after: [
    [0.06, pronate],
    [0.17, across],
    [0.33, past],
  ],
  hold: 0.4,
};

// ---- Grundschläge ----

const FOREHAND_FEET = { right: [0.3, 0.2, -1.05, 0, 0.05], left: [-0.16, -0.24, -0.45, 0, 0.1] },
  turn = pose(
    {
      hip: -0.55,
      chest: -1.1,
      lean: 0.16,
      crouch: 0.12,
      hand: [0.24, -0.12, -0.02],
      elbow: [0.7, -0.5, 0.6],
      racket: [-0.05, 0.95, -0.2],
      face: [-0.3, -0.1, -0.9],
      free: [0.36, -0.05, -0.3],
      freeElbow: [-0.2, -0.95, -0.2],
      grip: [0.9, 0.2],
      ...FOREHAND_FEET,
    },
    READY,
  ),
  /** Schulter zeigt zum Netz, Schläger hoch hinten, linker Arm quer vor dem Körper. */
  back = pose(
    {
      hip: -0.8,
      chest: -1.5,
      lean: 0.12,
      crouch: 0.16,
      hand: [0.24, -0.02, 0.4],
      elbow: [0.65, -0.45, 0.5],
      racket: [0.28, 0.84, 0.36],
      face: [0.6, -0.2, -0.7],
      free: [0.44, -0.06, -0.24],
      grip: [0, 0.2],
    },
    turn,
  ),
  low = pose(
    {
      hip: -0.3,
      chest: -1.05,
      lean: 0.14,
      crouch: 0.15,
      hand: [0.24, -0.37, 0.28],
      elbow: [0.6, -0.4, 0.6],
      racket: [0.3, -0.42, 0.86],
      face: [0.7, -0.6, -0.45],
      free: [0.24, -0.1, -0.4],
      right: [0.3, 0.2, -0.8, 0, 0.35],
    },
    back,
  ),
  lag = pose(
    {
      hip: 0.05,
      chest: -0.5,
      crouch: 0.1,
      hand: [0.36, -0.38, 0.05],
      elbow: [0.6, -0.7, 0.3],
      racket: [0.72, -0.4, 0.55],
      face: [0.55, -0.35, -0.8],
      free: [0.02, -0.14, -0.36],
      right: [0.3, 0.17, -0.55, 0, 0.6],
    },
    low,
  ),
  meet = pose(
    {
      hip: 0.3,
      chest: 0,
      lean: 0.14,
      crouch: 0.07,
      elbow: [0.35, -0.9, 0.15],
      racket: [0.98, -0.12, -0.1],
      face: [0.02, -0.06, -1],
      free: [-0.06, -0.18, -0.26],
      right: [0.28, 0.13, -0.35, 0, 0.8],
    },
    lag,
  ),
  extend = pose(
    {
      hip: 0.45,
      chest: 0.42,
      lean: 0.12,
      crouch: 0.05,
      elbow: [0.6, -0.75, -0.2],
      racket: [0.55, 0.42, -0.72],
      face: [-0.75, -0.3, -0.7],
      free: [-0.04, -0.16, -0.24],
    },
    meet,
  ),
  wrap = pose(
    {
      hip: 0.6,
      chest: 0.95,
      crouch: 0.05,
      hand: [-0.27, 0.05, -0.36],
      elbow: [0.75, -0.3, -0.7],
      racket: [-0.6, 0.78, 0.0],
      face: [-0.75, -0.55, 0.2],
      free: [0.1, -0.2, -0.16],
      right: [0.26, 0.1, -0.15, 0, 0.95],
    },
    extend,
  ),
  /** Ausschwung: Hand an der linken Schulter, Ellbogen zeigt zum Netz, Schläger hinter dem Nacken. */
  over = pose(
    {
      hip: 0.65,
      chest: 1.2,
      hand: [-0.3, 0.1, -0.05],
      elbow: [0.45, 0.05, -0.95],
      racket: [-0.3, -0.12, 0.94],
      face: [-0.85, 0.4, -0.2],
      free: [0.08, -0.22, -0.12],
    },
    wrap,
  );

const BACKHAND_FEET = { left: [-0.26, 0.2, 1.0, 0, 0.05], right: [0.02, -0.28, 0.6, 0, 0.1] },
  turn2 = pose(
    {
      hip: 0.6,
      chest: 1.15,
      lean: 0.16,
      crouch: 0.12,
      hand: [-0.36, -0.16, 0.08],
      elbow: [0.1, -0.95, -0.4],
      racket: [-0.12, 0.88, 0.32],
      face: [0.4, 0, -0.9],
      free: [-0.2, -0.2, -0.2],
      freeElbow: [-0.75, -0.5, 0.45],
      grip: [1, 0.11],
      ...BACKHAND_FEET,
    },
    READY,
  ),
  /** Beidhändige Rückhand: rechte Schulter zeigt zum Netz, beide Arme fast gestreckt nach hinten. */
  back2 = pose(
    {
      hip: 0.85,
      chest: 1.6,
      lean: 0.14,
      crouch: 0.16,
      hand: [-0.34, -0.22, 0.36],
      racket: [-0.2, 0.5, 0.84],
      face: [-0.7, 0.1, -0.6],
      grip: [1, 0.1],
    },
    turn2,
  ),
  low2 = pose(
    {
      hip: 0.5,
      chest: 1.3,
      lean: 0.17,
      crouch: 0.15,
      hand: [-0.36, -0.37, 0.18],
      racket: [-0.35, -0.42, 0.84],
      face: [-0.7, -0.5, -0.5],
      left: [-0.26, 0.2, 0.8, 0, 0.35],
    },
    back2,
  ),
  lag2 = pose(
    {
      hip: 0.2,
      chest: 0.98,
      lean: 0.2,
      crouch: 0.1,
      hand: [-0.4, -0.36, -0.06],
      elbow: [0.4, -0.9, -0.1],
      racket: [-0.8, -0.36, 0.46],
      face: [-0.5, -0.3, -0.8],
      left: [-0.26, 0.17, 0.55, 0, 0.6],
    },
    low2,
  ),
  meet2 = pose(
    {
      hip: 0.02,
      chest: 0.62,
      lean: 0.2,
      crouch: 0.08,
      racket: [-0.98, -0.12, -0.12],
      face: [0, -0.06, -1],
      left: [-0.24, 0.13, 0.35, 0, 0.8],
    },
    lag2,
  ),
  extend2 = pose(
    {
      hip: -0.12,
      chest: 0.22,
      lean: 0.16,
      crouch: 0.05,
      elbow: [0.7, -0.7, -0.1],
      racket: [-0.45, 0.45, -0.77],
      face: [0.8, -0.2, -0.6],
      freeElbow: [-0.85, -0.4, 0.1],
    },
    meet2,
  ),
  wrap2 = pose(
    {
      hip: -0.35,
      chest: -0.35,
      lean: 0.12,
      hand: [-0.04, 0.1, -0.4],
      elbow: [0.9, -0.2, -0.4],
      racket: [0.55, 0.83, -0.05],
      face: [0.8, -0.5, 0.2],
      freeElbow: [-0.6, -0.2, -0.75],
      left: [-0.22, 0.1, 0.1, 0, 0.95],
    },
    extend2,
  ),
  over2 = pose(
    {
      hip: -0.45,
      chest: -0.7,
      hand: [0.1, 0.16, -0.22],
      elbow: [0.7, 0.1, -0.75],
      racket: [0.36, -0.05, 0.92],
      face: [0.85, 0.4, -0.3],
      freeElbow: [-0.2, -0.05, -0.95],
    },
    wrap2,
  );

// ---- Stoppball und Volley: kurz ausholen, Schlägerkopf oben, offene Schlagfläche ----

const high = pose(
    {
      hip: -0.6,
      chest: -1.05,
      crouch: 0.14,
      hand: [0.28, 0.0, 0.14],
      elbow: [0.6, -0.75, 0.3],
      racket: [0.3, 0.85, 0.32],
      face: [0.2, 0.3, -0.9],
      free: [0.36, -0.06, -0.32],
      grip: [0, 0.2],
    },
    turn,
  ),
  carve = pose(
    {
      hip: -0.1,
      chest: -0.35,
      elbow: [0.4, -0.9, 0.2],
      racket: [0.9, 0.36, -0.14],
      face: [0.1, 0.4, -0.9],
      free: [0.1, -0.16, -0.34],
      left: [0.0, -0.42, -0.4, 0, 0],
      crouch: 0.16,
      lean: 0.24,
    },
    high,
  ),
  through = pose(
    {
      hip: 0.05,
      chest: -0.05,
      hand: [0.04, -0.3, -0.42],
      racket: [0.62, 0.36, -0.68],
      face: [-0.45, 0.6, -0.66],
      free: [0.0, -0.2, -0.3],
    },
    carve,
  ),
  high2 = pose(
    {
      hip: 0.7,
      chest: 1.25,
      crouch: 0.14,
      hand: [-0.33, 0.0, 0.18],
      elbow: [0.0, -0.9, -0.5],
      racket: [-0.1, 0.86, 0.45],
      face: [-0.2, 0.35, -0.9],
      free: [-0.16, -0.05, -0.05],
      grip: [1, 0.2],
    },
    turn2,
  ),
  /** Einhändig: der linke Arm geht als Gegengewicht nach hinten. */
  carve2 = pose(
    {
      hip: 0.45,
      chest: 0.8,
      elbow: [0.3, -0.8, -0.4],
      racket: [-0.9, 0.34, -0.14],
      face: [-0.1, 0.4, -0.9],
      free: [-0.24, -0.26, 0.26],
      freeElbow: [-0.6, -0.5, 0.3],
      grip: [0, 0.2],
      right: [-0.06, -0.46, 0.45, 0, 0],
      crouch: 0.16,
      lean: 0.24,
    },
    high2,
  ),
  through2 = pose(
    {
      chest: 0.62,
      hand: [-0.12, -0.24, -0.46],
      racket: [-0.6, 0.4, -0.68],
      face: [0.45, 0.6, -0.66],
      free: [-0.22, -0.24, 0.36],
    },
    carve2,
  );

// ---- Slice: von hoch hinten nach vorn unten durch den Ball, danach zeigt der Schläger dem Ball hinterher ----

const follow = pose(
    {
      hip: 0.2,
      chest: 0.35,
      hand: [-0.12, -0.12, -0.5],
      elbow: [0.6, -0.75, -0.1],
      racket: [0.1, 0.55, -0.83],
      face: [-0.3, 0.75, -0.6],
      free: [0.02, -0.24, -0.16],
    },
    through,
  ),
  /** Einhändig: Der Schlagarm schwingt lang nach vorn aus, der linke bleibt hinten und hält die Schultern seitlich. */
  follow2 = pose(
    {
      hip: 0.3,
      chest: 0.38,
      hand: [0.1, -0.08, -0.5],
      elbow: [0.6, -0.75, -0.1],
      racket: [-0.12, 0.58, -0.8],
      face: [0.3, 0.75, -0.6],
      free: [-0.24, -0.2, 0.42],
    },
    through2,
  );

const after = (a, b, c) => [
  [0.055, a],
  [0.16, b],
  [0.3, c],
];
const STROKES = {
  drive: [
    {
      swing: 0.2,
      prep: [
        [0.5, turn],
        [1, back],
      ],
      swinging: [
        [0.5, low],
        [0.78, lag],
      ],
      hit: meet,
      after: after(extend, wrap, over),
      hold: 0.4,
    },
    {
      swing: 0.2,
      prep: [
        [0.5, turn2],
        [1, back2],
      ],
      swinging: [
        [0.5, low2],
        [0.78, lag2],
      ],
      hit: meet2,
      after: after(extend2, wrap2, over2),
      hold: 0.4,
    },
  ],
  slice: [
    { swing: 0.2, prep: [[1, high]], swinging: [], hit: carve, after: [[0.1, through], [0.28, follow]], hold: 0.34 }, // prettier-ignore
    { swing: 0.2, prep: [[1, high2]], swinging: [], hit: carve2, after: [[0.1, through2], [0.28, follow2]], hold: 0.34 }, // prettier-ignore
  ],
  touch: [
    { swing: 0.15, prep: [[1, high]], swinging: [], hit: carve, after: [[0.16, through]], hold: 0.26 },
    { swing: 0.15, prep: [[1, high2]], swinging: [], hit: carve2, after: [[0.16, through2]], hold: 0.26 },
  ],
};

/** Seitlicher Abstand und Abstand nach vorn, in dem man den Ball am besten trifft (Meter). */
export const SPOT = {
  forehand: { x: 0.86, z: 0.38 },
  backhand: { x: 0.64, z: 0.38 },
  overhead: { x: 0.14, z: 0.42 },
  overheadFrom: 1.95,
};

/**
 * Treffpunkt: verschiebt Körper, Hand und Schläger so, dass die Saitenmitte genau am Ball ist. `ball` relativ zur Figur.
 * Ist der Ball zu weit weg, streckt sich die Figur zu ihm hin.
 */
function reachBall(p, ball, body) {
  const dir = vec(p, 'racket').normalize(),
    off = new THREE.Vector3(),
    k = armScale(body),
    s = shoulder(p, 1, body),
    far = Math.hypot(ball.x - s.x, ball.z - s.z) - 0.9;
  if (far > 0 && ball.y < 2.2) {
    const part = Math.min(far, 0.32) / Math.hypot(ball.x - s.x, ball.z - s.z);
    p[AT.shift] += (ball.x - s.x) * part;
    p[AT.shift + 1] += (ball.z - s.z) * part;
    shoulder(p, 1, body, s);
  }
  for (let i = 0; i < 12; i++) {
    off
      .copy(ball)
      .addScaledVector(dir, -RACKET)
      .sub(s)
      .clampLength(0.3 * k, REACH * k);
    dir.copy(ball).sub(s).sub(off).normalize();
    off.divideScalar(k).toArray(p, AT.hand);
    shoulder(p, 1, body, s);
  }
  dir.toArray(p, AT.racket);
  return p;
}

/** Baut den Ablauf eines Schlags: Liste aus [Zeit bis zum Treffpunkt, Haltung]. `from` ist die Haltung beim Start, `lead` die Zeit bis zum Ball, `body` der Körperbau (`HUMANS`). */
export function createStroke(kind, ball, lead, from, body = HUMANS.m) {
  const overhead = kind === 'smash',
    slice = kind === 'slice',
    touch = kind === 'drop' || kind === 'volley' || slice,
    s = overhead ? OVERHEAD : STROKES[slice ? 'slice' : touch ? 'touch' : 'drive'][ball.x < -0.05 ? 1 : 0],
    // Beim Aufschlag ist schon ausgeholt, da gehört fast die ganze Zeit dem Durchschwung
    loaded = overhead && num(from, 'chest') < -1.2,
    swing = Math.min(s.swing, lead * (loaded ? 0.94 : 0.62)),
    lift = clamp(ball.y - 0.95, -0.75, 0.9),
    // Wer höher hinaufreicht, muss für denselben Ball weniger springen
    jumpFrom = 0.55 + body.hip.y + body.shoulder.y + body.upper + body.fore,
    keys = [[-lead, from]];
  const fit = (p) => {
    const q = Float32Array.from(p);
    if (overhead) q[AT.rise] *= clamp((ball.y - jumpFrom) / 0.2, 0, 2.1);
    else {
      q[AT.crouch] = clamp(q[AT.crouch] - lift * 0.32, 0.02, 0.38);
      q[AT.lean] += clamp(-lift, 0, 0.75) * 0.6;
    }
    return q;
  };
  for (const [t, p] of s.prep) keys.push([-lead + (lead - swing) * t, fit(p)]);
  for (const [t, p] of s.swinging) {
    const q = fit(p);
    // Hohe Bälle: weniger tief ausholen, der Schläger bleibt aber immer unter dem Ball
    if (!overhead) q[AT.hand + 1] = clamp(q[AT.hand + 1] + lift * 0.55, -0.5, 0.05);
    keys.push([-swing * (1 - t), q]);
  }
  const hit = fit(s.hit);
  if (!overhead) hit[AT.racket + 1] += clamp(lift * 0.7, -0.45, 0.6);
  reachBall(hit, ball, body);
  keys.push([0, hit]);
  s.after.forEach(([t, p], i) => {
    const q = fit(p);
    if (!overhead && !touch && !i) {
      // direkt nach dem Ball: die Hand geht noch ein Stück nach vorn und oben
      const o = vec(hit, 'hand');
      o.x *= 0.6;
      o.y += 0.16;
      o.z -= 0.2;
      o.clampLength(0.3, REACH).toArray(q, AT.hand);
    }
    if (kind === 'lob') {
      q[AT.hand + 1] += 0.16;
      q[AT.lean] -= 0.08;
    }
    keys.push([t, q]);
  });
  return { keys, hold: s.hold };
}

/** Ablauf des Ballwurfs, Zeiten ab dem Beginn. Danach bleibt die Figur in der Pokalhaltung, bis geschlagen wird. */
export const createToss = (from) => [
  [0, from],
  [0.27, down],
  [TOSS.release, lift],
  [TOSS.loaded, trophy],
];

// ---- Gefühle nach einem Punkt ----

const relaxed = {
    grip: [0, 0.2],
    crouch: 0.006,
    right: [0.125, 0.06, -0.24, 0, 0],
    left: [-0.125, 0, 0.2, 0, 0],
    hand: [0.12, -0.5, -0.1],
    elbow: [0.6, -0.4, 0.8],
    racket: [0.12, -0.72, -0.66],
    free: [-0.1, -0.52, -0.05],
    freeElbow: [-0.6, -0.4, 0.8],
  },
  armsUp = pose(
    {
      ...relaxed,
      lean: -0.1,
      look: 0.4,
      hand: [0.24, 0.45, -0.06],
      elbow: [0.9, 0, -0.2],
      racket: [0.3, 0.95, 0],
      free: [-0.24, 0.45, -0.06],
      freeElbow: [-0.9, 0, -0.2],
    },
    READY,
  ),
  calm = pose({ ...relaxed, lean: 0.05, look: -0.05 }, READY),
  /** Haltung nach einem Punkt, Abweichungen von `calm`. */
  mine = (values) => pose(values, calm);

// Siegerehrung: Der Pokal wird an beiden Griffen vor der Brust gehalten, über den Kopf gestemmt und dort bejubelt
const cupLow = pose(
    {
      ...relaxed,
      lean: 0.02,
      look: -0.22,
      hand: [-0.02, -0.17, -0.31],
      elbow: [0.75, -0.7, 0.3],
      racket: [0, 1, 0.1],
      face: [0, 0, 1],
      free: [0.02, -0.17, -0.31],
      freeElbow: [-0.75, -0.7, 0.3],
    },
    READY,
  ),
  cupHigh = pose(
    {
      lean: -0.05,
      look: 0.14,
      // etwas hinter dem Kopf, sonst verdeckt der Fuß des Pokals das Gesicht
      hand: [-0.02, 0.555, 0.07],
      elbow: [0.95, 0.1, -0.1],
      free: [0.02, 0.555, 0.07],
      freeElbow: [-0.95, 0.1, -0.1],
    },
    cupLow,
  ),
  cupBob = pose({ lean: 0, look: 0.1, crouch: 0.03, hand: [0, 0.525, 0.05], free: [0, 0.525, 0.05] }, cupHigh),
  // Beifall: Die Hände treffen sich vor der Brust
  palmsApart = pose({ ...relaxed, lean: 0.03, look: 0.08, hand: [-0.02, -0.17, -0.3], elbow: [0.7, -0.8, 0.2], racket: [-0.2, 0.9, -0.3], free: [0.02, -0.17, -0.3], freeElbow: [-0.7, -0.8, 0.2] }, READY), // prettier-ignore
  palmsTogether = pose({ hand: [-0.145, -0.16, -0.3], free: [0.145, -0.17, -0.3] }, palmsApart),
  // Staunender Blick nach oben
  wonder = pose({ ...relaxed, lean: -0.05, look: 0.5, free: [-0.09, -0.5, -0.08] }, READY),
  // Offene Hände empfangen etwas von oben
  receive = pose(
    {
      lean: -0.05,
      look: 0.42,
      hand: [-0.07, 0.42, -0.24],
      elbow: [0.45, -0.6, -0.5],
      racket: [0.5, 0.5, -0.7],
      free: [0.07, 0.42, -0.24],
      freeElbow: [-0.45, -0.6, -0.5],
    },
    wonder,
  ),
  // An der Ballmaschine, ohne Schläger: beide Hände am Trichter, nachlegen, auslösen, wegducken
  tend = pose({ ...relaxed, lean: 0.1, look: -0.05, hand: [-0.06, -0.3, -0.34], elbow: [0.6, -0.7, 0.4], racket: [-0.2, 0.9, -0.3], free: [0.06, -0.3, -0.34], freeElbow: [-0.6, -0.7, 0.4] }, READY), // prettier-ignore
  refill = pose({ lean: 0.14, look: -0.3, hand: [-0.12, -0.12, -0.42], elbow: [0.7, -0.3, 0.3] }, tend),
  press = pose({ lean: 0.2, look: 0, crouch: 0.05, hand: [-0.08, -0.42, -0.28] }, tend),
  duck = pose({ lean: 0.45, look: -0.35, crouch: 0.2, hand: [-0.1, 0.1, -0.26], elbow: [0.7, 0.1, -0.5], free: [0.1, 0.1, -0.26], freeElbow: [-0.7, 0.1, -0.5] }, tend); // prettier-ignore

/** Was eine Figur nach dem Punkt tut: Haltungen, zwischen denen sie im Takt `beat` (Sekunden) wechselt, `hop`: sie springt dabei, `firm`: auch im Gehen. */
export const MOODS = {
  champion: { poses: [armsUp], beat: 0.44, hop: 0.13 },
  down: { poses: [mine({ lean: 0.36, look: -0.6, chest: 0.12 })], beat: 1 },
  annoyed: { poses: [mine({ lean: 0.04, look: -0.12, chest: -0.12, free: [-0.03, -0.38, 0.03], freeElbow: [-1, 0.1, 0.5] })], beat: 1 }, // prettier-ignore
  // Nur bei der Siegerehrung, ohne Schläger
  cup: { poses: [cupLow], beat: 1 },
  lift: { poses: [cupLow, cupHigh], beat: 0.75, count: 1 },
  pump: { poses: [cupHigh, cupBob], beat: 0.36, count: 6 },
  clap: { poses: [palmsApart, palmsTogether], beat: 0.17 },
  wonder: { poses: [wonder], beat: 1 },
  receive: { poses: [wonder, receive], beat: 1.6, count: 1 },
  // Wer die Ballmaschine bedient, lässt sie auch beim Gehen nicht los
  tend: { poses: [tend], beat: 1, firm: true },
  refill: { poses: [tend, refill], beat: 0.32, firm: true },
  press: { poses: [tend, press], beat: 0.16, count: 2, firm: true },
  duck: { poses: [duck], beat: 1, firm: true },
};

/**
 * Kleine Gesten nach einem Punkt, wie sie echte Spieler machen: `keys` sind Haltungen mit Zeiten in Sekunden, jede läuft einmal ab und klingt aus.
 * `shake`: Kopfschütteln (Radiant), `leap`: [Zeit, Höhe] eines Sprungs. `gesture` wählt und verändert sie jedes Mal ein wenig.
 */
const FIST = { free: [-0.08, -0.23, -0.21], freeElbow: [-0.5, -0.8, 0.6] },
  STRINGS = { lean: 0.13, look: -0.42, hand: [-0.03, -0.33, -0.26], elbow: [0.8, -0.6, 0.3], racket: [-0.62, 0.62, -0.34], face: [0.35, 0.25, 0.9], freeElbow: [-0.8, -0.6, 0.2], grip: [1, 0.5] }, // prettier-ignore
  GESTURES = {
    // Faust kurz an die Rippen ziehen
    clench: { keys: [[0, calm], [0.24, mine({ chest: -0.12, lean: 0.03, free: [-0.09, -0.08, -0.33], freeElbow: [-0.7, -0.8, 0.1] })], [0.44, mine({ ...FIST, chest: 0.16, hip: 0.06, lean: 0.17, crouch: 0.05, look: -0.02 })], [0.85, mine({ ...FIST, chest: 0.1, lean: 0.12, crouch: 0.03 })], [1.45, calm]] }, // prettier-ignore
    // Tief durchatmen, dann ein Nicken
    breathe: { keys: [[0, calm], [0.45, mine({ lean: -0.06, look: 0.14, free: [-0.13, -0.5, -0.01] })], [0.85, mine({ lean: 0.08, look: -0.2 })], [1.1, mine({ lean: 0.05, look: 0 })], [1.35, mine({ lean: 0.08, look: -0.16 })], [1.7, calm]] }, // prettier-ignore
    // Saiten zurechtrücken
    strings: { keys: [[0, calm], [0.5, mine(STRINGS)], [0.8, mine({ ...STRINGS, grip: [1, 0.45], look: -0.45 })], [1.1, mine({ ...STRINGS, grip: [1, 0.52], chest: 0.05 })], [1.4, mine({ ...STRINGS, grip: [1, 0.46] })], [2, calm]] }, // prettier-ignore
    // Den Schläger einmal kurz heben, wie ein Gruß
    salute: { keys: [[0, calm], [0.4, mine({ chest: 0.1, lean: 0, look: 0.06, hand: [0.13, -0.1, -0.36], elbow: [0.8, -0.7, 0.1], racket: [0.05, 0.93, -0.35] })], [0.75, mine({ chest: 0.08, lean: 0, look: 0.04, hand: [0.14, -0.13, -0.35], elbow: [0.8, -0.7, 0.1], racket: [0.12, 0.9, -0.4] })], [1.35, calm]] }, // prettier-ignore
    // Mit dem Unterarm über die Stirn
    wipe: { keys: [[0, calm], [0.4, mine({ lean: 0.1, look: -0.2, free: [0.1, 0.17, -0.22], freeElbow: [-0.9, -0.2, -0.4] })], [0.75, mine({ lean: 0.1, look: -0.16, chest: -0.08, free: [-0.03, 0.17, -0.21], freeElbow: [-0.95, -0.1, -0.2] })], [1.35, calm]] }, // prettier-ignore
    // Komm schon: in die Knie, Faust durchziehen, einmal nachsetzen
    roar: { keys: [[0, calm], [0.28, mine({ chest: -0.25, hip: -0.1, lean: 0, look: 0.1, free: [-0.12, 0.12, -0.36], freeElbow: [-0.8, -0.6, -0.1] })], [0.5, mine({ ...FIST, chest: 0.3, hip: 0.12, lean: 0.28, crouch: 0.15, look: 0.12, hand: [0.18, -0.44, 0.06] })], [0.78, mine({ ...FIST, chest: 0.22, hip: 0.1, lean: 0.24, crouch: 0.12, look: 0.1, free: [-0.09, -0.13, -0.26] })], [0.95, mine({ ...FIST, chest: 0.3, hip: 0.12, lean: 0.27, crouch: 0.14, look: 0.1 })], [1.4, mine({ ...FIST, chest: 0.15, lean: 0.12, crouch: 0.04 })], [2, calm]] }, // prettier-ignore
    // Beide Fäuste geballt, Blick zum Himmel
    relief: { keys: [[0, calm], [0.4, mine({ lean: -0.08, look: 0.32, crouch: 0.05, free: [-0.1, -0.22, -0.24], freeElbow: [-0.7, -0.8, 0.4], hand: [0.1, -0.24, -0.24], elbow: [0.7, -0.8, 0.4], racket: [0.15, 0.95, -0.2] })], [0.95, mine({ lean: -0.03, look: 0.2, crouch: 0.03, free: [-0.1, -0.26, -0.22], freeElbow: [-0.7, -0.8, 0.4], hand: [0.1, -0.28, -0.22], elbow: [0.7, -0.8, 0.4], racket: [0.2, 0.93, -0.25] })], [1.7, calm]] }, // prettier-ignore
    // Schläger und Faust hoch, ein Sprung
    triumph: { keys: [[0, calm], [0.26, mine({ ...FIST, lean: 0.24, crouch: 0.17 })], [0.55, armsUp], [1.15, pose({ hand: [0.22, 0.38, -0.12], free: [-0.27, 0.36, -0.12], crouch: 0.05 }, armsUp)], [1.6, pose({ hand: [0.26, 0.44, -0.04], free: [-0.22, 0.46, -0.05], chest: 0.12 }, armsUp)], [2.4, mine({ ...FIST, lean: 0.1, look: 0.1 })], [3.2, mine({ look: 0.12 })]], leap: [0.34, 0.2] }, // prettier-ignore
    headshake: { keys: [[0, calm], [0.4, mine({ lean: 0.14, look: -0.34 })], [1.2, mine({ lean: 0.12, look: -0.28 })], [1.8, calm]], shake: 0.24 }, // prettier-ignore
    hip: { keys: [[0, calm], [0.55, mine({ chest: -0.14, look: -0.12, shift: [0.05, 0], free: [-0.03, -0.38, 0.03], freeElbow: [-1, 0.1, 0.5] })], [1.5, mine({ chest: -0.1, look: -0.22, shift: [0.05, 0], free: [-0.03, -0.38, 0.03], freeElbow: [-1, 0.1, 0.5] })], [2.2, calm]] }, // prettier-ignore
    // Blick nach oben, dann lässt er den Kopf fallen
    sky: { keys: [[0, calm], [0.4, mine({ lean: -0.09, look: 0.45, free: [-0.16, -0.48, -0.06] })], [0.8, mine({ lean: -0.07, look: 0.42 })], [1.25, mine({ lean: 0.16, look: -0.4 })], [2, calm]] }, // prettier-ignore
    // Schläger ärgerlich gegen das Bein
    slap: { keys: [[0, calm], [0.26, mine({ chest: -0.22, look: -0.15, hand: [0.24, -0.38, -0.28], racket: [0.3, -0.35, -0.88] })], [0.42, mine({ chest: 0.1, lean: 0.16, look: -0.3, hand: [0.11, -0.52, -0.03], racket: [-0.05, -0.92, -0.38] })], [0.9, mine({ lean: 0.18, look: -0.4 })], [1.6, calm]] }, // prettier-ignore
    // Hände offen zur Seite: was soll man machen
    shrug: { keys: [[0, calm], [0.4, mine({ lean: 0, look: 0.04, hand: [0.22, -0.32, -0.24], elbow: [0.5, -0.8, 0.5], racket: [0.75, 0.1, -0.65], free: [-0.23, -0.31, -0.24], freeElbow: [-0.5, -0.8, 0.5] })], [0.8, mine({ lean: 0, look: 0, hand: [0.21, -0.34, -0.22], elbow: [0.5, -0.8, 0.5], racket: [0.75, 0.05, -0.65], free: [-0.22, -0.33, -0.22], freeElbow: [-0.5, -0.8, 0.5] })], [1.4, mine({ look: -0.2 })], [2, calm]], shake: 0.08 }, // prettier-ignore
  };
/** Was nach einem gewöhnlichen und nach einem besonderen Punkt vorkommt, häufige Gesten stehen mehrmals da. */
export const FEELINGS = {
  glad: ['clench', 'clench', 'breathe', 'breathe', 'strings', 'salute', 'wipe'],
  thrilled: ['roar', 'roar', 'relief', 'clench', 'salute'],
  sorry: ['strings', 'headshake', 'hip', 'wipe', 'breathe', 'shrug'],
  upset: ['sky', 'slap', 'headshake', 'shrug', 'hip'],
  triumph: ['triumph'],
};
/** Eine zufällige Geste aus `FEELINGS`, nie zweimal dieselbe hintereinander (`last`). Tempo, Ausmaß und Körperdrehung sind jedes Mal etwas anders. */
export function gesture(kind, last, random = Math.random) {
  const pick = FEELINGS[kind].filter((n) => n !== last),
    list = pick.length ? pick : FEELINGS[kind],
    name = list[(random() * list.length) | 0],
    g = GESTURES[name],
    size = lerp(0.72, 1.08, random()),
    pace = lerp(0.85, 1.22, random()),
    delay = kind === 'triumph' ? 0 : lerp(0.02, 0.28, random()),
    turn = lerp(-0.22, 0.22, random()),
    lean = lerp(-0.04, 0.04, random());
  return {
    ...g,
    name,
    pace,
    keys: g.keys.map(([t, p]) => {
      // Die Hände am Schläger müssen zusammenbleiben, dort ändert sich nur die Drehung
      const q = num(p, 'grip') > 0.5 ? Float32Array.from(p) : mix(calm, p, size, new Float32Array(p.length));
      q[AT.hip] += turn * 0.6;
      q[AT.chest] += turn;
      q[AT.lean] += lean;
      return [t + delay, q];
    }),
  };
}

/** Haltung zur Zeit `t`: kubische Kurve durch alle Schlüssel, vorn und hinten in Ruhe. */
export function sample(keys, t, out) {
  const n = keys.length;
  if (t <= keys[0][0]) return (out.set(keys[0][1]), out);
  if (t >= keys[n - 1][0]) return (out.set(keys[n - 1][1]), out);
  let i = 0;
  while (keys[i + 1][0] <= t) i++;
  const [t0, a] = keys[i],
    [t1, b] = keys[i + 1],
    h = Math.max(1e-4, t1 - t0),
    u = (t - t0) / h,
    [tp, p] = keys[i - 1] ?? [],
    [tn, q] = keys[i + 2] ?? [],
    h0 = p && Math.max(1e-4, t0 - tp),
    h1 = q && Math.max(1e-4, tn - t1),
    f1 = u * u * (3 - 2 * u),
    f2 = u * (1 - u) * (1 - u) * h,
    f3 = -u * u * (1 - u) * h;
  for (let k = 0; k < size; k++) {
    const d = (b[k] - a[k]) / h,
      m0 = p ? ((a[k] - p[k]) / h0) * (h / (h + h0)) + d * (h0 / (h + h0)) : 0,
      m1 = q ? d * (h1 / (h + h1)) + ((q[k] - b[k]) / h1) * (h / (h + h1)) : 0;
    out[k] = lerp(a[k], b[k], f1) + m0 * f2 + m1 * f3;
  }
  return out;
}
