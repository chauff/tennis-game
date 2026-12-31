/** Gemalte Fichtenzweige: als einzelner Zweig für nahe Bäume (`spruce.js`) und als ganzer Baum für ferne (`world/forest.js`). Farben als [r, g, b]. */
export const NEEDLES = {
  sommer: { dark: [26, 44, 22], mid: [68, 104, 46], tip: [134, 164, 76], twig: '#3a2a1c' },
  winter: { dark: [20, 34, 28], mid: [50, 76, 56], tip: [92, 116, 88], twig: '#2e241c', snow: [226, 234, 246] },
};
const mix = (a, b, t, l = 1) =>
  `rgb(${a.map((v, i) => Math.max(0, Math.min(255, (v + (b[i] - v) * t) * l)) | 0).join(',')})`;

/** Ein benadelter Trieb von (x, y) in Richtung `a`. `size`: Länge der Nadeln, `light` 0..1.5. */
export function sprig(g, r, x, y, a, length, size, { dark, mid, tip }, light = 1, step = 0.34) {
  const n = Math.max(3, Math.round(length / (size * step)));
  for (let i = 0; i < n; i++) {
    const t = i / n,
      X = x + Math.cos(a) * length * t,
      Y = y + Math.sin(a) * length * t;
    for (const s of [-1, 1]) {
      const b = a + s * (0.95 - 0.45 * t) + (r() - 0.5) * 0.35,
        l = size * (0.75 + r() * 0.5) * (1 - 0.35 * t);
      g.strokeStyle = t > 0.62 && r() < 0.75 ? mix(mid, tip, 0.35 + r() * 0.65, light) : mix(dark, mid, r(), light);
      g.beginPath();
      g.moveTo(X, Y);
      g.lineTo(X + Math.cos(b) * l, Y + Math.sin(b) * l);
      g.stroke();
    }
  }
}

/** Ein flacher Fichtenzweig von oben: Ansatz unten in der Mitte, Spitze oben. */
export function paintBranch(g, r, w, h, tones) {
  g.lineCap = 'round';
  const twigs = 11,
    size = w * 0.058;
  g.lineWidth = w * 0.0105;
  const each = (draw) => {
    for (let i = 0; i < twigs; i++)
      for (const s of [-1, 1]) {
        const t = (i + 0.35 + (s > 0 ? 0.4 : 0)) / twigs,
          y = h * (0.985 - t * 0.86),
          l = w * 0.5 * Math.min(1, 0.5 + t * 2.2) * (1 - t) ** 0.62 * (0.84 + r() * 0.24);
        draw(y, s, l, t, -Math.PI / 2 + s * (1.12 - 0.42 * t));
      }
  };
  each((y, s, l, t, a) => {
    sprig(g, r, w / 2, y, a, l * 0.94, size, tones, 0.72);
    // kleine Seitentriebe
    for (const k of [0.4, 0.68])
      sprig(g, r, w / 2 + Math.cos(a) * l * k, y + Math.sin(a) * l * k, a - s * 0.62, l * 0.36, size * 0.9, tones, 0.9);
  });
  sprig(g, r, w / 2, h * 0.98, -Math.PI / 2, h * 0.93, size * 1.1, tones, 1);
  g.strokeStyle = tones.twig;
  g.lineWidth = w * 0.022;
  g.beginPath();
  g.moveTo(w / 2, h);
  g.lineTo(w / 2, h * 0.3);
  g.stroke();
  if (!tones.snow) return;
  // Schnee liegt in Polstern auf den Trieben, die Spitzen schauen heraus
  each((y, s, l, t, a) => {
    for (let i = 0; i < 10; i++) {
      const u = 0.02 + (i / 10) * 0.82,
        d = w * 0.031 * (1 - u * 0.45) * (0.7 + r() * 0.7);
      if (r() < 0.12) continue;
      g.fillStyle = mix(tones.snow, [150, 172, 208], r() * 0.34, 1);
      g.beginPath();
      g.ellipse(w / 2 + Math.cos(a) * l * u, y + Math.sin(a) * l * u, d * 1.7, d, a, 0, 7);
      g.fill();
    }
  });
}

/** Ein ganzer Baum von der Seite, Licht von links oben. */
export function paintSpruce(g, r, w, h, tones) {
  g.lineCap = 'round';
  g.fillStyle = '#2b2119';
  g.fillRect(w / 2 - 6, h * 0.3, 12, h * 0.7);
  const TIERS = 34;
  for (let i = TIERS; i >= 0; i--) {
    const t = i / TIERS,
      high = h * (0.03 + t ** 1.05 * 0.88),
      half = w * (0.02 + 0.45 * t ** 0.86) * (0.84 + r() * 0.24);
    for (let k = 0; k < 11; k++) {
      const s = (k / 10) * 2 - 1 + (r() - 0.5) * 0.2,
        L = half * (0.35 + 0.65 * Math.abs(s)) * (0.8 + r() * 0.4) * (s < 0 ? -1 : 1),
        y0 = high + (r() - 0.5) * h * 0.022,
        droop = h * (0.006 + 0.034 * t) * (0.7 + r() * 0.6),
        // Mitte und rechte Seite liegen im Schatten, zur Spitze hin wird es heller
        light = (s < 0 ? 1.18 : 0.8) * (0.74 + 0.5 * Math.abs(s)) * (1.12 - 0.3 * t) * (0.85 + r() * 0.3),
        size = 6 + 7 * t;
      g.lineWidth = 2.2;
      const n = Math.max(3, Math.round(Math.abs(L) / 9));
      for (let q = 0; q < n; q++) {
        const u = q / n,
          x = w / 2 + L * u,
          y = y0 + droop * (u * u * 2 - 0.25 * u),
          a = Math.atan2(droop * (4 * u - 0.25), L);
        // Hängende Nebenzweige und der Trieb nach außen
        sprig(g, r, x, y, 1.571 + (r() - 0.5) * 0.7, size * (1.7 - 0.6 * u), size * 0.7, tones, light * (0.5 + 0.4 * u), 0.5); // prettier-ignore
        sprig(g, r, x, y, a + (r() - 0.5) * 0.5, size * 1.8, size * 0.75, tones, light, 0.5);
        if (tones.snow && u < 0.92 && r() < 0.8) {
          g.fillStyle = mix(tones.snow, [140, 164, 204], s < 0 ? r() * 0.3 : 0.25 + r() * 0.5, 0.98);
          g.beginPath();
          g.ellipse(x, y - 2.5, size * (1.15 - u * 0.5), size * 0.42, a, 0, 7);
          g.fill();
        }
      }
    }
  }
}
