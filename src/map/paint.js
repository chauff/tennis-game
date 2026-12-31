import { fbm, rng, smoothstep, clamp } from '../core/noise.js';

/** Farben der Hofkulisse. Karte, Tafeln und Anzeigen benutzen dieselben. */
export const INK = '#2a1322';
export const COLORS = {
  plum: '#3a1a30',
  orange: '#f0662a',
  teal: '#1f8f8c',
  yellow: '#ffc233',
  cream: '#fff0d6',
  ball: '#d9ea3a',
};

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  return [c, c.getContext('2d')];
}

/** Ein Pinselstrich aus vielen Borstenspuren. */
export function dab(g, x, y, len, wide, angle, color, alpha, r) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.fillStyle = color;
  const n = Math.max(3, Math.round(wide / 3)),
    h = wide / n;
  for (let i = 0; i < n; i++) {
    const e = Math.sin(((i + 0.5) / n) * Math.PI),
      a = len * (0.62 + 0.38 * e) * (0.85 + r() * 0.3);
    g.globalAlpha = alpha * (0.55 + r() * 0.45);
    g.fillRect(-a / 2 + (r() - 0.5) * len * 0.12, -wide / 2 + i * h, a, h * 1.15);
  }
  g.restore();
}

/** Füllt eine Fläche mit Pinselstrichen in wechselnden Tönen. */
export function brushed(
  g,
  x0,
  y0,
  w,
  h,
  colors,
  { count, len = 90, wide = 26, angle = -0.35, spread = 0.5, alpha = 0.5, seed = 1 },
) {
  const r = rng(seed);
  for (let i = 0; i < count; i++)
    dab(
      g,
      x0 + r() * w,
      y0 + r() * h,
      len * (0.5 + r()),
      wide * (0.5 + r()),
      angle + (r() - 0.5) * spread,
      colors[(r() * colors.length) | 0],
      alpha,
      r,
    );
}

/** Nimmt Farbe weg, als wäre sie abgeplatzt. `amount` 0..1. */
export function weather(g, amount, seed = 3) {
  const { width: w, height: h } = g.canvas,
    k = 2,
    [c, m] = canvas(w / k, h / k),
    img = m.createImageData(c.width, c.height),
    r = rng(seed);
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const big = fbm(x * 0.006, y * 0.006, 3, 256, seed),
        fine = fbm(x * 0.05, y * 0.05, 3, 256, seed + 40),
        edge = Math.min(x, y, c.width - x, c.height - y) / 26;
      const t = big * 0.55 + fine * 0.8 + (1 - clamp(edge)) * 0.75;
      img.data[(y * c.width + x) * 4 + 3] =
        255 * clamp(smoothstep(0.62 - amount * 0.3, 0.68 - amount * 0.3, t) + (r() < 0.02 ? 0.35 : 0));
    }
  m.putImageData(img, 0, 0);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-out';
  g.drawImage(c, 0, 0, w, h);
  g.restore();
}

/** Mit breitem Pinsel gestrichenes Feld mit ausgefransten Enden, für Tafeln und Knöpfe. */
export function swatch(color, light, { w = 420, h = 150, seed = 1, rough = 1 } = {}) {
  const [c, g] = canvas(w, h),
    r = rng(seed),
    m = 9;
  g.fillStyle = color;
  for (let y = m; y < h - m; y += 2.5) {
    const j = 7 * rough;
    g.fillRect(
      m + (r() - 0.6) * j + 4 * Math.sin(y * 0.11),
      y,
      w - m * 2 - (r() - 0.4) * j + 4 * Math.sin(y * 0.17),
      3.2,
    );
  }
  for (let x = m + 4; x < w - m - 4; x += 5) {
    g.fillRect(x, m - 1 - r() * 3.5 * rough, 6, 6);
    g.fillRect(x, h - m - 5 + r() * 3.5 * rough, 6, 5);
  }
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 46; i++)
    dab(g, r() * w, r() * h, w * 0.5, 14, (r() - 0.5) * 0.06, i % 2 ? light : INK, i % 2 ? 0.1 : 0.07, r);
  return c;
}

/** Legt die gestrichenen Felder als CSS-Variablen an. */
export function installPaintStyle() {
  const root = document.documentElement.style,
    set = (k, ...a) => root.setProperty(k, `url(${swatch(...a).toDataURL()})`);
  set('--p-plum', '#371a2e', '#8a4a5c', { seed: 2 });
  set('--p-orange', '#e8602a', '#ffb060', { seed: 5 });
  set('--p-teal', '#1b7f7f', '#5fd0b8', { seed: 8 });
  set('--p-yellow', '#ffc233', '#fff0a8', { seed: 11 });
  set('--p-grey', '#6d5560', '#b09aa0', { seed: 14 });
  const [c, g] = canvas(700, 1100);
  g.fillStyle = '#371a2e';
  g.fillRect(0, 0, 700, 1100);
  brushed(g, 0, 0, 700, 1100, ['#4b2238', '#2c1426', '#5a2a3e', '#321830'], {
    count: 260,
    len: 260,
    wide: 46,
    alpha: 0.35,
    seed: 6,
  });
  root.setProperty('--board', `url(${c.toDataURL('image/jpeg', 0.85)})`);
}

/** Schrift für gemalte Punkte und Ortsnamen. */
export const LETTERING = '"Knewave", "Arial Black", sans-serif';
