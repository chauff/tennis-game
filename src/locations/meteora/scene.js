import * as THREE from 'three';
import { createCloudSea } from '../../assets/sky/cloud-sea.js';
import { createPillars } from '../../assets/sky/pillars.js';
import { createMonasteries } from '../../assets/sky/monastery.js';
import { breath, createBalloon } from '../../assets/sky/balloon.js';
import { DECK, createSilkDeck } from '../../assets/sky/silk-deck.js';
import { createForest } from '../../world/forest.js';
import { createMist } from '../../world/mist.js';
import { createThemedNet } from '../../assets/nets.js';
import { createGlow } from '../../assets/glow.js';
import { rng, damp } from '../../core/noise.js';

const CLOUDS = -17,
  /** So tief unter dem Platz verschwindet ein Ball in den Wolken. */
  GONE = -4.5;

/** Felsnadeln: Lage, Radius, Höhe oben. Die mit `house` tragen ein Kloster. */
const ROCKS = [
  { x: -34, z: -168, r: 27, top: 25, wide: 0.92, seed: 3, oval: 0.14, house: { size: 17, turn: 0.35, seed: 4 } },
  { x: 37, z: -132, r: 13, top: 21, wide: 0.88, seed: 11, house: { size: 8.4, turn: -0.5, seed: 9, small: true } },
  { x: 74, z: -265, r: 34, top: 44, wide: 0.86, seed: 7, oval: -0.12, house: { size: 18, turn: -0.3, seed: 12 } },
  { x: 8, z: -330, r: 22, top: 30, wide: 0.7, seed: 17 },
  { x: -96, z: -250, r: 30, top: 52, wide: 0.78, seed: 21, house: { size: 13, turn: 0.7, seed: 15, small: true } },
  { x: -72, z: -120, r: 12, top: 12, wide: 0.66, seed: 25 },
  { x: -14, z: -470, r: 46, top: 58, wide: 0.8, seed: 29, oval: 0.2 },
  { x: 150, z: -380, r: 52, top: 72, wide: 0.8, seed: 33, oval: 0.15 },
  { x: -190, z: -430, r: 60, top: 84, wide: 0.82, seed: 37 },
  { x: 62, z: -540, r: 48, top: 66, wide: 0.74, seed: 41 },
  { x: -96, z: -640, r: 70, top: 96, wide: 0.85, seed: 45, oval: 0.2 },
  { x: 20, z: -160, r: 6, top: 6, wide: 0.6, seed: 49 },
  { x: 58, z: -96, r: 9, top: 4, wide: 0.72, seed: 53 },
];

export function buildMeteora({ scene, stage, shared, renderer, atmosphere: a, sun, onUpdate, sound }, look) {
  const night = a.stars > 0.5,
    /** Alles, was unten bleibt, wenn der Platz steigt. */
    land = new THREE.Group(),
    clouds = createCloudSea(a, { y: CLOUDS, swell: 21, color: look.cloud, shade: look.furrow });
  scene.add(land);
  land.add(clouds.group);

  const fog = a.cloudLight.clone().lerp(a.horizon, 0.4),
    sunk = { value: 0 },
    rocks = createPillars(shared, ROCKS, { mist: CLOUDS + 3, color: look.rock, fog: clouds.haze, base: sunk });
  land.add(rocks.mesh);
  const homes = ROCKS.filter((p) => p.house).map((p) => ({ at: [p.x, p.top - p.r * 0.06, p.z], ...p.house }));
  land.add(createMonasteries(shared, homes, { lit: night ? 3.2 : 0.35 }));

  // Büsche auf den Absätzen, Zypressen bei den Klöstern
  const r = rng(6),
    trees = rocks.ledges(900).flatMap(([x, y, z, up, p]) => {
      const inside = p.house && Math.hypot(x - p.x, z - p.z) < p.house.size * 1.02;
      return inside || r() < 0.35
        ? []
        : [{ kind: r() < 0.7 ? 'busch' : 'eiche', x, y: y - 0.5, z, h: 1.6 + r() * 2.8 + up * 1.4 }];
    });
  for (const { at, size } of homes)
    for (let i = 0; i < 9; i++) {
      const t = r() * 6.28,
        q = size * (0.35 + r() * 0.72);
      trees.push({
        kind: 'zypresse',
        x: at[0] + Math.sin(t) * q,
        y: at[1] - 1.5,
        z: at[2] + Math.cos(t) * q,
        h: 7 + r() * 5,
      });
    }
  land.add(createForest(shared, trees, { renderer }));

  const mist = createMist(
    a,
    [[-34, 0, -136, 120, 26], [40, -3, -112, 90, 20], [-90, 2, -210, 170, 34], [80, 4, -220, 170, 34], [0, 6, -300, 320, 40], [-20, 12, -420, 520, 60], [70, 14, -500, 420, 60]], // prettier-ignore
    look.mist,
    { color: fog, speed: 2 },
  );
  land.add(mist.group);

  const deck = createSilkDeck(shared, look.deck);
  stage.add(deck, createThemedNet(shared, 'ballonfahrt'));

  // Vier große Ballons tragen den Platz. Von der Kamera aus sieht man die beiden hinteren
  const brass = new THREE.MeshStandardMaterial({ color: '#c99a3f', roughness: 0.28, metalness: 0.85 }),
    rope = new THREE.MeshStandardMaterial({ color: '#cdb27c', roughness: 0.9 }),
    carriers = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([sx, sz], i) => {
      // prettier-ignore
      const b = createBalloon({ r: 8.6, ...look.carriers[i % 2], basket: false, glow: night ? 0.3 : 0.1, fire: night ? 0.75 : 0.3, drop: 5.2 }), // prettier-ignore
        at = new THREE.Vector3(sx * (sz > 0 ? 25 : 13.2), sz > 0 ? 13 : 8.4, sz > 0 ? 24 : -20.5);
      b.object.position.copy(at);
      stage.add(b.object);
      const post = new THREE.Vector3(sx * (DECK.x + 0.12), 1.5, sz * (DECK.z + 0.1));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 1.5, 14), brass);
      pole.position.set(post.x, 0.75, post.z);
      pole.castShadow = true;
      stage.add(pole);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), brass);
      knob.position.copy(post);
      stage.add(knob);
      // Die vorderen Seile laufen gleich nach außen aus dem Bild, damit nichts vor dem Platz hängt
      const hook = at.clone().add(new THREE.Vector3(0, 3.6, 0));
      for (const to of sz > 0 ? [post] : [post, new THREE.Vector3(post.x, 0.2, sz * DECK.z * 0.62), new THREE.Vector3(sx * DECK.x * 0.45, 0.2, post.z)]) // prettier-ignore
        stage.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([hook, hook.clone().lerp(to, 0.5).add(new THREE.Vector3(0, -0.25, 0)), to]), 14, 0.032, 6), rope)); // prettier-ignore
      return { b, heat: breath(i * 0.23 + 0.1, 11, 2.6), at };
    });

  // Laternen an den Stützen, nachts das Licht der Brenner auf dem Platz
  const lamps = [[-1, -1], [1, -1], [-1, -0.05], [1, -0.05]].map(([x, z]) => new THREE.Vector3(x * (DECK.x + 0.12), 1.95, z * (DECK.z + 0.1))), // prettier-ignore
    fires = [];
  if (night) {
    for (const p of lamps) {
      const glass = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshStandardMaterial({ color: '#ffdca0', emissive: '#ffb050', emissiveIntensity: 5 })); // prettier-ignore
      glass.position.copy(p);
      stage.add(glass);
      if (p.z > -5) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.9, 12), brass);
        pole.position.set(p.x, 0.95, p.z);
        stage.add(pole);
      }
    }
    stage.add(createGlow(lamps, { size: 2.6, strength: 0.8 }));
    for (const s of [-1, 1]) {
      const l = new THREE.PointLight('#ffb070', 95, 60, 1.5);
      l.position.set(s * 8, 9.5, -11);
      stage.add(l);
      const n = new THREE.PointLight('#ffc48c', 80, 50, 1.6);
      n.position.set(s * 8, 9, 10);
      stage.add(n);
      fires.push([l, 95], [n, 80]);
    }
  }

  let up = 0,
    lift = 0,
    wait = 2,
    rumble = 0;
  onUpdate((dt, t) => {
    clouds.update(dt);
    mist.update(dt);
    lift = damp(lift, up, 0.9, dt);
    land.position.y = sunk.value = -lift;
    stage.position.y = Math.sin(t * 0.42) * 0.03;
    stage.rotation.set(Math.sin(t * 0.31) * 0.0016, 0, Math.sin(t * 0.37 + 1) * 0.0026);
    let warm = 0;
    for (const [i, c] of carriers.entries()) {
      const h = c.heat(t);
      warm += h / 4;
      c.b.burn(h, t);
      c.b.object.rotation.set(Math.sin(t * 0.5 + i) * 0.012, 0, Math.cos(t * 0.43 + i * 2) * 0.014);
    }
    for (const [l, power] of fires) l.intensity = power * (0.62 + 1.1 * warm + 0.04 * Math.sin(t * 17));
    if (look.storm) {
      // Unter uns tobt ein Gewitter: Die Wolken leuchten von innen
      if ((wait -= dt) < 0) {
        const near = Math.random() < 0.4;
        clouds.flash((Math.random() - 0.5) * (near ? 160 : 700), near ? -60 - Math.random() * 130 : -200 - Math.random() * 600, 0.9 + Math.random() * 1.1, near ? 50 : 130); // prettier-ignore
        if (rumble <= 0) {
          sound?.call?.('thunder', { level: near ? 0.4 : 0.22, far: near ? 0.5 : 0.8 });
          rumble = 4;
        }
        wait = Math.random() < 0.45 ? 0.15 + Math.random() * 0.3 : 1.4 + Math.random() * 3.6;
      }
      rumble -= dt;
    }
  });

  return {
    bounds: { x: DECK.x - 0.35, z: DECK.z - 0.4 },
    ground: (x, z) =>
      Math.abs(x) <= DECK.x + 0.1 && Math.abs(z) <= DECK.z + 0.1 ? { y: 0, kind: 'silk' } : { y: GONE, kind: 'water' },
    onWater: (x, z) => clouds.puff(x, z, GONE - CLOUDS + lift),
    waterY: GONE,
    /** Große Wolkenfetzen, zum Beispiel wenn etwas durch die Decke bricht. */
    burst: (x, z, size) => clouds.puff(x, z, 8, size),
    gone: 'poof',
    clouds,
    land,
    lights: lamps.map((p) => p.toArray()),
    /** Lässt den Platz um `m` Meter höher steigen: Das Land sinkt unter ihm weg. */
    rise(m) {
      up = m;
    },
    get lifted() {
      return lift;
    },
    keepInside: (p) => {
      p.x = Math.max(-40, Math.min(40, p.x));
      p.z = Math.max(-60, Math.min(44, p.z));
      p.y = Math.max(-3, Math.min(40, p.y));
    },
  };
}
