import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import { createRainbow } from '../assets/sky/rainbow.js';
import { soak } from './soak.js';
import { createPrecipitation } from './weather.js';

/** Was sich am Wetter ändern kann, alles 0..1. gloom: dunkle Wolken, gust: Wind, mist: Dunst, bow: Regenbogen. */
const KEYS = ['rain', 'snow', 'gloom', 'gust', 'mist', 'bow'],
  /** Bis der Boden nach einem Schauer wieder trocken ist (Sekunden). */
  DRY = 34,
  /** Stoff und Pfützen brauchen länger. */
  DRY_CLOTH = 66,
  DRY_POOL = 58,
  GREY = { zenith: '#5f6c7a', horizon: '#a3abb2', cloudLight: '#b4babf', cloudDark: '#4c5561' };

/**
 * Wetter, das sich während des Spiels ändert. Ein Ort beschreibt es in `atmosphere.changing` als Folge, die sich wiederholt:
 *   [{ last: 24, gust: 0.4 }, { last: 18, rain: 1, gloom: 1, gust: 0.9 }, …], last: Dauer in Sekunden, dazu Werte aus `KEYS`
 * Der Stand steht für alle in `atmosphere.air`, damit Wäsche, Laub und Leute darauf reagieren.
 */
export function createChanging(a, { scene, shared, clouds, sky }) {
  const list = a.changing,
    air = Object.assign(
      a.air,
      Object.fromEntries(KEYS.map((k) => [k, list[0][k] ?? 0])),
    ),
    most = (k) => Math.max(...list.map((p) => p[k] ?? 0)),
    falls = ['rain', 'snow'].filter(most).map((k) => {
      const f = createPrecipitation(a, { [k]: most(k) * (k === 'snow' ? 1.8 : 1) });
      scene.add(f.mesh);
      return { ...f, k, most: most(k) };
    }),
    bow = most('bow') ? createRainbow(a.lightDir) : null,
    dark = a.stars > 0.5 ? 0.16 : 1,
    tints = Object.entries(GREY).map(([k, c]) => ({ live: a[k], fair: a[k].clone(), grey: new THREE.Color(c).multiplyScalar(dark) })); // prettier-ignore
  // Unter dunklen Wolken kommt das Licht grau von überall
  const overcast = new THREE.HemisphereLight('#dfe4e8', '#8f867a', 0);
  scene.add(overcast);
  if (bow) scene.add(bow.object);
  let i = 0,
    t = 0,
    time = 0,
    wet = Math.max(a.wet, air.rain);
  const wetter = (u, fill, dry, dt) => (u.value = clamp(u.value + dt * (air.rain > 0.15 ? air.rain / fill : -1 / dry)));
  return {
    air,
    /** Kleidung und Sachen, die im Regen nass werden. */
    soak: (o) => most('rain') && soak(o, shared),
    /** So viel Sonne lassen die dunklen Wolken durch. */
    sun: 1,
    update(dt, camera, sound) {
      time += dt;
      t += dt;
      while (t >= list[i].last) {
        t -= list[i].last;
        i = (i + 1) % list.length;
      }
      for (const k of KEYS) {
        let to = list[i][k] ?? 0;
        // Böen: Der Wind schwillt an und ab
        if (k === 'gust') to *= 0.62 + 0.38 * Math.sin(time * 0.9) * Math.sin(time * 0.37 + 1);
        air[k] = damp(air[k], to, k === 'gust' ? 1.1 : k === 'gloom' ? 0.45 : 0.55, dt);
      }
      wet = Math.max(a.wet, air.rain > 0.15 ? wet + dt * 0.11 * air.rain : wet - dt / DRY);
      shared.uWet.value = wet = Math.min(1, wet);
      wetter(shared.uSoak, 13, DRY_CLOTH, dt);
      wetter(shared.uPool, 11, DRY_POOL, dt);
      const g = air.gloom;
      this.sun = lerp(1, 0.28, g);
      clouds.thicken(0.3 * g);
      for (const { live, fair, grey } of tints) live.copy(fair).lerp(grey, g * 0.86);
      sky.uniforms.uDisc.value = a.dim * (1 - smoothstep(0.1, 0.8, g));
      scene.fog.color.copy(a.horizon);
      scene.fog.density = Math.min(Math.max(0.018, a.fogDensity), a.fogDensity * (1 + 7 * air.mist));
      scene.environmentIntensity = a.ambient * lerp(1, 0.55, g);
      overcast.intensity = 1.5 * g * dark;
      for (const f of falls) {
        f.set(air[f.k] / f.most, air.gust);
        f.update(dt, camera);
      }
      bow?.update(air.bow * (1 - g), camera);
      sound?.weather(air);
    },
  };
}
