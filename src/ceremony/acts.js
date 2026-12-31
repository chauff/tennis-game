import * as THREE from 'three';
import { createBalloons } from '../assets/show/balloons.js';
import { createBallRain } from '../assets/show/balls.js';
import { createTennisBall } from '../assets/tennis-ball.js';
import { createTrophy } from '../assets/trophy.js';
import { clamp, lerp, smoothstep } from '../core/noise.js';

const v = new THREE.Vector3(),
  w = new THREE.Vector3(),
  X = new THREE.Vector3(),
  Y = new THREE.Vector3(),
  Z = new THREE.Vector3(),
  m = new THREE.Matrix4(),
  spread = (k) => (Math.random() + Math.random() - 1) * k;

/**
 * Überraschungen der Siegesshow, jeder Sieg zeigt eine andere. `show` ist die `Victory` und stellt Himmel, Schwarm, Funken und Töne.
 * Ein Akt liefert `seconds` (so lange dauert er, bevor die Tafel kommt) und `play(t, dt)` ab seinem Beginn, auch danach weiter.
 * Er darf `show.view` verschieben: `back` Kamera weiter weg, `up` höher, `tilt` Blick weiter nach oben (Radiant).
 */
export const ACTS = {
  /** Ein Riesenball fällt vom Himmel, springt über den Platz und platzt in Hunderte Bälle. */
  balls(show) {
    const { place } = show.world,
      R = 1.25,
      G = 15,
      giant = new THREE.Group(),
      ball = createTennisBall({ ...place.ball, shine: 0.95 }, R),
      rain = createBallRain({
        look: place.ball,
        ground: place.ground,
        onSplash: (p) => place.onWater?.(p.x, p.z, 0.3),
      }),
      p = new THREE.Vector3(0.6, 24, -9),
      speed = new THREE.Vector3(-0.35, -6, 1.5);
    let bounces = 0,
      squash = 0,
      more = 0,
      tick = 0;
    giant.add(ball);
    giant.visible = false;
    show.add({ object: giant });
    show.add(rain);
    const pop = () => {
      giant.visible = false;
      show.boom(p, 1);
      show.trail.spill(p, 160, 9);
      for (let i = 0; i < 170; i++) {
        v.set(spread(1), spread(1), spread(1)).normalize();
        rain.drop(
          w.copy(p).addScaledVector(v, R * 0.8),
          v.multiplyScalar(3 + Math.random() * 5).add(X.set(0, 4.5, 1.6)),
        );
      }
    };
    return {
      seconds: 4.4,
      play(t, dt) {
        if (bounces < 3) {
          giant.visible = true;
          speed.y -= G * dt;
          p.addScaledVector(speed, dt);
          if (p.y < R && speed.y < 0) {
            p.y = R;
            bounces++;
            squash = 0.3;
            show.thud(p, bounces === 1 ? 1 : 0.7);
            speed.y = [8.6, 7.4, 0][bounces - 1];
            if (bounces === 3) pop();
          }
          squash *= Math.exp(-7 * dt);
          giant.position.copy(p);
          giant.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
          ball.rotation.x += dt * 2.6;
          ball.rotation.z += dt * 0.7;
        } else if (t < 8.5 && (more -= dt) < 0) {
          // danach regnet es noch ein paar Sekunden weiter
          more = 0.045;
          rain.drop(v.set(spread(5), 13 + Math.random() * 3, -4 + spread(7)), w.set(spread(0.6), -4, spread(0.6)));
        }
        rain.update(dt);
        if (rain.hits && (tick -= dt) < 0) {
          tick = 0.05 + Math.random() * 0.05;
          show.play(`bounce-${show.floor}`, 0.14 + Math.random() * 0.16);
          rain.hits = 0;
        }
      },
    };
  },

  /** Ein haushoher Pokal schlägt auf dem Platz ein und spuckt Gold. */
  trophy(show) {
    const cup = createTrophy(show.renderer, { name: show.name, year: show.year, sky: show.world.atmosphere.horizon }),
      o = cup.object,
      size = 9,
      base = 0.2 * size,
      at = new THREE.Vector3(0, 0, -5.4);
    o.visible = false;
    show.add(cup);
    let landed = -1;
    return {
      seconds: 4.6,
      play(t, dt) {
        o.visible = true;
        cup.gain = show.dusk.gain * 1.25;
        const fall = 0.95,
          h = t < fall ? 17 * (1 - (t / fall) ** 2) : 0,
          s = t - fall;
        if (s >= 0 && landed < 0) {
          landed = 0;
          show.thud(at, 1.6);
          show.fountains.power = 1;
        }
        // Beim Einschlag staucht er sich und federt nach
        const wobble = s > 0 ? Math.exp(-s * 3.4) * Math.cos(s * 17) : 0;
        o.scale.set(size * (1 + 0.13 * wobble), size * (1 - 0.2 * wobble), size * (1 + 0.13 * wobble));
        o.position.set(at.x, base * (1 - 0.2 * wobble) + h, at.z);
        o.rotation.set(0.06 * wobble, smoothstep(0.6, 3, s) * (s - 0.6) * 0.32, 0.09 * wobble);
        if (s > 0.35 && s < 7 && (landed -= dt) < 0) {
          landed = 0.04;
          v.set(at.x, 0.44 * size, at.z);
          show.trail.spill(v, 5, 3.4);
          show.paper?.burst(v.toArray(), [spread(1), 9, 1.6], 5);
        }
      },
    };
  },

  /** Luftballons schweben herab, und der Sieger hebt mitsamt Pokal ab. */
  balloons(show) {
    const bunch = createBalloons({ count: 28 }),
      { root } = show.hero,
      { back } = show.view,
      home = root.position.clone();
    bunch.object.visible = false;
    show.add(bunch);
    return {
      seconds: 5,
      play(t, dt) {
        bunch.object.visible = true;
        const come = smoothstep(0, 1.7, t),
          rise = smoothstep(1.9, 5.6, t),
          s = Math.max(0, t - 1.9),
          drift = clamp(s / 2);
        if (t > 1.6 && !this.off) {
          this.off = true;
          show.call('whoop', { level: 0.35, far: 0.1, side: 0 });
          show.friend?.feel('wonder');
        }
        root.position.set(home.x + Math.sin(s * 0.5) * 0.35 * drift, home.y + 1.6 * rise + Math.sin(s * 1.5) * 0.09 * drift, home.z - 0.5 * rise); // prettier-ignore
        root.rotation.x = 0.1 * Math.sin(s * 1.15) * drift;
        root.rotation.z = 0.09 * Math.sin(s * 0.9 + 1) * drift;
        root.rotation.y = 0.4 * Math.sin(s * 0.35) * drift;
        show.hero.dangle = drift;
        root.updateMatrixWorld();
        show.grip(bunch.knot);
        bunch.knot.y += lerp(9.5, 0, come);
        bunch.update(dt);
        show.view.back = back + 2.6 * smoothstep(0.4, 3, t);
        show.view.tilt = 0.09 * smoothstep(0.2, 2.6, t);
        // Das Lichtbild macht den Ballons Platz
        show.raise = 6.2 * smoothstep(0, 2.4, t);
      },
    };
  },

  /** Der Schwarm wird lebendig: Ein Vogel aus Licht fliegt über den Platz und dicht über die Kamera hinweg. */
  flight(show) {
    const { swarm, home } = show,
      way = new THREE.CatmullRomCurve3(
        [
          home.toArray(),
          [2.6, 8.6, -10],
          [2.2, 6, -6],
          [0.2, 4.8, 0],
          [-0.3, 4.3, 6],
          [-0.7, 6.2, 11],
          [-0.5, 10, 11.5],
          [0, 12.4, 5],
          [0.1, 11.6, -3],
          home.toArray(),
        ].map((p) => new THREE.Vector3(...p)),
      ),
      o = swarm.object,
      upright = new THREE.Quaternion(),
      face = new THREE.Quaternion(),
      last = 4.3;
    let back = false,
      call = false;
    return {
      seconds: 5.6,
      /** Der Vogel ist das zweite Bild, das eigentliche kommt erst nach dem Flug. */
      picture: show.style.creature ?? 'phoenix',
      play(t, dt) {
        const k = clamp((t - 1.3) / last),
          e = k * k * (3 - 2 * k) * 0.35 + k * 0.65,
          fly = smoothstep(1.1, 1.9, t) * (1 - smoothstep(last + 0.7, last + 1.3, t));
        swarm.flap = t > 0.7 && t < last + 0.6 ? 1 : 0;
        if (t > last + 1.4) {
          show.fly = 0;
          return;
        }
        show.fly = fly;
        way.getPointAt(e, v);
        way.getTangentAt(e, Y);
        // Kopf voran, der Rücken nach oben, in Kurven neigt er sich
        X.crossVectors(Y, Z.set(clamp(-Y.x * 0.8, -0.6, 0.6), 1, 0)).normalize();
        Z.crossVectors(X, Y).normalize();
        face.setFromRotationMatrix(m.makeBasis(X, Y, Z));
        o.position.lerpVectors(home, v, fly);
        o.quaternion.slerpQuaternions(upright, face, fly);
        if (fly > 0.5 && t < last + 0.4) show.trail.spill(o.position, Math.round(dt * 220), 1.6);
        if (t > 2.2 && !call) {
          call = true;
          show.salute(3);
          show.call('rocket', { level: 0.5, far: 0, side: 0 });
        }
        if (t > last + 0.2 && !back) {
          back = true;
          swarm.show(show.second, 1.3);
          swarm.flash = 0.6;
        }
      },
    };
  },
};
/** In dieser Reihenfolge wechseln sie sich ab. */
export const ACT_ORDER = ['balls', 'flight', 'trophy', 'balloons'];
