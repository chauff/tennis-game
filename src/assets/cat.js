import * as THREE from 'three';
import { lerp, clamp, smoothstep, damp } from '../core/noise.js';
import { sometimes } from './helpers.js';
import { V, loft, joint, softShadow } from './animal.js';
import { atRest, furMaterial } from './creature/fur.js';
import { earGeometry, sculpt } from './creature/sculpt.js';
import { createTube } from './creature/tube.js';

/** Fellfarben. stripe: Farbe der Tigerung, white: Weiß an Brust, Schnauze und Pfoten (0..1). */
export const COATS = {
  rot: { fur: '#b5733c', stripe: '#8a4c22', white: 1, eye: '#b9b23a' },
  getigert: { fur: '#80705a', stripe: '#2c251e', white: 0.4, eye: '#a5b04a' },
  schwarz: { fur: '#17161a', stripe: '#0d0c0f', white: 0, eye: '#d2b33c' },
};

const STEP = 0.2,
  DUTY = 0.64;

/** Eine Katze. Blickrichtung ist -z, Schulterhöhe etwa 25 cm. `pose({ phase, move, sit, look, nod, time, reach })` stellt sie, reach: [x, y, z, 0..1] streckt die rechte Vorderpfote dorthin. */
export function createCat(shared, coat = 'rot') {
  const c = COATS[coat],
    root = new THREE.Group(),
    torso = new THREE.Group(),
    head = new THREE.Group();
  root.add(torso, head);
  const fur = (key, flow, stripes, side = THREE.FrontSide) =>
      furMaterial(shared, {
        key: `cat-${key}`,
        flow,
        side,
        color: c.fur,
        roughness: 0.85,
        hair: 9,
        relief: 0.0008,
        down: 0.8,
        uniforms: { cStripe: { value: new THREE.Color(c.stripe) }, uWhite: { value: c.white } },
        pars: 'uniform vec3 cStripe; uniform float uWhite;',
        pattern: `vec4 m = texture2D(uNoise, vL.zy * 1.7 + vL.x); float s = 0., wh = 0.; ${stripes}
        col = mix(col, cStripe, smoothstep(.0, .9, s) * .72); col = mix(col, vec3(.86, .83, .78), clamp(wh, 0., 1.) * uWhite); col *= 1. - uWet * .25;`,
      }),
    BODY =
      's = sin(vL.z * 105. + m.r * 16. + m.g * 5. + vL.y * 14.) * smoothstep(.17, .26, vL.y); s = max(s, (1. - smoothstep(.006, .014, abs(vL.x))) * smoothstep(.24, .26, vL.y)); s = max(s, sin(vL.y * 190. + m.r * 9. + vL.z * 20.) * .8 * smoothstep(.215, .18, vL.y) * step(.05, vL.y)); wh = (smoothstep(.215, .185, vL.y + (m.g - .5) * .03) * smoothstep(.16, .18, vL.y) * step(-.12, vL.z) * step(vL.z, .1) + smoothstep(-.12, -.17, vL.z) * smoothstep(.29, .25, vL.y) + smoothstep(.065, .05, vL.y + (m.g - .5) * .02));',
    bodyFur = fur('body', 'z', BODY),
    legFur = fur('body', 'y', BODY),
    tailFur = fur('tail', 'y', 's = sin(vL.y * 150.) * 1.2;'),
    headFur = fur(
      'head',
      'z',
      's = sin(vL.x * 260. + m.r * 2.) * smoothstep(.012, .03, vL.y) * smoothstep(-.075, -.04, vL.z); s = max(s, sin(vL.y * 300. + abs(vL.x) * 90.) * smoothstep(.026, .036, abs(vL.x)) * smoothstep(.02, .0, vL.y) * .8); wh = smoothstep(-.005, -.02, vL.y + abs(vL.x) * .25) * smoothstep(-.005, -.03, vL.z) + smoothstep(.008, .003, abs(vL.x)) * smoothstep(-.03, -.05, vL.z);',
      THREE.DoubleSide,
    ),
    dark = new THREE.MeshStandardMaterial({ color: '#0a0a0a', roughness: 0.08 }),
    iris = new THREE.MeshStandardMaterial({ color: c.eye, roughness: 0.08 }),
    whisker = new THREE.MeshStandardMaterial({ color: '#e8e4da', roughness: 0.6 }),
    pink = new THREE.MeshStandardMaterial({ color: '#b9786c', roughness: 0.6 });
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  /** Bewegliches Glied, dessen Punkte jedes Bild neu gerechnet werden. */
  const skin = (tube, mat = legFur) => {
    add(root, tube.geometry, mat).frustumCulled = false;
    return tube;
  };

  // Rumpf, Drehpunkt an der Hüfte
  add(
    torso,
    atRest(
      sculpt(
        loft(
          [
            [0.085, 0.0, 0.0, 0.0],
            [0.078, -0.004, 0.038, 0.044],
            [0.04, -0.006, 0.058, 0.066],
            [-0.02, -0.006, 0.062, 0.067],
            [-0.1, -0.012, 0.059, 0.066],
            [-0.18, -0.008, 0.054, 0.066],
            [-0.235, 0.004, 0.049, 0.061],
            [-0.275, 0.026, 0.041, 0.05],
            [-0.31, 0.046, 0.035, 0.041],
            [-0.335, 0.055, 0.0, 0.0],
          ],
          24,
        ),
        [
          [[0.045, 0.0, -0.2], [0.025, 0.05, 0.035], 0.006],
          [[0.045, 0.01, 0.035], [0.03, 0.04, 0.04], 0.005],
          [[0.06, 0.0, -0.05], [0.03, 0.04, 0.03], -0.005],
          [[0, 0.065, -0.19], [0.03, 0.03, 0.05], 0.005],
        ],
      ),
      0,
      0.232,
      0.13,
    ),
    bodyFur,
  );
  // Kopf: runder Schädel, kurze Schnauze mit zwei Schnurrhaarkissen
  add(
    head,
    atRest(
      sculpt(
        loft(
          [
            [0.045, 0.0, 0.0, 0.0],
            [0.036, 0.0, 0.028, 0.026],
            [0.012, 0.004, 0.044, 0.039],
            [-0.018, 0.002, 0.045, 0.038],
            [-0.042, -0.005, 0.033, 0.029],
            [-0.058, -0.012, 0.021, 0.019],
            [-0.068, -0.013, 0.013, 0.012],
            [-0.073, -0.012, 0.0, 0.0],
          ],
          24,
        ),
        [
          [[0.0085, -0.017, -0.062], [0.007, 0.006, 0.009], 0.0055],
          [[0, -0.018, -0.068], [0.0022, 0.01, 0.012], -0.003],
          [[0.036, -0.012, -0.018], [0.014, 0.014, 0.02], 0.005],
          [[0.02, 0.009, -0.045], [0.008, 0.006, 0.01], -0.004],
          [[0, -0.028, -0.055], [0.009, 0.006, 0.009], 0.003],
        ],
      ),
    ),
    headFur,
  );
  add(head, sculpt(new THREE.SphereGeometry(1, 12, 10).scale(0.0062, 0.0042, 0.0045), [[[0.003, -0.002, -0.004], 0.0015, -0.001]]), pink, 0, -0.0055, -0.0725); // prettier-ignore
  for (const s of [-1, 1]) {
    const turn = [0.04, -s * 0.3, -s * 0.3],
      ear = add(head, atRest(earGeometry(0.05, 0.044, { cup: 0.4, point: 0.85 }), 0, 0.06, 0.1), headFur, s * 0.026, 0.028, 0.006); // prettier-ignore
    ear.rotation.set(...turn);
    const inner = add(head, earGeometry(0.036, 0.029, { cup: 0.4, point: 0.85 }), pink, s * 0.0262, 0.031, 0.0035);
    inner.rotation.set(...turn);
    inner.castShadow = false;
    add(head, new THREE.SphereGeometry(0.0096, 16, 12), iris, s * 0.0188, 0.009, -0.0405);
    add(head, new THREE.SphereGeometry(0.0055, 10, 8), dark, s * 0.0205, 0.009, -0.0468).scale.set(0.55, 1.2, 0.8);
    for (let i = 0; i < 4; i++) {
      const w = add(head, new THREE.CylinderGeometry(0.0002, 0.0004, 0.06, 3), whisker, s * 0.04, -0.017 + i * 0.0035, -0.056); // prettier-ignore
      w.rotation.set(0, s * 0.25, -s * (Math.PI / 2 - (i - 1.5) * 0.18));
      w.castShadow = false;
    }
  }
  const leg = (rows) => skin(createTube(rows, { seg: 11, rings: 6, soft: 0.2 })),
    legs = [
      [-1, 1, 0],
      [-1, 0, 0.25],
      [1, 1, 0.5],
      [1, 0, 0.75],
    ].map(([side, hind, shift]) => ({
      side,
      hind,
      shift,
      tube: hind
        ? leg([
            [0, 0.026, 0.05],
            [0.5, 0.027, 0.047],
            [0.9, 0.023, 0.035],
            [1.3, 0.0165, 0.022],
            [1.8, 0.0115, 0.0145],
            [2, 0.0115, 0.016, 0.001],
            [2.3, 0.01, 0.0115],
            [3, 0.012, 0.0135],
          ])
        : leg([
            [0, 0.019, 0.037],
            [0.5, 0.021, 0.031],
            [0.9, 0.0165, 0.021],
            [1.2, 0.0145, 0.0165],
            [1.7, 0.0112, 0.0125],
            [2, 0.0122, 0.0135],
          ]),
      points: Array.from({ length: hind ? 4 : 3 }, () => V()),
      paw: add(
        root,
        atRest(
          sculpt(new THREE.SphereGeometry(1, 14, 10).scale(0.0155, 0.0115, 0.0215), [
            [[0.0038, 0.004, -0.02], [0.003, 0.007, 0.008], 0.0026],
            [[0.0112, 0.002, -0.015], [0.003, 0.007, 0.008], 0.002],
            [[0.0075, 0.004, -0.018], [0.0016, 0.007, 0.008], -0.002],
          ]),
        ),
        legFur,
      ),
    }));
  const TAIL = 14,
    rope = Array.from({ length: TAIL + 1 }, () => V()),
    tail = skin(createTube([[0, 0.0165, 0.0165], [3, 0.0145, 0.0145], [10, 0.0125, 0.0125], [14, 0.008, 0.008]], { seg: 10, rings: 2, soft: 0.6 }), tailFur); // prettier-ignore

  head.scale.setScalar(1.18);
  const blob = softShadow(0.24, 0.62);
  root.add(blob);

  const hip = V(0, 0, 0),
    foot = V(0, 0, 0),
    top = V(0, 0, 0),
    q = V(0, 0, 0),
    e = new THREE.Euler();
  function pose({ phase = 0, move = 1, sit = 0, look = 0, nod = 0, time = 0, reach = null }) {
    const s = smoothstep(0, 1, sit),
      w = move * (1 - s),
      pitch = s * 0.86 + w * 0.018 * Math.sin(phase * 12.566);
    hip.set(0, lerp(0.232, 0.095, s) + w * 0.004 * Math.cos(phase * 12.566), lerp(0.13, 0.1, s));
    torso.position.copy(hip);
    torso.rotation.set(pitch, 0, w * 0.03 * Math.sin(phase * 6.283));
    torso.updateMatrix();
    head.position.set(0, 0.075, -0.335).applyMatrix4(torso.matrix);
    if (s) head.position.z = lerp(head.position.z, head.position.z - 0.03, s);
    head.position.y -= s * 0.012;
    e.set(nod - 0.05 + w * 0.03 * Math.sin(phase * 12.566 + 1), look, 0, 'YXZ');
    head.quaternion.setFromEuler(e);
    for (const l of legs) {
      const u = (((phase + l.shift) % 1) + 1) % 1,
        stance = u < DUTY,
        k = stance ? u / DUTY : (u - DUTY) / (1 - DUTY),
        walkZ = (stance ? k - 0.5 : 0.5 - smoothstep(0, 1, k)) * STEP * w,
        lift = (stance ? 0 : Math.sin(k * Math.PI) * 0.035) * w,
        x = l.side * (l.hind ? lerp(0.034, 0.058, s) : lerp(0.03, 0.024, s));
      if (l.hind) {
        top.set(l.side * lerp(0.036, 0.046, s), hip.y - 0.012, hip.z + 0.012);
        foot.set(x, 0.012 + lift, lerp(hip.z + 0.03, hip.z - 0.075, s) + walkZ);
        const roll = stance ? k * 0.02 * w : 0.02 * w,
          hock = l.points[2].set(x, foot.y + lerp(0.068 + roll, 0.014, s), foot.z + lerp(0.034, 0.088, s) + lift * 0.6),
          knee = joint(top, hock, 0.105, 0.105, 1);
        if (s) {
          knee.x += l.side * 0.012 * s;
        }
        l.points[1].copy(knee);
      } else {
        top.set(l.side * 0.034, -0.022, -0.205).applyMatrix4(torso.matrix);
        const restZ = lerp(hip.z - 0.215, top.z - 0.012, s);
        foot.set(x, 0.012 + lift, restZ + walkZ);
        if (reach && l.side > 0) foot.lerp(q.fromArray(reach), reach[3]);
        q.copy(foot);
        q.y += 0.012;
        const elbow = joint(top, q, 0.1, 0.115, -1);
        l.points[1].copy(elbow);
      }
      l.points[0].copy(top);
      l.points.at(-1).copy(foot);
      l.tube.pose(l.points);
      l.paw.position.set(foot.x, foot.y, foot.z - 0.007);
      l.paw.rotation.x = lift * 9;
    }
    blob.scale.set(1 + s * 0.3, 1, 1 - s * 0.35);
    // Schwanz: beim Gehen aufgestellt mit Haken, beim Sitzen um die Pfoten gelegt
    top.set(0, 0.022, 0.07).applyMatrix4(torso.matrix);
    let up = lerp(0.95, -0.25, s),
      yaw = 0;
    const seg = 0.021;
    rope[0].copy(top);
    for (let i = 0; i < TAIL; i++) {
      up += lerp(i / TAIL < 0.6 ? 0.045 : -0.17, i < 2 ? 0.1 : 0, s);
      if (s > 0.5 && i > 2) up = damp(up, 0, 1, 0.5);
      yaw += lerp(0.04 * Math.sin(time * 2.2 - i * 0.35), 0.2 + 0.05 * Math.sin(time * 1.1 - i * 0.5), s);
      const o = rope[i];
      rope[i + 1].set(
        o.x + Math.sin(yaw) * Math.cos(up) * seg,
        Math.max(0.014, o.y + Math.sin(up) * seg),
        o.z + Math.cos(yaw) * Math.cos(up) * seg,
      );
    }
    tail.pose(rope);
  }
  pose({});
  return { object: root, pose, head };
}

/**
 * Ab und zu läuft eine Katze vorbei, setzt sich unterwegs hin, schaut sich um und geht weiter.
 * routes: Wege als { path: [[x, z], …], sit: 0..1 } mit der Stelle, an der sie sich setzt; sie läuft sie auch rückwärts.
 * coat: Fell aus COATS, every: Pause in Sekunden, rest: Sitzdauer, speed: Meter pro Sekunde, size: Vergrößerung.
 */
export function createCatWalk(
  { coat = 'rot', routes, every = [25, 55], first = [5, 10], rest = [4, 8], speed = 0.8, size = 1.45 },
  { shared, place, sound },
) {
  const cat = createCat(shared, coat),
    object = cat.object,
    timer = sometimes(every, first),
    p = V(0, 0, 0),
    n = V(0, 0, 0);
  object.visible = false;
  object.scale.setScalar(size);
  // Leute auf dem Gehweg lassen sie vor
  (place.animals ??= []).push(object);
  let curve = null,
    len = 0,
    gone = 0,
    stopAt = 0,
    wait = 0,
    sit = 0,
    called = false,
    phase = 0,
    y = null,
    move = 1,
    look = 0,
    side = 1;
  const floor = (x, z) => {
    const g = place.ground(x, z);
    return g.kind === 'wall' ? null : g.y;
  };

  function start() {
    const r = routes[(Math.random() * routes.length) | 0],
      back = Math.random() < 0.5,
      pts = r.path.map(([x, z]) => V(x, 0, z));
    if (back) pts.reverse();
    curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    len = curve.getLength();
    gone = 0;
    const s = r.sit ?? 0.5;
    stopAt = (back ? 1 - s : s) * len;
    wait = lerp(...rest, Math.random());
    called = false;
    sit = 0;
    move = 1;
    side = Math.random() < 0.5 ? -1 : 1;
    y = null;
    for (let i = 0; y === null && i <= 40; i++) {
      curve.getPointAt(i / 40, p);
      y = floor(p.x, p.z);
    }
    object.visible = true;
  }

  return {
    object,
    cat,
    start,
    get sitting() {
      return sit;
    },
    update(dt, time) {
      if (!object.visible) {
        if (!timer.tick(dt)) return;
        start(); // und gleich an den Anfang des Wegs, sonst blitzt sie ein Bild lang an der alten Stelle auf
      }
      const resting = gone >= stopAt && wait > 0;
      move = damp(move, resting ? 0 : 1, 7, dt);
      if (resting) {
        if (move < 0.05) {
          sit = Math.min(1, sit + dt / 0.9);
          if (sit === 1) {
            wait -= dt;
            if (!called) sound?.call('meow', { at: object.position, level: 0.42 });
            called = true;
          }
        }
      } else if (sit > 0) sit = Math.max(0, sit - dt / 0.7);
      const v = sit > 0 ? 0 : speed * move * dt;
      gone += v;
      phase += v / size / (STEP / DUTY);
      if (gone >= len) {
        object.visible = false;
        timer.rest();
        return;
      }
      curve.getPointAt(gone / len, p);
      curve.getPointAt(Math.min(1, gone / len + 0.004), n);
      if (n.distanceToSquared(p) > 1e-8) object.rotation.y = Math.atan2(p.x - n.x, p.z - n.z);
      y = damp(y, floor(p.x, p.z) ?? y, 14, dt);
      object.position.set(p.x, y, p.z);
      look = damp(look, sit > 0.5 ? side * 0.45 + 0.75 * Math.sin(time * 0.55) : 0.12 * Math.sin(time * 0.9), 3, dt);
      cat.pose({ phase, move, sit, look, nod: sit * 0.1 * Math.sin(time * 0.8), time });
    },
  };
}
