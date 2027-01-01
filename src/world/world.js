import * as THREE from 'three';
import { makeShared, disposeTree } from '../core/materials.js';
import { quality } from '../core/quality.js';
import { addRipples } from './ripples.js';
import { pennant } from './pennant.js';
import { useCourt } from './court.js';
import { atmosphere } from './conditions.js';
import { createChanging } from './changing.js';
import { createClouds } from './clouds.js';
import { createSky } from './sky.js';
import { createPrecipitation } from './weather.js';
import { createLife } from '../assets/index.js';
import { createGear } from '../assets/gear.js';
import { playerLook } from '../tennis/player.js';

/**
 * Baut die 3D-Welt eines Orts: Himmel, Licht und Wetter kommen von hier, alles andere aus `location.build(kit)`.
 * `stage` trägt Platz, Spieler und Ball. Ein Ort darf sie bewegen, z. B. schaukeln lassen.
 */
export function createWorld(location, conditions, renderer, sound) {
  // manche Orte haben eine feste Tageszeit, zum Beispiel die Polarnacht, oder festes Wetter, und in Sälen gibt es kein Wetter
  if (location.time) conditions = { ...conditions, time: location.time };
  if (location.weather) conditions = { ...conditions, weather: location.weather };
  if (location.indoor) conditions = { ...conditions, weather: 'klar' };
  useCourt(location.court);
  const a = atmosphere(location, conditions),
    scene = new THREE.Scene(),
    stage = new THREE.Group(),
    clouds = (a.clouds = createClouds(a, a.moonDir)),
    shared = makeShared(clouds.uniforms);
  scene.add(stage);
  shared.uWet.value = a.wet;
  shared.uSnow.value = Math.max(a.snow, location.atmosphere?.snowCover ?? 0);
  // Orte mit Nordlichtern: Schnee und Eis zeigen ihren Widerschein
  if (a.aurora) shared.uShine = { value: a.aurora * a.stars };
  renderer.toneMappingExposure = a.exposure;

  const sky = createSky(a);
  scene.add(sky.mesh);
  scene.fog = new THREE.FogExp2(a.horizon, a.fogDensity);

  const pmrem = new THREE.PMREMGenerator(renderer),
    envScene = new THREE.Scene(),
    envSky = createSky({ ...a, dim: a.dim * 0.25 }); // teilt sich die Wolken mit dem Himmel
  envScene.add(envSky.mesh);
  const env = pmrem.fromScene(envScene, 0.02, 1, 9000);
  pmrem.dispose();
  disposeTree(envScene);
  scene.environment = env.texture;
  scene.environmentIntensity = a.ambient;

  const sun = new THREE.DirectionalLight(a.sun, a.sunPower);
  sun.position.copy(a.lightDir).multiplyScalar(80);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(quality.shadow);
  Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 10, far: 170 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const changing = a.changing && createChanging(a, { scene, shared, clouds, sky }),
    updaters = [];
  const place = location.build({
    scene,
    stage,
    shared,
    atmosphere: a,
    sun,
    sky: sky.mesh,
    veil: sky.veil,
    renderer,
    sound,
    onUpdate: (f) => updaters.push(f),
  });
  place.ball ??= location.ball;
  const ripples = addRipples(stage, place, shared, a);
  if (ripples) updaters.push(ripples);
  if (location.atmosphere?.pennant) {
    let net;
    stage.traverse((o) => {
      if (o.userData.struck) net = o;
    });
    if (net) {
      const strip = pennant(a.air, a.headwind, location.atmosphere.pennant);
      net.add(strip.mesh);
      updaters.push(strip.update);
    }
  }
  const life = [...(location.life ?? []), ...(location.quirk ? [location.quirk] : [])].map((o) =>
    createLife(o, { shared, atmosphere: a, place, sound }),
  );
  for (const l of life) {
    scene.add(l.object);
    updaters.push(l.update);
  }
  if (location.gear) {
    const gear = createGear(location.gear, [playerLook(location), location.match.opponent.look]);
    stage.add(gear);
    changing?.soak(gear);
  }
  const rain = changing ? null : createPrecipitation(a);
  if (rain) scene.add(rain.mesh);
  // Was hier schon steht, gehört zum Ort. Figuren, Bälle und Ziele kommen erst mit dem Spiel dazu
  const own = new Set([...scene.children, ...stage.children]);

  return {
    scene,
    stage,
    atmosphere: a,
    place,
    shared,
    clouds,
    /** Lässt eine Figur im Regen nass werden, wenn sich das Wetter hier ändert. */
    soak: (o) => changing?.soak(o),
    /** Lichtbahnen in der Luft für die Nachbearbeitung, wenn eine tiefe Sonne im Bild steht (`beams` in `atmosphere`). */
    beams: a.beams ? { dir: a.sunDir, power: a.beams * a.dim } : null,
    life,
    sun,
    sky,
    update(dt, camera) {
      shared.uTime.value += dt;
      sky.update(dt, camera);
      changing?.update(dt, camera, sound);
      if (!place.night) sun.intensity = a.sunPower * clouds.light * (changing?.sun ?? 1);
      if (this.beams) this.beams.power = a.beams * a.dim * (changing?.sun ?? 1);
      rain?.update(dt, camera);
      sound?.update(dt);
      for (const f of updaters) f(dt, shared.uTime.value, camera);
    },
    /** Räumt das Spiel vom Platz und lässt nur den Ort stehen, zum Beispiel für die Siegerehrung. */
    clear() {
      for (const o of [...scene.children, ...stage.children]) if (!own.has(o)) o.visible = false;
      place.playing = () => false;
      place.crossing?.stop();
      place.focus = new THREE.Vector3(0, 1.5, 0);
      place.players = [];
    },
    dispose() {
      place.dispose?.();
      for (const l of life) l.dispose?.();
      disposeTree(scene);
      env.dispose();
    },
  };
}
