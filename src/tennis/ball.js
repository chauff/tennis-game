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
    this.wind = 0;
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
    this.netted = false;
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
    this.netted = b.netted;
    return this;
  }

  /** Ein Zeitschritt. Gibt ein Ereignis zurück: 'bounce', 'wall', 'water', 'snow', 'net' oder null. */
  step(dt) {
    if (!this.live) return null;
    const p = this.pos,
      v = this.vel,
      z0 = p.z,
      y0 = p.y,
      x0 = p.x;
    let ev = null;
    v.x += this.wind * dt;
    p.x += v.x * dt;
    p.z += v.z * dt;
    p.y += v.y * dt - 0.5 * this.g * dt * dt;
    v.y -= this.g * dt;
    if (z0 * p.z < 0 || (p.z === 0 && z0 !== 0)) {
      const t = z0 / (z0 - p.z),
        y = y0 + (p.y - y0) * t,
        x = x0 + (p.x - x0) * t;
      if (Math.abs(x) < COURT.postX && y < netHeight(x) + RADIUS * 0.4 && y > 0) {
        p.set(x, y, Math.sign(z0) * 0.06);
        v.set(v.x * 0.15, Math.min(v.y, 0) * 0.2, -v.z * 0.07);
        this.netted = true;
        this.g = G;
        ev = 'net';
      }
    }
    const gr = this.ground(p.x, p.z);
    // Kommt er von oben, springt er auf der Mauer auf wie auf jedem festen Boden
    if (gr.kind === 'wall' && y0 < gr.y) {
      const side = this.ground(p.x, z0).kind === 'wall';
      v.x *= side ? -WALL.back : WALL.along;
      v.z *= side ? WALL.along : -WALL.back;
      p.set(x0, p.y, z0);
      this.g = G;
      return 'wall';
    }
    if (p.y < gr.y + RADIUS && v.y < 0) {
      if (gr.kind === 'water') {
        if (p.y < gr.y) {
          this.live = false;
          this.bounces++;
          return 'water';
        }
      } else if (gr.kind === 'snow') {
        p.y = gr.y;
        this.live = false;
        this.bounces++;
        return 'snow';
      } else if (y0 > gr.y - 0.1) {
        const s = SURFACES[gr.kind] ?? HARD,
          fall = v.y + this.g * dt,
          k = (fall + Math.sqrt(Math.max(0, fall * fall + 2 * this.g * (y0 - gr.y - RADIUS)))) / (this.g * dt),
          hit = k > 0 && k <= 1 ? k : 1,
          x = x0 + (p.x - x0) * hit,
          z = z0 + (p.z - z0) * hit;
        // Unebener Boden: Die Schräge am genauen Aufprallpunkt lenkt den Ball ab. Vorhersage und Flug rechnen dadurch dasselbe.
        const tilt = gr.slope?.(x, z),
          up = -v.y;
        p.y = gr.y + RADIUS;
        v.y = up * (tilt?.bounce ?? s.bounce) * this.hop;
        v.x *= this.grip * s.grip;
        v.z *= this.grip * s.grip;
        this.g = G;
        this.bounces++;
        if (tilt) {
          v.x += tilt.x * up * 2;
          v.z += tilt.z * up * 2;
        }
        if (Math.abs(v.y) < 0.4) v.y = 0;
        return 'bounce';
      }
    }
    return ev;
  }

  /** Flugbahn der nächsten `time` Sekunden als Liste aus { t, x, y, z, bounces }. Trifft er vor dem Aufkommen eine Wand, ist er aus und die Liste endet dort. */
  predict(time = 2.5, dt = 1 / 60) {
    const b = new Ball(this.ground).copy(this),
      out = [];
    for (let t = 0; t <= time && b.live; t += dt) {
      out.push({ t, x: b.pos.x, y: b.pos.y, z: b.pos.z, bounces: b.bounces });
      if (b.step(dt) === 'wall' && !b.bounces) break;
    }
    return out;
  }
}

/**
 * Startgeschwindigkeit, damit der Ball von `from` aus bei `to` aufkommt. Mit `to.y` trifft er dort in dieser Höhe.
 * `speed` ist das Wunschtempo; der Bogen wird so weit erhöht, bis das Netz mit `clearance` Metern überquert wird.
 */
export function solveShot(from, to, { speed = 22, g = G * 1.45, clearance = 0.3, wind = 0, minTime = 0 } = {}) {
  let T = Math.max(minTime, Math.hypot(to.x - from.x, to.z - from.z) / speed);
  const v = new THREE.Vector3();
  for (let i = 0; i < 60; i++) {
    v.set(
      (to.x - from.x - 0.5 * wind * T * T) / T,
      ((to.y ?? RADIUS) - from.y + 0.5 * g * T * T) / T,
      (to.z - from.z) / T,
    );
    if (from.z * to.z >= 0) break;
    const tn = (from.z / (from.z - to.z)) * T,
      y = from.y + v.y * tn - 0.5 * g * tn * tn;
    if (y > netHeight(from.x + v.x * tn) + clearance) break;
    T *= 1.035;
  }
  return { vel: v, time: T };
}
