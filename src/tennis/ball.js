import * as THREE from 'three';
import { BALL_SIZE } from '../assets/ball-marker.js';
import { netHeight, COURT } from '../world/court.js';

export const G = 9.81,
  RADIUS = BALL_SIZE;
/** Wie der Ball je nach Untergrund abspringt: `bounce` nach oben, `grip` bremst zusätzlich nach vorn. Was hier fehlt, ist fest. */
const HARD = { bounce: 0.74, grip: 1 },
  /** An Wänden verliert der Ball fast alles: `back` prallt er zurück, `along` rutscht er weiter. So kommt er nie bis ins Feld zurück. */
  WALL = { back: 0.05, along: 0.45 },
  SURFACES = {
    sand: { bounce: 0.46, grip: 0.7 },
    clay: { bounce: 0.77, grip: 0.9 },
    grass: { bounce: 0.7, grip: 1 },
    // Das Wasser schluckt den Aufprall: Der Ball hüpft nur noch knöchelhoch bis kniehoch weiter
    puddle: { bounce: 0.32, grip: 0.62 },
  };

/** Wie viel vom Aufprall dieser Untergrund zurückgibt. */
export const bounceOf = (kind) => (SURFACES[kind] ?? HARD).bounce;

/** Ballphysik ohne Darstellung. Topspin wirkt als stärkere Schwerkraft bis zum ersten Aufprall. */
export class Ball {
  constructor(ground) {
    this.ground = ground;
    this.pos = new THREE.Vector3(0, 1, 0);
    this.vel = new THREE.Vector3();
    this.g = G;
    this.grip = 0.8;
    this.hop = 1;
    this.live = false;
    this.bounces = 0;
    this.wind = this.windZ = 0;
    this.impact = new THREE.Vector3();
  }

  /** `hop`: Wie hoch er abspringt, verglichen mit einem normalen Schlag. Unter 1 bleibt er flach. */
  launch(from, vel, g = G, grip = 0.8, hop = 1) {
    this.pos.copy(from);
    this.vel.copy(vel);
    this.g = g;
    this.grip = grip;
    this.hop = hop;
    this.live = true;
    this.bounces = 0;
    this.netted = this.rolling = false;
  }

  copy(b) {
    this.pos.copy(b.pos);
    this.vel.copy(b.vel);
    this.g = b.g;
    this.grip = b.grip;
    this.hop = b.hop;
    this.live = b.live;
    this.bounces = b.bounces;
    this.wind = b.wind;
    this.windZ = b.windZ;
    this.netted = b.netted;
    this.rolling = b.rolling;
    return this;
  }

  /** Exakter Flug mit konstanter Beschleunigung. Die Böe gilt bis zum nächsten Schlag. */
  advance(dt) {
    const p = this.pos,
      v = this.vel;
    p.x += (v.x + this.wind * dt * 0.5) * dt;
    p.z += (v.z + this.windZ * dt * 0.5) * dt;
    p.y += (v.y - this.g * dt * 0.5) * dt;
    v.x += this.wind * dt;
    v.z += this.windZ * dt;
    v.y -= this.g * dt;
  }

  /** Ein Zeitschritt. Bei 'bounce' steht der Kontakt in impact, der weitere Flug schon in pos. */
  step(dt) {
    if (!this.live || dt <= 0) return null;
    const p = this.pos,
      v = this.vel,
      x0 = p.x,
      y0 = p.y,
      z0 = p.z,
      vx = v.x,
      vy = v.y,
      vz = v.z;
    this.advance(dt);
    if (z0 !== 0 && z0 * p.z <= 0) {
      // v(t) ist linear. Der Mittelwert der beiden Geschwindigkeiten liefert die genaue Durchgangszeit.
      const t = crossing(z0, vz, this.windZ),
        y = y0 + (vy - 0.5 * this.g * t) * t,
        x = x0 + (vx + 0.5 * this.wind * t) * t;
      if (Math.abs(x) < COURT.postX && y < netHeight(x) + RADIUS * 0.4 && y > 0) {
        p.set(x, y, Math.sign(z0) * 0.06);
        v.set((vx + this.wind * t) * 0.15, Math.min(vy - this.g * t, 0) * 0.2, -(vz + this.windZ * t) * 0.07);
        this.netted = true;
        this.g = G;
        this.advance(dt - t);
        return 'net';
      }
    }
    let gr = this.ground(p.x, p.z);
    if (gr.kind === 'wall' && y0 < gr.y) {
      const side = this.ground(p.x, z0).kind === 'wall';
      v.x *= side ? -WALL.back : WALL.along;
      v.z *= side ? WALL.along : -WALL.back;
      p.set(x0, p.y, z0);
      this.g = G;
      return 'wall';
    }
    // Auch beim Aufsteigen kann der Ball seitlich in eine Schneebank geraten.
    if (v.y >= 0 && !absorbs(gr)) return null;
    // Eine Deckkante kann zwischen dem Kontakt und dem Ende des Zeitschritts liegen.
    if (p.y <= RADIUS && y0 >= RADIUS && gr.y < 0) {
      const t = fallTime(y0 - RADIUS, vy, this.g);
      const edge = this.ground(x0 + t * (vx + 0.5 * this.wind * t), z0 + t * (vz + 0.5 * this.windZ * t));
      if (edge.y === 0) gr = edge;
    }
    if (p.y > gr.y + RADIUS || (y0 < gr.y - 0.1 && !absorbs(gr))) return null;
    if (this.rolling && !absorbs(gr)) {
      p.y = gr.y + RADIUS;
      v.y = 0;
      const drag = Math.exp(-3.5 * dt);
      v.x *= drag;
      v.z *= drag;
      return null;
    }

    // Auf Schrägen hängt die Höhe selbst vom Auftreffpunkt ab. Schnitt mit der Flugbahn eingrenzen.
    let hit = Math.min(dt, fallTime(y0 - gr.y - RADIUS, vy, this.g));
    if (gr.slope || gr.y !== 0 || absorbs(gr)) {
      let lo = 0,
        hi = dt;
      for (let i = 0; i < 12; i++) {
        const t = (lo + hi) * 0.5,
          h = this.ground(x0 + t * (vx + 0.5 * this.wind * t), z0 + t * (vz + 0.5 * this.windZ * t)).y;
        if (y0 + t * (vy - 0.5 * this.g * t) > h + RADIUS) lo = t;
        else hi = t;
      }
      hit = hi;
    }
    const x = x0 + (vx + this.wind * hit * 0.5) * hit,
      z = z0 + (vz + this.windZ * hit * 0.5) * hit;
    gr = this.ground(x, z);
    if ((y0 < gr.y - 0.1 && !absorbs(gr)) || y0 + hit * (vy - 0.5 * this.g * hit) > gr.y + RADIUS + 0.001) return null;
    this.hitTime = hit;
    this.impact.set(x, gr.y + RADIUS, z);
    p.copy(this.impact);
    this.bounces++;
    if (absorbs(gr)) {
      p.y = gr.y;
      this.live = false;
      return gr.kind;
    }
    const s = SURFACES[gr.kind] ?? HARD,
      tilt = gr.slope?.(x, z),
      up = Math.max(0, this.g * hit - vy);
    v.y = up * (tilt?.bounce ?? s.bounce) * this.hop;
    v.x = (vx + this.wind * hit) * this.grip * s.grip;
    v.z = (vz + this.windZ * hit) * this.grip * s.grip;
    this.g = G;
    if (tilt) {
      v.x += tilt.x * up * 2;
      v.z += tilt.z * up * 2;
    }
    // Ein ausrollender Ball erzeugt keine Flut von weiteren Aufprallereignissen.
    if (v.y < 0.4 && this.bounces >= 2) {
      this.rolling = true;
      v.y = this.wind = this.windZ = 0;
    }
    this.advance(dt - hit);
    if (this.rolling) {
      p.y = this.impact.y;
      v.y = 0;
    }
    return 'bounce';
  }

  /** Die Vorschau enthält den echten Aufprall auch zwischen zwei Abtastpunkten. */
  predict(time = 2.5, dt = 1 / 60) {
    if (!(dt > 0) || !Number.isFinite(time)) return [];
    const b = new Ball(this.ground).copy(this),
      out = [];
    for (let t = 0; t <= time && b.live; t += dt) {
      out.push({ t, x: b.pos.x, y: b.pos.y, z: b.pos.z, bounces: b.bounces });
      const e = b.step(dt);
      if (e === 'wall' && !b.bounces) break;
      if (e === 'bounce' && t + b.hitTime <= time) {
        out.push({ t: t + b.hitTime, x: b.impact.x, y: b.impact.y, z: b.impact.z, bounces: b.bounces });
        if (b.bounces >= 2) break;
      }
    }
    return out;
  }
}

const absorbs = (gr) => gr.kind === 'water' || gr.kind === 'snow';
const fallTime = (height, vy, g) => Math.max(0, (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * height))) / g);
// Die erste positive Nullstelle. Auch mit anfangs ruhendem Ball oder nach einer Windumkehr.
function crossing(z, vz, az) {
  const d = Math.sqrt(Math.max(0, vz * vz - 2 * az * z));
  return z * vz > 0 ? (-vz - Math.sign(z) * d) / az : (-2 * z) / (vz - Math.sign(z) * d);
}

/**
 * Startgeschwindigkeit, damit der Ball von `from` aus bei `to` aufkommt. Mit `to.y` trifft er dort in dieser Höhe.
 * `speed` ist das Wunschtempo; der Bogen wird so weit erhöht, bis das Netz mit `clearance` Metern überquert wird.
 */
export function solveShot(
  from,
  to,
  { speed = 22, g = G * 1.45, clearance = 0.3, wind = 0, windZ = 0, minTime = 0 } = {},
) {
  let T = Math.max(1e-4, minTime, Math.hypot(to.x - from.x, to.z - from.z) / speed);
  const v = new THREE.Vector3();
  for (let i = 0; i < 60; i++) {
    v.set(
      (to.x - from.x - 0.5 * wind * T * T) / T,
      ((to.y ?? RADIUS) - from.y + 0.5 * g * T * T) / T,
      (to.z - from.z - 0.5 * windZ * T * T) / T,
    );
    if (from.z * to.z >= 0) break;
    const tn = crossing(from.z, v.z, windZ),
      y = from.y + v.y * tn - 0.5 * g * tn * tn;
    if (y > netHeight(from.x + (v.x + 0.5 * wind * tn) * tn) + clearance || i === 59) break;
    T *= 1.035;
  }
  return { vel: v, time: T };
}
