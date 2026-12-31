import * as THREE from 'three';
import { clamp, damp, noiseTexture, rng, smoothstep } from '../core/noise.js';
import { quality } from '../core/quality.js';

/**
 * Ziehende Wolken, einmal beschrieben und überall benutzt: Der Himmel malt sie, Boden und Wasser tragen ihre Schatten,
 * und `createClouds` rechnet nach, ob gerade eine vor der Sonne steht. Darum gibt es alles doppelt, in GLSL und in JavaScript.
 *
 * Es gibt zwei Arten:
 *   Decke   hohe Wolken über dem Platz, eine Ebene am Himmel. Sie werfen die Schatten.
 *   Bänke   Haufenwolken über dem Horizont in drei Reihen, von der Seite gesehen. Die fernen ziehen langsamer.
 */
const FADE = 0.13; // so flach läuft die Decke zum Horizont aus
/** Wolkenbänke von fern nach nah: Unterkante und Höhe in Radiant, Wolken rund um den Horizont, Tempo, Dunst. */
export const BANKS = [
  { base: 0.014, tall: 0.04, round: 22, speed: 0.4, haze: 0.5, seed: 0.13 },
  { base: 0.046, tall: 0.065, round: 14, speed: 0.7, haze: 0.26, seed: 0.47 },
  { base: 0.1, tall: 0.1, round: 8, speed: 1, haze: 0.08, seed: 0.81 },
];

/** Gemeinsame Formeln. Brauchen `uNoise`, `uWay` (Weg der Decke x, y, Umformung, Weg der Bänke) und `uDeck` (Schwelle, Menge der Bänke, Tiefe der Schatten, Licht auf dem Platz). */
export const CLOUD_GLSL = /* glsl */ `
  uniform vec4 uWay, uDeck;
  vec2 deckWarp(vec2 p){ p -= uWay.xy; return p + (texture2D(uNoise, p * .13 + uWay.z * vec2(.4, .3)).rg - .5) * .25; }
  float deckMass(vec2 p){ return texture2D(uNoise, p * .16).r * .56 + texture2D(uNoise, p * .37 + 3. + uWay.z * vec2(1., -.7)).r * .28; }`;
/** Schatten der Wolken an einem Ort (x, z in Metern), bezogen auf das Licht, das gerade auf dem Platz liegt. */
export const CLOUD_SHADE_GLSL = /* glsl */ `
  ${CLOUD_GLSL}
  uniform vec3 uSunAt;
  float cloudShade(vec2 p){
    // Rund um den Platz liegt überall dasselbe Licht, das spart den größten Teil der Rechnung
    float far = dot(p, p); if (uDeck.z <= 0. || far < 1200.) return 1.;
    float n = deckMass(deckWarp(uSunAt.xy + p * uSunAt.z)) + .08; return mix(1., (1. - uDeck.z * smoothstep(uDeck.x, uDeck.x + .17, n)) / uDeck.w, smoothstep(1200., 5000., far)); }`;

let grid;
/** Liest die gemeinsame Rauschtextur wie die Grafikkarte: gekachelt und weich zwischen den Punkten. `c`: Kanal. */
function tex(u, v, c) {
  grid ??= noiseTexture().image;
  const { data, width: n } = grid,
    x = u * n - 0.5,
    y = v * n - 0.5,
    i = Math.floor(x),
    j = Math.floor(y),
    a = x - i,
    b = y - j,
    at = (p, q) => data[((((q % n) + n) % n) * n + (((p % n) + n) % n)) * 4 + c] / 255;
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}

/** Wie `textureLod(…, 4.).r`: Mittel über 16 Punkte der Textur. */
function blurred(u, v) {
  let s = 0;
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) s += tex(u + (i * 4 - 6) / grid.width, v + (j * 4 - 6) / grid.width, 0);
  return s / 16;
}

/** Dichte einer Wolkenbank, gleiche Formel wie `bank` in `sky.js`. */
function bankCover(b, turn, el, way, amount, kind) {
  const y = (el - b.base) / b.tall;
  if (y < -0.2 || y > 1.5) return 0;
  const u = (turn - way[3] * b.speed) * b.round,
    v = (el / 6.2832) * b.round + b.seed + kind,
    n =
      tex(u, v, 0) * 0.25 +
      (1 - tex(u, v, 3)) * 0.4 +
      (1 - tex(u * 2 + way[2], v * 2 - b.seed, 3)) * 0.25 +
      tex(u * 2 + way[2], v * 2 - b.seed, 2) * 0.1,
    lump = smoothstep(0.66 - 0.4 * amount, 0.98 - 0.4 * amount, blurred(u * 0.5, b.seed * 3.7 + kind)),
    d = lump * 1.42 - 0.22 - y * 1.25 + (n - 0.42) * (0.5 + 0.7 * Math.min(lump * 2, 1)) * (1 - 0.45 * clamp(y));
  return smoothstep(0, 0.2, d) * smoothstep(-0.12, 0.1, y + (n - 0.42) * 0.3);
}

/** Alle Schatten aus, zum Beispiel für Figuren im Studio. */
export const noClouds = () => ({
  uWay: { value: new THREE.Vector4() },
  uDeck: { value: new THREE.Vector4(1, 0, 0, 1) },
  uSunAt: { value: new THREE.Vector3() },
  uKind: { value: 0 },
});

/**
 * Wolkenzug eines Orts. Woher das Licht kommt, steht in `a.sunDir`, wo der Mond woanders gemalt ist, in `towards`.
 * `light`: So viel Sonne kommt gerade auf dem Platz an, 1 = freie Sonne. `cover`: So sehr verdeckt eine Wolke die Sonne, 0..1.
 * In `atmosphere`: `pace` Tempo (1 = üblich), `banks` Menge der Haufenwolken am Horizont 0..1, `shade` Tiefe der Wolkenschatten 0..1.
 */
export function createClouds(a, towards = a.sunDir) {
  const r = rng(Math.round((a.azimuth ?? 0) * 7 + a.cover * 100 + a.wind * 1000) + 5),
    // jeder Ort hat seine eigenen Haufenwolken
    kind = r(),
    uniforms = noClouds(),
    way = uniforms.uWay.value,
    grey = a.cover > 0.7, // geschlossene Decke: Es wird nur noch etwas heller und dunkler
    lo = grey ? 0.42 : THREE.MathUtils.lerp(0.62, 0.22, a.cover),
    pace = (a.pace ?? 1) * (0.8 + 0.5 * Math.min(a.wind, 1.6)),
    step = [0.017 * pace, 0.006 * pace, 0.0042 * Math.sqrt(pace), 0.0011 * pace],
    depth = a.shade ?? (grey ? 0.3 : 0.64),
    at = [towards.x, towards.z].map((v) => (v / (Math.max(towards.y, 0) + FADE)) * 0.9),
    el = Math.asin(clamp(towards.y, 0, 1)),
    turn = Math.atan2(towards.x, -towards.z) / (2 * Math.PI),
    low = 1 - smoothstep(0.1, 0.26, towards.y);

  // Zieht schlechtes Wetter auf, wird die Decke dichter
  let more = 0;
  /** Wie dicht die Wolken vor der Sonne stehen, wenn der Zug `w` weit ist. */
  const coverAt = (w) => {
    let x = at[0] - w[0],
      y = at[1] - w[1];
    const u = x * 0.13 + w[2] * 0.4,
      v = y * 0.13 + w[2] * 0.3;
    x += (tex(u, v, 0) - 0.5) * 0.25;
    y += (tex(u, v, 1) - 0.5) * 0.25;
    const n = tex(x * 0.16, y * 0.16, 0) * 0.56 + tex(x * 0.37 + 3 + w[2], y * 0.37 + 3 - w[2] * 0.7, 0) * 0.28 + 0.08;
    const from = lo - more;
    let open = 1 - smoothstep(from, from + 0.17, n) * (1 - low * a.banks);
    if (a.banks && el < 0.26) for (const b of BANKS) open *= 1 - bankCover(b, turn, el, w, a.banks, kind);
    return 1 - open;
  };
  const after = (from, t) => step.map((v, i) => from[i] + v * t);

  // Der Zug beginnt an einer Stelle mit gutem Wechsel: erst Sonne, bald die erste Wolke, nie lange dunkel
  let best = null;
  for (let i = 0; i < 130 && depth > 0; i++) {
    const from = [r() * 40, r() * 40, r() * 8, r()];
    let shaded = 0,
      first = 99,
      changes = 0,
      longest = 0,
      run = 0,
      was = false;
    for (let t = 0; t < 180; t += 2) {
      const on = coverAt(after(from, t)) > 0.5;
      if (on) shaded++;
      if (on && first === 99) first = t;
      if (on !== was) changes++;
      run = on ? run + 2 : 0;
      longest = Math.max(longest, run);
      was = on;
    }
    const miss =
      Math.abs(shaded / 90 - 0.34) * 3 +
      Math.abs(clamp(first, 0, 60) - 14) / 12 +
      Math.max(0, 6 - changes) * 0.25 +
      Math.max(0, longest - 26) / 16;
    if (!best || miss < best.miss) best = { from, miss };
  }
  let from = best?.from ?? [3, 5, 0, 0.1],
    time = 0;
  const clouds = {
    uniforms,
    cover: 0,
    light: 1,
    /** Wie weit die Sonne nach `t` Sekunden verdeckt ist, für Tests und Vorschau. */
    coverAfter: (t) => coverAt(after(from, t)),
    /** Dichtere Wolken bei wechselndem Wetter, siehe changing.js. */
    thicken(k) {
      more = k;
      uniforms.uDeck.value.x = lo - k;
    },
    update(dt) {
      time += dt;
      const w = after(from, time);
      way.set(...w);
      const to = coverAt(w);
      clouds.cover = dt > 0.02 && dt < 1 ? damp(clouds.cover, to, 6, dt) : to;
      // Bei grauem Himmel schwankt das Licht um seinen gewohnten Wert, sonst ist freie Sonne der gewohnte Wert
      clouds.light = (1 - depth * clouds.cover) / (grey ? 1 - depth * 0.5 : 1);
      uniforms.uDeck.value.w = 1 - depth * coverAt(w);
    },
  };
  // Tief stehende Sonne und Nacht: Das Licht wechselt überall zugleich, sonst wandern Schatten über das Land
  const wide = quality.clouds > 1 && a.stars < 0.5 && towards.y > 0.26;
  uniforms.uDeck.value.set(lo, a.banks, wide ? depth : 0, 1);
  uniforms.uSunAt.value.set(at[0], at[1], 0.9 / 620);
  uniforms.uKind.value = kind;
  clouds.update(0);
  return clouds;
}
