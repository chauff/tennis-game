import * as THREE from 'three';
import { rng } from '../core/noise.js';
import { canvas, dab, brushed, INK, COLORS } from '../map/paint.js';
import { toon } from '../map/ink.js';

/** Gemalte Dosen: Grundfarbe, helle und dunkle Pinselfarbe, Farbe des Motivs. */
const TINS = [
  ['#f0562a', '#ff8a4a', '#c43a1c', COLORS.cream],
  ['#1f9a94', '#4cc4b0', '#12706f', COLORS.yellow],
  ['#ffc233', '#ffe07a', '#e2941c', '#c9384f'],
  ['#c23f7c', '#e46a9c', '#8c2660', COLORS.cream],
];
const count = TINS.length;

const outline = (g, width, fill, path) => {
  g.beginPath();
  path();
  g.lineJoin = 'round';
  g.lineWidth = width;
  g.strokeStyle = INK;
  g.stroke();
  g.fillStyle = fill;
  g.fill();
};
/** Motiv in der Mitte von (x, y): Ball, Blitz, Stern oder Zickzack. */
function motif(g, k, x, y, s, color) {
  g.save();
  g.translate(x, y);
  if (k === 0) {
    outline(g, s * 0.26, COLORS.ball, () => g.arc(0, 0, s * 0.8, 0, 7));
    g.beginPath();
    g.arc(0, 0, s * 0.8, 0, 7);
    g.clip();
    g.strokeStyle = '#fffdf0';
    g.lineWidth = s * 0.17;
    for (const d of [-1, 1]) {
      g.beginPath();
      g.arc(d * s * 1.1, 0, s * 0.8, 0, 7);
      g.stroke();
    }
  }
  if (k === 1)
    outline(
      g,
      s * 0.26,
      color,
      () =>
        [
          [0.25, -1],
          [-0.6, 0.15],
          [-0.05, 0.15],
          [-0.3, 1],
          [0.6, -0.25],
          [0.05, -0.25],
        ].forEach((p) => g.lineTo(p[0] * s, p[1] * s)) ?? g.closePath(),
    );
  if (k === 2)
    outline(g, s * 0.26, color, () => {
      for (let i = 0; i < 10; i++) {
        const a = i * 0.6283 - 1.5708,
          q = i % 2 ? s * 0.45 : s;
        g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
      }
      g.closePath();
    });
  if (k === 3)
    outline(g, s * 0.26, color, () => {
      g.moveTo(0, s * 0.85);
      g.bezierCurveTo(-s * 1.7, -s * 0.2, -s * 0.7, -s * 1.3, 0, -s * 0.4);
      g.bezierCurveTo(s * 0.7, -s * 1.3, s * 1.7, -s * 0.2, 0, s * 0.85);
    });
  g.restore();
}

function label(k) {
  const [base, hi, lo, mark] = TINS[k],
    W = 1024,
    H = 420,
    [c, g] = canvas(W, H),
    r = rng(k + 4);
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  brushed(g, 0, 0, W, H, [hi, base, lo], {
    count: 150,
    len: 170,
    wide: 40,
    angle: 0,
    spread: 0.25,
    alpha: 0.5,
    seed: k + 2,
  });
  for (const [y, h] of [
    [0, 52],
    [H - 52, 52],
  ]) {
    g.fillStyle = '#c9ced6';
    g.fillRect(0, y, W, h);
    for (let i = 0; i < 40; i++) dab(g, r() * W, y + r() * h, 120, 14, 0, i % 2 ? '#f4f3ee' : '#8d8798', 0.5, r);
  }
  g.fillStyle = INK;
  g.fillRect(0, 48, W, 13);
  g.fillRect(0, H - 61, W, 13);
  for (let i = 0; i < 3; i++) motif(g, k, (W * (i + 0.5)) / 3, H / 2, 96, mark);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function lid() {
  const [c, g] = canvas(256, 256),
    r = rng(2);
  g.fillStyle = '#c9ced6';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) dab(g, r() * 256, r() * 256, 110, 20, -0.6, i % 2 ? '#f4f3ee' : '#a39fb0', 0.5, r);
  g.strokeStyle = INK;
  g.lineWidth = 9;
  g.beginPath();
  g.arc(128, 128, 100, 0, 7);
  g.stroke();
  g.lineWidth = 7;
  g.beginPath();
  g.ellipse(128, 150, 20, 30, 0, 0, 7);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Liefert eine Funktion, die Dosen baut. Farben und Linien teilen sich alle Dosen. */
export function tinShop() {
  const R = 0.15,
    H = 0.4,
    E = 0.02,
    top = toon({ map: lid() }),
    sides = TINS.map((_, k) => toon({ map: label(k) })),
    line = new THREE.MeshBasicMaterial({ color: '#1d0b18', side: THREE.BackSide }),
    body = new THREE.CylinderGeometry(R, R, H, 32),
    hull = new THREE.CylinderGeometry(R + E, R + E, H + E * 2, 32);
  return (i) => {
    const g = new THREE.Group(),
      m = new THREE.Mesh(body, [sides[i % count], top, top]);
    m.castShadow = m.receiveShadow = true;
    g.add(m, new THREE.Mesh(hull, line));
    return g;
  };
}

/** Kleine Dosenbilder für die Anzeige, als CSS-Variablen `--tin-0` und so weiter. */
export function installTinIcons() {
  TINS.forEach(([base, hi, lo, mark], k) => {
    const [c, g] = canvas(68, 100),
      r = rng(k + 1),
      body = () => {
        g.moveTo(8, 16);
        g.lineTo(8, 84);
        g.quadraticCurveTo(34, 98, 60, 84);
        g.lineTo(60, 16);
        g.closePath();
      };
    outline(g, 11, base, body);
    g.save();
    g.beginPath();
    body();
    g.clip();
    for (let i = 0; i < 16; i++) dab(g, r() * 68, r() * 100, 50, 12, 0, i % 2 ? hi : lo, 0.45, r);
    g.restore();
    outline(g, 9, '#dfe2e6', () => g.ellipse(34, 16, 26, 9, 0, 0, 7));
    motif(g, k, 34, 56, 17, mark);
    document.documentElement.style.setProperty(`--tin-${k}`, `url(${c.toDataURL()})`);
  });
}
export const TIN_KINDS = count;
