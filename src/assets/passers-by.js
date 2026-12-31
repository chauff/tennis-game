import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import { V } from './animal.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { castOf } from './wardrobe.js';

/** Weg in Metern, den ein Doppelschritt schafft. */
const STRIDE = 1.42;

/**
 * Kleidung der Passanten. top, pants, shoes, skin, hair: Farben, sleeve 'long' oder 'short', long: Frau mit Zopf,
 * coat: langer Mantel, skirt: Rock, scarf: Schal, bag: Umhängetasche, pack: Rucksack, cap: Mütze, beard: Bart.
 */
export const STROLLERS = [
  { top: '#2f4f78', pants: '#3b3a3f', shoes: '#5a3a26', hair: '#4a3020', scarf: '#c8a34a', coat: '#27364c' },
  { top: '#e9e2d2', skirt: '#a8452f', shoes: '#2a2320', hair: '#7a4a26', long: true, bag: '#6a4326' },
  { top: '#b8482c', pants: '#2c3f5e', shoes: '#ece8de', hair: '#1f1713', skin: '#a8714e', pack: '#e0b23a' },
  { top: '#d9a92f', pants: '#2b2d36', shoes: '#f0ece2', hair: '#d2b27a', long: true, sleeve: 'long' },
  { top: '#5e6b4a', pants: '#8a7556', shoes: '#4a3222', hair: '#b9b4ac', beard: true, cap: '#4c4a42' },
  { top: '#8c2f4a', coat: '#b99a72', pants: '#26262c', shoes: '#3a2620', hair: '#2a1a12', long: true, skin: '#c68f68' },
  { top: '#f2f0ea', pants: '#48648c', shoes: '#b8402e', hair: '#5a3a22', sleeve: 'short', skin: '#d9a27c' },
  { top: '#3f7a78', skirt: '#27304a', shoes: '#efeade', hair: '#a8622e', long: true, scarf: '#efe3cb' },
];

/**
 * Leute, die am Platz vorbeischlendern, ab und zu stehen bleiben, zuschauen und nach einem Punkt klatschen.
 * Sie laufen beidseits der Mitte auf zwei Spuren `lanes` (Abstand zur Mitte in Metern) entlang z und weichen einander aus.
 * Am Ende ihrer Strecke bleiben sie kurz stehen und kehren um. Niemand verschwindet oder taucht mitten im Bild auf.
 * Hat der Ort `place.bend(z)`, folgen sie dieser Mittellinie, etwa einem gebogenen Kanal.
 *   z: [hinten, vorn] Strecke, gate: { z: [Anfang, Ende], x } dort laufen alle auf einen Durchgang zu, floor(x, z): Höhe des Bodens
 *   sides: [1] nur rechts, [-1] nur links, wear: Kleidung aus wardrobe.js, watch: [von, bis] auf diesem Stück bleiben sie stehen, stop: Dauer in Sekunden, speed: Meter pro Sekunde
 * Arme, Beine und Schuhe aller Leute sind je ein Instanz-Netz, damit viele Figuren wenig kosten.
 */
export function createPassersBy(
  {
    count = 8,
    lanes = [4.7, 5.3],
    z = [-46, 30],
    gate = null,
    watch = [-9, 10],
    stop = [5, 11],
    speed = [1.05, 1.5],
    wear = 'stadt',
    sides = [-1, 1],
  },
  { place, sound },
) {
  const object = new THREE.Group(),
    looks = castOf(wear, count, { seed: count }),
    n = looks.length,
    limbs = createLimbs(looks);
  object.add(limbs.object);
  // Jeder kehrt an einer etwas anderen Stelle um, damit sich dort niemand drängt
  const farEnd = (dir) => (dir > 0 ? z[1] - Math.random() * 5 : z[0] + Math.random() * 5),
    fabric = peopleFabric(),
    people = looks.map((o, i) => {
      const t = createPerson(o, i, limbs, fabric);
      object.add(t.object);
      const side = sides[i % sides.length],
        dir = (i >> 1) % 2 ? 1 : -1;
      return {
        ...t,
        side,
        dir,
        lane: dir * side > 0 ? 0 : 1,
        z: lerp(z[0], z[1], (i + 0.5) / n),
        x: 0,
        v: lerp(...speed, Math.random()),
        go: 1,
        phase: Math.random(),
        turn: 0,
        look: 0,
        rest: 0,
        next: 3 + Math.random() * 16,
        clap: 0,
        end: farEnd(dir),
      };
    });
  const bend = place.bend ?? (() => 0);
  for (const p of people) p.x = bend(p.z) + p.side * lanes[p.lane];
  // Wer am Platz Hilfe braucht, leiht sich einen Passanten: Solange `job(p, dt)` gesetzt ist, führt der ihn
  place.helpers = [...(place.helpers ?? []), ...people];
  let applause = 0;
  place.cheer = () => {
    applause = 1.7;
    sound?.call('applause', { level: 0.42, far: 0.1, side: Math.random() - 0.5 });
  };

  const hand = V(),
    clap = V(),
    pole = V();

  function pose(p, dt) {
    const swing = p.walk(p.phase, p.go);
    p.head.rotation.set(0.02, p.look, 0);
    p.clap = damp(p.clap, applause > 0 && p.go < 0.3 ? 1 : 0, 9, dt);
    for (const s of [0, 1]) {
      const side = s ? 1 : -1;
      p.hanging(s, swing[s], hand, p.go);
      if (p.clap > 0.01) hand.lerp(p.clapping(s, p.beat, clap), p.clap);
      p.arm(s, hand, pole.set(side * (0.12 + 0.3 * p.clap), -0.2 * p.clap, 1));
    }
  }

  /** Ist auf der Spur `lane` in Laufrichtung jemand im Weg? */
  const blocked = (p, lane) =>
    people.some((q) => {
      if (q === p || q.side !== p.side || q.lane !== lane) return false;
      const d = (q.z - p.z) * p.dir,
        same = q.dir === p.dir && q.go > 0.5;
      return d > -0.4 && d < (same ? 1.1 : 2.8);
    });

  function update(dt) {
    applause -= dt;
    people.forEach((p, i) => {
      if (p.job) return p.job(p, dt);
      const inside = p.z > watch[0] && p.z < watch[1];
      p.beat = (p.beat ?? i) + dt * (13 + i * 0.4);
      p.next -= dt;
      if (p.rest > 0) p.rest -= dt;
      else if (p.next < 0 && inside && people.filter((q) => q.rest > 0).length < 3) {
        // Zuschauen: an den Bordstein treten, wenn dort Platz ist
        if (p.lane === 0 || !blocked(p, 0)) {
          p.lane = 0;
          p.rest = lerp(...stop, Math.random());
          p.next = p.rest + 14 + Math.random() * 20;
        } else p.next = 1;
      }
      const stand = p.rest > 0;
      let want = stand ? 0 : 1;
      if (!stand && blocked(p, p.lane)) {
        if (!blocked(p, 1 - p.lane)) p.lane = 1 - p.lane;
        else want = 0.25;
      }
      p.go = damp(p.go, want, 5, dt);
      p.z += p.dir * p.v * p.go * dt;
      p.phase = (p.phase + (p.v * p.go * dt) / STRIDE) % 1;
      if (!stand && (p.z - p.end) * p.dir > 0) {
        p.dir = -p.dir;
        p.end = farEnd(p.dir);
        p.lane = p.dir * p.side > 0 ? 0 : 1;
        p.v = lerp(...speed, Math.random());
        p.rest = lerp(1.5, 6, Math.random());
        p.next = Math.max(p.next, p.rest + 6);
      }
      const lead = gate ? smoothstep(gate.z[0], gate.z[1], p.z) : 0,
        aim = bend(p.z) + p.side * lerp(lanes[p.lane], gate?.x ?? 0, lead),
        old = p.x;
      p.x = gate && lead > 0 ? aim : damp(p.x, aim, 2.4, dt);
      const drift = clamp((p.x - old) / Math.max(p.v * p.go * dt, 0.004), -0.8, 0.8),
        // Blickrichtung ist -z: 0 zeigt nach hinten, PI zur Kamera
        walk = (p.dir > 0 ? Math.PI : 0) + p.dir * Math.atan(drift) * (p.go > 0.4 ? 1 : 0),
        // Wer steht, schaut zum Platz, auch von weit hinten
        court = Math.atan2(p.x - bend(p.z), p.z - clamp(p.z, -10, 10)),
        goal = stand ? court : walk;
      let d = goal - p.turn;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      p.turn += d * (1 - Math.exp(-5 * dt));
      p.object.position.set(p.x, place.ground(p.x, p.z).y, p.z);
      if (lead > 0.02)
        p.object.position.y = lerp(place.ground(bend(p.z) + p.side * lanes[0], p.z).y, 0, clamp(lead * 6));
      p.object.rotation.y = p.turn;
      // Kopf zum Ball, solange er vor ihnen liegt
      const f = place.focus;
      let see = 0;
      if (f && p.z > watch[0] - 12 && p.z < watch[1] + 8) {
        const q = Math.atan2(-(f.x - p.x), -(f.z - p.z)) - p.turn;
        see = Math.atan2(Math.sin(q), Math.cos(q));
        see = Math.abs(see) > 2 ? 0 : clamp(see, -1.15, 1.15);
      }
      p.look = damp(p.look, see, 5, dt);
      pose(p, dt);
    });
    limbs.flush();
  }
  return { object, people, update };
}
