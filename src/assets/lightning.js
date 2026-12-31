import * as THREE from 'three';
import { between, sometimes } from './helpers.js';
import { canvasTexture } from '../core/materials.js';

/** Ein verästelter Blitz, einmal gemalt. Oben hell, unten dünn. */
const paint = (g, r, w, h) => {
  g.lineCap = 'round';
  const branch = (x, y, end, thick, spread) => {
    const pts = [[x, y]];
    while (y < end) {
      x += (r() - 0.5) * spread;
      y += h * (0.014 + r() * 0.03);
      pts.push([x, y]);
      if (thick > 1.4 && r() < 0.13) branch(x, y, Math.min(h, y + h * (0.1 + r() * 0.24)), thick * 0.45, spread * 1.3);
    }
    for (const [t, a] of [
      [9, 0.07],
      [4, 0.2],
      [1, 1],
    ]) {
      g.strokeStyle = `rgba(255,255,255,${a})`;
      g.lineWidth = thick * t;
      g.beginPath();
      pts.forEach((p) => g.lineTo(...p));
      g.stroke();
    }
  };
  branch(w * 0.5, 0, h * 0.97, 3, w * 0.09);
};

/** Zeitlicher Verlauf von Blitzen: `update(dt)` meldet einen neuen Blitz, `value` ist seine Helligkeit gerade jetzt. */
export function createFlashes(every, first) {
  const trip = sometimes(every, first);
  let t = 9,
    beats = [];
  return {
    value: 0,
    update(dt) {
      const strike = trip.tick(dt);
      if (strike) {
        t = 0;
        beats = [0, between([0.09, 0.14]), between([0.24, 0.4])];
        trip.rest();
      }
      t += dt;
      this.value = t > 1.4 ? 0 : beats.reduce((s, b, i) => s + (t > b ? Math.exp(-(t - b) * 11) * (i === 1 ? 0.6 : 1) : 0), 0); // prettier-ignore
      return strike;
    },
  };
}

/**
 * Wetterleuchten am Horizont: Ab und zu flackert ein Blitz hinter den Wolken, danach grollt es. Sanft und selten, damit es beim Spielen nicht blendet.
 *   spots: Richtungen [x, z] in Metern, height: Höhe der Wolken, every: Pause in Sekunden
 */
export function createLightning(
  { spots, height = 420, every = [9, 24], first = [3, 7], color = '#cfdcff', level = 0.5 },
  { sound, atmosphere },
) {
  const object = new THREE.Group(),
    glow = canvasTexture(128, 128, (g, r, w) => {
      const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      q.addColorStop(0, 'rgba(255,255,255,1)');
      q.addColorStop(0.35, 'rgba(255,255,255,.4)');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q;
      g.fillRect(0, 0, w, w);
    }),
    make = (map, c) =>
      new THREE.Sprite(
        new THREE.SpriteMaterial({ map, color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), // prettier-ignore
      ),
    bolts = [3, 8, 21].map((seed) => make(canvasTexture(256, 512, (g, r, w, h) => paint(g, r, w, h), seed), color)), // prettier-ignore
    cloud = make(glow, color),
    storm = createFlashes(every, first),
    light = new THREE.HemisphereLight(color, '#20242c', 0);
  object.add(cloud, ...bolts, light);
  let bolt = bolts[0],
    far = 0;
  return {
    object,
    update(dt) {
      if (storm.update(dt)) {
        const [x, z] = spots[Math.floor(Math.random() * spots.length)];
        far = Math.hypot(x, z);
        bolt = bolts[Math.floor(Math.random() * bolts.length)];
        bolt.position.set(x, height * 0.5, z);
        bolt.scale.set(height * 0.5 * (Math.random() < 0.5 ? -1 : 1), height, 1);
        cloud.position.set(x, height, z);
        cloud.scale.set(height * 3.4, height * 1.5, 1);
        sound?.call('thunder', { level, far: 0.5, side: Math.max(-1, Math.min(1, x / far)), delay: 1.2 + far / 900 });
      }
      const flash = storm.value;
      for (const b of bolts) b.material.opacity = b === bolt ? Math.min(1, flash) : 0;
      cloud.material.opacity = Math.min(0.75, flash * 0.6);
      light.intensity = flash * (0.35 + 0.4 * (1 - (atmosphere?.sunPower ?? 1) / 4));
    },
  };
}
