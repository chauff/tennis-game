import * as THREE from 'three';
import { lerp } from '../core/noise.js';

/** Farben der Zauberstunde: So sieht der Himmel überall aus, wenn die Siegesshow beginnt. */
const HOUR = {
  zenith: '#141c58',
  horizon: '#d87f86',
  cloudLight: '#b878b0',
  cloudDark: '#2a2560',
  sun: '#8ea2ff',
  tint: '#e6e2ff',
};

/**
 * Lässt es an einem Ort in Sekunden dunkel werden, damit Feuerwerk und Lichter auch am hellen Tag leuchten. `set(k)`: 0 = wie im Spiel, 1 = Zauberstunde.
 * Wo ohnehin Nacht ist, ändert sich wenig. Orte mit eigener Verwandlung (`place.night`) übernehmen sie selbst.
 * `glow(k, Farbe)`: Schein von Feuerwerk, er kommt aus der Sonne des Orts, damit kein zusätzliches Licht nötig ist.
 */
export function createDusk({ world, renderer, exposure = 1, post }) {
  const { atmosphere: a, scene, sun, place, sky } = world,
    night = a.stars > 0.5,
    inside = !!place.indoor,
    fog = scene.fog?.color,
    // Der Himmel liest dieselben Farben wie Wasser und Dunst, darum verändern sich alle zusammen
    colors = ['zenith', 'horizon', 'cloudLight', 'cloudDark'].map((n) => [
      a[n],
      a[n].clone(),
      new THREE.Color(HOUR[n]).multiplyScalar(n === 'horizon' ? 0.8 : 1),
    ]),
    was = {
      sun: sun.color.clone(),
      power: place.night ? sun.intensity : a.sunPower,
      from: sun.position.clone(),
      ambient: scene.environmentIntensity,
      exposure: a.exposure * exposure,
      fog: fog?.clone(),
      stars: a.stars,
      tint: new THREE.Color(post?.look?.tint ?? '#ffffff'),
    },
    cool = new THREE.Color(HOUR.sun),
    tint = new THREE.Color(HOUR.tint),
    // Mondlicht schräg von hinten oben: Es zeichnet die Figuren am Rand nach und lässt ihre Schatten zur Kamera fallen
    from = new THREE.Vector3(34, 62, -16),
    shine = new THREE.Color(),
    u = sky?.uniforms,
    beams = world.beams?.power;
  let k = 0;
  return {
    /** So viel heller müssen leuchtende Dinge sein, damit sie trotz der dunklen Belichtung strahlen. */
    gain: 1,
    set(to) {
      k = to;
      // Wer die Sonne selbst zeichnet, sieht hier, dass sie untergegangen ist
      a.sunk = k > 0.25;
      // Die Lichtbahnen der Sonne gehen mit ihr unter. Die Kamera steht hier tief, darum sind sie von Anfang an schwächer
      if (beams) world.beams.power = beams * 0.3 * Math.max(0, 1 - k * 4);
      // Gemalte Hintergründe dunkeln selbst ab
      place.dusk?.(k);
      const own = !!place.night;
      if (own) place.night(k * 0.95);
      else if (!night && !inside) {
        for (const [c, day, dusk] of colors) c.copy(day).lerp(dusk, k);
        if (fog) fog.copy(was.fog).lerp(colors[1][2], k);
        if (u) {
          u.uStars.value = Math.max(was.stars, 0.85 * k);
          u.uDisc.value = a.dim * (1 - k);
          u.uGlare.value = a.glare * (1 - k);
        }
        scene.environmentIntensity = was.ambient * lerp(1, 0.95, k);
      }
      if (post) post.look.tint = own || night ? was.tint : was.tint.clone().lerp(tint, k);
      if (!own) sun.position.copy(was.from).lerp(from, k).setLength(80);
      this.dim = lerp(1, own ? 0.9 : night ? 0.92 : inside ? 0.62 : 0.62, k);
      this.gain = 0.95 / (was.exposure * this.dim);
    },
    /** `light`: Helligkeit des Feuerwerks, `color`: seine Farbe, `flash`: Blitz, der das ganze Bild erhellt. */
    glow(light, color, flash = 0) {
      renderer.toneMappingExposure = was.exposure * this.dim * (1 + flash);
      if (place.night) return;
      sun.color.copy(was.sun).lerp(cool, k);
      sun.intensity = was.power * (world.clouds?.light ?? 1) * lerp(1, night ? 0.9 : 0.36, k);
      const add = light * k * 4.2 * this.gain;
      if (add < 0.001) return;
      shine.copy(sun.color).multiplyScalar(sun.intensity).add(cooler.copy(color).multiplyScalar(add));
      const top = Math.max(shine.r, shine.g, shine.b);
      sun.color.copy(shine).multiplyScalar(1 / top);
      sun.intensity = top;
    },
  };
}
const cooler = new THREE.Color();
