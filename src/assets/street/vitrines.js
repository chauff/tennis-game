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

// Änderung: Das Sortiment gehört zum Schild, auch im Glasausschnitt der Tür.
const display = [3, 2, 0, 2, 1, 4, 1, 2, 6, 7, 5, 2];
export function shopUV(geo, sign, portion = 1, start = 0, upper = 1) {
  const k = display[sign] ?? 0,
    uv = geo.attributes.uv;
  for (let j = 0; j < uv.count; j++)
    uv.setXY(
      j,
      ((k % 4) + 0.012 + 0.976 * (start + portion * uv.getX(j))) / 4,
      (1 - Math.floor(k / 4) + 0.012 + 0.976 * (1 - upper + upper * uv.getY(j))) / 2,
    );
  return geo;
}
function fiddles(g, r, x0) {
  for (let j = 0; j < 3; j++) {
    g.save();
    g.translate(x0 + 82 + j * 165, 305);
    g.rotate((j - 1) * 0.08);
    round(g, -56, 0, 112, 0, [21, 63, 38 + j * 4]);
    const body = new Path2D(
      'M0 -88 C52 -88 59 -45 39 -33 Q19 -10 46 12 C79 60 41 99 0 94 C-44 99 -78 60 -46 12 Q-20 -10 -39 -33 C-59 -45 -52 -88 0 -88',
    );
    g.fill(body);
    g.lineWidth = 4;
    g.strokeStyle = '#321e17';
    g.stroke(body);
    g.fillStyle = '#281e21';
    g.fillRect(-8, -219, 16, 197);
    g.fillRect(-13, 50, 26, 43);
    for (let k = 0; k < 4; k++) g.fillRect(k % 2 ? -21 : 0, -221 + k * 11, 21, 5);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(29 * s, -14);
      g.bezierCurveTo(10 * s, -18, 31 * s, 26, 16 * s, 22);
      g.stroke();
    }
    g.fillStyle = '#f8d7a2';
    g.fillRect(-19, 16, 38, 5);
    for (const k of [-6, -2, 2, 6]) g.fillRect(k, -176, 1, 228);
    g.fillRect(70, -216, 3, 308);
    g.fillStyle = '#4b261f';
    g.fillRect(76, -218, 5, 312);
    g.restore();
  }
  board(g, x0, 414);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = '#301c18';
    g.fillRect(x0 + i * 98 + 20, 448, 83, 52);
    g.fillStyle = '#ad915c';
    g.fillRect(x0 + i * 98 + 54, 468, 14, 9);
  }
}
function maps(g, r, x0) {
  for (let j = 0; j < 4; j++) {
    g.save();
    g.translate(x0 + 14 + (j % 2) * 245, 26 + Math.floor(j / 2) * 227);
    g.fillStyle = '#a57b45';
    g.fillRect(0, 0, 238, 216);
    g.fillStyle = '#edcf96';
    g.fillRect(7, 7, 224, 202);
    g.fillStyle = '#7fa49e';
    g.fillRect(20, 20, 198, 174);
    for (let n = 0; n < 5; n++) {
      const x = 58 + r() * 123,
        y = 54 + r() * 107;
      g.beginPath();
      for (let i = 0; i < 29; i++) {
        const a = i * 0.225,
          rad = 12 + r() * 22;
        g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
      }
      g.fillStyle = ['#c2af70', '#cf9660', '#d3c797'][n % 3];
      g.fill();
    }
    g.fillStyle = '#3d3f364c';
    for (let k = 0; k < 7; k++) {
      g.fillRect(25, 27 + k * 26, 186, 1);
      g.fillRect(33 + k * 28, 22, 1, 168);
    }
    g.fillRect(28, 173, 62, 7);
    g.restore();
  }
}
function sweets(g, r, x0) {
  for (let row = 0; row < 3; row++) {
    const y = 154 + row * 154;
    for (let i = 0; i < 6; i++) {
      const x = x0 + 13 + i * 82;
      g.fillStyle = '#cbecff55';
      g.beginPath();
      g.roundRect(x, y - 106, 70, 106, 14);
      g.fill();
      for (let j = 0; j < 45; j++) {
        g.fillStyle = ['#e1998c', '#acd6b8', '#efc861', '#edb992', '#ede5ce', '#b96279'][(i + (j % 2) + row) % 6];
        g.beginPath();
        g.arc(x + 10 + r() * 49, y - 10 - r() * 73, 7, 0, 7);
        g.fill();
      }
      g.fillStyle = '#fff5e3';
      g.fillRect(x + 12, y - 62, 46, 22);
      g.fillStyle = '#896343';
      g.fillRect(x + 19, y - 54, 31, 4);
      g.fillRect(x + 3, y - 113, 64, 10);
      g.fillStyle = '#fff8';
      g.fillRect(x + 5, y - 94, 4, 77);
    }
    board(g, x0, y);
  }
}
function paper(g, r, x0) {
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(x0 + 16 + i * 124, 45 + j * 94);
      g.fillStyle = ['#ece4cb', '#d2a580', '#bacdc4', '#d19888'][(i + j) % 4];
      g.fillRect(0, 0, 103, 63);
      g.strokeStyle = '#97684b';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(51, 36);
      g.lineTo(103, 0);
      g.stroke();
      g.fillStyle = '#992f32';
      g.beginPath();
      g.arc(51, 35, 10, 0, 7);
      g.fill();
      g.restore();
    }
    board(g, x0, 108 + j * 94);
  }
}
export const vitrines = () =>
  canvasTexture(W * 4, H * 2, (g, r) => {
    [books, pantry, clothes, odds, fiddles, maps, sweets, paper].forEach((fill, k) => {
      g.save();
      g.translate(0, H * Math.floor(k / 4));
      const x0 = (k % 4) * W,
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
      g.restore();
    });
  });
