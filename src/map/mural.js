import countryShapes from '../../data/europe.js';
import { MAP, project } from '../campaign/projection.js';
import { rng } from '../core/noise.js';
import { BALL, DOT, LINE, NAME, placeName } from './labels.js';
import { canvas, dab, brushed, weather, INK, COLORS, LETTERING } from './paint.js';

/** Bildpunkte je Karteneinheit. */
const S = 2.048;
/** Gebirge als [Länge, Breite, Anzahl, Streuung]. Nur Zierde. */
const PEAKS = [
  [-4.6, 57.4, 3, 0.7],
  [8, 61.8, 9, 2.2],
  [14, 65.5, 6, 2],
  [9.5, 46.6, 11, 2.6],
  [0.6, 42.7, 6, 1.4],
  [20, 49, 5, 1.6],
  [24.8, 46.4, 5, 2],
  [21.3, 40, 5, 1.6],
  [-4.5, 40.6, 4, 1.6],
  [32, 38, 6, 2.6],
];
const LANDS = [
  ['#ee7b35', '#f79a4c', '#d95f28'],
  ['#f2b03c', '#ffcb5e', '#dd9430'],
  ['#c9384f', '#e2556a', '#a92a46'],
  ['#7f9a3c', '#a3b850', '#647f30'],
  ['#e9c489', '#f8dba6', '#d3a768'],
  ['#a4497c', '#c4649a', '#853766'],
  ['#c4b04a', '#dccb68', '#a08c34'],
];

/** Färöer und Shetland fehlen: So klein gemalt sahen sie über Loch Ness aus wie ein Fragezeichen. */
const specks = ([x, y]) => x > 200 && x < 340 && y > 240 && y < 366,
  europe = countryShapes.map((d) =>
    d.replace(/M[^MZ]*Z?/g, (part) => (specks(part.slice(1).split('L')[0].split(',').map(Number)) ? '' : part)),
  );
const land = new Path2D(europe.join('')),
  countries = europe.map((d) => new Path2D(d));

/** Zwei fertige Anstriche: `full` in kräftigen Farben, `faded` als ausgeblichene Grundierung. */
let coats;
function paint() {
  if (coats) return coats;
  const [full, g] = canvas(MAP.width * S, MAP.height * S);
  g.scale(S, S);
  const { width: W, height: H } = MAP,
    r = rng(12);
  g.fillStyle = '#1f8a8c';
  g.fillRect(0, 0, W, H);
  brushed(g, 0, 0, W, H, ['#17727c', '#2ba39c', '#1a7f86', '#3ab5a6', '#146270'], {
    count: 620,
    len: 130,
    wide: 26,
    angle: -0.12,
    spread: 0.35,
    alpha: 0.42,
    seed: 3,
  });
  // heller Saum und Schatten an der Küste
  g.lineJoin = 'round';
  g.strokeStyle = '#8fe0c4';
  g.globalAlpha = 0.5;
  g.lineWidth = 17;
  g.stroke(land);
  g.globalAlpha = 1;
  g.save();
  g.translate(5, 7);
  g.fillStyle = '#0d3f4c';
  g.fill(land);
  g.restore();
  countries.forEach((c, i) => {
    const [base, hi, lo] = LANDS[(i * 3 + (i >> 2)) % LANDS.length],
      [x, y] = europe[i].slice(1).split('L')[0].split(',').map(Number);
    g.save();
    g.clip(c);
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    if (europe[i].length > 90)
      brushed(g, x - 420, y - 420, 840, 840, [hi, base, lo], {
        count: 800,
        len: 46,
        wide: 15,
        angle: -0.75,
        spread: 0.5,
        alpha: 0.5,
        seed: i + 2,
      });
    g.restore();
  });
  // Licht von rechts oben: helle Kante innen, dunkle Tusche außen
  g.save();
  g.clip(land);
  g.translate(-3, 3.5);
  g.strokeStyle = '#fff1c8';
  g.globalAlpha = 0.55;
  g.lineWidth = 3;
  g.stroke(land);
  g.restore();
  g.strokeStyle = INK;
  g.lineWidth = 1.5;
  g.globalAlpha = 0.75;
  countries.forEach((c) => g.stroke(c));
  g.globalAlpha = 1;
  g.lineWidth = 4.2;
  g.save();
  g.globalCompositeOperation = 'source-over';
  g.stroke(land);
  g.restore();
  countries.forEach((c, i) => {
    const [base] = LANDS[(i * 3 + (i >> 2)) % LANDS.length];
    g.save();
    g.clip(c);
    g.strokeStyle = base;
    g.lineWidth = 2;
    g.globalAlpha = 0.45;
    g.stroke(c);
    g.restore();
  });
  for (const [lon, lat, n, spread] of PEAKS)
    for (const [x, y, s] of Array.from({ length: n }, () => [
      ...project([lon + (r() - 0.5) * spread * 2.4, lat + (r() - 0.5) * spread]),
      12 + r() * 9,
    ]).sort((a, b) => a[1] - b[1])) {
      if (!g.isPointInPath(land, x * S, y * S)) continue;
      const top = y - s * 1.35,
        tri = (p, f) => {
          g.fillStyle = f;
          g.beginPath();
          p.forEach((q) => g.lineTo(...q));
          g.closePath();
          g.fill();
        };
      tri(
        [
          [x - s, y],
          [x, top],
          [x + s, y],
        ],
        '#d98a5e',
      );
      tri(
        [
          [x - s, y],
          [x, top],
          [x - s * 0.12, y - s * 0.5],
          [x - s * 0.3, y],
        ],
        '#6d2f56',
      );
      tri(
        [
          [x - s * 0.36, top + s * 0.5],
          [x, top],
          [x + s * 0.4, top + s * 0.55],
          [x + s * 0.12, top + s * 0.42],
          [x - s * 0.05, top + s * 0.62],
        ],
        '#fff3dc',
      );
      g.strokeStyle = INK;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(x - s, y);
      g.lineTo(x, top);
      g.lineTo(x + s, y);
      g.stroke();
    }
  // Wellen
  g.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const x = r() * W,
      y = r() * H;
    if (
      [
        [0, 0],
        [45, 0],
        [22, 18],
        [22, -18],
        [-14, 0],
      ].some(([a, b]) => g.isPointInPath(land, (x + a) * S, (y + b) * S))
    )
      continue;
    g.strokeStyle = r() < 0.5 ? '#a9ecd2' : '#0f5662';
    g.globalAlpha = 0.6;
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 7, y - 6, x + 14, y);
    g.quadraticCurveTo(x + 21, y - 6, x + 28, y);
    g.stroke();
  }
  g.globalAlpha = 1;

  // Grundierung: dieselbe Zeichnung, ausgeblichen
  const [faded, f] = canvas(full.width, full.height);
  f.drawImage(full, 0, 0);
  f.globalCompositeOperation = 'saturation';
  f.globalAlpha = 0.3;
  f.fillStyle = '#8a8078';
  f.fillRect(0, 0, full.width, full.height);
  f.globalCompositeOperation = 'source-over';
  f.globalAlpha = 0.3;
  f.fillStyle = '#b89a92';
  f.fillRect(0, 0, full.width, full.height);
  f.globalAlpha = 1;
  return (coats = { full, faded });
}

/** Welche Strecke führt von Ort `i` zum nächsten? Punkte in Karteneinheiten. */
function leg(pts, i) {
  const a = pts[i],
    b = pts[(i + 1) % pts.length],
    mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.16,
    my = (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.16;
  return Array.from({ length: 41 }, (_, k) => {
    const t = k / 40,
      u = 1 - t;
    return [u * u * a[0] + 2 * u * t * mx + t * t * b[0], u * u * a[1] + 2 * u * t * my + t * t * b[1]];
  });
}

const word = (g, text, x, y, size, fill, { align = 'center', width = size * 0.26, tilt = 0 } = {}) => {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.font = `${size}px ${LETTERING}`;
  g.textAlign = align;
  g.lineJoin = 'round';
  g.lineWidth = width;
  g.strokeStyle = INK;
  g.strokeText(text, 0, 0);
  g.save();
  g.translate(size * 0.05, size * 0.07);
  g.strokeText(text, 0, 0);
  g.restore();
  g.fillStyle = fill;
  g.fillText(text, 0, 0);
  g.restore();
};

function stop(g, [x, y], i, state, tasks, { final, name, location }, selected) {
  const { mapSide, mapNudge } = location ?? {},
    r = rng(i + 5),
    R = state === 'locked' ? 22 : BALL,
    edge = state === 'locked' ? R : DOT,
    title = location?.mapName ?? location?.name ?? name ?? `Ort ${i + 1}`;
  g.save();
  g.translate(x, y);
  if (selected) {
    g.strokeStyle = INK;
    g.lineWidth = 13;
    g.beginPath();
    g.arc(0, 0, edge + 9, 0, 7);
    g.stroke();
    g.strokeStyle = COLORS.cream;
    g.lineWidth = 6.5;
    g.stroke();
  }
  g.fillStyle = INK;
  g.beginPath();
  g.arc(2, 3, edge + 4, 0, 7);
  g.fill();
  // Ring aus einem Stück je Aufgabe, im Uhrzeigersinn ab oben: orange heißt geschafft
  if (state !== 'locked') {
    const part = (Math.PI * 2) / tasks.length,
      gap = 0.12;
    g.lineWidth = edge - R - 3;
    tasks.forEach((t, k) => {
      g.strokeStyle = t.done ? COLORS.orange : '#8f6470';
      g.beginPath();
      g.arc(0, 0, (edge + R) / 2 + 1, k * part - Math.PI / 2 + gap, (k + 1) * part - Math.PI / 2 - gap);
      g.stroke();
    });
  }
  g.beginPath();
  g.arc(0, 0, R, 0, 7);
  g.clip();
  if (state === 'locked') {
    g.fillStyle = '#7b5a68';
    g.fillRect(-40, -40, 80, 80);
    for (let k = 0; k < 16; k++)
      dab(g, (r() - 0.5) * 44, (r() - 0.5) * 44, 34, 9, -0.7, k % 2 ? '#94707c' : '#614252', 0.5, r);
    if (!final) {
      g.fillStyle = g.strokeStyle = COLORS.cream;
      g.lineWidth = 3.6;
      g.beginPath();
      g.arc(0, -4, 6.5, Math.PI, 0);
      g.lineTo(6.5, 1);
      g.moveTo(-6.5, -4);
      g.lineTo(-6.5, 1);
      g.stroke();
      g.fillRect(-10, -1, 20, 14);
    }
  } else {
    g.fillStyle = state === 'done' ? COLORS.orange : COLORS.ball;
    g.fillRect(-40, -40, 80, 80);
    for (let k = 0; k < 22; k++)
      dab(g, (r() - 0.7) * 50, (r() - 0.2) * 50, 32, 9, -0.7, state === 'done' ? '#b83c1c' : '#96a81c', 0.4, r);
    for (let k = 0; k < 8; k++) dab(g, 8 + r() * 14, -14 + r() * 10, 20, 6, -0.7, '#fffbd0', 0.45, r);
    g.strokeStyle = '#fffdf0';
    g.lineWidth = 4.4;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(s * R * 1.32, 0, R * 0.98, s > 0 ? Math.PI - 1 : -1, s > 0 ? Math.PI + 1 : 1);
      g.stroke();
    }
  }
  g.restore();
  // Die unbekannte Station trägt nur das Fragezeichen, ohne Schloss und Nummer daneben.
  if (state === 'locked' && final) word(g, '?', x, y + 15, 44, COLORS.yellow, { width: 7 });
  else if (state === 'locked') word(g, String(i + 1), x + 36, y + 42, 38, COLORS.cream);
  else {
    const n = placeName([x, y], title, mapSide, mapNudge);
    n.lines.forEach((l, k) => word(g, l, n.x, n.y - (n.lines.length - 1 - k) * LINE, NAME, COLORS.yellow, { align: n.align, tilt: -0.03 })); // prettier-ignore
  }
}

export const states = (route, progress) =>
  route.map((_, i) => {
    if (!progress.isOpen(i) && !progress.canPlay(i)) return 'locked';
    return progress.tasks(i).every((t) => t.done) ? 'done' : 'open';
  });

let base = null;
/** Malt das ganze Wandbild passend zum Spielstand auf `target`. */
export function paintMural(target, { route, progress, selected }) {
  const { full, faded } = paint(),
    g = target.getContext('2d'),
    pts = route.map((s) => s.at),
    state = states(route, progress),
    W = target.width,
    H = target.height;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.clearRect(0, 0, W, H);
  g.drawImage(faded, 0, 0);
  // Bis auf die Ortsmarken ändert sich das Bild nur mit dem Spielstand
  const key = route.map((s, i) => state[i] + progress.isDone(i)).join();
  if (base?.key === key) {
    g.drawImage(base.c, 0, 0);
    g.setTransform(S, 0, 0, S, 0, 0);
    return marks();
  }
  // aufgedeckte Gebiete: mit dem breiten Pinsel frisch gestrichen
  const [mc, m] = canvas(W / 2, H / 2);
  m.scale(S / 2, S / 2);
  pts.forEach(([x, y], i) => {
    if (state[i] === 'locked') return;
    const r = rng(i + 31);
    m.fillStyle = '#000';
    m.beginPath();
    m.arc(x, y, 165, 0, 7);
    m.fill();
    for (let k = 0; k < 150; k++) {
      const a = r() * 6.283,
        d = 90 + r() * 140;
      dab(m, x + Math.cos(a) * d, y + Math.sin(a) * d, 70 + r() * 60, 24, -0.45 + (r() - 0.5) * 0.4, '#000', 1, r);
    }
  });
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.globalCompositeOperation = 'source-in';
  m.drawImage(full, 0, 0, mc.width, mc.height);
  g.drawImage(mc, 0, 0, W, H);
  g.setTransform(S, 0, 0, S, 0, 0);
  // Route
  g.lineCap = g.lineJoin = 'round';
  const tour = pts.filter((_, i) => !route[i].final);
  tour.forEach((_, i) => {
    const p = leg(tour, i),
      done = progress.isDone(i),
      line = (w, c) => {
        g.lineWidth = w;
        g.strokeStyle = c;
        g.beginPath();
        p.forEach((q) => g.lineTo(...q));
        g.stroke();
      };
    if (!done) g.setLineDash([15, 17]);
    line(done ? 14 : 12, INK);
    line(done ? 8 : 6, done ? COLORS.orange : COLORS.cream);
    g.setLineDash([]);
  });
  weather(g, 0.12);
  const [bc, bg] = canvas(W, H);
  bg.drawImage(target, 0, 0);
  base = { key, c: bc };
  marks();

  function marks() {
    pts.forEach((p, i) => i !== selected && stop(g, p, i, state[i], progress.tasks(i), route[i], false));
    stop(g, pts[selected], selected, state[selected], progress.tasks(selected), route[selected], true);
    word(g, 'Tennis', 40, 118, 118, COLORS.cream, { align: 'left', tilt: -0.05 });
    word(g, 'Rundreise', 50, 204, 80, COLORS.orange, { align: 'left', tilt: -0.05 });
  }
}

export const muralSize = [Math.round(MAP.width * S), Math.round(MAP.height * S)];
