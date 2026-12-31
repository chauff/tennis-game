import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';
import { accessories } from './human/accessories.js';
import { humanOf } from './human/build.js';
import { Rig } from './human/rig.js';
import { dress } from './human/wardrobe.js';
import {
  FEELINGS,
  MOODS,
  POSE_SIZE,
  READY,
  READY_SWAY,
  SERVE_READY,
  SPOT,
  armScale,
  createStroke,
  createToss,
  gesture,
  hipHeight,
  mix,
  num,
  pose,
  sample,
  spineTurn,
  vec,
} from './strokes.js';
import { damp, lerp, clamp, smoothstep as smooth } from '../core/noise.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0),
  t1 = V(0, 0, 0),
  t2 = V(0, 0, 0),
  t3 = V(0, 0, 0),
  t4 = V(0, 0, 0),
  t5 = V(0, 0, 0),
  grab = new THREE.Quaternion(),
  turned = { chest: new THREE.Quaternion(), pelvis: new THREE.Quaternion(), head: new THREE.Quaternion() },
  basis = new THREE.Matrix4(),
  euler = new THREE.Euler();
/** Wie weit sich der Kopf gegen die Schultern drehen kann (Radiant). */
const NECK = 1.35;

export function createRacket(color = '#c9d43a') {
  const g = new THREE.Group(),
    frame = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.2 }),
    grip = new THREE.MeshStandardMaterial({ color: '#1c1a19', roughness: 0.9 });
  const add = (geo, m, y) => {
    const o = new THREE.Mesh(geo, m);
    o.position.y = y;
    o.castShadow = true;
    g.add(o);
    return o;
  };
  add(new THREE.CylinderGeometry(0.016, 0.018, 0.2, 10), grip, 0.03);
  for (const s of [-1, 1]) {
    const a = add(new THREE.CylinderGeometry(0.008, 0.008, 0.17, 8), frame, 0.205);
    a.position.x = s * 0.022;
    a.rotation.z = -s * 0.24;
  }
  add(new THREE.TorusGeometry(0.13, 0.011, 10, 40).scale(1, 1.28, 1), frame, 0.44);
  const map = canvasTexture(256, 256, (c, r, w) => {
    c.strokeStyle = '#f3f1e2';
    c.lineWidth = 3;
    for (let i = 8; i < w; i += 15) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i, w);
      c.moveTo(0, i);
      c.lineTo(w, i);
      c.stroke();
    }
  });
  add(
    new THREE.CircleGeometry(0.127, 32).scale(1, 1.28, 1),
    new THREE.MeshStandardMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    0.44,
  ).castShadow = false;
  return g;
}

/** Handgelenk: höchstens so weit zurück (Kosinus von 87 Grad). Dafür schwenkt der Ellbogen höchstens `SWIVEL` (Bogenmaß), `FOLD` ist die äußerste Grenze. */
const WRIST = 0.05,
  SWIVEL = 1.3,
  FOLD = 0.2,
  /** Schnellster Schwenk des Ellbogens um die Linie Schulter-Hand (Bogenmaß pro Sekunde). */
  ELBOW = 40;

/** Wie weit das Becken mitkippt, wenn sich der Oberkörper neigt. */
const PELVIS = 0.28;

/**
 * Spielfigur: ein echter Körper mit Skelett, komplett per Code bewegt. Blickrichtung ist -z.
 * Aus einer Haltung (strokes.js) werden hier Gelenke berechnet, `Rig` legt daraus die Knochen, `dress` zieht die Figur an.
 * `look`: shirt, bottom, skin, hair, shoes, racket, `build` ('f' oder 'm', sonst entscheidet `long`), `style` (Frisur, siehe `HAIR` in human/wardrobe.js), beard, cap, `shades`: Sonnenbrille,
 *  `kilt`, `skirt` ({ color, trim }): Faltenrock, `trousers`: lange Hose, `straw` ({ color, band }): Strohhut,
 *  `striped` ({ base, stripe }): Ringelhemd, `polo` ({ base, trim, sleeveless }): feines Polohemd mit Zierstreifen, `waistcoat` ({ color, bow }): Weste mit Fliege für den Konzertsaal,
 *  `knit` ({ base, pattern, accent }): Norwegerpullover, `barefoot`: ohne Schuhe,
 *  `jacket` ({ color, collar, button, rough, plush }): kurze Jacke, zum Beispiel aus Leder mit Fellkragen (`plush`), `flyer` ({ color, glass }): Fliegerhaube mit Brille, `beret`, `kepi` ({ color, band, badge }): Schaffnermütze, `toque`: Kochmütze,
 *  für den Winter: `warm` (lange Ärmel und Hose, Handschuhe in `gloves`), `beanie` mit `band`, `scarf`,
 *  für die Stadt unter Wasser: `scales` ({ base, shine }): schillerndes Oberteil aus Schuppen, `veil` ({ color, trim }): schwebender Schleierrock, `crown` ({ color, pearl }): Kranz aus Korallen und Perlen,
 *  `raincoat` ({ color, trim, hat }): Öljacke mit Kapuze oder, mit `hat`, einem Südwester, dazu lange Hose und Gummistiefel in der Farbe von `shoes`,
 *  oder `parka` (Farbe): dicke Daunenjacke mit Kapuze, Schneehose, Handschuhe und Schneestiefel, dazu `yoke` (Schulterfarbe) und `fur` (Pelzrand).
 */
export class Figure {
  constructor(look = {}) {
    const l = { shirt: '#f2f0ea', bottom: '#27364a', skin: '#d9a684', hair: '#3a2618', shoes: '#eeeae2', ...look },
      body = (this.build = humanOf(l));
    if (l.parka) l.warm = true;
    if (l.raincoat) {
      l.warm = true;
      l.cap = l.visor = null;
    }
    this.root = new THREE.Group();
    /** Größe im Bild, siehe `resize`. */
    this.size = 1;
    this.phase = 0;
    this.speed = 0;
    this.dir = V(0, 0, 0);
    this.swing = null;
    this.tossing = null;
    this.standing = 0;
    // hop: Stand des Entlastungssprungs 0..1, leap: Sprunghöhe beim Jubeln, glow: wie stark ein Gefühl zu sehen ist
    this.hop = 1;
    this.leap = this.glow = 0;
    /** 0..1: hängt in der Luft, die Beine baumeln. */
    this.dangle = 0;
    /** Zusätzliche Kopfdrehung, z. B. zum Ball. */
    this.glance = 0;
    this.felt = new Float32Array(POSE_SIZE);
    this.pose = Float32Array.from(READY);
    this.base = new Float32Array(POSE_SIZE);

    this.rig = new Rig(body);
    const worn = dress(l, body);
    for (const [geometry, material, { shadow = true } = {}] of worn.meshes) {
      const o = this.rig.mesh(geometry, material);
      o.castShadow = shadow;
      this.root.add(o);
    }
    // Feste Dinge folgen Brust, Kopf und Becken
    this.torso = new THREE.Group();
    this.head = new THREE.Group();
    this.hips = new THREE.Group();
    this.root.add(this.torso, this.head, this.hips);
    Object.assign(this, accessories(l, body, worn.fit, this));

    const arm = (i) => ({
        i,
        at: V(0, 1, 0),
        wrist: V(0, 1, 0),
        up_: body.upper,
        low_: body.fore,
        hand: new THREE.Quaternion(),
      }),
      leg = (i) => ({
        i,
        at: V(0, 0, 0),
        up_: body.thigh,
        low_: body.shank,
        foot: new THREE.Quaternion(),
        flat: new THREE.Quaternion(),
      });
    this.armR = arm(0);
    this.armL = arm(1);
    this.legR = leg(0);
    this.legL = leg(1);
    this.racket = createRacket(l.racket);
    this.root.add(this.racket);
    this.rdir = V(-0.4, 0.8, -0.4).normalize();
    this.update(0.016);
  }

  /** Drehung eines Glieds zwischen `a` (oben) und `b`. `front` bestimmt, wohin seine Vorderseite zeigt: beim Bein das Knie, beim Arm der Ellbogen. */
  turn(a, b, front, out) {
    const y = t3.subVectors(a, b).normalize(),
      z = t4.copy(front).addScaledVector(y, -front.dot(y)).normalize().negate();
    return out.setFromRotationMatrix(basis.makeBasis(t5.crossVectors(y, z), y, z));
  }

  /** Zeigt die ganze Figur größer. Treffpunkte und die Lage des Balls in der Hand bleiben in Metern des Platzes. */
  resize(size) {
    this.size = size;
    this.root.scale.setScalar(size);
  }

  /** Setzt Ober- und Unterglied so, dass das Ende bei `end` liegt. `pole` gibt an, wohin das Gelenk zeigt. */
  solve(limb, from, pole, end = limb.at, low = limb.low_) {
    const d = t1.subVectors(end, from),
      max = limb.up_ + low - 0.004,
      // ganz zusammenklappen lässt sich kein Gelenk
      len = clamp(d.length(), max * 0.34, max);
    d.normalize();
    end.copy(from).addScaledVector(d, len);
    const a = (limb.up_ ** 2 - low ** 2 + len * len) / (2 * len),
      h = Math.sqrt(Math.max(0, limb.up_ ** 2 - a * a));
    const n = (limb.pole ??= V(0, 0, 0)).copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
    (limb.from ??= V(0, 0, 0)).copy(from);
    (limb.joint ??= V(0, 0, 0)).copy(from).addScaledVector(d, a).addScaledVector(n, h);
    this.turn(from, limb.joint, n, (limb.up ??= new THREE.Quaternion()));
    this.turn(limb.joint, end, n, (limb.low ??= new THREE.Quaternion()));
  }

  /**
   * Kein Handgelenk klappt den Schläger auf den Unterarm zurück. Käme es dazu, schwenkt der Ellbogen um die Linie Schulter-Hand,
   * bis der Winkel stimmt. Hand und Schläger bleiben dabei, wo sie sind. Gibt die neue Richtung für den Ellbogen zurück.
   */
  freeWrist(limb, from, pole, dt) {
    const d = V(0, 0, 0).subVectors(limb.at, from),
      max = limb.up_ + limb.low_ - 0.004,
      len = clamp(d.length(), max * 0.34, max);
    d.normalize();
    const a = (limb.up_ ** 2 - limb.low_ ** 2 + len * len) / (2 * len),
      h = Math.sqrt(Math.max(0, limb.up_ ** 2 - a * a)),
      n = pole.addScaledVector(d, -pole.dot(d)).normalize(),
      along = this.rdir.dot(d),
      side = V(0, 0, 0).copy(this.rdir).addScaledVector(d, -along),
      flat = side.length();
    let want = 0;
    // Kosinus des Winkels zwischen Unterarm und Schläger = A + B cos(Winkel des Ellbogens zur Schlägerrichtung)
    const A = (-(len - a) * along) / limb.low_,
      B = (h * flat) / limb.low_;
    if (B > 1e-3) {
      side.divideScalar(flat);
      const angle = Math.atan2(V(0, 0, 0).crossVectors(side, n).dot(d), side.dot(n));
      if (A + B * Math.cos(angle) > WRIST) {
        this.bent ??= Math.sign(angle) || 1;
        want = this.bent * Math.acos(clamp((WRIST - A) / B, -1, 1)) - angle;
        want = clamp(want, -SWIVEL, SWIVEL);
      } else this.bent = null;
    }
    this.swivel = damp(this.swivel ?? 0, want, 45, dt);
    n.applyAxisAngle(d, this.swivel);
    // Der Ellbogen schwenkt höchstens so schnell, wie es ein Arm kann, auch wenn seine Seite wechselt
    if (dt > 0 && limb.pole) {
      const last = V(0, 0, 0).copy(limb.pole).addScaledVector(d, -limb.pole.dot(d));
      if (last.lengthSq() > 0.01) {
        const turn = Math.atan2(V(0, 0, 0).crossVectors(last, n).dot(d), last.dot(n)),
          most = ELBOW * dt;
        if (Math.abs(turn) > most) n.applyAxisAngle(d, Math.sign(turn) * most - turn);
      }
    }
    return n;
  }

  /** Dreht die Faust so, dass der Griff quer durch die Finger läuft und das Handgelenk zum Unterarm passt. */
  hold(limb, amount = 1) {
    const z = t1.copy(this.rdir).negate(),
      y = t2.subVectors(limb.joint, limb.at).normalize();
    y.addScaledVector(z, -y.dot(z));
    // Liegt der Schläger fast in einer Linie mit dem Unterarm, bleibt die Hand, wie sie zuletzt lag.
    limb.palm ??= V(0, 1, 0);
    y.addScaledVector(limb.palm, 0.25);
    y.addScaledVector(z, -y.dot(z)).normalize();
    limb.palm.copy(y);
    grab.setFromRotationMatrix(basis.makeBasis(t3.crossVectors(y, z), y, z));
    limb.hand.slerp(grab, amount);
  }
  /** Leere Hand: Der Daumen zeigt dahin, wo der Ellbogen nicht ist. `open` 0..1 dreht die Handfläche nach oben, als läge ein Ball darin. */
  relaxHand(limb, open) {
    this.turn(limb.joint, limb.at, t2.copy(limb.pole).negate(), limb.hand);
    if (open < 0.01) return;
    const y = t1.subVectors(limb.joint, limb.at).normalize(),
      x = t2.copy(UP).addScaledVector(y, -y.y);
    if (x.lengthSq() < 0.01) return;
    x.normalize().multiplyScalar(limb.i ? 1 : -1);
    grab.setFromRotationMatrix(basis.makeBasis(x, y, t3.crossVectors(x, y)));
    limb.hand.slerp(grab, open);
  }
  /** Legt die Knochen eines Arms, dessen Hand schon richtig gedreht ist. Der Griff bleibt dabei bei `limb.at`. */
  setArm(limb, from, curl) {
    const { grip } = this.build.rest.sides[limb.i];
    limb.wrist.copy(limb.at).sub(t1.set(...grip).applyQuaternion(limb.hand));
    this.solve(limb, from, limb.pole, limb.wrist, this.build.wrist);
    limb.at.copy(limb.wrist).add(t1.set(...grip).applyQuaternion(limb.hand));
    this.rig.arm(limb.i, { ...limb, curl });
  }

  /** Startet einen Schlag. `ball` ist der Treffpunkt relativ zur Figur, `lead` die Zeit bis dahin, `kind`: drive, lob, drop, volley oder smash. */
  startSwing(ball, lead, kind = 'drive') {
    lead = Math.max(lead, 0.07);
    if (ball.y > SPOT.overheadFrom) kind = 'smash';
    ball = ball.clone().divideScalar(this.size);
    this.tossing = null;
    this.swing = {
      t: 0,
      lead,
      kind,
      ball: ball.clone(),
      ...createStroke(kind, ball, lead, this.pose.slice(), this.build),
    };
  }
  /** Beginnt den Aufschlag: Der Ball verlässt die linke Hand nach `TOSS.release` Sekunden. */
  toss() {
    this.tossing = { t: 0, keys: createToss(this.pose.slice()) };
  }
  /** Haltung zwischen den Schlägen: 'ready' oder 'serve'. */
  stance(name) {
    this.serving = name === 'serve';
  }
  /** Freude oder Ärger nach einem Punkt: eine zufällige Geste aus `FEELINGS` oder eine Haltung aus `MOODS`. Klingt mit `halt` oder `feel(null)` ab. */
  feel(name) {
    this.mood = name && { ...(FEELINGS[name] ? gesture(name, this.last) : MOODS[name]), t: 0 };
    this.last = this.mood?.name ?? this.last;
  }
  /** Kleiner Entlastungssprung in dem Moment, in dem die Gegenseite schlägt. */
  split() {
    if (!this.swing) this.hop = 0;
  }
  /** Bricht Schwung und Lauf ab und nimmt sofort die Haltung von `stance` ein. */
  halt() {
    this.swing = this.tossing = this.mood = null;
    this.speed = this.glow = 0;
    this.hop = 1;
    this.standing = this.serving ? 1 : 0;
    this.legR.was = this.legL.was = null;
    this.update(0);
  }
  /** Wo der Ball in der linken Hand liegt, in Figurkoordinaten. */
  palm(out = V(0, 0, 0)) {
    return out.set(0.018, 0, 0).applyQuaternion(this.armL.hand).add(this.armL.at).multiplyScalar(this.size);
  }

  /** Haltung ohne Schlag: Bereitschaft, beim Laufen dreht sich der Körper in die Laufrichtung und die Arme pendeln. */
  basePose(dt, run, k) {
    const p = this.base;
    this.standing = damp(this.standing, this.serving ? 1 : 0, 9, dt);
    mix(READY_SWAY[0], READY_SWAY[1], 0.5 + 0.5 * Math.sin(this.idle * 7.2), p);
    mix(p, SERVE_READY, this.standing);
    this.pant(dt, run, p);
    this.showMood(dt, run, p);
    if (run < 0.02 || this.mood?.firm) return p;
    const turn = -this.dir.x * lerp(0.35, 1.15, k),
      swing = Math.sin(this.phase) * lerp(0.05, 0.2, k),
      out = (v) => v.applyAxisAngle(UP, turn).toArray();
    const moving = pose(
      {
        hip: turn,
        chest: turn + swing * 0.9,
        lean: 0.14 + 0.16 * k * (this.dir.z > 0.3 ? 0.2 : 1),
        crouch: 0.06,
        hand: out(V(0.1, -0.27, -0.16 - swing)),
        elbow: out(V(0.5, -0.5, 0.8)),
        racket: out(V(-0.2, 0.62, -0.75)),
        face: out(V(-0.95, 0, 0.2)),
        free: out(V(0.02, -0.26, -0.2 + swing)),
        freeElbow: out(V(-0.5, -0.5, 0.8)),
        grip: [clamp(1 - k * 1.6), 0.17],
      },
      p,
    );
    return mix(p, moving, run);
  }

  /** Wer müde ist (`puff` 0..1), steht gebeugt und atmet schwer. Die Erschöpfung klingt langsam ab. */
  pant(dt, run, p) {
    this.spent = damp(this.spent ?? 0, this.puff ?? 0, 3, dt);
    const k = this.spent * (1 - run) * (1 - this.standing * 0.7);
    if (k < 0.02) return;
    const heave = Math.sin(this.idle * 5.4);
    mix(p, pose({ lean: 0.34 + 0.07 * heave, crouch: 0.12 + 0.015 * heave, look: -0.12 }, p), k);
  }

  /** Blendet die Haltung aus `feel` ein. Wer läuft, zeigt sie nicht. */
  showMood(dt, run, p) {
    const m = this.mood;
    this.nay = 0;
    this.glow = damp(this.glow, m && (m.t > 0.12 || m.firm) ? (m.firm ? 1 : 1 - run) : 0, m?.firm ? 16 : 9, dt);
    if (!m) return;
    m.t += dt;
    if (m.keys) {
      const t = m.t * m.pace;
      mix(p, sample(m.keys, t, this.felt), this.glow);
      this.nay = m.shake ? m.shake * this.glow * Math.sin(t * 8.5) * smooth(0.3, 0.6, t) * smooth(1.9, 1.1, t) : 0;
      if (m.leap) this.leap = Math.max(0, Math.sin(clamp((t - m.leap[0]) / 0.42) * Math.PI)) * m.leap[1] * this.glow;
      return;
    }
    const { poses, beat, count = Infinity, hop } = m,
      n = Math.min(count, m.t / beat);
    mix(poses[0], poses[1] ?? poses[0], 0.5 - 0.5 * Math.cos(n * Math.PI), this.felt);
    mix(p, this.felt, this.glow);
    if (hop && m.t > 0.3) this.leap = Math.max(0, Math.sin(((m.t - 0.3) / beat) * Math.PI)) * hop * this.glow;
  }

  /** `move`: Geschwindigkeit in Blickrichtung der Figur (x seitlich, z negativ = vorwärts). */
  update(dt, move = V(0, 0, 0)) {
    this.rig.dt = dt;
    const sp = Math.hypot(move.x, move.z) / this.size;
    this.speed = damp(this.speed, sp, 12, dt);
    if (sp > 0.2) this.dir.lerp(t1.set(move.x, 0, move.z).normalize(), 1 - Math.exp(-12 * dt));
    const k = clamp(this.speed / 5),
      run = clamp(this.speed / 1.2);
    this.phase += dt * (5 + this.speed * 1.75) * run;
    this.idle = (this.idle ?? 0) + dt;
    const p = this.pose,
      s = this.swing,
      base = this.basePose(dt, run, k);
    if (s) {
      s.t += dt;
      const t = s.t - s.lead,
        back = smooth(s.hold, s.hold + 0.38, t);
      mix(sample(s.keys, t, p), base, back);
      if (back >= 1) this.swing = null;
    } else if (this.tossing) {
      this.tossing.t += dt;
      sample(this.tossing.keys, this.tossing.t, p);
    } else p.set(base);
    this.applyPose(p, dt, run, k);
  }

  /** Überträgt eine Haltung auf die Körperteile. `run` 0..1 überblendet die Beine zum Laufschritt, `k` ist das Lauftempo 0..1. */
  applyPose(p, dt, run, k) {
    // Sprung aus der Bereitschaft: kurz vom Boden, federnd zurück
    this.hop = Math.min(1, this.hop + dt / 0.36);
    const lift = Math.max(this.leap, Math.sin(Math.min(1, this.hop * 1.5) * Math.PI) * 0.06 * (1 - run)),
      give = Math.sin(clamp(this.hop * 1.5 - 0.5) * Math.PI) * 0.03 * (1 - run);
    this.leap = 0;
    const body = this.build,
      bob =
        lift -
        give +
        Math.abs(Math.sin(this.phase)) * 0.045 * run +
        Math.abs(Math.sin(this.idle * 7.2)) * 0.016 * (1 - run) * (1 - this.standing) * !this.swing,
      hipY = hipHeight(p, body) + bob - 0.02 * k,
      hip = num(p, 'hip'),
      sx = num(p, 'shift', 0),
      sz = num(p, 'shift', 1),
      { rig } = this,
      hipsAt = V(sx, hipY, sz),
      chestAt = V(sx, hipY + 0.05, sz),
      chest = spineTurn(p, turned.chest),
      // Das Becken dreht sich mit den Füßen und kippt ein Stück mit dem Rücken
      pelvis = turned.pelvis.setFromEuler(
        euler.set(-num(p, 'lean') * PELVIS, hip, num(p, 'roll') * PELVIS * 0.6, 'YXZ'),
      ),
      gaze = turned.head;
    chestAt.set(0, 0.05, 0).applyQuaternion(pelvis).add(hipsAt);

    // Beine
    for (const [leg, side, name, ph] of [
      [this.legR, 1, 'right', 0],
      [this.legL, -1, 'left', Math.PI],
    ]) {
      const c = Math.cos(this.phase + ph),
        knee = Math.max(0, Math.sin(this.phase + ph)),
        stride = 0.12 + 0.34 * k;
      const x = num(p, name, 0),
        z = num(p, name, 1);
      // Beim Umsetzen hebt sich der Fuß ein wenig, statt über den Boden zu rutschen.
      const moved = leg.was ? Math.hypot(x - leg.was[0], z - leg.was[1]) / Math.max(dt, 0.004) : 0;
      leg.was = [x, z];
      leg.step = damp(leg.step ?? 0, clamp(moved * 0.05, 0, 0.07), 22, dt);
      const heel = lerp(num(p, name, 4) + lift * 3, knee * 0.7, run),
        turn = lerp(num(p, name, 2), hip * 0.8, run),
        raised = lerp(num(p, name, 3) + leg.step + lift, knee * (0.08 + 0.2 * k), run);
      // Der Fuß rollt über die Zehen ab: Hebt sich die Ferse, wandert der Knöchel nach oben und vorn.
      const { toe, ankle: high } = body,
        sin = Math.sin(heel),
        cos = Math.cos(heel),
        ankle = V(0, high * cos + toe * sin, toe * (cos - 1) - high * sin);
      ankle.applyAxisAngle(UP, turn);
      leg.at.set(
        lerp(x, side * 0.11 + this.dir.x * c * stride, run) + ankle.x,
        raised + ankle.y,
        lerp(z, this.dir.z * c * stride, run) + ankle.z,
      );
      if (this.dangle) {
        leg.at.x *= 1 - 0.45 * this.dangle;
        leg.at.y += (0.05 + 0.05 * Math.sin(this.idle * 2.3 + ph)) * this.dangle;
        leg.at.z += (0.1 + 0.17 * Math.sin(this.idle * 2.3 + ph)) * this.dangle;
      }
      const from = V(side * body.hip.x, 0, 0)
        .applyQuaternion(pelvis)
        .add(hipsAt);
      this.solve(leg, from, V(side * 0.05, 0.1, -1).applyAxisAngle(UP, turn));
      leg.foot.setFromEuler(euler.set(-heel, turn, 0, 'YXZ'));
      // Die Zehen bleiben am Boden, solange der Fuß dort steht
      leg.flat.setFromEuler(euler.set(-heel * clamp((raised + this.dangle) * 9), turn, 0, 'YXZ'));
    }

    // Rumpf und Kopf. Der Blick bleibt beim Netz, soweit der Hals das mitmacht.
    gaze.setFromEuler(euler.set(num(p, 'look') + this.glance - 0.04, hip * 0.35 * run + (this.nay ?? 0), 0, 'YXZ'));
    const neck = 2 * Math.acos(clamp(Math.abs(grab.copy(chest).invert().multiply(gaze).w)));
    if (neck > NECK) gaze.slerp(chest, 1 - NECK / neck);
    const pose = { hips: pelvis, chest, head: gaze, hipsAt, chestAt };
    rig.spine(pose);
    for (const leg of [this.legR, this.legL]) rig.leg(leg.i, leg);
    this.torso.position.copy(chestAt);
    this.torso.quaternion.copy(chest);
    rig.follow('head', this.headAt, this.head.position);
    this.head.quaternion.copy(gaze);
    this.hips.position.copy(hipsAt);
    this.hips.quaternion.copy(pelvis);
    rig.swing(pose, dt);
    // Der Rock schwingt nach
    if (this.skirt) {
      const { x, z } = t1.copy(rig.lag.hem.off).applyQuaternion(grab.copy(pelvis).invert());
      this.skirt.rotation.set(-z * 5, 0, x * 5);
      // gedreht wird um den Bund, nicht um die Mitte
      const { at, half } = this.skirt.userData;
      this.skirt.position
        .set(0, half, 0)
        .sub(t1.set(0, half, 0).applyQuaternion(this.skirt.quaternion))
        .add(at);
    }
    if (this.veil) this.veil.value += dt;
    if (this.drape) {
      grab.copy(pelvis).invert();
      this.drape(
        [this.legR, this.legL].map((leg) =>
          [leg.from, leg.joint].map((v) => v.clone().sub(hipsAt).applyQuaternion(grab).sub(this.skirt.position)),
        ),
      );
    }

    // Schlagarm und Schläger. Die Schulter kommt der Hand entgegen.
    const reach = armScale(body),
      sR = rig.shoulder(0, vec(p, 'hand', t3), V(0, 0, 0)),
      sL = rig.shoulder(1, vec(p, 'free', t3), V(0, 0, 0)),
      y = vec(p, 'racket', this.rdir).normalize();
    this.armR.at.addVectors(sR, vec(p, 'hand', t3).multiplyScalar(reach));
    this.solve(this.armR, sR, this.freeWrist(this.armR, sR, vec(p, 'elbow'), dt));
    // Reicht der Schwenk nicht, gibt der Schläger nach. Im Treffpunkt kommt das nicht vor.
    const fore = V(0, 0, 0).subVectors(this.armR.joint, this.armR.at).normalize(),
      fold = fore.dot(y);
    if (fold > FOLD)
      y.addScaledVector(fore, -fold)
        .normalize()
        .multiplyScalar(Math.sqrt(1 - FOLD * FOLD))
        .addScaledVector(fore, FOLD);
    this.relaxHand(this.armR, 0);
    this.hold(this.armR);
    this.setArm(this.armR, sR, this.racket.parent ? 1 : 0.35);
    this.racket.position.copy(this.armR.at);
    const z = vec(p, 'face');
    z.addScaledVector(y, -z.dot(y));
    if (z.lengthSq() < 1e-3) z.set(1, 0, 0).addScaledVector(y, -y.x);
    z.normalize();
    this.racket.quaternion.setFromRotationMatrix(basis.makeBasis(V(0, 0, 0).crossVectors(y, z), y, z));

    // Linker Arm: frei oder mit am Schläger
    const grip = smooth(0, 1, num(p, 'grip', 0));
    this.offer = damp(this.offer ?? 0, (this.serving || this.tossing) && !this.swing ? 1 : 0, 9, dt);
    this.armL.at
      .addVectors(sL, vec(p, 'free', t3).multiplyScalar(reach))
      .lerp(t3.copy(this.armR.at).addScaledVector(y, num(p, 'grip', 1)), grip);
    this.solve(this.armL, sL, vec(p, 'freeElbow'));
    this.relaxHand(this.armL, this.offer * (1 - grip));
    if (grip > 0.01) this.hold(this.armL, grip);
    this.setArm(this.armL, sL, Math.max(grip * 0.9, this.offer * 0.3));
  }
}
