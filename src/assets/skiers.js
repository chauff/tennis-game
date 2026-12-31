import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';
import { clamp, lerp, smoothstep } from '../core/noise.js';
import { buildOf, cloth, loft, shoeGeometries, torsoGeometry } from '../tennis/body.js';
import { createHead } from '../tennis/head/index.js';
import { V, joint, limbGeometry, softShadow, span } from './animal.js';
import { sometimes } from './helpers.js';

/** Weg in Metern, den ein Doppelschritt schafft. */
const STRIDE = 4.4;

/** Anzüge der Langläufer, alle ohne Startnummern und Marken. */
export const SKI_SUITS = [
  { jacket: '#c8322b', pants: '#1d2230', beanie: '#f3efe6', band: '#c8322b', skis: '#f2c53d', hair: '#3a2618' },
  {
    jacket: '#1f5fa8',
    pants: '#22262e',
    beanie: '#e8a92e',
    band: '#1f5fa8',
    skis: '#e9e9ec',
    hair: '#c79a5a',
    long: true,
  },
  { jacket: '#2f7a4a', pants: '#2b2b33', beanie: '#1d2230', band: '#f3efe6', skis: '#d8452f', hair: '#5a3a22' },
];

/** Ein Langläufer im klassischen Diagonalschritt. Blickrichtung ist -z. `pose(phase)`: 0..1 ist ein Doppelschritt. */
export function createSkier({ jacket, pants, beanie, band, skis, hair, skin = '#dba883', long = false } = {}) {
  const body = buildOf({ long }),
    root = new THREE.Group(),
    torso = new THREE.Group(),
    std = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness }),
    top = cloth(jacket),
    leg = cloth(pants),
    dark = std('#1a1c22'),
    mesh = (geo, mat, parent = root) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    },
    limb = (r0, r1, len, mat) => mesh(limbGeometry(r0, r1, 1 / len), mat);
  root.add(torso);
  mesh(torsoGeometry(body, { more: 0.016, from: -0.05 }), top, torso);
  mesh(new THREE.TorusGeometry(0.062, 0.024, 8, 20).rotateX(Math.PI / 2), top, torso).position.y =
    body.shoulder.y + 0.1;
  mesh(loft(body.form.neck, { rows: 8, around: 20 }), std(skin, 0.6), torso);
  const head = new THREE.Group();
  head.position.y = body.head.y;
  head.scale.set(...body.head.scale);
  head.add(createHead({ skin, hair, long, covered: true }));
  mesh(new THREE.SphereGeometry(0.115, 20, 12, 0, 7, 0, 1.5).scale(0.93, 1.15, 1.04), std(beanie, 1), head).position.y =
    0.022;
  mesh(
    new THREE.TorusGeometry(0.098, 0.019, 8, 24).rotateX(Math.PI / 2).scale(0.98, 1.3, 1.1),
    std(band, 1),
    head,
  ).position.y = 0.038;
  torso.add(head);
  const pelvis = mesh(new THREE.SphereGeometry(1, 18, 12).scale(...body.pelvis), leg);

  const ski = new THREE.Shape();
  ski.moveTo(0.95, 0);
  ski.lineTo(-0.82, 0);
  ski.quadraticCurveTo(-0.98, 0.01, -1.08, 0.11);
  ski.lineTo(-1.07, 0.125);
  ski.quadraticCurveTo(-0.96, 0.03, -0.8, 0.022);
  ski.lineTo(0.95, 0.018);
  const skiGeo = new THREE.ExtrudeGeometry(ski, { depth: 0.046, bevelEnabled: false })
      .translate(0, 0, -0.023)
      .rotateY(-Math.PI / 2),
    [upper, sole] = shoeGeometries(),
    LEN = 1.42;
  const sides = [-1, 1].map((side) => {
    const foot = new THREE.Group(),
      plank = new THREE.Group(),
      pole = new THREE.Group();
    mesh(upper, dark, foot);
    mesh(sole, dark, foot);
    foot.position.y = 0.035;
    mesh(skiGeo, std(skis, 0.35), plank);
    mesh(new THREE.CylinderGeometry(0.009, 0.007, LEN, 6).translate(0, -LEN / 2, 0), std('#30343c', 0.4), pole);
    mesh(new THREE.ConeGeometry(0.04, 0.05, 8).translate(0, -LEN + 0.06, 0), std(skis, 0.6), pole);
    root.add(foot, plank, pole);
    return {
      side,
      foot,
      plank,
      pole,
      thigh: limb(0.088, 0.058, body.thigh, leg),
      shank: limb(0.06, 0.043, body.shank, leg),
      upperArm: limb(0.056, 0.046, body.upper, top),
      fore: limb(0.047, 0.036, body.fore, top),
      glove: mesh(new THREE.SphereGeometry(0.046, 12, 8).scale(0.85, 1.1, 1), dark),
    };
  });
  root.add(softShadow(0.7, 2.1));

  const hip = V(),
    foot = V(),
    shoulder = V(),
    hand = V();
  function pose(phase) {
    const w = phase * Math.PI * 2,
      bob = 0.018 * Math.cos(w * 2),
      lean = -0.42 + 0.05 * Math.cos(w * 2);
    hip.set(0, body.hip.y - 0.075 + bob, 0.05);
    pelvis.position.copy(hip);
    torso.position.set(0, hip.y + 0.02, hip.z);
    torso.rotation.set(lean, 0.1 * Math.cos(w), 0);
    head.rotation.set(-lean * 0.75, -0.1 * Math.cos(w), 0);
    torso.updateMatrix();
    for (const s of sides) {
      // swing: 1 = Fuß ganz vorn, -1 = ganz hinten am Ende des Abstoßes; Arme gegengleich
      const a = w + (s.side > 0 ? 0 : Math.PI),
        swing = Math.cos(a),
        back = smoothstep(0.1, 1, -swing),
        lift = 0.13 * back * clamp(0.6 - 0.6 * Math.sin(a), 0, 1);
      foot.set(s.side * 0.11, 0.1 + lift, 0.02 - swing * (swing > 0 ? 0.34 : 0.52));
      const tilt = -0.5 * back - lift * 0.8;
      s.foot.position.set(foot.x, 0.028 + lift, foot.z);
      s.foot.rotation.x = tilt;
      s.plank.position.set(foot.x, 0.012 + lift * 0.55, foot.z - 0.04);
      s.plank.rotation.x = -lift * 0.7;
      const top_ = V(s.side * body.hip.x, hip.y - 0.02, hip.z),
        knee = joint(top_, foot, body.thigh, body.shank, -1);
      span(s.thigh, top_, knee);
      span(s.shank, knee, foot);
      const reach = -swing;
      shoulder.set(s.side * body.shoulder.x, body.shoulder.y, 0).applyMatrix4(torso.matrix);
      hand.set(
        s.side * (0.2 + 0.03 * reach),
        shoulder.y + (reach > 0 ? lerp(-0.42, -0.1, reach) : lerp(-0.42, -0.36, -reach)),
        shoulder.z - reach * (reach > 0 ? 0.46 : 0.42),
      );
      const elbow = joint(shoulder, hand, body.upper, body.fore, 1);
      span(s.upperArm, shoulder, elbow);
      span(s.fore, elbow, hand);
      s.glove.position.copy(hand);
      // Der Stock steckt vorn fast senkrecht ein und zeigt am Ende des Schubs weit nach hinten
      const want = lerp(0.2, 1.15, (1 - reach) / 2),
        least = Math.acos(clamp(hand.y / LEN, 0, 1));
      s.pole.position.copy(hand);
      s.pole.rotation.x = -Math.max(want, least);
    }
  }
  pose(0);
  return { object: root, pose };
}

/** Gespurte Loipe entlang einer Kurve: glatt gewalztes Band mit zwei Spuren. `height(x, z)`: Höhe des Schnees. Ohne `lanes` ist es eine Piste. */
export function createSkiTrail(
  curve,
  height,
  { width = 3.6, color = '#c3cfde', lanes = [0.27, 0.73], step = 1.2 } = {},
) {
  const map = canvasTexture(256, 256, (c, r, w, h) => {
    c.clearRect(0, 0, w, h);
    for (let x = 0; x < w; x++) {
      const e = smoothstep(0, 0.09, Math.min(x, w - 1 - x) / w),
        l = 236 + 12 * Math.sin((x / w) * 6.283 * 34);
      c.fillStyle = `rgba(${l * 0.985},${l * 0.995},${l + 6},${e})`;
      c.fillRect(x, 0, 1, h);
    }
    for (const lane of lanes)
      for (const s of [-1, 1]) {
        const x = (lane + s * 0.034) * w;
        c.fillStyle = 'rgba(92,116,160,.95)';
        c.fillRect(x - 2.4, 0, 5, h);
        c.fillStyle = 'rgba(255,255,255,.9)';
        c.fillRect(x + 2.6, 0, 2, h);
      }
  });
  map.wrapT = THREE.RepeatWrapping;
  const n = Math.round(curve.getLength() / step),
    p = [],
    uv = [],
    ix = [],
    cols = 5,
    t = V();
  for (let i = 0; i <= n; i++) {
    const at = curve.getPointAt(i / n);
    curve.getTangentAt(i / n, t);
    const l = Math.hypot(t.x, t.z);
    for (let k = 0; k < cols; k++) {
      const u = k / (cols - 1),
        o = (u - 0.5) * width,
        x = at.x - (t.z / l) * o,
        z = at.z + (t.x / l) * o;
      p.push(x, Math.max(at.y, height(x, z) + 0.05), z);
      uv.push(u, (i / n) * 40);
      if (i < n && k < cols - 1) {
        const a = i * cols + k;
        ix.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      map,
      color,
      transparent: true,
      roughness: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  m.receiveShadow = true;
  return m;
}

/**
 * Langläufer, die ab und zu in kleinen Gruppen vorbeikommen. Der Ort liefert die Loipe als Kurve in `trail`.
 * `every`: Pause in Sekunden, `count`: Größe der Gruppe, `speed`: Meter pro Sekunde. Mal kommen sie von hinten, mal von vorn, jede Richtung hat ihre Spur.
 */
export function createSkiers(
  { every = [7, 16], first = [2, 4], count = [1, 3], speed = [4.2, 5.2] },
  { place, sound },
) {
  const object = new THREE.Group(),
    curve = place.trail,
    length = curve.getLength(),
    crew = SKI_SUITS.map((suit) => {
      const s = createSkier(suit);
      s.object.visible = false;
      object.add(s.object);
      return { ...s, s: 0, phase: 0 };
    }),
    clock = sometimes(every, first),
    t = V();
  let group = null;
  const start = () => {
    const n = Math.round(lerp(count[0] - 0.49, count[1] + 0.49, Math.random()));
    group = { dir: Math.random() < 0.5 ? 1 : -1, v: lerp(...speed, Math.random()), of: crew.slice(0, n) };
    group.of.forEach((c, i) => {
      c.s = -i * (3.4 + Math.random() * 1.6);
      c.phase = Math.random();
    });
  };
  return {
    object,
    start,
    update(dt) {
      if (!group) {
        if (clock.tick(dt)) start();
        return;
      }
      let left = 0;
      for (const c of group.of) {
        // Im Diagonalschritt schiebt jeder Abstoß ein wenig
        const v = group.v * (1 + 0.12 * Math.cos(c.phase * Math.PI * 4 + 0.8));
        c.s += v * dt;
        c.phase = (c.phase + (v * dt) / STRIDE) % 1;
        // Das Gleiten der Ski kommt mit dem Ersten näher und entfernt sich mit ihm
        if (c === group.of[0] && c.s >= 0 && c.s < length && (group.hush = (group.hush ?? 0) - dt) < 0) {
          sound?.call('ski', { at: c.object.position, level: 0.3 });
          group.hush = 3;
        }
        const on = c.s >= 0 && c.s <= length;
        if (c.s <= length) left++;
        c.object.visible = on;
        if (!on) continue;
        const u = group.dir > 0 ? c.s / length : 1 - c.s / length;
        curve.getPointAt(clamp(u), c.object.position);
        curve.getTangentAt(clamp(u), t).multiplyScalar(group.dir);
        const l = Math.hypot(t.x, t.z),
          lane = 0.83;
        c.object.position.x -= (t.z / l) * lane;
        c.object.position.z += (t.x / l) * lane;
        c.object.position.y =
          Math.max(c.object.position.y, place.ground(c.object.position.x, c.object.position.z).y) + 0.07;
        c.object.rotation.set(Math.asin(clamp(t.y, -0.5, 0.5)), Math.atan2(-t.x, -t.z), 0, 'YXZ');
        c.pose(c.phase);
      }
      if (!left) {
        group = null;
        clock.rest();
      }
    },
  };
}
