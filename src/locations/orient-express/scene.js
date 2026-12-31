import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { damp, rng, smoothstep } from '../../core/noise.js';
import { createRolling } from '../../world/rolling.js';
import { createRidges } from '../../world/ridges.js';
import { createForest, passForest } from '../../world/forest.js';
import { createThemedNet } from '../../assets/nets.js';
import { createGlow } from '../../assets/glow.js';
import { createBursts } from '../../assets/burst.js';
import { Batch } from '../../assets/street/batch.js';
import { addLocomotive } from '../../assets/railway/locomotive.js';
import { addCoach } from '../../assets/railway/coach.js';
import { railwayMaterials } from '../../assets/railway/materials.js';
import { createSteam } from '../../assets/railway/steam.js';
import { WAGON, createWagon } from '../../assets/railway/wagon.js';
import { createFlock, createTelegraph, createTunnel } from '../../assets/railway/lineside.js';
import { addBranCastle, addCottage, addFence, addHaystack, addWoodenChurch, villageMaterials } from '../../assets/carpathia/village.js'; // prettier-ignore
import { BED, LINE, createValley, createViaduct, floor, gorge, river } from './valley.js';

/** Hier landet ein Ball, der über die Kante fliegt. */
const GRAVEL = BED + 0.1,
  /** Lage der Burg. */
  CASTLE = [78, 838];

export function buildOrientExpress({ scene, stage, shared, renderer, atmosphere: a, sun, sky, onUpdate }, look) {
  const night = a.stars > 0.5,
    way = createRolling(shared, { length: LINE.length, speed: 15, start: look.start }),
    { land, train } = way;
  scene.add(way.group);
  scene.add(createRidges(shared, a, look.ridges));

  // Das Tal
  way.add(createValley(land, look.ground));
  const stone = surfaceMaterial(land, { color: '#9b8c76', roughness: 0.95, key: 'viadukt', surface: 'vec3 an = abs(vWNor); vec2 q = an.x > .6 ? vWPos.zy : an.y > .6 ? vWPos.xz : vWPos.xy; vec4 n = texture2D(uNoise, q * .06), f = texture2D(uNoise, q * .7); float row = floor(q.y / .62); vec2 b = vec2(q.x / 1.3 + .5 * mod(row, 2.), q.y / .62), t = fract(b); float id = fract(sin(dot(floor(b), vec2(12.98, 78.2))) * 43758.5), px = fwidth(q.x) + fwidth(q.y); col *= .66 + .3 * id + .4 * (n.r - .3) + .2 * (f.g - .5); col *= 1. - .5 * (1. - smoothstep(.03, .1 + px, min(min(t.x, 1. - t.x) * 1.3, min(t.y, 1. - t.y) * .62))) * smoothstep(.6, .1, px); col *= 1. - .4 * smoothstep(.5, .72, n.g); if (vWNor.y > .6 && abs(vWPos.x) < 12.9) { vec2 p = vWPos.xz; vec4 s = texture2D(uNoise, p * vec2(5.5, .35)), g = texture2D(uNoise, p * vec2(1.6, .06)); col = vec3(.3, .27, .245) * (.55 + .55 * s.r + .4 * g.g); col = mix(col, vec3(.2, .115, .06), .4 * smoothstep(.35, .7, g.r)); }' }), // prettier-ignore
    water = surfaceMaterial(land, { color: look.river, roughness: 0.12, metalness: 0.1, key: 'fluss', surface: 'vec2 q = vWPos.xz; float n = texture2D(uNoise, q * .05 + uTime * vec2(.02, .003)).g, f = texture2D(uNoise, q * .23 + uTime * vec2(.06, 0.)).r; col *= .7 + .6 * n; col = mix(col, vec3(.8), smoothstep(.62, .74, f * .7 + n * .35) * .6); rough = .1 + .5 * f; bump = (f + n) * .12;' }); // prettier-ignore
  way.add(createViaduct(land, stone, water));
  const tunnel = createTunnel(land, { from: LINE.tunnel[0], to: LINE.tunnel[1], y: BED - 0.2 });
  way.add(tunnel.object);
  way.add(createGlow(tunnel.lamps, { size: 7, strength: 0.75 }));
  way.add(createTelegraph(land, { x: 14.4, y: BED, length: LINE.length, floor }));

  // Schienen, auch die der Nachbargleise
  const steel = surfaceMaterial(land, { color: '#8f8a86', roughness: 0.32, metalness: 0.85, key: 'schiene' });
  const rails = new THREE.Group();
  for (const x of [-10.02, -8.58, 8.58, 10.02, -4.02, -2.58, 2.58, 4.02]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.16, LINE.length, 1, 1, 60), steel);
    r.position.set(x, BED + 0.12, LINE.length / 2);
    r.frustumCulled = false;
    rails.add(r);
  }
  way.add(rails);

  // Dorf, Kirche, Burg, Heuschober, Zäune
  const r = rng(12),
    b = new Batch(),
    homes = [];
  for (let i = 0; i < 26; i++) {
    const z = 60 + r() * 185,
      x = -(38 + r() * 92);
    if (homes.some(([X, Z]) => Math.hypot(X - x, Z - z) < 15) || Math.hypot(x + 66, z - 150) < 20) continue;
    homes.push([x, z]);
    addCottage(b, r, x, floor(x, z), z, (r() - 0.5) * 1.2 + (r() < 0.5 ? 0 : 1.57));
  }
  for (const [x, z] of [
    [31, 236],
    [44, 224],
    [35, 210],
    [-34, 552],
    [-48, 566],
  ]) {
    homes.push([x, z]);
    addCottage(b, r, x, floor(x, z), z, -1.4 + r() * 0.5);
  }
  addWoodenChurch(b, -66, floor(-66, 150) + 0.5, 150, 0.5);
  addBranCastle(b, CASTLE[0], floor(...CASTLE) + 15, CASTLE[1], 0.35, 14);
  for (let i = 0; i < 46; i++) {
    const z = r() * 285,
      x = (r() < 0.35 ? -1 : 1) * (24 + r() * 70);
    if (homes.some(([X, Z]) => Math.hypot(X - x, Z - z) < 12)) continue;
    addHaystack(b, r, x, floor(x, z), z);
  }
  addFence(
    b,
    [
      [21, 30],
      [22, 90],
      [20.5, 150],
      [23, 196],
    ],
    floor,
  );
  addFence(
    b,
    [
      [-22, 96],
      [-30, 130],
      [-25, 176],
      [-23, 240],
    ],
    floor,
  );
  way.add(b.build(villageMaterials(land, { lit: look.windows })));
  // Fels unter der Burg
  const crag = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 24), surfaceMaterial(land, { color: '#7d7264', roughness: 0.95, key: 'burgfels', surface: 'vec4 n = texture2D(uNoise, vec2(vWPos.x + vWPos.z, vWPos.y * .4) * .06), f = texture2D(uNoise, vec2(vWPos.x - vWPos.z, vWPos.y * .5) * .4); col *= .5 + .6 * n.r + .5 * (f.r - .3); col = mix(col, vec3(.2, .2, .07) * (.6 + .8 * f.g), smoothstep(.55, .8, vWNor.y + n.g * .3)); bump = f.r * .4;' })), // prettier-ignore
    P = crag.geometry.attributes.position,
    v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    const k =
      1 + 0.16 * Math.sin(v.x * 7 + v.y * 3) * Math.cos(v.z * 6 - v.y * 4) + 0.08 * Math.sin(v.z * 17 + v.x * 13);
    P.setXYZ(i, v.x * 31 * k, Math.min(v.y * 19 * k, 15.5), v.z * 25 * k);
  }
  crag.geometry.computeVertexNormals();
  crag.position.set(CASTLE[0], floor(...CASTLE) - 1, CASTLE[1]);
  crag.frustumCulled = false;
  way.add(crag);
  way.add(
    createFlock(
      land,
      Array.from({ length: 34 }, () => [30 + r() * 26, 96 + r() * 46]),
      floor,
    ),
  );

  // Herbstwald
  const gold = [],
    green = [],
    free = (x, z) => gorge(z) < 0.02 && !homes.some(([X, Z]) => Math.hypot(X - x, Z - z) < 8) && Math.hypot(x + 66, z - 150) > 13 && Math.hypot((x - CASTLE[0]) / 36, (z - CASTLE[1]) / 30) > 1, // prettier-ignore
    plant = (list, kind, x, z, h) => free(x, z) && list.push({ kind, x, y: floor(x, z) - 0.3, z, h });
  for (let z = 4; z < 290; z += 9 + r() * 5)
    if (r() < 0.62) plant(gold, r() < 0.6 ? 'birke' : 'laub', 18.5 + r() * 2.5, z, 9 + r() * 5);
  for (let z = 420; z < 600; z += 5 + r() * 3) for (const s of [-1, 1]) plant(r() < 0.72 ? gold : green, 'laub', s * (19 + r() * 7), z, 10 + r() * 6); // prettier-ignore
  for (let i = 0; i < 520; i++) {
    const z = 418 + r() * 472,
      s = r() < 0.5 ? -1 : 1,
      x = s * (21 + r() ** 1.4 * 150);
    if (z > LINE.tunnel[1] - 4 && z < LINE.tunnel[1] + 60 && Math.abs(x) < 30) continue;
    if (r() < 0.36) plant(green, 'fichte', x, z, 13 + r() * 10);
    else plant(gold, ['laub', 'ulme', 'birke'][(r() * 3) | 0], x, z, 9 + r() * 8);
  }
  for (let i = 0; i < 150; i++) {
    const z = r() * 288,
      x = (r() < 0.5 ? -1 : 1) * (60 + r() * 150);
    plant(r() < 0.7 ? gold : green, r() < 0.7 ? 'laub' : 'fichte', x, z, 8 + r() * 8);
  }
  for (let i = 0; i < 60; i++) {
    const z = LINE.tunnel[0] + r() * 108,
      x = (r() - 0.5) * 40;
    gold.push({
      kind: r() < 0.5 ? 'laub' : 'ulme',
      x,
      y: Math.max(26, floor(Math.sign(x) * 24, z)) - 0.8,
      z,
      h: 8 + r() * 6,
    });
  }
  for (let i = 0; i < 300; i++) {
    const x = (r() < 0.5 ? -1 : 1) * (22 + r() ** 1.4 * 130),
      z = LINE.gorge[0] + 8 + r() * 104;
    if (Math.abs(z - river(x)) > 13) (r() < 0.6 ? green : gold).push({ kind: r() < 0.7 ? 'fichte' : 'laub', x, y: floor(x, z) - 0.4, z, h: 9 + r() * 9 }); // prettier-ignore
  }
  const far = (t) => Math.abs(t.x) * 2.1;
  way.add(createForest(land, gold, { renderer, tint: look.leaves, far, passing: true }));
  way.add(createForest(land, green, { renderer, tint: look.needles, far, passing: true }));
  const woods = way.group.children.map((half) => [half, passForest(half)]);

  // Der Zug: Salonwagen vorn, dahinter schieben zwei Loks, jede mit ihren Schlafwagen
  const wagon = createWagon(shared, look.wagon);
  stage.add(wagon.object, createThemedNet(shared, 'gepaecknetz'));
  const t = new Batch(),
    funnels = [],
    lights = [];
  for (const [i, x] of [-3.3, 3.3].entries()) {
    const l = addLocomotive(t, [x, WAGON.rail, -WAGON.z - 1.5], { number: i });
    funnels.push(l.funnel);
    lights.push(...l.lamps);
    for (let k = 0, z = -WAGON.z - 1.5 - l.length; k < 7; k++)
      z -= addCoach(t, [x, WAGON.rail, z], { cream: k === 2 || k === 3 });
  }
  const mats = railwayMaterials(train, { glow: night ? 2.6 : 1.1 }),
    engine = t.build(mats);
  engine.traverse((o) => (o.frustumCulled = false));
  scene.add(engine);
  scene.add(createGlow(lights, { size: night ? 3.4 : 1.5, strength: night ? 1 : 0.4 }));
  const halo = createGlow(wagon.lamps, { size: 1.5, strength: 0.75 });
  stage.add(halo);

  const steam = createSteam(a, funnels, { uBend: train.uBend, glow: night ? 1.4 : 0.25, roof: { value: 60 }, size: 1.15, strength: look.steam ?? 0.8, wind: 15 }); // prettier-ignore
  scene.add(steam.object);

  // Licht im Tunnel und in der Nacht
  const bulbs = [
    [-4.6, 7.5, -8],
    [4.6, 7.5, -8],
    [-4.6, 7.5, 7],
    [4.6, 7.5, 7],
  ].map(([x, y, z]) => {
    const l = new THREE.PointLight('#ffc88a', 0, 46, 1.5);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  });
  const dust = createBursts(scene, { color: '#a89a86', glow: '#4a4238', count: 90 }),
    hit = new THREE.Vector3(),
    env = scene.environmentIntensity;
  let dark = 0,
    lean = 0,
    joltIn = 1;
  onUpdate((dt, time) => {
    way.update(dt, time);
    for (const [half, pass] of woods) pass(half.position.z);
    const from = way.at(LINE.tunnel[0]),
      to = from + LINE.tunnel[1] - LINE.tunnel[0];
    dark = smoothstep(26, -4, from) * smoothstep(-8, 20, to);
    if (from < -30 && to > 40) way.rewind();
    sun.intensity *= 1 - dark;
    scene.environmentIntensity = env * (1 - 0.8 * dark);
    // Die Laternen huschen vorbei
    const pass = 0.86 + 0.14 * Math.cos(((from + 7) / 15) * Math.PI * 2);
    for (const l of bulbs) l.intensity = night ? 34 + 50 * dark * pass : 105 * dark * pass;
    steam.uniforms.uDim.value = 1 - 0.8 * dark;
    steam.uniforms.uRoof.value = dark > 0.02 || (from < -14 && to > -14) ? 23 : 80;
    steam.update(dt);
    dust.update(dt);
    // Schienenstöße und Kurven
    lean = damp(lean, way.turn, 1.2, dt);
    if ((joltIn -= dt) < 0) joltIn = 25 / way.speed;
    const jolt = Math.exp(-(25 / way.speed - joltIn) * 9) * Math.sin((25 / way.speed - joltIn) * 34);
    stage.position.y = 0.006 * jolt + 0.006 * Math.sin(time * 5.3);
    stage.rotation.set(0.0004 * jolt, 0, lean * 0.006 + 0.0008 * Math.sin(time * 2.7));
  });

  return {
    bounds: { x: WAGON.x - 0.3, z: WAGON.z - 0.4 },
    ground: (x, z) => (Math.abs(x) <= WAGON.x + 0.08 && Math.abs(z) <= WAGON.z + 0.08 ? { y: 0, kind: 'wagon' } : { y: GRAVEL, kind: 'water' }), // prettier-ignore
    onWater: (x, z) => dust.at(hit.set(x, GRAVEL, z), 1.1),
    waterY: GRAVEL,
    gone: 'gravel',
    way,
    arch: wagon.arch,
    lights: wagon.lamps,
    /** 0..1: wie tief der Platz gerade im Tunnel steckt. */
    get dark() {
      return dark;
    },
    keepInside: (p) => {
      p.x = Math.max(-13, Math.min(12, p.x));
      p.z = Math.max(-40, Math.min(44, p.z));
      p.y = Math.max(0.4, Math.min(19, p.y));
    },
  };
}
