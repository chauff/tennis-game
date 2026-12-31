import * as THREE from 'three';
import { hairMaterial } from '../tennis/head/hair.js';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import { between } from './helpers.js';
import { V, joint, loft, softShadow } from './animal.js';
import { atRest, furMaterial } from './creature/fur.js';
import { earGeometry, lockGeometry, sculpt } from './creature/sculpt.js';
import { bindToChain, createTube } from './creature/tube.js';
import { createBursts } from './burst.js';

/** Fellfarben. white: Weiß an Brust, Schnauze, Pfoten und Schwanzspitze (0..1). */
export const DOGS = {
  gold: { fur: '#b98546', pale: '#e3c48e', white: 0.45, eye: '#2a1a0e' },
  husky: { fur: '#3d434c', pale: '#eceae6', white: 1, eye: '#5fa8d8', mask: true },
  schlittenhund: { fur: '#7a5a42', pale: '#f0e8dc', white: 1, eye: '#4a2c14', mask: true },
  collie: { fur: '#1b191b', pale: '#e9e4da', white: 1, eye: '#4a2c14' },
  westie: { fur: '#e6e1d6', pale: '#f7f4ec', white: 1, eye: '#1c120a' },
  dackel: { fur: '#4a2412', pale: '#a8622e', white: 1, eye: '#1c120a' },
  podenco: { fur: '#b5602c', pale: '#f1ebdf', white: 1, eye: '#5a3a18', mask: true },
};

/** Länge eines Galoppsprungs in Metern. */
const LEAP = 1.25;

/** Ein Hund, Schulterhöhe 56 cm, Blickrichtung -z. `pose({ phase, run, walk, bow, dig, wag, look, nod, sniff, time })`: run 0..1 Galopp, walk 0..1 Schritt, sniff 1 = Nase am Boden, bow 1 = Vorderkörper unten, dig 1 = gräbt. */
export function createDog(shared, coat = 'gold') {
  const c = DOGS[coat],
    // Huskys: Stehohren, helles Gesicht und eine Rute, die über den Rücken rollt
    spitz = !!c.mask,
    root = new THREE.Group(),
    torso = new THREE.Group(),
    head = new THREE.Group();
  root.add(torso, head);
  const fur = (key, flow, pattern, side = THREE.FrontSide) =>
      furMaterial(shared, {
        key: `dog-${key}${spitz ? '-spitz' : ''}`,
        flow,
        side,
        color: c.fur,
        roughness: 0.9,
        hair: spitz ? 5 : 3.6,
        relief: 0.0025,
        down: 0.9,
        uniforms: { cPale: { value: new THREE.Color(c.pale) }, uWhite: { value: c.white } },
        pars: 'uniform vec3 cPale; uniform float uWhite;',
        pattern: `vec4 m = texture2D(uNoise, vL.zy * 1.3 + vL.x); float pale; ${pattern} col *= .84 + .36 * n.r; col = mix(col, cPale, clamp(pale, 0., 1.) * uWhite);`,
      }),
    // Bauch, Brust und Pfoten hell
    BODY =
      'float rag = (m.g - .5) * .07; pale = smoothstep(.43, .37, vL.y + rag) * smoothstep(.3, .34, vL.y) * step(-.32, vL.z) * step(vL.z, .2) + smoothstep(-.27, -.33, vL.z + rag) * smoothstep(.64, .54, vL.y) + smoothstep(.2, .1, vL.y + rag);',
    bodyFur = fur('body', 'z', BODY),
    legFur = fur('body', 'y', BODY),
    headFur = fur(
      'head',
      'z',
      spitz
        ? 'pale = smoothstep(.02, -.01, vL.y - abs(vL.x) * .25 + smoothstep(-.06, -.1, vL.z) * -.03) * smoothstep(.03, -.03, vL.z);'
        : 'pale = (smoothstep(-.06, -.1, vL.z + abs(vL.x) * .5) + smoothstep(.016, .006, abs(vL.x)) * smoothstep(.0, -.04, vL.z)) * .85;',
      THREE.DoubleSide,
    ),
    shag = hairMaterial(c.fur),
    paleShag = hairMaterial(new THREE.Color(c.fur).lerp(new THREE.Color(c.pale), c.white)),
    dark = new THREE.MeshStandardMaterial({ color: '#0d0b0b', roughness: 0.25 }),
    iris = new THREE.MeshStandardMaterial({ color: c.eye, roughness: 0.06 }),
    pink = new THREE.MeshStandardMaterial({ color: '#c9696a', roughness: 0.4 });
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  /** Bewegliches Glied, dessen Punkte jedes Bild neu gerechnet werden. */
  const skin = (tube) => {
    add(root, tube.geometry, legFur).frustumCulled = false;
    return tube;
  };
  add(
    torso,
    atRest(
      sculpt(
        loft(
          [
            [0.345, 0.5, 0, 0],
            [0.32, 0.5, 0.07, 0.08],
            [0.21, 0.5, 0.102, 0.11],
            [0.03, 0.492, 0.105, 0.108],
            [-0.15, 0.462, 0.122, 0.15],
            [-0.28, 0.475, 0.112, 0.158],
            [-0.37, 0.5, 0.075, 0.11],
            [-0.41, 0.51, 0, 0],
          ],
          28,
        ),
        [
          [[0.08, 0.5, -0.22], [0.06, 0.12, 0.07], 0.012],
          [[0.07, 0.52, 0.22], [0.06, 0.09, 0.09], 0.01],
          [[0.1, 0.46, 0.08], [0.06, 0.07, 0.07], -0.012],
          [[0, 0.62, -0.24], [0.04, 0.05, 0.1], 0.012],
        ],
      ),
    ),
    bodyFur,
  );
  const neck = skin(
    createTube(
      [
        [0, 0.088, 0.122],
        [0.45, 0.076, 0.1],
        [0.8, 0.063, 0.078],
        [1.0, 0.048, 0.056],
      ],
      { seg: 16, rings: 7, soft: 0.2 },
    ),
  );
  add(
    head,
    atRest(
      sculpt(
        loft(
          [
            [0.075, 0, 0, 0],
            [0.058, 0.002, 0.045, 0.047],
            [0.012, 0.012, 0.068, 0.064],
            [-0.04, 0.004, 0.059, 0.055],
            [-0.078, -0.014, 0.037, 0.039],
            [-0.135, -0.022, 0.029, 0.032],
            [-0.17, -0.02, 0.024, 0.026],
            [-0.187, -0.016, 0, 0],
          ],
          24,
        ),
        [
          [[0.03, 0.045, -0.055], [0.017, 0.013, 0.02], 0.008], // Brauen
          [[0.036, 0.026, -0.066], [0.013, 0.01, 0.014], -0.007],
          [[0, 0.02, -0.088], [0.02, 0.018, 0.02], -0.007], // Stopp
          [[0.05, -0.02, -0.03], [0.02, 0.025, 0.03], 0.008], // Backen
          [[0.018, -0.036, -0.14], [0.016, 0.014, 0.035], 0.006], // Lefzen
          [[0.03, -0.042, -0.13], [0.03, 0.0035, 0.04], -0.006],
        ],
      ),
    ),
    headFur,
  );
  add(
    head,
    sculpt(new THREE.SphereGeometry(1, 16, 12).scale(0.017, 0.0125, 0.013), [[[0.009, -0.002, -0.011], 0.004, -0.005]]),
    dark,
    0,
    -0.004,
    -0.183,
  );
  const tongue = add(head, new THREE.SphereGeometry(1, 12, 8).scale(0.014, 0.004, 0.034), pink, 0, -0.056, -0.152);
  tongue.rotation.x = -0.75;
  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.0105, 14, 10), iris, s * 0.0315, 0.027, -0.0605);
    add(head, new THREE.SphereGeometry(0.0056, 10, 8), dark, s * 0.0342, 0.0275, -0.0667);
    if (spitz) add(head, atRest(earGeometry(0.085, 0.056, { cup: 0.45, point: 0.9 }), 0, 0.1, 0.1), headFur, s * 0.042, 0.052, 0.008).rotation.set(-0.12, -s * 0.35, -s * 0.2); // prettier-ignore
    // Hängeohren
    else add(head, atRest(earGeometry(0.115, 0.075, { cup: 0.15, point: 0.1, bend: -0.12 }), 0, 0.1, 0.1), headFur, s * 0.05, 0.052, -0.004).rotation.set(-0.2, -s * 1.35, -s * 2.6, 'ZYX'); // prettier-ignore
  }
  const leg = (rows) => skin(createTube(rows, { seg: 11, rings: 6, soft: 0.2 })),
    legs = [
      [-1, 1, 0.46],
      [1, 1, 0.58],
      [-1, 0, 0],
      [1, 0, 0.14],
    ].map(([side, hind, shift]) => ({
      side,
      hind,
      shift,
      tube: hind
        ? leg([
            [0, 0.05, 0.09],
            [0.5, 0.052, 0.086],
            [0.9, 0.044, 0.064],
            [1.3, 0.031, 0.042],
            [1.8, 0.02, 0.028],
            [2, 0.02, 0.03, 0.003],
            [2.3, 0.0175, 0.021],
            [3, 0.023, 0.026],
          ])
        : leg([
            [0, 0.04, 0.076],
            [0.5, 0.042, 0.062],
            [0.9, 0.031, 0.04],
            [1.2, 0.026, 0.031],
            [1.7, 0.021, 0.024],
            [2, 0.024, 0.027],
          ]),
      points: Array.from({ length: hind ? 4 : 3 }, () => V()),
      paw: add(
        root,
        atRest(
          sculpt(new THREE.SphereGeometry(1, 16, 10).scale(0.03, 0.021, 0.043), [
            [[0.007, 0.008, -0.04], [0.006, 0.014, 0.016], 0.005],
            [[0.022, 0.004, -0.03], [0.006, 0.014, 0.016], 0.004],
            [[0.0145, 0.008, -0.036], [0.003, 0.014, 0.016], -0.004],
          ]),
        ),
        legFur,
      ),
    }));
  // Rute: ein Kern und lange Haare, die mitschwingen
  const TAIL = 7,
    rope = Array.from({ length: TAIL + 1 }, () => V()),
    tail = skin(createTube([[0, 0.026, 0.026], [2, 0.028, 0.03], [4.5, 0.03, 0.034], [6.3, 0.022, 0.024], [7, 0.008, 0.008]], { seg: 10, rings: 3, soft: 0.5 })), // prettier-ignore
    // In der Form ist y die Stelle auf der Rute; beim Retriever hängt unten eine lange Fahne
    plume = bindToChain(
      lockGeometry(
        Array.from({ length: 46 }, (_, k) => {
          const t = 0.4 + (k / 46) * 5.4,
            q = k * 2.4,
            x = Math.cos(q),
            z = Math.sin(q),
            far = (0.02 + 0.022 * Math.sin(Math.min(1, t / 5) * 2.6)) * (1 + (spitz ? 0.25 : Math.max(0, z) * 1.5)),
            L = 1.5 + 0.35 * Math.sin(k * 12.9);
          return { path: [V(x * 0.014, t, z * 0.014), V(x * (0.016 + far * 0.6), t + L * 0.35, z * (0.016 + far * 0.6)), V(x * (0.014 + far), t + L * 0.75, z * (0.014 + far)), V(x * far, t + L * 1.15, z * far)], width: 0.04, out: V(x, 0, z), shade: 1.15 }; // prettier-ignore
        }),
      ),
    ),
    blob = softShadow(0.5, 1.05);
  add(root, plume.geometry, spitz ? shag : paleShag).frustumCulled = false;
  root.add(blob);

  const base = V(),
    tip = V(),
    foot = V(),
    top = V(),
    q = V();
  function pose({ phase = 0, run = 0, walk = 0, sniff = 0, bow = 0, dig = 0, wag = 0.5, look = 0, nod = 0, time = 0 }) {
    const w = phase * Math.PI * 2,
      down = Math.max(bow, dig * 0.45);
    torso.position.set(
      0,
      0.075 * run * Math.max(0, Math.sin(w + 0.9)) - 0.05 * down + 0.008 * walk * Math.sin(w * 2),
      0,
    );
    torso.rotation.set(0.17 * run * Math.sin(w - 0.4) - 0.5 * down, 0, 0.02 * Math.sin(time * 9) * wag * (1 - run));
    torso.updateMatrix();
    base.set(0, 0.53, -0.3).applyMatrix4(torso.matrix);
    tip.set(0, 0.7, -0.47).applyMatrix4(torso.matrix);
    // Im Lauf streckt sich der Hals nach vorn, beim Graben steckt die Nase im Loch
    tip.y += -0.07 * run + 0.13 * bow - 0.24 * dig;
    tip.z += -0.06 * run;
    tip.y -= 0.42 * sniff - 0.012 * walk * Math.sin(w * 2 + 1);
    tip.z -= 0.1 * sniff;
    tip.x -= Math.sin(look) * 0.08;
    tip.y = Math.max(0.13, tip.y);
    neck.pose([base, tip]);
    head.position.copy(tip);
    head.rotation.set(
      nod + 0.06 * run - 0.75 * dig + 0.1 * bow - 0.55 * sniff,
      look,
      0.05 * Math.sin(time * 1.7),
      'YXZ',
    );
    tongue.visible = dig < 0.5;
    for (const l of legs) {
      // Im Schritt setzen die Beine der Reihe nach auf: hinten links, vorn links, hinten rechts, vorn rechts
      const gait = walk > run,
        shift = gait ? (l.hind ? 0 : 0.75) + (l.side > 0 ? 0.5 : 0) : l.shift,
        ground = gait ? 0.62 : 0.38,
        u = (((phase + shift) % 1) + 1) % 1,
        stance = u < ground,
        k = stance ? u / ground : (u - ground) / (1 - ground),
        x = l.side * 0.075;
      let dz = (stance ? k - 0.5 : 0.5 - smoothstep(0, 1, k)) * (gait ? 0.3 * walk : 0.56 * run),
        lift = (stance ? 0 : Math.sin(k * Math.PI)) * (gait ? 0.07 * walk : 0.17 * run);
      if (!l.hind && dig > 0) {
        // Vorderpfoten scharren abwechselnd nach hinten
        const e = (((time * 3.2 + (l.side > 0 ? 0.5 : 0)) % 1) + 1) % 1;
        dz += dig * (e < 0.4 ? lerp(0.05, -0.17, e / 0.4) : lerp(-0.17, 0.05, (e - 0.4) / 0.6));
        lift += dig * (e < 0.4 ? Math.sin((e / 0.4) * Math.PI) * 0.12 : 0);
      }
      if (l.hind) {
        top.set(l.side * 0.078, 0.47, 0.23).applyMatrix4(torso.matrix);
        foot.set(x, 0.022 + lift, 0.29 + dz);
        const hock = l.points[2].set(x, foot.y + 0.13 - 0.03 * lift, foot.z + 0.065 + lift * 0.45);
        l.points[1].copy(joint(top, hock, 0.19, 0.19, -1));
      } else {
        top.set(l.side * 0.08, 0.44, -0.25).applyMatrix4(torso.matrix);
        foot.set(x, 0.022 + lift, -0.27 + dz - 0.17 * bow);
        q.copy(foot);
        const elbow = joint(top, q, 0.2, 0.225, 1);
        elbow.y = Math.max(0.05, elbow.y);
        l.points[1].copy(elbow);
      }
      l.points[0].copy(top);
      l.points.at(-1).copy(foot);
      l.tube.pose(l.points);
      l.paw.position.set(foot.x, foot.y, foot.z - 0.014);
      l.paw.rotation.x = -lift * 5;
    }
    top.set(0, 0.55, 0.31).applyMatrix4(torso.matrix);
    let up = spitz ? lerp(1.5, 0.9, run) : lerp(0.75, 0.12, run) + 0.35 * bow,
      yaw = 0;
    const seg = 0.062;
    rope[0].copy(top);
    for (let i = 0; i < TAIL; i++) {
      up += spitz ? 0.34 : lerp(0.12, 0.05, run) * (i < 4 ? 1 : -1);
      yaw += wag * 0.2 * Math.sin(time * 15 - i * 0.55) * (1 - run * 0.7);
      rope[i + 1].set(
        rope[i].x + Math.sin(yaw) * Math.cos(up) * seg,
        rope[i].y + Math.sin(up) * seg,
        rope[i].z + Math.cos(yaw) * Math.cos(up) * seg,
      );
    }
    tail.pose(rope);
    plume.pose(rope);
  }
  pose({});
  return { object: root, pose };
}

/**
 * Zwei Hunde, die miteinander spielen: Sie jagen sich im Kreis, bleiben stehen, fordern sich mit dem Vorderkörper am Boden auf oder graben ein Loch.
 * path: Rundweg als [[x, z], …], coats: Fell aus DOGS, speed: Meter pro Sekunde, sand: Farbe des Sands, den sie hochwerfen.
 */
export function createDogs(
  { path, coats = ['gold', 'collie'], speed = 5.2, size = 1.12, sand = '#cdb68a' },
  { shared, place, sound },
) {
  const object = new THREE.Group(),
    dust = createBursts(object, { color: sand, glow: '#4a3d28', count: 70 }),
    curve = new THREE.CatmullRomCurve3(
      path.map(([x, z]) => V(x, 0, z)),
      true,
      'centripetal',
    ),
    len = curve.getLength(),
    at = V(),
    ahead = V(),
    dogs = coats.map((coat, i) => {
      const d = createDog(shared, coat);
      d.object.scale.setScalar(size);
      object.add(d.object);
      return {
        ...d,
        i,
        s: len - i * 1.6,
        v: 0,
        phase: i * 0.3,
        turn: null,
        y: 0,
        now: { run: 0, bow: 0, dig: 0, look: 0 },
        puff: 0,
      };
    });
  let mood = 'chase',
    left = between([5, 9]),
    dir = 1,
    digger = 0;
  const bark = () => sound?.call('bark', { at, level: between([0.3, 0.5]) });
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    next = () => {
      if (mood === 'chase') {
        mood = Math.random() < 0.5 ? 'bow' : 'dig';
        digger = Math.random() < 0.5 ? 0 : 1;
        left = mood === 'dig' ? between([4, 7]) : between([1.8, 3.4]);
        // Die tiefe Verbeugung ist eine Aufforderung zum Spielen
        if (mood === 'bow') bark();
      } else {
        mood = 'chase';
        left = between([5, 11]);
        // Mal jagt der eine, mal der andere
        if (Math.random() < 0.5) dir = -dir;
        if (Math.random() < 0.5) bark();
      }
    };
  return {
    object,
    dogs,
    update(dt, time) {
      if ((left -= dt) < 0) next();
      dust.update(dt);
      const gap = ((((dogs[0].s - dogs[1].s) * dir) % len) + len) % len;
      for (const d of dogs) {
        const chase = mood === 'chase',
          front = d.i === 0,
          // Der Verfolger holt auf und lässt sich wieder abschütteln
          want = chase ? speed * (0.86 + 0.14 * Math.sin(time * 0.9)) * (front ? 1 : clamp(gap / 1.5, 0.45, 1.25)) : 0;
        d.v = damp(d.v, want, chase ? 2.6 : 4.5, dt);
        d.s += d.v * dir * dt;
        const run = clamp(d.v / (speed * 0.6)),
          u = (((d.s / len) % 1) + 1) % 1;
        curve.getPointAt(u, at);
        curve.getPointAt((u + (0.3 * dir) / len + 1) % 1, ahead);
        // Beim Spielen im Stand schauen sie sich an
        const other = dogs[1 - d.i].object.position,
          target = run > 0.25 || chase ? ahead : other,
          yaw = Math.atan2(at.x - target.x, at.z - target.z),
          aim = !chase && mood === 'dig' && digger === d.i ? yaw + 1.2 : yaw;
        d.turn = d.turn === null ? aim : d.turn + wrap(aim - d.turn) * (1 - Math.exp(-7 * dt));
        d.y = damp(d.y, place.ground(at.x, at.z).y, 14, dt);
        d.object.position.set(at.x, d.y, at.z);
        d.object.rotation.y = d.turn;
        d.phase += (d.v * dt) / (LEAP * size);
        const digs = mood === 'dig' && digger === d.i && run < 0.2,
          bows =
            !chase &&
            !digs &&
            run < 0.2 &&
            (mood === 'bow' ? Math.sin(time * 2.4 + d.i * 2.6) > -0.2 : Math.sin(time * 1.1) > 0.4);
        d.now.run = run;
        d.now.bow = damp(d.now.bow, bows ? 1 : 0, 9, dt);
        d.now.dig = damp(d.now.dig, digs ? 1 : 0, 6, dt);
        d.now.look = damp(d.now.look, digs || run > 0.3 ? 0 : 0.25 * Math.sin(time * 1.3 + d.i), 4, dt);
        d.pose({ ...d.now, phase: d.phase, wag: digs ? 0.8 : 1, time: time + d.i * 0.37 });
        if ((d.puff -= dt) < 0 && (d.now.dig > 0.7 || run > 0.7)) {
          d.puff = digs ? 0.16 : 0.24;
          // Der Sand fliegt beim Graben nach hinten zwischen den Beinen durch
          const back = digs ? 0.1 : 0.25;
          dust.at(
            ahead.set(at.x + Math.sin(d.turn) * back, d.y + 0.04, at.z + Math.cos(d.turn) * back),
            digs ? 0.4 : 0.22,
          );
        }
      }
    },
  };
}
