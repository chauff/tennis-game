import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise.js';
import { V, span } from './animal.js';
import { troutGeometry } from './fish.js';
import { createGlow } from './glow.js';
import { between } from './helpers.js';
import { createLimbs, createPerson, peopleFabric, standing } from './people.js';
import { Batch } from './street/batch.js';

const LOOKS = [
    {
      top: '#8a3b2e',
      vest: '#8b8458',
      pants: '#4b4a3c',
      shoes: '#2e3a30',
      cap: '#6f6a48',
      hair: '#8f8a82',
      beard: true,
    },
    { top: '#d8cfb8', vest: '#3f5a4a', pants: '#39414f', shoes: '#4a3527', cap: '#b9a878', hair: '#3a261a' },
    { coat: '#c79a2e', top: '#c79a2e', pants: '#2f3a4c', shoes: '#33443a', hair: '#7a4426', long: true },
    {
      top: '#5f7f9e',
      vest: '#a08a5c',
      pants: '#54503f',
      shoes: '#26282a',
      cap: '#8a3b32',
      hair: '#22190f',
      skin: '#a8714e',
    },
  ],
  BUCKETS = ['#c9483a', '#e6c33c', '#3f86b0', '#5f9a58'],
  /** Länge der Rute, aus wie vielen Stücken Rute und Schnur bestehen, Länge eines gefangenen Fischs (Meter). */
  ROD = 3.4,
  BITS = 8,
  CATCH = 0.55,
  /** Ablauf eines Fangs, jeweils Ende des Abschnitts in Sekunden: Biss, Drill, aus dem Wasser heben, zeigen, in den Eimer, neu auswerfen. */
  BITE = 1.1,
  FIGHT = 4.3,
  LIFT = 5.5,
  SHOW = 7.2,
  DROP = 8.1,
  CAST = 10,
  /** Moment beim Auswerfen, in dem die Schnur nach vorn fliegt. */
  FLICK = 9.05;

/** Warmer Schein der Laterne auf Kleidung und Ausrüstung. Eigene Lichtquellen wären für so kleine Figuren zu teuer. */
function warm(m, k = 0.42) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .68, .38) * ${k.toFixed(2)};`,
    );
  };
  m.customProgramCacheKey = () => `laterne${k}`;
  return m;
}

/** Eimer mit Henkel und Wasser darin, Laterne und Hocker eines Anglers als ein Netz. */
function gear(color, stool) {
  const b = new Batch(),
    wall = new THREE.CylinderGeometry(0.17, 0.125, 0.3, 24, 1, true);
  b.add('m', wall, 0.5, 0.15, -0.06, color);
  b.add('m', new THREE.TorusGeometry(0.17, 0.012, 6, 24).rotateX(Math.PI / 2), 0.5, 0.3, -0.06, color);
  b.add('m', new THREE.CircleGeometry(0.155, 24).rotateX(-Math.PI / 2), 0.5, 0.23, -0.06, '#1d3a3c');
  b.add('m', new THREE.TorusGeometry(0.17, 0.006, 5, 20, Math.PI).rotateY(0.4), 0.5, 0.3, -0.06, '#b9b9b4');
  // Laterne
  b.add('m', new THREE.CylinderGeometry(0.075, 0.085, 0.05, 14), -0.48, 0.025, -0.12, '#2b2d2c');
  b.add('m', new THREE.ConeGeometry(0.085, 0.07, 14), -0.48, 0.27, -0.12, '#2b2d2c');
  for (let i = 0; i < 4; i++)
    b.box(
      'm',
      0.01,
      0.2,
      0.01,
      -0.48 + 0.065 * Math.cos(i * 1.571),
      0.14,
      -0.12 + 0.065 * Math.sin(i * 1.571),
      '#2b2d2c',
    );
  b.add('lit', new THREE.CylinderGeometry(0.045, 0.045, 0.15, 12), -0.48, 0.13, -0.12, '#ffffff');
  if (stool) {
    b.box('m', 0.42, 0.05, 0.36, 0, 0.4, 0.06, '#7d5b3a');
    for (const s of [-1, 1])
      for (const k of [-1, 1])
        b.box('m', 0.035, 0.4, 0.035, s * 0.17, 0.2, 0.06 + k * 0.13, '#5d4229', { rx: k * 0.12 });
  }
  return b;
}

/**
 * Angler mit Eimer und Laterne. Meist warten sie und schauen auf den Schwimmer, ab und zu beißt ein Fisch an:
 * Die Rute biegt sich, der Fisch kommt aus dem Wasser, wandert in den Eimer, und die Schnur wird neu ausgeworfen.
 *   spots: { at: [x, z], to: [x, z] Platz des Schwimmers im Wasser, sit: false = steht, sonst sitzt er auf einem Hocker }
 *   every: Sekunden zwischen zwei Fängen je Angler
 * Der Ort braucht `place.waterY` und, wenn der Boden dort nicht `ground` ist, `place.footing(x, z)` (Höhe zum Stehen).
 */
export function createAnglers({ spots, every = [25, 60] }, { place, sound }) {
  const object = new THREE.Group(),
    looks = spots.map((_, i) => LOOKS[i % LOOKS.length]),
    limbs = createLimbs(looks),
    fabric = warm(peopleFabric()),
    waterY = place.waterY,
    solid = warm(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })),
    lit = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc46a').multiplyScalar(2.2) }),
    scales = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, side: THREE.DoubleSide }),
    trout = troutGeometry(),
    n = spots.length * BITS,
    strand = (r0, r1, color) => {
      const m = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(r1, r0, 1, 6, 1, true).translate(0, 0.5, 0),
        new THREE.MeshStandardMaterial({ color, roughness: 0.5 }),
        n,
      );
      m.frustumCulled = false;
      object.add(m);
      return m;
    },
    rods = strand(1, 0.82, '#8a5a2c'),
    lines = strand(1, 1, '#f2f4ee'),
    bit = new THREE.Object3D(),
    a = V(),
    b = V(),
    tip = V(),
    butt = V(),
    dir = V(),
    hand = V(),
    pole = V(),
    foot = V(),
    q = V(),
    inverse = new THREE.Matrix4();
  lines.material.emissive.set('#3a4650');
  object.add(limbs.object);
  warm(limbs.object.children[0].material);

  const floatShape = new Batch();
  floatShape.add('m', new THREE.SphereGeometry(0.075, 12, 8).scale(1, 1.25, 1), 0, 0.02, 0, '#f6f2e6');
  floatShape.add('m', new THREE.SphereGeometry(0.077, 12, 5, 0, 7, 0, 1.4).scale(1, 1.25, 1), 0, 0.022, 0, '#e2321f');
  floatShape.add('m', new THREE.CylinderGeometry(0.01, 0.01, 0.2, 6), 0, 0.17, 0, '#e2321f');
  const bobber = floatShape.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }) })
      .children[0],
    lamps = [];

  const anglers = spots.map(({ at: [x, z], to, sit = true }, i) => {
    const p = createPerson(looks[i], i, limbs, fabric),
      y = (place.footing ?? ((X, Z) => place.ground(X, Z).y))(x, z),
      kit = gear(BUCKETS[i % BUCKETS.length], sit).build({ m: solid, lit }),
      float = bobber.clone(),
      fish = new THREE.Mesh(trout, scales);
    p.object.position.set(x, y, z);
    p.object.rotation.y = Math.atan2(-(to[0] - x), -(to[1] - z));
    p.object.updateMatrix();
    p.object.add(kit);
    kit.traverse((m) => (m.castShadow = m.material !== lit));
    fish.scale.setScalar(CATCH);
    fish.castShadow = true;
    fish.visible = false;
    object.add(p.object, float, fish);
    lamps.push(V(-0.48, 0.14, -0.12).applyMatrix4(p.object.matrix));
    return {
      p,
      sit,
      float,
      fish,
      home: V(to[0], waterY, to[1]),
      end: V(to[0], waterY, to[1]),
      from: V(),
      // Je näher der Schwimmer, desto steiler steht die Rute
      rest: Math.acos(clamp((Math.hypot(to[0] - x, to[1] - z) - 0.3) / ROD, 0.3, 0.92)),
      hip: sit ? 0.5 : standing(p.body),
      t: -between(every) * (0.3 + 0.7 * Math.random()),
      seed: i * 2.7,
    };
  });
  object.add(createGlow(lamps, { size: 1.5, strength: 0.55 }));

  /** Legt `BITS` Stücke der Nummer `i` entlang der Punkte `at(s, out)`, `thick(s)` ist der Radius. */
  function lay(mesh, i, at, thick) {
    at(0, a);
    for (let k = 0; k < BITS; k++) {
      at((k + 1) / BITS, b);
      span(bit, a, b);
      bit.scale.x = bit.scale.z = thick(k / BITS);
      bit.updateMatrix();
      mesh.setMatrixAt(i * BITS + k, bit.matrix);
      a.copy(b);
    }
  }

  function step(o, i, dt, time) {
    const { p, end, home, fish, float, sit } = o,
      was = o.t,
      t = (o.t += dt),
      m = p.object.matrix,
      passed = (T) => was < T && t >= T,
      s = time + o.seed;
    if (t > CAST) {
      o.t = -between(every);
      return step(o, i, 0, time);
    }
    const bite = smoothstep(0, 0.2, t) * smoothstep(BITE + 0.1, BITE - 0.1, t),
      fight = smoothstep(BITE - 0.1, BITE + 0.5, t) * smoothstep(LIFT, FIGHT, t),
      up = smoothstep(BITE, FIGHT, t) * smoothstep(DROP + 0.5, SHOW, t),
      hold = smoothstep(FIGHT + 0.3, LIFT, t) * smoothstep(DROP, DROP - 0.25, t),
      back = smoothstep(DROP + 0.2, FLICK - 0.15, t) * smoothstep(FLICK + 0.1, FLICK - 0.12, t),
      fling = smoothstep(FLICK - 0.12, FLICK + 0.12, t) * smoothstep(CAST, FLICK + 0.3, t),
      tug = fight * (0.6 + 0.4 * Math.sin(s * 11) * Math.sin(s * 3.1));

    // Haltung: ruhig sitzen oder stehen, beim Drill zurücklehnen
    p.trunk.position.set(0, o.hip + 0.006 * Math.sin(s * 1.6), 0.05 * fight + (sit ? 0.06 : 0));
    p.trunk.rotation.set((sit ? -0.12 : -0.05) + 0.2 * fight + 0.12 * back - 0.14 * fling, 0.05 * Math.sin(s * 0.5), 0);
    const bucket = smoothstep(SHOW - 0.1, SHOW + 0.35, t) * smoothstep(DROP + 0.4, DROP, t);
    p.head.rotation.set(
      lerp(0.16 + 0.05 * Math.sin(s * 0.7), 0.12, up) + 0.3 * bucket,
      0.22 * Math.sin(s * 0.31) * (1 - clamp(up + back + bite)) - 0.7 * bucket,
      0,
      'YXZ',
    );
    p.ready();
    for (const k of [0, 1]) {
      const e = k ? 1 : -1;
      if (sit) foot.set(e * 0.15, 0.088, k ? -0.44 : -0.36);
      else foot.set(e * 0.14, 0.088, k ? 0.1 : -0.14 - 0.05 * fight);
      p.leg(k, foot, pole.set(e * 0.25, sit ? 1 : 0, -1), { turn: 0.25 });
    }

    // Rute: Neigung über der Waagerechten, unter Last biegt sie sich zum Fisch hin
    const pitch =
        o.rest + 0.03 * Math.sin(s * 0.9) + (1.04 - o.rest) * up + 0.1 * tug + (1.97 - o.rest) * back - 0.25 * fling,
      chest = p.trunk.position.y + 0.24;
    dir.set(-0.04, Math.sin(pitch), -Math.cos(pitch)).normalize();
    butt.set(0.07, chest - 0.02 + 0.12 * back, -0.2 + 0.1 * back);
    p.arm(1, hand.copy(butt).addScaledVector(dir, 0.16), pole.set(0.7, -0.7, 0.5));
    const left = hand.copy(butt).addScaledVector(dir, 0.46);
    // Die linke Hand greift den Fisch und legt ihn in den Eimer
    if (hold > 0) {
      q.copy(end).applyMatrix4(inverse.copy(m).invert());
      left.lerp(q, smoothstep(LIFT - 0.3, LIFT, t) * smoothstep(DROP + 0.25, DROP - 0.05, t));
    }
    p.arm(0, left, pole.set(-0.8, -0.6, 0.3));
    butt.applyMatrix4(m);
    dir.transformDirection(m);

    const bend = 0.1 + 0.12 * bite * Math.abs(Math.sin(s * 14)) + 0.95 * tug + 0.3 * hold - 0.4 * back + 0.5 * fling,
      rod = (u, out) => {
        out.copy(butt).addScaledVector(dir, ROD * u * (1 - 0.05 * bend * u));
        q.subVectors(end, butt).normalize();
        return out.addScaledVector(q, bend * u * u * 0.85).setY(out.y - 0.12 * bend * u * u);
      };
    rod(1, tip);

    // Schwimmer oder Fisch am Ende der Schnur
    if (t < 0) end.copy(home).setY(waterY + 0.012 * Math.sin(s * 1.7));
    else if (t < BITE) end.copy(home).setY(waterY - 0.13 * Math.max(0, Math.sin(t * 13)) * bite);
    else if (t < FIGHT) {
      // Der Fisch zieht hin und her und kommt dabei näher
      const u = smoothstep(BITE, FIGHT, t);
      q.set(0, 0, -1.7).applyMatrix4(m);
      end.set(
        lerp(home.x, q.x, u * 0.62) + 0.45 * Math.sin(t * 4.3) * (1 - u * 0.5),
        waterY - 0.03,
        lerp(home.z, q.z, u * 0.62) + 0.35 * Math.cos(t * 3.4),
      );
      if (Math.floor(was * 1.6) !== Math.floor(t * 1.6)) place.onWater?.(end.x, end.z, 0.35);
      o.from.copy(end);
    } else if (t < SHOW) {
      const u = smoothstep(FIGHT, LIFT, t);
      q.set(-0.2, chest + 0.42, -0.5).applyMatrix4(m);
      end.lerpVectors(o.from, q, u);
      end.y += 0.9 * u * (1 - u);
      end.x += 0.12 * Math.sin(t * 9) * u * (1 - u) * 4;
    } else if (t < DROP) {
      const u = smoothstep(SHOW, DROP - 0.1, t);
      a.set(-0.2, chest + 0.42, -0.5);
      q.set(0.5, 0.5, -0.06);
      end.lerpVectors(a, q, u).applyMatrix4(m);
      end.y += 0.25 * Math.sin(u * Math.PI);
    } else if (t < FLICK) {
      // Der Haken hängt frei an der Rutenspitze
      end.lerp(q.copy(tip).setY(tip.y - 0.7), 1 - Math.exp(-7 * dt));
      o.from.copy(end);
    } else {
      const u = clamp((t - FLICK) / 0.75);
      end.lerpVectors(o.from, home, u);
      end.y += 2.2 * u * (1 - u);
      if (passed(FLICK + 0.75)) {
        place.onWater?.(home.x, home.z, 0.3);
        sound?.play('plop', 0.5);
      }
    }
    if (passed(FIGHT)) {
      place.onWater?.(end.x, end.z, 0.7);
      sound?.play('plop', 1);
    }
    if (passed(DROP)) sound?.play('plop', 0.35);

    fish.visible = t > FIGHT - 0.05 && t < DROP;
    if (fish.visible) {
      const calm = t > LIFT ? 0.5 : 1;
      // Er hängt mit dem Maul nach oben an der Schnur und zappelt
      fish.rotation.set(Math.PI / 2, 0, 0.32 * Math.sin(t * 21) * calm, 'YXZ');
      fish.rotation.y = p.object.rotation.y + Math.PI / 2 + 0.3 * Math.sin(t * 5);
      fish.position.copy(end).setY(end.y - CATCH * 0.48);
    }
    float.visible = !(t > BITE - 0.05 && t < DROP);
    float.position.copy(end);
    float.rotation.set(0.12 * Math.sin(s * 1.3), 0, 0.12 * Math.cos(s * 1.1));

    lay(rods, i, rod, (u) => lerp(0.021, 0.008, u));
    // Lose Schnur hängt durch, unter Zug ist sie straff
    const slack = 0.42 * (1 - clamp(bite * 0.6 + fight + up + back)) + 0.05;
    lay(
      lines,
      i,
      (u, out) => {
        out.lerpVectors(tip, end, u);
        out.y = Math.max(out.y - slack * 4 * u * (1 - u), Math.min(end.y, waterY + 0.01));
        return out;
      },
      () => 0.006,
    );
  }
  return {
    object,
    anglers,
    update(dt, time) {
      anglers.forEach((o, i) => step(o, i, Math.min(dt, 0.1), time));
      limbs.flush();
      rods.instanceMatrix.needsUpdate = lines.instanceMatrix.needsUpdate = true;
    },
  };
}
