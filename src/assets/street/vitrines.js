import { canvasTexture } from '../../core/materials.js';

const W = 512,
  H = 512;

/** Regalbrett bei `y` mit Schatten darunter. */
const board = (g, x, y) => {
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(x, y + 9, W, 16);
  g.fillStyle = '#6d4d30';
  g.fillRect(x, y, W, 9);
  g.fillStyle = 'rgba(255,220,170,.25)';
  g.fillRect(x, y, W, 2);
};
/** Rundung: links ein Lichtstreif, rechts Schatten. */
const round = (g, x, y, w, h, tone) => {
  const s = g.createLinearGradient(x, 0, x + w, 0);
  s.addColorStop(0, `hsl(${tone[0]}, ${tone[1]}%, ${tone[2] * 0.6}%)`);
  s.addColorStop(0.3, `hsl(${tone[0]}, ${tone[1]}%, ${tone[2] * 1.35}%)`);
  s.addColorStop(1, `hsl(${tone[0]}, ${tone[1]}%, ${tone[2] * 0.4}%)`);
  g.fillStyle = s;
};

/** Bücher: aufrecht, manche schräg, einige gestapelt. */
function books(g, r, x0) {
  for (let row = 0; row < 4; row++) {
    const y = 118 + row * 116;
    for (let x = x0 + 12; x < x0 + W - 24;) {
      const hue = [16, 205, 40, 350, 140][(r() * 5) | 0],
        light = 18 + r() * 26;
      if (r() < 0.12) {
        const w = 58 + r() * 20;
        for (let i = 0; i < 4; i++) {
          round(g, x, 0, w, 0, [[16, 205, 40, 350][(r() * 4) | 0], 32, 20 + r() * 26]);
          g.fillRect(x + r() * 6, y - 13 * (i + 1), w - 6, 12);
        }
        x += w + 8;
        continue;
      }
      const w = 11 + r() * 13,
        h = 58 + r() * 34;
      g.save();
      g.translate(x, y);
      if (r() < 0.08) g.rotate(0.14);
      round(g, 0, 0, w, 0, [hue, 36, light]);
      g.fillRect(0, -h, w, h);
      g.fillStyle = 'rgba(232,206,140,.6)';
      g.fillRect(2, -h + 9, w - 4, 2);
      g.fillRect(2, -h + 13 + r() * 10, w - 4, 5);
      g.restore();
      x += w + 1.5;
    }
    board(g, x0, y);
  }
}

/** Feinkost: Flaschen, Gläser, Dosen und Käselaibe. */
function pantry(g, r, x0) {
  for (let row = 0; row < 4; row++) {
    const y = 118 + row * 116,
      kind = row % 4;
    for (let x = x0 + 14; x < x0 + W - 50;) {
      const w = [22, 38, 62, 30][kind],
        h = [78, 46, 34, 52][kind] * (0.85 + r() * 0.3),
        tone = [
          [[95, 30, 18], [28, 55, 24], [45, 50, 32]],
          [[30, 55, 34], [350, 45, 28], [75, 32, 28], [42, 65, 44]],
          [[42, 52, 52], [36, 48, 42], [14, 45, 32]],
          [[205, 28, 30], [355, 42, 30], [40, 30, 55], [150, 22, 26]],
        ][kind][(r() * 3) | 0]; // prettier-ignore
      round(g, x, y - h, w, h, tone);
      if (kind === 0) {
        g.fillRect(x, y - h * 0.66, w, h * 0.66);
        g.fillRect(x + w * 0.34, y - h, w * 0.32, h * 0.4);
        g.fillStyle = 'rgba(236,226,200,.8)';
        g.fillRect(x + 1, y - h * 0.48, w - 2, h * 0.26);
      } else if (kind === 2) {
        g.beginPath();
        g.ellipse(x + w / 2, y - h * 0.5, w / 2, h * 0.5, 0, 0, 7);
        g.fill();
        g.fillStyle = 'rgba(245,232,190,.5)';
        g.fillRect(x + w * 0.3, y - h * 0.62, w * 0.4, h * 0.26);
      } else {
        g.fillRect(x, y - h, w, h);
        g.fillStyle = kind === 1 ? '#b9a27a' : 'rgba(240,232,214,.75)';
        if (kind === 1) g.fillRect(x - 1, y - h - 6, w + 2, 9);
        g.fillRect(x + 3, y - h * 0.62, w - 6, h * 0.34);
      }
      x += w + 5 + r() * 9;
    }
    board(g, x0, y);
  }
}

/** Mode: drei Büsten mit Jacken und Pullovern, unten gefaltete Strickware. */
function clothes(g, r, x0) {
  const looks = [
    [208, 34, 26],
    [12, 46, 34],
    [42, 30, 58],
  ];
  looks.forEach((tone, i) => {
    const x = x0 + 92 + i * 164,
      y = 92 + (i % 2) * 14;
    g.fillStyle = '#2c241d';
    g.fillRect(x - 3, y + 200, 6, 110);
    g.fillStyle = '#cbb79c';
    g.fillRect(x - 11, y - 26, 22, 34);
    round(g, x - 60, 0, 120, 0, tone);
    g.beginPath();
    g.moveTo(x - 22, y);
    g.quadraticCurveTo(x - 58, y + 8, x - 62, y + 40);
    g.lineTo(x - 72, y + 176);
    g.lineTo(x - 48, y + 180);
    g.lineTo(x - 42, y + 74);
    g.lineTo(x - 46, y + 206);
    g.lineTo(x + 46, y + 206);
    g.lineTo(x + 42, y + 74);
    g.lineTo(x + 48, y + 180);
    g.lineTo(x + 72, y + 176);
    g.lineTo(x + 62, y + 40);
    g.quadraticCurveTo(x + 58, y + 8, x + 22, y);
    g.quadraticCurveTo(x, y + 26, x - 22, y);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.45)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x, y + 14);
    g.lineTo(x, y + 206);
    g.stroke();
    // Schal aus Karostoff
    g.fillStyle = ['#7c2230', '#24443a', '#39507a'][i];
    g.fillRect(x - 24, y - 8, 48, 18);
    g.fillRect(x + 4, y + 4, 18, 92);
    g.fillStyle = 'rgba(240,225,190,.35)';
    for (let k = 0; k < 7; k++) g.fillRect(x + 4, y + 10 + k * 13, 18, 2.5);
    g.fillRect(x + 11, y + 4, 2.5, 92);
  });
  board(g, x0, 412);
  for (let i = 0; i < 7; i++) {
    const x = x0 + 16 + i * 70;
    for (let k = 0; k < 5; k++) {
      round(g, x, 0, 60, 0, [[24, 205, 350, 42, 150][(r() * 5) | 0], 28, 28 + r() * 26]);
      g.fillRect(x + r() * 4, 500 - k * 15, 58, 13);
    }
  }
}

/** Allerlei: Schläger an der Wand, Körbe, Lampen und gerahmte Bilder. */
function odds(g, r, x0) {
  for (let i = 0; i < 4; i++) {
    const x = x0 + 66 + i * 126,
      y = 96;
    g.strokeStyle = ['#8a5a34', '#2f4c6e', '#7c2a2c', '#9a8248'][i];
    g.lineWidth = 7;
    g.beginPath();
    g.ellipse(x, y, 34, 46, 0.12, 0, 7);
    g.stroke();
    g.beginPath();
    g.moveTo(x - 6, y + 46);
    g.lineTo(x - 14, y + 122);
    g.stroke();
    g.strokeStyle = 'rgba(230,220,190,.45)';
    g.lineWidth = 1.2;
    for (let k = -3; k <= 3; k++) {
      g.beginPath();
      g.moveTo(x + k * 9, y - 40 + Math.abs(k) * 5);
      g.lineTo(x + k * 9, y + 40 - Math.abs(k) * 5);
      g.moveTo(x - 32 + Math.abs(k) * 2, y + k * 11);
      g.lineTo(x + 32 - Math.abs(k) * 2, y + k * 11);
      g.stroke();
    }
  }
  board(g, x0, 372);
  for (let i = 0; i < 5; i++) {
    const x = x0 + 20 + i * 98,
      w = 66 + r() * 16,
      h = 54 + r() * 60;
    g.fillStyle = ['#7a5a32', '#c2a262', '#3c3029'][(r() * 3) | 0];
    g.fillRect(x, 372 - h, w, h);
    const p = g.createLinearGradient(0, 372 - h, 0, 372);
    p.addColorStop(0, `hsl(${200 + r() * 20}, 30%, 58%)`);
    p.addColorStop(0.55, 'hsl(40, 34%, 62%)');
    p.addColorStop(1, `hsl(${80 + r() * 30}, 28%, 26%)`);
    g.fillStyle = p;
    g.fillRect(x + 7, 379 - h, w - 14, h - 14);
  }
  for (let i = 0; i < 6; i++) {
    const x = x0 + 14 + i * 82;
    round(g, x, 0, 66, 0, [32, 40, 32 + r() * 12]);
    g.beginPath();
    g.moveTo(x, 440);
    g.lineTo(x + 66, 440);
    g.lineTo(x + 56, 504);
    g.lineTo(x + 10, 504);
    g.fill();
    // Tennisbälle im Korb
    for (let k = 0; k < 9; k++) {
      g.fillStyle = `hsl(${64 + r() * 6}, 62%, ${44 + r() * 14}%)`;
      g.beginPath();
      g.arc(x + 9 + (k % 5) * 12, 438 - ((k / 5) | 0) * 9, 7, 0, 7);
      g.fill();
    }
  }
}

/** Vier Schaufenster nebeneinander: Bücher, Feinkost, Mode, Schläger und Bilder. Warmes Licht von oben, die Tiefe verliert sich. */
export const vitrines = () =>
  canvasTexture(W * 4, H, (g, r) => {
    [books, pantry, clothes, odds].forEach((fill, k) => {
      const x0 = k * W,
        back = g.createLinearGradient(0, 0, 0, H);
      back.addColorStop(0, '#6a4e33');
      back.addColorStop(1, '#1d150f');
      g.save();
      g.beginPath();
      g.rect(x0, 0, W, H);
      g.clip();
      g.fillStyle = back;
      g.fillRect(x0, 0, W, H);
      fill(g, r, x0);
      const dim = g.createLinearGradient(0, 0, 0, H);
      dim.addColorStop(0, 'rgba(10,7,5,0)');
      dim.addColorStop(1, 'rgba(10,7,5,.5)');
      g.fillStyle = dim;
      g.fillRect(x0, 0, W, H);
      for (const s of [0.25, 0.75]) {
        const l = g.createRadialGradient(x0 + W * s, 0, 8, x0 + W * s, 0, 300);
        l.addColorStop(0, 'rgba(255,222,165,.55)');
        l.addColorStop(1, 'rgba(255,214,150,0)');
        g.fillStyle = l;
        g.fillRect(x0, 0, W, H);
      }
      g.restore();
    });
  });
