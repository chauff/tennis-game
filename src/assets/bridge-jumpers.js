import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import * as THREE from 'three';
import { V } from './animal.js';
import { between } from './helpers.js';
import { createLimbs, createPerson, peopleFabric, standing } from './people.js';
import { Batch } from './street/batch.js';
import { castOf } from './wardrobe.js';

const G = 9.8,
  /** Zeit unter Wasser nach dem Sprung in Sekunden. */
  UNDER = 1.6,
  SWIM = 1.15,
  /** Stufen der Holztreppe. */
  STAIRS = 3,
  /** Kerze mit rudernden Armen, Bombe, Kopfsprung. */
  STYLES = ['kerze', 'bombe', 'kopf'],
  WALK = 1.35;

/** Kleine Holztreppe von `a` nach `b`, `h` hoch. */
function stairs(a, b, h) {
  const w = new Batch(),
    long = Math.hypot(b.x - a.x, b.z - a.z),
    deep = long / STAIRS;
  w.at = new THREE.Matrix4().makeRotationY(Math.atan2(b.x - a.x, b.z - a.z)).setPosition(a.x, a.y, a.z);
  for (let i = 0; i < STAIRS; i++) {
    const y = ((i + 1) / STAIRS) * h,
      z = (i + 0.62) * deep;
    w.box('m', 0.62, 0.045, deep * 1.08, 0, y - 0.022, z, i % 2 ? '#a9804f' : '#9c7445');
    w.box('m', 0.58, 0.14, 0.03, 0, y - 0.115, z - deep * 0.48, '#7f5c37');
    for (const s of [-1, 1]) w.box('m', 0.05, y, 0.05, s * 0.27, y / 2, z + deep * 0.4, '#7f5c37');
  }
  return w.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }) });
}

/**
 * Leute, die von einer Brücke ins Wasser springen: Sie warten auf der Brüstung, zögern, springen gestreckt oder als Bombe, tauchen auf,
 * kraulen davon und kommen über die Brücke zurück.
 *   line: Weg über die Brücke zum Absprung als [[x, y, z], …], der letzte Punkt ist die Kante, out: Richtung des Sprungs [x, z]
 *   steps: Höhe einer Holztreppe zur Brüstung (Meter). Sie steht unter dem vorletzten Stück des Wegs, leap: so weit springen sie ab (Meter pro Sekunde)
 *   swim: Weg im Wasser [[x, z], …] bis zu einer Stelle, an der man sie nicht mehr sieht, count: wie viele, from: ab welcher Figur
 * Der Ort braucht `place.waterY`.
 */
export function createBridgeJumpers(
  { line, out = [0, 1], swim, count = 3, every = [5, 12], from = 0, steps: rise = 0, leap = 1.5 },
  { place, sound },
) {
  const object = new THREE.Group(),
    looks = castOf('baden', count, { seed: from }),
    limbs = createLimbs(looks),
    fabric = peopleFabric(),
    way = line.map((p) => V(...p)),
    edge = way.at(-1),
    steps = way.slice(1).map((p, i) => p.distanceTo(way[i])),
    long = steps.reduce((a, b) => a + b, 0),
    route = swim.map(([x, z]) => V(x, place.waterY, z)),
    face = Math.atan2(-out[0], -out[1]),
    hand = V(),
    pole = V(),
    foot = V(),
    q = V(),
    tip = V(),
    turn = new THREE.Euler(),
    /** Sekunden vom Absprung bis zum Wasser. */
    airtime = (up) => (up + Math.sqrt(up * up + 2 * G * (edge.y - place.waterY))) / G;
  object.add(limbs.object);
  if (rise) object.add(stairs(way.at(-3), way.at(-2), rise));
  const people = looks.map((look, i) => {
    const p = createPerson(look, i, limbs, fabric, look.long ? 0.94 : 1);
    object.add(p.object);
    return { ...p, i, act: 'line', s: long - 0.6 - i * 1.5, wait: between(every) * (0.3 + i * 0.2), t: 0, phase: i, style: STYLES[i % 3], spin: 0, yaw: face, v: V(), at: V() }; // prettier-ignore
  });
  let calm = 2 + Math.random() * 3;

  /** Punkt auf dem Weg über die Brücke nach `s` Metern. */
  function along(s, o) {
    let k = 0;
    while (k < steps.length - 1 && s > steps[k]) s -= steps[k++];
    const t = clamp(s / steps[k]);
    o.lerpVectors(way[k], way[k + 1], t);
    if (rise && k === steps.length - 2) {
      // Auf der Treppe geht es stufenweise hinauf
      const u = t * STAIRS,
        i = Math.min(STAIRS - 1, Math.floor(u));
      o.y = way[k].y + ((i + smoothstep(0.1, 0.65, u - i)) / STAIRS) * rise;
    }
    return o;
  }

  function stand(p, dt, time) {
    // In der Reihe: aufrücken, sobald vorn Platz ist
    const ahead = people.filter((o) => o !== p && o.act === 'line' && o.s > p.s).reduce((a, o) => Math.min(a, o.s), long + 1.4), // prettier-ignore
      goal = Math.min(long, ahead - 1.4),
      go = goal - p.s > 0.05 ? 1 : 0;
    p.go = damp(p.go ?? 0, go, 6, dt);
    p.s = Math.min(goal > p.s ? goal : p.s, p.s + p.go * WALK * dt);
    along(p.s, p.at);
    p.object.position.copy(p.at);
    const next = along(Math.min(long, p.s + 0.4), q),
      ready = p.s > long - 0.15,
      yaw = ready || !go ? face + (ready ? 0 : 0.5 * Math.sin(time * 0.3 + p.i)) : Math.atan2(p.at.x - next.x, p.at.z - next.z); // prettier-ignore
    p.yaw += Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)) * Math.min(1, dt * 5);
    p.object.rotation.set(0, p.yaw, 0);
    p.phase += (p.go * WALK * dt) / 1.42;
    const swing = p.walk(p.phase, p.go),
      nerve = ready ? smoothstep(2.2, 0, p.wait) : 0;
    // Kurz vor dem Sprung in die Knie und Arme nach hinten
    if (nerve > 0) {
      p.trunk.position.y -= 0.2 * nerve;
      p.trunk.rotation.x = -0.35 * nerve;
      p.ready();
      for (const s of [0, 1]) p.leg(s, foot.set((s ? 1 : -1) * 0.1, 0.088, 0), pole.set(0, 0, -1));
    }
    p.head.rotation.set(ready ? -0.45 : 0, 0.3 * Math.sin(time * 0.7 + p.i * 2), 0);
    for (const s of [0, 1]) {
      const e = s ? 1 : -1;
      p.hanging(s, swing[s], hand, p.go);
      hand.z += 0.35 * nerve;
      hand.y += 0.12 * nerve;
      // Wer wartet, feuert den Springer an
      if (!ready && !go && s && Math.sin(time * 0.5 + p.i * 3) > 0.6) hand.set(0.32, 1.85 + 0.08 * Math.sin(time * 9), -0.1); // prettier-ignore
      p.arm(s, hand, pole.set(e * 0.4, -0.3, 1));
    }
    if (!ready || calm > 0) return;
    p.wait -= dt;
    if (p.wait > 0) return;
    p.act = 'fall';
    p.t = 0;
    p.style = STYLES[(Math.random() * STYLES.length) | 0];
    p.lean = (Math.random() - 0.5) * 0.24;
    p.beat = 7 + Math.random() * 4;
    p.long = airtime(p.style === 'kopf' ? 2.7 : 2.3);
    p.v.set(out[0] * leap, p.style === 'kopf' ? 2.7 : 2.3, out[1] * leap);
    p.at.copy(edge);
    calm = between(every);
    if (Math.random() < 0.7) sound?.call('whoop', { at: p.at, level: 0.4, far: 0.35 });
  }

  function fall(p, dt) {
    p.t += dt;
    p.v.y -= G * dt;
    p.at.addScaledVector(p.v, dt);
    const { body, style } = p,
      hip = standing(body),
      push = smoothstep(0, 0.16, p.t),
      // 0..1: wie nah das Wasser ist. Davor macht sich jeder für das Eintauchen bereit
      near = smoothstep(p.long - 0.45, p.long - 0.1, p.t),
      tuck = style === 'bombe' ? smoothstep(0.18, 0.55, p.t) : 0,
      dive = style === 'kopf' ? smoothstep(0.1, p.long * 0.85, p.t) : 0,
      pitch = -(dive * 2.85 + 0.12 * push * (1 - near) * (1 - dive) + tuck * 0.25);
    // Der Körper dreht sich um die Hüfte, nicht um die Füße
    q.set(0, hip, 0).applyEuler(turn.set(pitch, p.yaw, p.lean * push * (1 - near), 'YXZ'));
    p.object.position.copy(p.at).sub(q).y += hip;
    p.object.rotation.copy(turn);
    p.trunk.position.set(0, hip - 0.2 * (1 - push), 0.02);
    // Vom Absprung an streckt sich der Rücken, bei der Bombe rollt er sich ein, beim Kopfsprung knickt er in der Mitte erst ein
    const pike = style === 'kopf' ? Math.sin(Math.PI * clamp(p.t / (p.long * 0.8))) : 0;
    p.trunk.rotation.set(-0.35 * (1 - push) + 0.16 * push * (1 - tuck) * (1 - dive) - 0.55 * tuck - 0.75 * pike, 0.1 * Math.sin(p.t * p.beat) * (1 - dive) * (1 - near), 0.05 * Math.sin(p.t * 7) * (1 - dive)); // prettier-ignore
    p.head.rotation.set(lerp(-0.35, 0.25, Math.max(dive, near)) + 0.3 * tuck, 0, 0);
    p.ready();
    for (const s of [0, 1]) {
      const e = s ? 1 : -1,
        loose = (1 - tuck) * (1 - dive) * (1 - near) * push,
        kick = Math.sin(p.t * p.beat + s * Math.PI) * loose;
      // Beine: strampeln in der Luft, geschlossen beim Eintauchen, angezogen bei der Bombe
      foot.set(e * lerp(0.13, 0.05, near), 0.1 + 0.16 * loose + 0.1 * kick, -0.3 * kick + 0.12 * loose);
      foot.lerp(tip.set(e * 0.13, hip - 0.08, -0.3), tuck);
      p.leg(s, foot, pole.set(e * 0.25 * (1 - near), 0.6 * tuck, -1), { toe: 0.95 * (1 - tuck) * push });
      // Arme: Schwung von hinten nach oben, dann rudern sie um das Gleichgewicht
      const a = p.t * (p.beat + 2) + s * 0.8,
        swing = smoothstep(0, 0.28, p.t);
      hand.set(e * 0.3, lerp(hip - 0.1, hip + 1.05, swing), lerp(0.35, -0.2, swing));
      hand.lerp(tip.set(e * (0.52 + 0.1 * Math.cos(a)), hip + 0.62 + 0.24 * Math.sin(a), -0.05 + 0.16 * Math.cos(a)), smoothstep(0.25, 0.5, p.t) * (1 - dive)); // prettier-ignore
      hand.lerp(tip.set(e * 0.16, hip - 0.02, -0.05), near * (1 - dive) * (1 - tuck));
      hand.lerp(tip.set(e * 0.1, hip + 0.1, -0.46), tuck);
      if (dive) hand.lerp(p.fromTrunk(tip.set(e * 0.05, body.shoulder.y + 0.56, -0.04)), Math.max(push * 0.8, dive));
      p.arm(s, hand, pole.set(e * 0.8, -0.4 * (1 - dive), 0.4));
    }
    if (p.at.y > place.waterY - 0.5) return;
    p.act = 'under';
    p.t = 0;
    crash(p.at, { bombe: 1.5, kopf: 0.75 }[p.style] ?? 1);
  }

  // Aufspritzen: Tropfenkranz und weißer Schaumteller, der langsam zerfällt
  const DROPS = 150,
    drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#f4fbfb', roughness: 0.2, emissive: '#8fb0b0', emissiveIntensity: 0.35 }), DROPS), // prettier-ignore
    bits = Array.from({ length: DROPS }, () => ({ p: V(0, -99, 0), v: V(), s: 0, t: 0 })),
    m = new THREE.Matrix4(),
    foam = new THREE.Mesh(
      new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uT: { value: 9 } },
        vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', // prettier-ignore
        fragmentShader: `varying vec2 vP; uniform float uT; float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
        void main(){ float r = length(vP), q = n(vP * 5. + uT * .3) * .6 + n(vP * 13.) * .4, a = smoothstep(1., .5, r + q * .25) * smoothstep(uT * .28 - .1, uT * .28 + .25, q) * smoothstep(3.6, 1.5, uT); gl_FragColor = vec4(vec3(.93, .98, .97), a * .85);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }),
    );
  bits.forEach((_, i) => drops.setMatrixAt(i, m.makeScale(0, 0, 0)));
  drops.frustumCulled = foam.frustumCulled = false;
  object.add(drops, foam);
  function crash(at, size) {
    foam.position.set(at.x, place.waterY + 0.03, at.z);
    foam.material.uniforms.uT.value = 0;
    foam.userData.size = size;
    for (const b of bits) {
      const a = Math.random() * 6.283,
        k = Math.random();
      b.p.set(at.x + Math.cos(a) * 0.25, place.waterY, at.z + Math.sin(a) * 0.25);
      b.v.set(Math.cos(a) * (0.4 + 2.2 * k) * size, (3 + 4.6 * (1 - k) * Math.random()) * Math.sqrt(size), Math.sin(a) * (0.4 + 2.2 * k) * size); // prettier-ignore
      b.s = 0.02 + 0.06 * Math.random();
      b.t = 1.8;
    }
    sound?.call('splash', { at, level: 0.55 * size });
  }

  function under(p, dt) {
    p.t += dt;
    p.object.position.set(p.at.x, place.waterY - 3, p.at.z);
    p.trunk.position.y = 0.6;
    p.ready();
    for (const s of [0, 1]) {
      p.leg(s, foot.set(0, 0.1, 0), pole.set(0, 0, -1));
      p.arm(s, hand.set(0, 0.5, -0.2), pole.set(0, -1, 0));
    }
    if (p.act === 'under' && p.t > UNDER) {
      p.act = 'swim';
      p.leg_ = 0;
      p.t = 0;
      p.at.y = place.waterY;
    } else if (p.act === 'away' && p.t > p.rest) {
      p.act = 'line';
      p.s = 0;
      p.go = 1;
      p.wait = between([1.5, 5]);
    }
  }

  function crawl(p, dt) {
    p.t += dt;
    const goal = route[p.leg_],
      d = Math.hypot(goal.x - p.at.x, goal.z - p.at.z),
      yaw = Math.atan2(p.at.x - goal.x, p.at.z - goal.z);
    p.yaw += Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)) * Math.min(1, dt * 1.6);
    p.at.x -= Math.sin(p.yaw) * SWIM * dt;
    p.at.z -= Math.cos(p.yaw) * SWIM * dt;
    if (d < 0.8 && ++p.leg_ >= route.length) {
      p.act = 'away';
      p.t = 0;
      p.rest = between([6, 11]);
      return;
    }
    const a = p.t * 3.6,
      up = smoothstep(0, 1.1, p.t);
    // Bauchlage: Kopf vorn, Rücken an der Oberfläche, die Füße schlagen
    p.object.position.set(p.at.x + Math.sin(p.yaw) * 0.9, lerp(place.waterY - 0.8, place.waterY - 0.06, up) + 0.02 * Math.sin(a), p.at.z + Math.cos(p.yaw) * 0.9); // prettier-ignore
    p.object.rotation.set(-1.45, p.yaw, 0, 'YXZ');
    p.trunk.position.set(0, 0.9, 0);
    p.trunk.rotation.set(0.06, 0.35 * Math.sin(a), 0);
    p.head.rotation.set(0.75, 0.5 * Math.max(0, Math.sin(a)), 0);
    p.ready();
    for (const s of [0, 1]) {
      const e = s ? 1 : -1,
        w = a + s * Math.PI;
      p.leg(s, foot.set(e * 0.08, 0.1, 0.12 * Math.sin(p.t * 11 + s * 3.14)), pole.set(0, 0, -1), { toe: 1.2 });
      p.arm(s, hand.set(e * (0.24 - 0.06 * Math.cos(w)), 1.42 + 0.52 * Math.cos(w), 0.4 * Math.sin(w)), pole.set(e, 0.2, 0.6)); // prettier-ignore
    }
  }

  return {
    object,
    people,
    update(dt, time) {
      calm -= dt;
      for (const p of people) {
        if (p.act === 'line') stand(p, dt, time);
        else if (p.act === 'fall') fall(p, dt);
        else if (p.act === 'swim') crawl(p, dt);
        else under(p, dt);
      }
      limbs.flush();
      const u = foam.material.uniforms.uT;
      u.value += dt;
      foam.visible = u.value < 3.6;
      foam.scale.setScalar((foam.userData.size ?? 1) * (0.7 + 1.5 * (1 - Math.exp(-u.value * 1.6))));
      if (bits[0].t <= 0 && u.value > 2.2) return;
      bits.forEach((b, i) => {
        b.t -= dt;
        b.v.y -= G * dt;
        b.p.addScaledVector(b.v, dt);
        const s = b.p.y < place.waterY - 0.05 || b.t <= 0 ? 0 : b.s;
        drops.setMatrixAt(i, m.makeScale(s, s * 1.5, s).setPosition(b.p));
      });
      drops.instanceMatrix.needsUpdate = true;
    },
  };
}
