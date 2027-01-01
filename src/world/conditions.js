import * as THREE from 'three';
import { forecast } from './fronts.js';
import { lerp } from '../core/noise.js';

/** Tageszeiten und Wetter gelten für alle Orte. Ein Ort kann einzelne Werte in `atmosphere` überschreiben. */
export const TIMES = {
  tag: {
    label: 'Tag',
    elevation: 31,
    sun: '#ffe9c8',
    sunPower: 3.6,
    zenith: '#2f6aa8',
    horizon: '#b9cbd6',
    cloudLight: '#fff6e8',
    cloudDark: '#7c8c9c',
    ambient: 0.75,
    stars: 0,
    exposure: 0.82,
  },
  abend: {
    label: 'Abendlicht',
    elevation: 8,
    sun: '#ff9d52',
    sunPower: 3.8,
    zenith: '#33537f',
    horizon: '#e2a67c',
    cloudLight: '#ffb98a',
    cloudDark: '#6a5a72',
    ambient: 0.6,
    stars: 0,
    exposure: 0.9,
  },
  nacht: {
    label: 'Nacht',
    elevation: 34,
    sun: '#a9c4ff',
    sunPower: 0.75,
    zenith: '#050a18',
    horizon: '#1a2a40',
    cloudLight: '#4a5d7d',
    cloudDark: '#0a1220',
    ambient: 0.28,
    stars: 1,
    exposure: 1.15,
  },
};
export const WEATHERS = {
  klar: { label: 'Klar', cover: 0.5, fog: 1, rain: 0, snow: 0, wet: 0, wind: 0.25, dim: 1 },
  regen: { label: 'Regen', cover: 0.93, fog: 2.4, rain: 1, snow: 0, wet: 1, wind: 0.6, dim: 0.35 },
  nebel: { label: 'Nebel', cover: 0.85, fog: 7, rain: 0, snow: 0, wet: 0.35, wind: 0.05, dim: 0.45 },
  sturm: { label: 'Starker Wind', cover: 0.75, fog: 1.4, rain: 0, snow: 0, wet: 0.2, wind: 1.6, dim: 0.75 },
  schnee: { label: 'Schnee', cover: 0.9, fog: 3, rain: 0, snow: 1, wet: 0, wind: 0.3, dim: 0.5 },
};

export function atmosphere(location, { time = 'tag', weather = 'klar' } = {}) {
  const w = WEATHERS[weather],
    fog = location.atmosphere?.fog ?? 0.00035;
  const a = {
    ...TIMES[time],
    ...(location.atmosphere?.[time] ?? {}),
    ...w,
    time,
    weather,
    aurora: location.atmosphere?.aurora ?? 0,
    azimuth: location.atmosphere?.azimuth ?? 118,
    disc: location.atmosphere?.disc ?? true,
    // Gleißen rund um eine tief stehende Sonne, die im Bild ist, 0..1
    glare: location.atmosphere?.glare ?? 0,
    // weiter Schein um die Sonne, der das Blau des Himmels aufhellt, 0..1
    halo: location.atmosphere?.halo ?? 1,
    // Wolkenzug, siehe src/world/clouds.js: Haufenwolken am Horizont 0..1, Tempo, Tiefe der Wolkenschatten
    banks: location.atmosphere?.banks ?? (w.cover > 0.7 ? 0.75 : 0.5),
    pace: location.atmosphere?.pace ?? 1,
    shade: location.indoor ? 0 : location.atmosphere?.shade,
    // sichtbare Lichtbahnen einer Sonne, die im Bild steht, 0..1
    beams: time === 'nacht' ? 0 : (location.atmosphere?.beams ?? 0),
    // Schäfchenwolken hoch oben, 0..1
    fleece: location.atmosphere?.fleece ?? 0,
    // Bodennebel, der auch den Himmel über dem Horizont verdeckt, 0..1
    haze: location.atmosphere?.haze ?? 0,
    // leichter Schneefall bei sonst gutem Wetter, 0..1
    flurry: weather === 'regen' ? 0 : (location.atmosphere?.flurry ?? 0),
    // Wo es ohnehin neblig ist, darf das Wetter die Sicht nicht ganz nehmen
    fogDensity: Math.min(fog * w.fog, Math.max(fog, 0.012)),
  };
  // Wetter, das im Spiel wechselt, siehe src/world/changing.js. `air`: wie es gerade ist
  a.changing = forecast(location, weather);
  a.headwind = location.atmosphere?.headwind ?? 0;
  a.air = { rain: a.rain, snow: a.snow, gloom: 0, gust: Math.min(1, a.wind), mist: 0, bow: 0 };
  // Farbstimmung der Nachbearbeitung, siehe src/core/post.js
  a.grade = { ...location.atmosphere?.grade, ...location.atmosphere?.[time]?.grade };
  if ((weather === 'klar' || location.second?.atmosphere?.cover) && location.atmosphere?.cover != null)
    a.cover = location.atmosphere.cover;
  a.wet = Math.max(a.wet, location.atmosphere?.wet ?? 0);
  // an manchen Orten weht immer Wind
  a.wind = Math.max(a.wind, location.atmosphere?.wind ?? 0);
  const col = (k) => {
    a[k] = new THREE.Color(a[k]);
  };
  ['sun', 'zenith', 'horizon', 'cloudLight', 'cloudDark'].forEach(col);
  const grey = new THREE.Color('#8f9aa3').multiplyScalar(time === 'nacht' ? 0.05 : time === 'abend' ? 0.6 : 0.8);
  const k = 1 - w.dim;
  a.zenith.lerp(grey, k * 0.9);
  a.horizon.lerp(grey, k * 0.75);
  a.cloudLight.lerp(grey, k * 0.8);
  a.cloudDark.lerp(grey, k * 0.5);
  a.sunPower *= w.dim;
  a.ambient *= lerp(1.25, 1, w.dim);
  const az = (a.azimuth * Math.PI) / 180,
    towards = (deg) => {
      const el = (deg * Math.PI) / 180;
      return new THREE.Vector3(Math.sin(az) * Math.cos(el) * -1, Math.sin(el), -Math.cos(az) * Math.cos(el));
    };
  a.sunDir = towards(a.elevation);
  // `light`: Steht die Sonne ganz tief, darf ihr Licht etwas steiler einfallen
  a.lightDir = towards(a.light ?? a.elevation);
  // Ein Mond, der als eigenes Bild tief am Himmel steht: Vor ihm ziehen die Wolken vorbei, nicht vor der Lichtquelle
  const [mx, my] = (a.stars > 0 && location.look?.moonAt) || [];
  if (my) a.moonDir = new THREE.Vector3(mx, my, -1).normalize();
  return a;
}
