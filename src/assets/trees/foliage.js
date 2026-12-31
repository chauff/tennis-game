/** Gemalte Laubbüschel für die Karten, aus denen Baumkronen bestehen. Ansatz unten in der Mitte. */
const rgb = (c, l) => `rgb(${c.map((v) => Math.min(255, v * l) | 0).join(',')})`;

/** Zweige, an denen `draw(x, y, a, t)` Blätter setzt. `t` läuft von innen nach außen. */
function twigs(g, r, w, h, count, per, color, draw) {
  const spots = [];
  g.lineCap = 'round';
  g.strokeStyle = color;
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / count - 0.5) * 2.9 + (r() - 0.5) * 0.3,
      l = h * (0.52 + r() * 0.26) * (1 - 0.18 * Math.abs(Math.cos(a))),
      x0 = w / 2,
      y0 = h * 0.8,
      bend = (r() - 0.5) * 0.5;
    g.lineWidth = w * 0.011;
    g.beginPath();
    g.moveTo(x0, y0);
    for (let k = 1; k <= per; k++) {
      const t = k / per,
        b = a + bend * t,
        x = x0 + Math.cos(b) * l * t,
        y = y0 + Math.sin(b) * l * t;
      g.lineTo(x, y);
      spots.push([x, y, b + (k % 2 ? 0.75 : -0.75) + (r() - 0.5) * 0.5, t]);
    }
    g.stroke();
    spots.push([x0 + Math.cos(a + bend) * l, y0 + Math.sin(a + bend) * l, a + bend, 1]);
  }
  // Innen liegende Blätter zuerst, die äußeren decken sie
  spots.sort((p, q) => p[3] - q[3]);
  for (const s of spots) draw(...s);
}

function leaf(g, r, x, y, a, l, b, color, vein, lobed) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, 0);
  if (lobed) {
    for (const s of [1, -1])
      for (let i = 0; i <= 4; i++) {
        const t = s > 0 ? i / 4 : 1 - i / 4,
          k = b * Math.sin(Math.PI * (0.12 + 0.8 * t));
        g.quadraticCurveTo(l * (t - s * 0.1), s * k * 0.55, l * t, s * k * (i % 2 ? 1.05 : 0.8));
      }
  } else {
    g.bezierCurveTo(l * 0.25, b, l * 0.7, b * 0.9, l, 0);
    g.bezierCurveTo(l * 0.7, -b * 0.9, l * 0.25, -b, 0, 0);
  }
  g.fill();
  g.strokeStyle = vein;
  g.lineWidth = Math.max(0.8, b * 0.16);
  g.beginPath();
  g.moveTo(l * 0.06, 0);
  g.lineTo(l * 0.86, 0);
  g.stroke();
  g.restore();
}

export function paintLeaves(g, r, w, h, { tone, lobed, small, slim } = {}) {
  const l = w * (small ? 0.13 : slim ? 0.24 : 0.19),
    b = l * (slim ? 0.13 : lobed ? 0.34 : small ? 0.36 : 0.3);
  twigs(g, r, w, h, small ? 8 : 7, small ? 7 : 6, rgb([92, 74, 52], 0.8), (x, y, a, t) => {
    const light = (0.68 + 0.36 * t) * (0.84 + r() * 0.34),
      warm = r();
    const c = [tone[0] * (0.9 + warm * 0.26), tone[1], tone[2] * (0.85 + r() * 0.3)];
    leaf(g, r, x, y, a, l * (0.75 + r() * 0.45), b, rgb(c, light), rgb(c, light * 1.22), lobed);
  });
}

export function paintBlossom(g, r, w, h) {
  paintLeaves(g, r, w, h, { tone: [84, 108, 58], slim: true });
  for (let i = 0; i < 30; i++) {
    const a = r() * 7,
      q = Math.sqrt(r()) * w * 0.36,
      x = w / 2 + Math.cos(a) * q,
      y = h * 0.42 + Math.sin(a) * q * 0.85,
      s = w * (0.034 + r() * 0.02),
      c = r() < 0.3 ? [250, 206, 216] : [232, 128, 160];
    for (let k = 0; k < 5; k++) {
      const b = a + k * 1.257;
      g.fillStyle = rgb(c, 0.82 + r() * 0.26);
      g.beginPath();
      g.ellipse(x + Math.cos(b) * s * 0.7, y + Math.sin(b) * s * 0.7, s * 0.75, s * 0.5, b, 0, 7);
      g.fill();
    }
    g.fillStyle = 'rgb(250,226,150)';
    g.fillRect(x - s * 0.18, y - s * 0.18, s * 0.36, s * 0.36);
  }
}

/** Nadelbüschel für Pinie und Zypresse. */
export function paintTufts(g, r, w, h, tone) {
  twigs(g, r, w, h, 7, 5, rgb([92, 70, 50], 0.8), (x, y, a, t) => {
    for (let i = 0; i < 26; i++) {
      const b = a + (r() - 0.5) * 2.4,
        l = w * (0.07 + r() * 0.07),
        light = (0.6 + 0.4 * t) * (0.75 + r() * 0.5);
      g.strokeStyle = rgb([tone[0] * (0.9 + r() * 0.3), tone[1], tone[2]], light);
      g.lineWidth = w * 0.0105;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l);
      g.stroke();
    }
  });
}
