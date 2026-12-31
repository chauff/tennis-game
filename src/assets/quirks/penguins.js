import * as THREE from 'three';
import { clamp, damp, lerp, rng, smoothstep } from '../../core/noise.js';
import { V, softShadow } from '../animal.js';
import { Batch } from '../street/batch.js';

const INK = new THREE.Color('#15181f'),
  SLATE = new THREE.Color('#39424f'),
  WHITE = new THREE.Color('#f3f1ea'),
  GOLD = new THREE.Color('#f0a21c'),
  mix = new THREE.Color();

/** Färbt jeden Punkt eines Netzes mit `paint(x, y, z, farbe)`. */
function tint(g, paint) {
  const p = g.attributes.position,
    c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    paint(p.getX(i), p.getY(i), p.getZ(i), mix);
    mix.toArray(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
/** Rundlicher Körper aus Höhen und Halbmessern, vorn (-z) mit Bauch. */
function torso() {
  const rows = [[0.05, 0.01], [0.06, 0.1], [0.1, 0.155], [0.2, 0.19], [0.34, 0.2], [0.48, 0.185], [0.6, 0.15], [0.69, 0.108], [0.75, 0.085], [0.82, 0.078]], // prettier-ignore
    line = new THREE.SplineCurve(rows.map(([y, r]) => new THREE.Vector2(r, y))).getPoints(40),
    g = new THREE.LatheGeometry(line, 44),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      z = p.getZ(i),
      belly = Math.exp(-(((y - 0.27) / 0.2) ** 2));
    p.setZ(i, z * (z < 0 ? 0.88 + 0.2 * belly : 0.86) + 0.03 * smoothstep(0.5, 0.05, y));
  }
  g.computeVertexNormals();
  return tint(g, (x, y, z, c) => {
    const side = Math.atan2(Math.abs(x), -z),
      edge = lerp(1.18, 0.75, smoothstep(0.45, 0.72, y)),
      chest = smoothstep(0.58, 0.76, y);
    c.copy(SLATE).lerp(INK, smoothstep(0.35, 0.8, y));
    const rim = smoothstep(edge + 0.16, edge + 0.1, side);
    c.lerp(INK, rim);
    c.lerp(mix2.copy(WHITE).lerp(GOLD, chest * 0.85), smoothstep(edge + 0.06, edge - 0.02, side) * smoothstep(0.08, 0.13, y)); // prettier-ignore
  });
}
const mix2 = new THREE.Color();

/** Kopf mit goldenem Fleck am Ohr und langem Schnabel. Drehpunkt ist der Hals. */
function skull() {
  const g = new THREE.SphereGeometry(1, 36, 26).scale(0.083, 0.082, 0.098).translate(0, 0.06, -0.012);
  tint(g, (x, y, z, c) => {
    c.copy(INK);
    const ear = Math.hypot((y - 0.045) / 0.042, (z - 0.018) / 0.036);
    c.lerp(GOLD, smoothstep(1.05, 0.8, ear) * smoothstep(0.03, 0.05, Math.abs(x)));
  });
  return g;
}

/**
 * Königspinguin, 95 cm hoch, Blick nach -z. `pose({ look, nod, lean, flap, hop, phase, walk })`: look dreht den Kopf (Bogenmaß), flap 0..1 breitet die Flossen aus.
 */
export function createPenguin({ scarf } = {}) {
  const object = new THREE.Group(),
    body = new THREE.Group(),
    head = new THREE.Group(),
    feather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
    plain = (color, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, roughness }),
    add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    },
    horn = plain('#1b1b1f', 0.35),
    amber = plain('#e8862a', 0.4),
    eye = plain('#0c0705', 0.08);
  object.add(body);
  add(body, torso(), feather);
  head.position.y = 0.79;
  body.add(head);
  add(head, skull(), feather);
  add(head, new THREE.ConeGeometry(0.021, 0.125, 14).rotateX(-Math.PI / 2 - 0.1).scale(1, 1.05, 1), horn, 0, 0.056, -0.155); // prettier-ignore
  for (const s of [-1, 1]) {
    add(head, new THREE.CapsuleGeometry(0.0055, 0.062, 4, 8).rotateX(Math.PI / 2 - 0.1), amber, s * 0.011, 0.047, -0.143); // prettier-ignore
    add(head, new THREE.SphereGeometry(0.0115, 12, 10), eye, s * 0.066, 0.078, -0.062);
  }
  const fins = [-1, 1].map((s) => {
      const g = new THREE.SphereGeometry(1, 16, 14).scale(0.017, 0.185, 0.052).translate(0, -0.17, 0);
      tint(g, (x, y, z, c) => c.copy(s * x > 0 ? SLATE : WHITE));
      const m = add(body, g, feather, s * 0.142, 0.62, 0.012);
      return { m, s };
    }),
    tail = add(
      body,
      new THREE.ConeGeometry(0.06, 0.17, 10).scale(1, 1, 0.35).rotateX(2.2),
      feather.clone(),
      0,
      0.09,
      0.2,
    );
  tail.material.vertexColors = false;
  tail.material.color.set('#1b1f27');
  const feet = [-1, 1].map((s) => {
    const f = new THREE.Group();
    for (const a of [-0.38, 0, 0.38])
      add(f, new THREE.CapsuleGeometry(0.017, 0.085, 4, 8).rotateX(Math.PI / 2).translate(0, 0, -0.05).rotateY(a), plain('#2a2624', 0.6), 0, 0.017, 0); // prettier-ignore
    add(f, new THREE.SphereGeometry(1, 12, 8).scale(0.055, 0.014, 0.06), plain('#2a2624', 0.6), 0, 0.014, -0.045);
    f.position.set(s * 0.075, 0, -0.03);
    f.rotation.y = -s * 0.2;
    object.add(f);
    return { f, s };
  });
  if (scarf) {
    const wool = plain(scarf, 0.95);
    add(body, new THREE.TorusGeometry(0.098, 0.03, 10, 30).rotateX(Math.PI / 2 - 0.12).scale(1, 1.15, 1), wool, 0, 0.72, 0); // prettier-ignore
    add(body, new THREE.CapsuleGeometry(0.03, 0.17, 4, 10).scale(1, 1, 0.45).rotateX(-0.16), wool, 0.055, 0.6, -0.162);
  }
  object.add(softShadow(0.62, 0.62));
  function pose({ look = 0, nod = 0, lean = 0, flap = 0, hop = 0, phase = 0, walk = 0, time = 0 }) {
    const sway = Math.sin(phase * 6.283) * walk;
    body.position.set(sway * 0.02, 0.012 + hop, 0);
    body.rotation.set(-0.03 - 0.05 * walk, look * 0.14, sway * 0.13 + lean, 'YXZ');
    head.rotation.set(nod, look * 0.86, -lean * 0.8, 'YXZ');
    for (const { m, s } of fins)
      m.rotation.set(0.12, -s * 0.15, s * (0.1 + 1.05 * flap + 0.32 * flap * Math.sin(time * 19) + 0.1 * walk), 'YXZ');
    for (const { f, s } of feet) f.position.y = hop * 0.7 + Math.max(0, s * sway) * 0.035;
  }
  pose({});
  return { object, pose };
}

/** Kleiner alter Koffer mit Aufklebern, Griff oben. */
function createSuitcase() {
  const b = new Batch();
  b.box('m', 0.46, 0.32, 0.15, 0, 0.17, 0, '#8a5a30');
  for (const x of [-0.14, 0.14]) b.box('m', 0.03, 0.328, 0.158, x, 0.17, 0, '#4a2c18');
  for (const x of [-0.215, 0.215]) for (const y of [0.025, 0.315]) b.box('m', 0.045, 0.045, 0.162, x, y, 0, '#c9a45c');
  b.add('m', new THREE.TorusGeometry(0.05, 0.011, 8, 16, Math.PI), 0, 0.33, 0, '#4a2c18');
  b.add('m', new THREE.CircleGeometry(0.052, 20).rotateY(Math.PI), 0.02, 0.2, -0.077, '#2f7fb8');
  b.box('m', 0.09, 0.055, 0.004, -0.06, 0.1, -0.077, '#e8b23c', { rz: 0.2 });
  b.box('m', 0.075, 0.06, 0.004, 0.075, 0.09, -0.077, '#c8402f', { rz: -0.15 });
  return b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) });
}

/**
 * Pinguine, die sich im Norden verlaufen haben. Sie stehen in einer Reihe und drehen alle gleichzeitig den Kopf nach dem Ball. Nach Punkten schlagen sie mit den Flossen.
 *   spots: [x, z] je Tier, face: Blickrichtung, scarves: Farben der Schals, `null` = keiner, luggage: [x, z, Drehung] Koffer daneben
 */
export function createPenguins(
  { spots, face = 0, scarves = ['#c8322b', null, '#e8b23c', null, '#3f7fb8'], luggage },
  { place, sound },
) {
  const object = new THREE.Group(),
    r = rng(23),
    height = (x, z) => place.footing?.(x, z) ?? place.ground(x, z).y,
    all = spots.map(([x, z], i) => {
      const p = createPenguin({ scarf: scarves[i % scarves.length] });
      p.object.position.set(x, height(x, z), z);
      p.object.scale.setScalar(1.12 * (0.9 + 0.17 * r()));
      object.add(p.object);
      return { ...p, x, z, look: 0, seed: r() * 40, lag: 6 + r() * 5, flap: 0, step: 0 };
    });
  if (luggage) {
    const [x, z, yaw = 0] = luggage,
      c = createSuitcase();
    c.position.set(x, height(x, z), z);
    c.rotation.y = yaw;
    object.add(c);
  }
  let joy = 0;
  const cheer = place.cheer;
  place.cheer = () => {
    cheer?.();
    joy = 2.4;
    sound?.call('penguin', { at: all[0].object.position, level: 0.5 });
  };
  return {
    object,
    update(dt, time) {
      joy = Math.max(0, joy - dt);
      const f = place.focus;
      for (const p of all) {
        const t = time + p.seed;
        let see = 0.5 * Math.sin(t * 0.4);
        if (f) {
          see = Math.atan2(-(f.x - p.x), -(f.z - p.z)) - face;
          see = clamp(Math.atan2(Math.sin(see), Math.cos(see)), -1.45, 1.45);
        }
        p.look = damp(p.look, see, p.lag, dt);
        p.flap = damp(p.flap, joy > 0 ? 1 : 0, 7, dt);
        // Ab und zu tritt einer von einem Fuß auf den anderen
        const fidget = smoothstep(0.75, 0.95, Math.sin(t * 0.35));
        p.object.rotation.y = face + 0.08 * Math.sin(p.seed);
        p.pose({
          look: p.look,
          nod: f ? clamp((0.9 - f.y) * 0.12, -0.35, 0.1) : 0,
          lean: 0.02 * Math.sin(t * 0.8),
          flap: p.flap,
          hop: p.flap * 0.07 * Math.abs(Math.sin(time * 8 + p.seed)),
          phase: t * 1.7,
          walk: fidget,
          time: t,
        });
      }
    },
  };
}
