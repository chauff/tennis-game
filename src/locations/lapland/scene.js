import * as THREE from 'three';
import { createPrints } from '../../assets/prints.js';
import { createThemedNet } from '../../assets/nets.js';
import { createTerrain } from '../../world/terrain.js';
import { createForest } from '../../world/forest.js';
import { fbm, ridged, smoothstep, rng } from '../../core/noise.js';
import { createIceRink, createSnowLanterns, snowHeight, snowMaterial } from '../../assets/winter/ice.js';
import { createSpruces } from '../../assets/alpine/spruce.js';
import { createGlassHouse } from '../../assets/winter/glass-house.js';
import { createSmoke } from '../../assets/winter/smoke.js';
import { createBursts } from '../../assets/burst.js';
import { createGlow } from '../../assets/glow.js';
import { createSunStar } from '../../assets/sun-star.js';
import { createMist } from '../../world/mist.js';

const HALF = { x: 6.6, z: 16.2 },
  HOUSE = { x: 13.5, y: 0.75, z: -27, turn: 0.12 };

/** Ufer des Sees: unregelmäßig, nach hinten offen, dahinter flache, runde Fjells. */
const shore = (x, z) => {
  const a = Math.atan2(x, -z),
    R = 38 + 13 * fbm(Math.cos(a) * 2, Math.sin(a) * 2, 3, 256, 5) + 210 * smoothstep(0.5, 0.05, Math.abs(a + 0.12));
  return Math.hypot(x, z) - R;
};
export function lapHeight(x, z) {
  const d = shore(x, z);
  if (d < 0) return -0.5;
  const up = smoothstep(0, 14, d) * 1.9 + d * 0.012 + fbm(x * 0.03, z * 0.03, 3) * smoothstep(4, 60, d) * 3;
  const far = Math.hypot(x, z);
  return (
    -0.5 +
    up +
    smoothstep(260, 1500, far) *
      (90 + 210 * ridged(x * 0.0006 + 3, z * 0.0006, 3, 9)) *
      (0.6 + 0.4 * fbm(x * 0.001, z * 0.001, 2))
  );
}

export function buildLapland({ scene, stage, shared, renderer, atmosphere: a, sun, onUpdate }, look) {
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28 });
  stage.add(
    createIceRink(shared, {
      halfX: HALF.x,
      halfZ: HALF.z,
      ice: look.ice,
      deep: look.deep,
      court: look.court,
      courtDeep: look.courtDeep,
      snow: look.courtSnow,
      line: look.lines,
      reach: 46,
    }),
    createThemedNet(shared, 'samisch'),
  );
  scene.add(
    createTerrain(shared, {
      height: lapHeight,
      sizeX: 2300,
      minZ: -3600,
      maxZ: 1500,
      cx: 0,
      cz: -30,
      nx: 300,
      nz: 320,
      palette: look.land,
      forestLine: 1,
      material: snowMaterial(shared),
      waterY: -0.5,
    }),
  );
  // der verschneite See zwischen Platz und Ufer
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(700, 900).rotateX(-Math.PI / 2), snowMaterial(shared));
  lake.position.set(0, -0.12, -200);
  scene.add(lake);

  const r = rng(17),
    near = [],
    far = [];
  for (let i = 0; i < 9000 && near.length < 170; i++) {
    const an = r() * 6.283,
      q = 26 + r() ** 1.3 * 66,
      x = Math.sin(an) * q,
      z = -Math.cos(an) * q;
    if (
      shore(x, z) < 1.5 ||
      (x > HOUSE.x - 8 && x < HOUSE.x + 19 && z > HOUSE.z - 17 && z < -12) ||
      (x < 9 && x > -11 && z > -30 && z < -14)
    )
      continue;
    near.push({ x, y: Math.max(-0.2, lapHeight(x, z)), z, h: 5 + r() * 7.5 });
  }
  for (let i = 0; i < 26000 && far.length < 5200; i++) {
    const an = r() * 6.283,
      q = 85 + r() ** 1.6 * 900,
      x = Math.sin(an) * q,
      z = -Math.cos(an) * q,
      y = lapHeight(x, z);
    if (shore(x, z) < 3 || y > 120 || fbm(x * 0.01, z * 0.01, 3, 256, 60) + 0.45 - y / 260 < r() * 0.4) continue;
    far.push({ kind: 'schneefichte', x, y, z, h: 9 + r() * 8 });
  }
  scene.add(createSpruces(near), createForest(shared, far, { renderer }));

  const house = createGlassHouse(shared, look.house);
  house.object.position.set(HOUSE.x, HOUSE.y, HOUSE.z);
  house.object.rotation.y = HOUSE.turn;
  scene.add(house.object);
  house.object.updateMatrixWorld(true);
  const smoke = createSmoke(house.chimney.applyMatrix4(house.object.matrixWorld), { wind: a.wind });
  scene.add(smoke.object);
  const mound = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 14, 0, 7, 0, 1.57).scale(19, 1.05, 15),
    snowMaterial(shared),
  );
  mound.position.set(HOUSE.x + 5, -0.14, HOUSE.z - 4);
  mound.receiveShadow = true;
  scene.add(mound);
  const spot = new THREE.Vector3(),
    indoors = house.object.matrixWorld.clone().invert(),
    /** Höhe zum Gehen: Schnee, der Hügel unter dem Haus, Stufe, Terrasse und der Boden im Haus. */
    footing = (x, z) => {
      spot.set(x, 0, z).applyMatrix4(indoors);
      if (Math.abs(spot.x) < house.floor.x && spot.z < house.floor.z) return HOUSE.y + house.floor.y;
      if (Math.abs(spot.x) < house.step.x && spot.z < house.step.z) return HOUSE.y + house.step.y;
      const r = Math.hypot((x - mound.position.x) / 19, (z - mound.position.z) / 15);
      return Math.max(snowHeight(x, z, HALF.x, HALF.z), r < 1 ? mound.position.y + 1.05 * Math.sqrt(1 - r * r) : -1);
    },
    // Weg aus dem Haus: von drinnen durch die Tür über die Terrasse und die Stufe in den Schnee
    porch = [
      [-2.6, -8.4], // hinten links, von außen nicht zu sehen
      [0.4, -5.7], // hinter dem Sofa herum
      [0.4, -3.4],
      [0.1, 1],
      [-0.4, 3.9],
    ].map(([x, z]) => {
      spot.set(x, 0, z).applyMatrix4(house.object.matrixWorld);
      return [spot.x, spot.z];
    });

  // Licht: bläulicher Schein vom Himmel (das Grün kommt von den Nordlichtern selbst), warme Schneelaternen am Rand, Fensterlicht vor dem Haus
  const night = a.stars > 0,
    sky = new THREE.HemisphereLight('#6f9fe0', night ? '#122434' : '#8fa2bc', 0.45),
    calm = sky.color.clone(),
    green = new THREE.Color('#58e6a8');
  scene.add(sky);
  const LAMP = night ? 26 : 3,
    lanterns = [],
    spots = [];
  for (const side of [-1, 1])
    for (const z of [-14.2, -7.2, 0, 7.2, 13.2]) {
      const x = side * (HALF.x + 0.75);
      spots.push([x, snowHeight(x, z, HALF.x, HALF.z) - 0.06, z]);
      if (Math.abs(z) === 7.2 || z === -14.2) {
        const p = new THREE.PointLight('#ffa552', LAMP, 17, 1.6);
        p.position.set(x - side * 0.9, 1.7, z);
        stage.add(p);
        lanterns.push(p);
      }
    }
  stage.add(createSnowLanterns(spots, 1.2, night ? 0.4 : 0.07));
  const glow = new THREE.PointLight('#ffb25c', night ? 60 : 10, 22, 1.7);
  glow.position.set(HOUSE.x + 1, 3, HOUSE.z + 5);
  scene.add(glow);

  // Nebelschwaden ziehen über den See und zwischen den Bäumen, um die Laternen leuchtet er
  stage.add(
    createGlow(
      spots.map(([x, y, z]) => [x, y + 0.35, z]),
      { color: '#ffb066', size: night ? 4.4 : 1.6, strength: night ? 0.6 : 0.25 },
    ),
  );
  const mist = createMist(
    a,
    [
      [-6, 1.5, -26.5, 40, 4.4],
      [22, 1.7, -24.5, 34, 5],
      [-16, 2.2, -31, 58, 7],
      [10, 3, -42, 90, 9],
      [-30, 4, -52, 90, 12],
      [30, 5, -66, 130, 15],
      [-24, 7, -92, 190, 20],
      [-13, 1.2, -4, 13, 3],
      [13.5, 1.2, -6, 13, 3],
    ],
    look.mistiness ?? 0.62,
    { color: look.mist, speed: 5 },
  );
  scene.add(mist.group);
  // Die tiefe Wintersonne steht als Stern über dem Wald, bis eine Wolke kommt
  const star = night
    ? null
    : createSunStar(a.sunDir, { size: 21, power: 0.62 * a.dim ** 2, clouds: a.clouds, hidden: () => a.sunk });
  if (star) scene.add(star.object);

  const bursts = createBursts(stage);
  onUpdate((dt, t, camera) => {
    smoke.update(dt);
    star?.update(dt, t, camera);
    mist.update(dt);
    bursts.update(dt);
    // Auch Figuren und Bäume bekommen das An- und Abschwellen der Nordlichter ab
    const surge = 0.5 + 0.3 * Math.sin(t * 0.62) + 0.2 * Math.sin(t * 0.27 + 1);
    if (night) {
      sky.color.lerpColors(calm, green, 0.55 * surge);
      sky.intensity = 0.4 + 0.3 * surge;
    }
    lanterns.forEach((l, i) => {
      l.intensity = LAMP * (0.93 + 0.07 * Math.sin(t * 9 + i * 2) * Math.sin(t * 5.3 + i));
    });
  });
  const frost = createPrints(stage, shared, {
    shoes: true,
    color: '#d4f7ff',
    opacity: 0.28,
    life: [4, 3],
    feet: 56,
    balls: 12,
  });
  return {
    onStep: frost.foot,
    onBounce: (p, v) => {
      if (v > 1) frost.ball(p, 0.75);
    },
    bounds: { x: 5.4, z: 14.6 },
    ground: (x, z) =>
      Math.abs(x) < HALF.x && Math.abs(z) < HALF.z
        ? { y: 0, kind: 'ice' }
        : { y: Math.max(0.05, snowHeight(x, z, HALF.x, HALF.z)), kind: 'snow' },
    footing,
    porch,
    onSnow: (p, size = 0.6) => bursts.at(p, size),
  };
}
