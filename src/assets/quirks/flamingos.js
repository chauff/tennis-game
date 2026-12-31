import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';
import { clamp, damp, lerp, smoothstep } from '../../core/noise.js';
import { V, limbGeometry, loft, span } from '../animal.js';
import { createTube } from '../creature/tube.js';
import { bend } from '../people.js';

/** Gerüschter Rock: `tiers` Stufen, jede unten weiter und in Wellen gelegt. Obere Kante bei y = 0. */
function ruffles(r0, r1, height, tiers = 4) {
  const seg = 120,
    pos = [],
    uv = [],
    ix = [];
  for (let k = 0; k < tiers; k++) {
    const y0 = -height * (k / tiers),
      y1 = -height * ((k + 1.25) / tiers),
      a = lerp(r0, r1, k / tiers),
      b = lerp(r0, r1, (k + 1.25) / tiers) * 1.1;
    for (let i = 0; i <= 5; i++)
      for (let j = 0; j <= seg; j++) {
        const t = i / 5,
          q = (j / seg) * Math.PI * 2,
          w = 1 + 0.1 * t * t * Math.sin(q * 15 + k * 1.7);
        pos.push(Math.cos(q) * lerp(a, b, t) * w, lerp(y0, y1, t ** 1.2), Math.sin(q) * lerp(a, b, t) * w);
        uv.push((j / seg) * 10, k + t * 0.98);
        if (i < 5 && j < seg) {
          const n = k * 6 * (seg + 1) + i * (seg + 1) + j;
          ix.push(n, n + 1, n + seg + 1, n + 1, n + seg + 2, n + seg + 1);
        }
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
/** Stoff mit Tupfen, am Saum jeder Rüsche ein Streifen. */
const dotted = (base, dot, hem) => {
  const t = canvasTexture(128, 128, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = dot;
    for (const [x, y] of [[32, 40], [96, 76]]) { g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); } // prettier-ignore
    g.fillStyle = hem;
    g.fillRect(0, 0, 128, 12);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

/**
 * Flamingo im Flamencokleid, 1,45 m hoch, Blick nach -z. Füße bei y = 0.
 * `pose({ time, beat, wings, proud, look })`: beat zählt Taktschläge, wings 0..1 hebt die Flügel wie Arme, proud 0..1 streckt den Hals.
 */
export function createFlamingo({ dress = ['#c4161f', '#ffffff', '#1a1315'], flower = '#ffd23a' } = {}) {
  const object = new THREE.Group(),
    body = new THREE.Group(),
    head = new THREE.Group(),
    std = (color, roughness = 0.65, o) => new THREE.MeshStandardMaterial({ color, roughness, ...o }),
    pink = std('#f58c9c', 0.7),
    rose = std('#ef5f78', 0.75, { side: THREE.DoubleSide }),
    black = std('#17130f', 0.4),
    shin = std('#e8707f', 0.55),
    add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    };
  object.add(body, head);
  add(body, loft([[0.3, 0.06, 0, 0], [0.26, 0.055, 0.035, 0.03], [0.14, 0.03, 0.105, 0.1], [0, 0.0, 0.14, 0.135], [-0.13, 0.02, 0.115, 0.115], [-0.22, 0.06, 0.06, 0.065], [-0.27, 0.09, 0, 0]], 24), pink); // prettier-ignore
  const skirt = add(
    body,
    ruffles(0.135, 0.4, 0.44),
    std('#ffffff', 0.8, { map: dotted(...dress), side: THREE.DoubleSide }),
    0,
    -0.02,
    0.03,
  );
  // Schleife hinten
  for (const s of [-1, 1]) add(body, new THREE.SphereGeometry(1, 14, 10).scale(0.075, 0.045, 0.03), std(dress[0], 0.8), s * 0.07, 0.05, 0.185).rotation.z = s * 0.45; // prettier-ignore
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(),
      feather = (len, wide, y, mat, turn) => {
        const g = new THREE.SphereGeometry(1, 14, 10).scale(0.012, len / 2, wide).translate(0, -len / 2, 0);
        const m = add(w, g, mat, 0, y, 0);
        m.rotation.x = turn;
        return m;
      };
    for (let i = 0; i < 6; i++) feather(0.3 + i * 0.022, 0.05, 0, i > 3 ? black : i % 2 ? rose : pink, -0.35 + i * 0.17); // prettier-ignore
    feather(0.2, 0.085, 0.01, pink, 0).position.x = s * 0.012;
    w.position.set(s * 0.12, 0.075, -0.06);
    body.add(w);
    return { w, s };
  });
  const neck = createTube([[0, 0.055, 0.06], [0.6, 0.034, 0.036], [2, 0.026, 0.027], [3.6, 0.024, 0.025], [4, 0.03, 0.03]], { seg: 14, rings: 9, soft: 0.6 }), // prettier-ignore
    throat = add(object, neck.geometry, pink),
    points = Array.from({ length: 5 }, () => V());
  throat.frustumCulled = false;
  // Kopf mit geknicktem Schnabel, Auge, Kamm und Blüte
  add(head, new THREE.SphereGeometry(1, 20, 16).scale(0.041, 0.043, 0.06), pink, 0, 0.012, -0.022);
  add(head, limbGeometry(0.03, 0.026, 12).scale(1, 0.075, 1).rotateX(-Math.PI / 2 - 0.35), std('#f7dcd4', 0.45), 0, 0.004, -0.065); // prettier-ignore
  add(head, limbGeometry(0.026, 0.008, 12).scale(0.85, 0.075, 1).rotateX(-Math.PI / 2 - 1.15), black, 0, -0.022, -0.132); // prettier-ignore
  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.011, 10, 8), std('#f7d44a', 0.2), s * 0.036, 0.024, -0.04);
    add(head, new THREE.SphereGeometry(0.0065, 8, 6), black, s * 0.0435, 0.024, -0.043);
  }
  const comb = add(head, new THREE.CylinderGeometry(0.075, 0.03, 0.006, 20, 1, false, 0.6, Math.PI - 1.2).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), std('#3a1c10', 0.35), 0, 0.03, 0.03); // prettier-ignore
  comb.rotation.x = -0.25;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283;
    add(head, new THREE.SphereGeometry(0.019, 10, 8), std(flower, 0.8), 0.04, 0.05 + Math.sin(a) * 0.02, 0.01 + Math.cos(a) * 0.02); // prettier-ignore
  }
  const legs = [-1, 1].map((s) => ({
    s,
    top: add(object, limbGeometry(0.03, 0.013, 3), shin),
    low: add(object, limbGeometry(0.014, 0.011, 3), shin),
    knee: add(object, new THREE.SphereGeometry(0.02, 10, 8), rose),
    foot: add(object, new THREE.CircleGeometry(0.075, 12, -0.7, 1.4).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), rose),
  }));
  const hip = V(),
    foot = V(),
    knee = V(),
    back = V(0, 0, 1),
    HIP = 0.79;
  function pose({ time = 0, beat = 0, wings: lift = 0, proud = 0, look = 0 }) {
    const step = beat % 2,
      sway = Math.sin(beat * Math.PI * 0.5),
      stamp = [0, 1].map((k) => {
        const u = (((step - k) % 2) + 2) % 2;
        return u < 0.7 ? Math.sin((u / 0.7) * Math.PI) : 0;
      }),
      y = HIP + 0.015 * Math.abs(sway);
    body.position.set(sway * 0.035, y, 0);
    body.rotation.set(0.1 + 0.1 * proud, 0.16 * sway, -0.1 * sway);
    // Der Rock schwingt den Hüften nach
    skirt.rotation.set(0.1 * Math.cos(beat * Math.PI * 0.5), 0.5 * Math.sin(beat * Math.PI * 0.5 - 0.7), 0.16 * sway);
    skirt.scale.set(1 + 0.07 * lift, 1, 1 + 0.07 * lift);
    legs.forEach((l, k) => {
      hip.set(l.s * 0.045 + sway * 0.03, y - 0.05, 0.02);
      foot.set(l.s * 0.055, 0.02 + 0.17 * stamp[k], -0.02 - 0.07 * stamp[k]);
      bend(hip, foot, 0.4, 0.41, back, knee);
      span(l.top, hip, knee);
      span(l.low, knee, foot);
      l.knee.position.copy(knee);
      l.foot.position.copy(foot).y -= 0.012;
      l.foot.rotation.x = 0.5 * stamp[k];
    });
    for (const { w, s } of wings) {
      const up = lift * (0.86 + 0.14 * Math.sin(time * 2.6 + s));
      w.rotation.set(0.35 * lift * Math.sin(time * 1.9 + s), s * 0.5 * lift, s * lerp(0.1, 2.55, up), 'YXZ');
      w.scale.setScalar(1 + 0.12 * lift);
    }
    // Hals als S, der Kopf pendelt gegen die Hüfte
    const lean = -0.09 * sway,
      high = 0.42 + 0.13 * proud;
    points[0].set(sway * 0.035, y + 0.05, -0.2);
    points[1].set(sway * 0.03 + lean * 0.4, y + 0.1 + 0.05 * proud, -0.33 + 0.05 * proud);
    points[2].set(lean, y + 0.12 + high * 0.45, -0.27 + 0.04 * proud);
    points[3].set(lean * 1.2, y + 0.1 + high * 0.88, -0.17);
    points[4].set(lean * 1.1, y + 0.14 + high, -0.25);
    neck.pose(points);
    head.position.copy(points[4]);
    head.rotation.set(-0.12 - 0.25 * proud + 0.07 * Math.sin(beat * Math.PI), look, -0.12 * sway, 'YXZ');
  }
  pose({});
  return { object, pose };
}

const DRESSES = [
  { dress: ['#c4161f', '#ffffff', '#ffffff'], flower: '#ffd23a' },
  { dress: ['#fbf6ea', '#c4161f', '#c4161f'], flower: '#e0262e' },
  { dress: ['#17131a', '#ff5a6a', '#ff5a6a'], flower: '#ff4a5e' },
];

/**
 * Flamingos im Rüschenkleid stehen im flachen Wasser und tanzen im selben Takt, nach Punkten mit hochgerissenen Flügeln.
 *   spots: [x, z] je Tier, face: Blickrichtung, size: Größe, tempo: Taktschläge je Sekunde, deep: so weit stehen sie im Wasser
 */
export function createFlamingos({ spots, face = Math.PI, size = 1.4, tempo = 2.1, deep = 0.16 }, { place, sound }) {
  const object = new THREE.Group(),
    all = spots.map(([x, z], i) => {
      const f = createFlamingo(DRESSES[i % DRESSES.length]);
      f.object.position.set(x, place.waterY - deep, z);
      f.object.scale.setScalar(size * (1 - 0.06 * (i % 3)));
      object.add(f.object);
      return { ...f, turn: 0, i };
    });
  let joy = 0,
    beat = 0,
    lift = 0;
  const cheer = place.cheer;
  place.cheer = () => {
    cheer?.();
    joy = 3.2;
    sound?.call('flamingo', { at: all[0].object.position, level: 0.45 });
  };
  return {
    object,
    all,
    update(dt, time) {
      joy = Math.max(0, joy - dt);
      const was = beat;
      beat += dt * tempo * (joy ? 1.5 : 1);
      // Alle vier Takte heben sie die Flügel, dazwischen wird gestampft
      const bar = (beat / 16) % 1,
        up = joy > 0 ? 1 : smoothstep(0.45, 0.55, bar) * smoothstep(0.98, 0.88, bar);
      lift = damp(lift, up, 5, dt);
      if (Math.floor(was) !== Math.floor(beat) && lift < 0.3) place.onWater?.(all[Math.floor(beat) % all.length].object.position.x, all[Math.floor(beat) % all.length].object.position.z, 0.14); // prettier-ignore
      for (const f of all) {
        // Am Ende jeder Runde drehen sie sich einmal um sich selbst
        const spin = smoothstep(0.86, 0.99, bar) * Math.PI * 2;
        f.object.rotation.y = face + spin + 0.25 * Math.sin(time * 0.4 + f.i * 0.3);
        f.pose({
          time: time + f.i * 0.1,
          beat,
          wings: clamp(lift),
          proud: lift,
          look: 0.35 * Math.sin(beat * 0.785 + f.i),
        });
      }
    },
  };
}
