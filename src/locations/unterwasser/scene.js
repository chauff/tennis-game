import * as THREE from 'three';
import { createNet } from '../../world/court.js';
import { surfaceMaterial } from '../../core/materials.js';
import { quality } from '../../core/quality.js';
import { clamp, fbm, ridged, smoothstep } from '../../core/noise.js';
import { CAUSTIC_GLSL, createCaustics, createSunbeams, createWaterDome } from '../../assets/sea/light.js';
import { createPearlCourt, createPearlPosts } from '../../assets/sea/pearl-court.js';
import { createNymphaeum, createStatues, createSunkenCity } from '../../assets/sea/villa.js';
import { createPearlShell } from '../../assets/sea/shell.js';
import { createReef } from '../../assets/sea/reef.js';
import { createRipples } from '../../assets/sea/ripple.js';
import { createRisingPearls } from '../../assets/sea/pearls.js';

/** Halbe Maße der Terrasse und Höhe des Sandbodens. */
const COURT = { x: 7.4, z: 17 },
  SAND = -0.62;

/** Höhe des Meeresgrunds: flacher Sand um den Platz, links und rechts Riffe, hinten eine Mulde für die Festhalle. */
export function seabed(x, z) {
  const side = Math.abs(x + z * 0.05),
    away = Math.max(0, side - 10.5),
    near = smoothstep(26, 6, z),
    reef = smoothstep(0, 9, away) * (2.2 + 5.2 * ridged(x * 0.045 + 3, z * 0.045, 4)) * (0.25 + 0.75 * near),
    hills = smoothstep(26, 90, Math.hypot(x, z + 10)) * 7 * fbm(x * 0.02 + 5, z * 0.02, 4),
    hall = smoothstep(16, 11, Math.abs(x)) * smoothstep(-20, -26, z),
    dunes = 0.28 * fbm(x * 0.16, z * 0.16, 3);
  return SAND + (reef + hills) * (1 - hall) + dunes * smoothstep(0, 3, Math.max(side - 8.4, Math.abs(z) - 18));
}

/** Baut die Welt am Meeresgrund. */
export function build({ scene, stage, shared, atmosphere, sun, sky, renderer, onUpdate }, look) {
  sky.visible = false;
  const dome = createWaterDome({ colors: look.water, sun: [-0.12, 0.9, -0.62] }),
    beams = createSunbeams({ beams: look.beams, color: look.beam, strength: look.beamStrength }),
    caustics = createCaustics(renderer, { ...look.caustics });
  const ripples = createRipples(shared),
    pearls = createRisingPearls();
  scene.add(dome.object, beams.object, caustics.object, caustics.target, pearls.object);
  // Die Sonne steht hoch, damit der Schatten zeigt, wo Spieler und Ball sind
  sun.position.set(...look.sunFrom);
  const fill = new THREE.DirectionalLight(look.fill.color, look.fill.power);
  fill.position.set(...look.fill.from);
  scene.add(fill);

  const grid = Math.round(150 * quality.grid),
    size = [150, 150],
    ground = new THREE.PlaneGeometry(...size, grid, grid).rotateX(-Math.PI / 2).translate(0, 0, -30),
    p = ground.attributes.position;
  // zur Mitte hin feiner gerastert
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / 75,
      x = 75 * Math.sign(u) * (0.35 * Math.abs(u) + 0.65 * Math.abs(u) ** 2.2),
      z = p.getZ(i);
    p.setXYZ(i, x, seabed(x, z), z);
  }
  ground.computeVertexNormals();
  const floor = new THREE.Mesh(
    ground,
    surfaceMaterial(shared, {
      color: look.sand,
      roughness: 0.95,
      key: 'seabed',
      uniforms: { uRock: { value: new THREE.Color(look.rock) }, uCrust: { value: new THREE.Color(look.crust) } },
      pars: `uniform vec3 uRock, uCrust; ${CAUSTIC_GLSL}`,
      surface: /* glsl */ `
        vec2 q = vWPos.xz; vec4 n = texture2D(uNoise, q * .05), f = texture2D(uNoise, q * .4), g = texture2D(uNoise, q * 2.3); float near = smoothstep(.12, .02, fwidth(q.x) + fwidth(q.y));
        float steep = smoothstep(.93, .8, vWNor.y + (f.r - .5) * .25), rib = sin(q.y * 7. + sin(q.x * .7 + n.r * 9.) * 2.6 + f.g * 3.);
        col *= .78 + .35 * n.r + .12 * g.r; col *= 1. + .1 * rib * near * (1. - steep);
        vec3 rock = uRock * (.5 + .8 * f.g + .3 * g.b); rock = mix(rock, uCrust * (.6 + .7 * g.g), smoothstep(.5, .66, f.b * .6 + n.g * .4)); rock = mix(rock, vec3(.16, .34, .2) * (.5 + g.r), smoothstep(.52, .68, n.b * .5 + f.a * .5));
        col = mix(col, rock, steep); bump = mix(rib * .012 * near, f.g * .12 + g.g * .03, steep);
        // Weiter draußen, wo der Strahler nicht hinreicht, malt der Boden sein Lichtnetz selbst
        float out_ = smoothstep(20., 28., length(q - vec2(0., -4.))); totalEmissiveRadiance += col * vec3(.62, 1., .92) * caustic(q, uTime * .9) * out_ * max(vWNor.y, 0.) * 1.1;`,
    }),
  );
  floor.receiveShadow = true;
  scene.add(floor);

  stage.add(createPearlCourt(shared, { halfX: COURT.x, halfZ: COURT.z, ripples, ...look.court }));
  stage.add(createNet(shared, { wear: 0, post: look.gold, postRadius: 0.045 }), createPearlPosts({ gold: look.gold }));

  const villa = createNymphaeum(shared, look.villa);
  villa.position.set(...look.villaAt);
  const shell = createPearlShell(shared, look.shell);
  shell.position.set(...look.shellAt);
  scene.add(villa, shell, createSunkenCity(shared, look.city));
  scene.add(
    createStatues(
      shared,
      look.statues.map((o) => ({ ...o, at: [o.at[0], o.y ?? seabed(...o.at), o.at[1]] })),
    ),
  );

  const reef = createReef(shared, {
    ...look.reef,
    ripples,
    height: seabed,
    avoid: (x, z) =>
      (Math.abs(x) < 8.6 && Math.abs(z) < 18.4) ||
      (Math.abs(x) < 12 && z < -23 && z > -38) ||
      // Statuen bleiben frei
      look.statues.some(({ at }) => Math.hypot(x - at[0], z - at[1]) < look.reef.avoid),
  });
  scene.add(reef.object);

  const day = { sun: sun.intensity, fill: fill.intensity, net: caustics.object.intensity, fog: scene.fog.color.clone(), ambient: scene.environmentIntensity, lamp: shell.userData.lamp.intensity }; // prettier-ignore

  onUpdate((dt, t, camera) => {
    dome.update(dt, t, camera);
    beams.update(dt, t);
    caustics.update(dt);
    pearls.update(dt);
  });
  return {
    bounds: { x: 5.8, z: 15.4 },
    seabed,
    ground: (x, z) => {
      const onTerrace = Math.abs(x) < COURT.x + 0.05 && Math.abs(z) < COURT.z + 0.05;
      return onTerrace ? { y: 0, kind: 'stone' } : { y: seabed(x, z), kind: 'sand' };
    },
    keepInside: (q) => {
      q.x = clamp(q.x, -30, 30);
      q.z = clamp(q.z, -36, 34);
      q.y = clamp(q.y, seabed(q.x, q.z) + 0.8, 20);
    },
    // Wo der Ball aufkommt, steigen Perlen auf, und eine Welle aus Licht läuft über das Mosaik bis in die Korallen
    onBounce: (p, v) => {
      const k = clamp(Math.abs(v) / 4, 0.25, 1.4);
      pearls.burst(p, { count: Math.round(10 + 16 * k), size: 0.052, rise: 1.6 + 1.8 * k });
      ripples.hit(p.x, p.z, k);
    },
    // Nach jedem Ballwechsel sprudelt die große Muschel über
    cheer: () => {
      pearls.burst(
        { x: 0, y: 1.4, z: look.shellAt[2] + 2.2 },
        { count: 70, size: 0.1, spread: 3.2, rise: 7, life: 3.6 },
      );
      ripples.hit(0, look.shellAt[2] + 2.2, 1.4);
    },
    /** Für das Finale: `k` 0 = Tag, 1 = Zaubernacht, in der nur noch leuchtet, was selbst Licht hat. */
    night: (k) => {
      const n = look.night,
        mix = (a, b) => a + (b - a) * k;
      dome.night(k, n.water);
      beams.strength = mix(look.beamStrength, n.beams);
      scene.fog.color.copy(day.fog).lerp(new THREE.Color(n.water.far), k);
      scene.environmentIntensity = mix(day.ambient, day.ambient * n.light);
      sun.intensity = mix(day.sun, day.sun * n.light);
      sun.color.set(atmosphere.sun).lerp(new THREE.Color(n.moon), k);
      fill.intensity = mix(day.fill, day.fill * n.light);
      caustics.object.intensity = mix(day.net, day.net * n.net);
    },
    shell,
    pearls,
    ripples,
    dispose: () => caustics.dispose(),
  };
}
