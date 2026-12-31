import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';
import { clamp, lerp } from '../../core/noise.js';
import { angleOf, beardMask, hairline, heightOf } from './shape.js';

/** Malt die Haut eines Kopfes: Hauttöne, Brauen, Lippen, Bart und Haaransatz. Alle Stellen in Metern, siehe `shape.uv`. */

const bytes = (c, k = 1) => {
  const q = new THREE.Color(c).convertLinearToSRGB();
  return [q.r, q.g, q.b].map((v) => Math.round(clamp(v * k) * 255));
};
const rgba = (a, o) => `rgba(${a[0] | 0},${a[1] | 0},${a[2] | 0},${o})`;
const blend = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

/** Wie grau ein Haar ist: 0 = kräftige Farbe, 1 = grau. Danach richten sich die Falten. */
export const greyness = (hair) => {
  const h = new THREE.Color(hair).getHSL({});
  return clamp((0.22 - h.s) / 0.14) * clamp((h.l - 0.12) / 0.2);
};

/**
 * `size`: Kantenlänge des Bildes, unter 400 vereinfacht und mit gemalten Augen. `shape`: siehe `createShape`,
 * `style`: Frisur aus hair.js, nach ihr richtet sich, wo Haar auf die Kopfhaut gemalt wird.
 */
export function skinTexture({ skin, hair, beard, eyes = '#5a4630', shape, size, style = {}, seed = 1 }) {
  const { T, mouth: M } = shape,
    rough = size < 400,
    age = greyness(hair),
    fair = new THREE.Color(skin).convertLinearToSRGB().getHSL({}).l;
  return canvasTexture(
    size,
    size,
    (c, r) => {
      const at = (x, y) => shape.uv(x, y).map((v) => v * size),
        base = bytes(skin),
        dark = bytes(skin, 0.6),
        shade = blend(dark, [70, 28, 20], 0.3),
        red = [base[0] * 1.0, base[1] * 0.68, base[2] * 0.62],
        warm = [Math.min(255, base[0] * 1.03), base[1] * 0.99, base[2] * 0.86],
        cool = [base[0] * 0.86, base[1] * 0.9, base[2] * 0.96],
        strand = bytes(hair, 0.72),
        browCol = age > 0.5 ? bytes(hair, 0.62) : blend(bytes(hair, 0.7), [38, 24, 16], 0.35);
      c.fillStyle = rgba(base, 1);
      c.fillRect(0, 0, size, size);
      c.lineCap = c.lineJoin = 'round';
      const soft = (x, y, rx, ry, col, o, turn = 0) => {
        const [X, Y] = at(x, y),
          sx = (at(x + 0.003, y)[0] - at(x - 0.003, y)[0]) / 0.006,
          sy = (at(x, y - 0.003)[1] - at(x, y + 0.003)[1]) / 0.006;
        c.save();
        c.translate(X, Y);
        c.scale(sx, sy);
        c.rotate(turn);
        c.scale(rx, ry);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        for (const [s, k] of [
          [0, 1],
          [0.3, 0.8],
          [0.6, 0.34],
          [0.85, 0.06],
          [1, 0],
        ])
          g.addColorStop(s, rgba(col, o * k));
        c.fillStyle = g;
        c.fillRect(-1, -1, 2, 2);
        c.restore();
      };
      const px = (at(0.003, -0.03)[0] - at(-0.003, -0.03)[0]) / 6, // Bildpunkte je Millimeter
        trace = (list) => {
          c.beginPath();
          for (const q of list) c.lineTo(...at(...q));
        },
        line = (list, mm, col, o) => {
          trace(list);
          c.strokeStyle = rgba(col, o);
          c.lineWidth = Math.max(0.6, mm * px);
          c.stroke();
        },
        steps = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

      // Grundtöne: Stirn gelblich, Mitte rötlich, Kiefer kühler
      soft(0, 0.055, 0.07, 0.04, warm, 0.5);
      soft(0, -0.09, 0.07, 0.03, cool, T.f ? 0.14 : 0.3);
      for (const s of [-1, 1]) {
        soft(s * 0.047, -0.03, 0.026, 0.02, red, T.f ? 0.3 : 0.24);
        soft(s * 0.03, -0.0145, 0.016, 0.0055, blend(dark, [90, 60, 90], 0.35), 0.2 + 0.2 * age);
        soft(s * 0.031, 0.0125, 0.02, 0.0085, shade, T.f ? 0.14 : 0.24);
        soft(s * 0.0165, 0.0035, 0.007, 0.01, shade, T.f ? 0.22 : 0.36);
        soft(s * 0.06, -0.075, 0.03, 0.02, dark, 0.16);
      }
      soft(0, -0.03, 0.017, 0.013, red, 0.34);
      soft(0, -0.1, 0.018, 0.01, red, 0.14);
      // Haut ist nie ganz gleichmäßig
      if (!rough) {
        for (let i = 0; i < 900; i++) {
          const X = r() * size,
            Y = r() * size,
            R = (1.5 + r() * 7) * px;
          const g = c.createRadialGradient(X, Y, 0, X, Y, R);
          const col = r() < 0.4 ? red : r() < 0.5 ? dark : warm;
          g.addColorStop(0, rgba(col, 0.055));
          g.addColorStop(1, rgba(col, 0));
          c.fillStyle = g;
          c.fillRect(X - R, Y - R, 2 * R, 2 * R);
        }
        for (let i = 0; i < 7000; i++) {
          c.fillStyle = r() < 0.6 ? rgba(dark, 0.05 + 0.07 * r()) : `rgba(255,240,225,${0.05 * r()})`;
          c.fillRect(r() * size, r() * size, 1 + r(), 1 + r());
        }
        // Sommersprossen bei heller Haut und rötlichem Haar, sonst nur ein paar Flecken
        const tone = new THREE.Color(hair).getHSL({}),
          spots = fair > 0.7 && tone.h < 0.09 && tone.s > 0.5 ? 210 : 6;
        for (let i = 0; i < spots; i++) {
          const [X, Y] = at((r() + r() - 1) * 0.062, -0.018 + (r() + r() - 1) * 0.035);
          c.fillStyle = rgba([base[0] * 0.72, base[1] * 0.52, base[2] * 0.4], 0.1 + 0.26 * r());
          c.beginPath();
          c.arc(X, Y, (0.25 + r() * 0.5) * px, 0, 7);
          c.fill();
        }
      }

      // Nase: Schatten an den Flügeln, Nasenlöcher
      const base1 = -0.0475 * lerp(1, T.noseLong, 0.6);
      soft(0, base1 - 0.001, 0.016 * T.noseWide, 0.0038, shade, 0.12);
      for (const s of [-1, 1]) {
        soft(s * 0.0185 * T.noseWide, base1 + 0.0055, 0.0035, 0.0085, shade, 0.26);
        soft(s * 0.0068 * T.noseWide, base1 + 0.0008, 0.0042, 0.0023, [44, 20, 15], 0.8, s * 0.35);
        soft(s * 0.0068 * T.noseWide, base1 + 0.0008, 0.003, 0.0016, [30, 12, 9], 0.85, s * 0.35);
        // Falte zum Mundwinkel, im Alter tiefer
        line(
          steps(14, (t) => [s * lerp(0.0195, 0.0345, t ** 0.85), lerp(-0.041, -0.068, t)]),
          2.2,
          shade,
          0.03 + 0.17 * age + 0.16 * T.smile,
        );
        if (age > 0.3 || T.smile)
          for (const k of [-1, 0, 1])
            line(
              steps(6, (t) => [s * (0.051 + 0.011 * t), 0.0015 + k * 0.004 + k * 0.0045 * t]),
              0.7,
              shade,
              0.12 + 0.25 * age,
            );
      }
      if (age > 0.3)
        for (const y of [0.041, 0.05, 0.058])
          line(
            steps(16, (t) => [
              (t - 0.5) * (0.1 - y * 0.7),
              y - 0.0016 * Math.cos(t * 6.28) + 0.0006 * Math.sin(t * 17 + y * 900),
            ]),
            1.3,
            shade,
            0.13 * age,
          );

      // Haaransatz und Bart: weich gemalte Fläche, darüber einzelne Haare am Rand
      /** Malt eine Fläche und liefert `(u, v) => Dichte` zum Nachschlagen. */
      const region = (mask, col, strength) => {
        const N = rough ? 48 : size > 800 ? 144 : 96,
          grid = new Float32Array(N * N),
          img = document.createElement('canvas');
        img.width = img.height = N;
        const g = img.getContext('2d'),
          d = g.createImageData(N, N);
        for (let j = 0; j < N; j++)
          for (let i = 0; i < N; i++) {
            const k = (grid[j * N + i] = mask(angleOf((i + 0.5) / N), heightOf((j + 0.5) / N)));
            d.data.set([...col.map(Math.round), 255 * strength * k], (j * N + i) * 4);
          }
        g.putImageData(d, 0, 0);
        c.drawImage(img, 0, 0, size, size);
        return (u, v) => grid[Math.floor(v * N) * N + Math.floor(u * N)];
      };
      /** Kurze Haare auf einer Fläche: `mask` entscheidet, wo sie wachsen, `lean` in welche Richtung sie zeigen. */
      const stubble = (all, mask, len, lean, col, o) => {
        const count = size > 800 ? all : all * 0.45;
        c.lineWidth = Math.max(0.5, 0.16 * px);
        for (let i = 0; i < count; i++) {
          const u = r(),
            v = r(),
            k = mask(u, v);
          if (k < r()) continue;
          const [dx, dy] = lean(u, v),
            q = len * px * (0.6 + 0.8 * r());
          c.strokeStyle = rgba(blend(col, r() < 0.5 ? [15, 8, 5] : [255, 240, 220], 0.16 * r()), o);
          c.beginPath();
          c.moveTo(u * size, v * size);
          c.lineTo(u * size + (dx + (r() - 0.5) * 0.6) * q, v * size + (dy + (r() - 0.5) * 0.4) * q);
          c.stroke();
        }
      };
      {
        const q = new THREE.Vector3(),
          mask = (a, n) => {
            const s = Math.sqrt(Math.max(0, 1 - n * n));
            q.set(Math.sin(a) * s, n, -Math.cos(a) * s);
            return clamp((n - hairline(a, { ...style.edge, f: T.f }) + 0.035) / 0.1) * (style.root?.(q) ?? 1);
          };
        const at = region(mask, strand, 0.94);
        if (!rough)
          stubble(
            9000,
            (u, v) => (at(u, v) > 0 ? 0.35 + at(u, v) : 0),
            3.2,
            () => [0.1, 0.9],
            strand,
            0.5,
          );
      }
      const full = (a, n) => beardMask(a, n, M),
        down = (u) => [(u - 0.5) * 0.7, 1];
      if (beard) {
        const at = region(full, strand, 0.9);
        if (!rough) stubble(16000, (u, v) => Math.min(1, at(u, v) * 2.2), 2.6, down, strand, 0.6);
      } else if (!T.f) {
        const at = region(full, blend(cool, strand, 0.45), 0.2);
        if (!rough) stubble(9000, at, 0.7, down, strand, 0.34);
      }

      // Lippen: natürlicher Farbton der Haut, außen weich
      const lip = blend(red, T.f ? [150, 50, 58] : [128, 74, 68], T.f ? 0.36 : 0.32),
        edgeOf = (k, dir) =>
          steps(26, (t) => {
            const q = t * 2 - 1,
              y = M.line(q);
            return [q * M.half * (0.985 + 0.02 * k), dir > 0 ? y + M.gap(q) * 0.25 + M.up(q) * k : y - M.gap(q) * 0.75 - M.low(q) * k]; // prettier-ignore
          });
      for (const [k, o] of [
        [1.1, 0.2],
        [1, 0.3],
        [0.88, 0.34],
      ]) {
        trace([...edgeOf(k, 1), ...edgeOf(k, -1).reverse()]);
        c.fillStyle = rgba(lip, o);
        c.fill();
      }
      if (!rough) {
        // Oberlippe liegt im Schatten, Unterlippe glänzt, feine Fältchen
        trace([...edgeOf(0.9, 1), ...edgeOf(0, 1).reverse()]);
        c.fillStyle = rgba(shade, 0.2);
        c.fill();
        soft(0, M.line(0) - M.gap(0) - M.low(0) * 0.5, 0.013, 0.0022, [255, 225, 215], 0.2);
        for (let i = 0; i < 70; i++) {
          const q = (r() * 2 - 1) * 0.86,
            y0 = M.line(q) - M.gap(q) * 0.75;
          line([[q * M.half, y0 - M.low(q) * 0.1], [q * M.half * 1.03, y0 - M.low(q) * (0.5 + r() * 0.4)]], 0.22, shade, 0.2); // prettier-ignore
        }
      }
      if (T.smile) {
        const open = [...edgeOf(0, 1), ...edgeOf(0, -1).reverse()];
        trace(open);
        c.fillStyle = '#3a1512';
        c.fill();
        c.save();
        c.clip();
        // obere Zahnreihe folgt der Oberlippe
        const rowT = (q) => M.line(q) + M.gap(q) * 0.25;
        trace([
          ...steps(20, (t) => [(t * 2 - 1) * M.half * 0.86, rowT((t * 2 - 1) * 0.86) + 0.001]),
          ...steps(20, (t) => [(1 - t * 2) * M.half * 0.86, rowT((1 - t * 2) * 0.86) - 0.0062]),
        ]);
        c.fillStyle = '#e6ddd0';
        c.fill();
        for (let i = -5; i <= 5; i++) {
          const x = Math.sign(i) * (Math.abs(i) * 0.0068 - 0.0002 * i * i);
          line([[x, rowT(x / M.half) + 0.001], [x, rowT(x / M.half) - 0.006]], 0.25, [120, 96, 84], 0.5); // prettier-ignore
        }
        for (const s of [-1, 1]) soft(s * M.half * 0.86, rowT(0.86) - 0.002, 0.007, 0.006, [40, 18, 14], 0.8);
        c.restore();
      }
      line(edgeOf(0, 1), T.smile ? 0.5 : 0.75, [70, 26, 22], 0.72);
      if (T.smile) line(edgeOf(0, -1), 0.4, [90, 40, 34], 0.5);
      for (const s of [-1, 1]) soft(s * M.half, M.line(1), 0.0035, 0.003, [80, 34, 28], 0.45);
      soft(0, -0.0855, 0.017, 0.0045, shade, 0.3);

      for (const s of [-1, 1]) {
        // Lidfalte
        line(
          steps(16, (t) => [s * lerp(0.0205, 0.0475, t), 0.0045 + 0.0062 * Math.sin(Math.PI * t ** 0.9) - 0.002 * t]),
          0.8,
          shade,
          0.5,
        );
        if (rough) paintEye(c, at, px, s, { eyes, T });
        // Augenbraue: Haare, die nach außen immer flacher liegen
        const inner = 0.0135,
          outer = 0.0525,
          thick = T.f ? 0.0052 : 0.0078,
          arch = (t) => 0.0195 + T.browY + 0.0062 * Math.sin(Math.min(1, t * 1.25) * 1.5708 * 1.1) - 0.0075 * t ** 3,
          body = (t) => thick * Math.min(1, t * 5 + 0.55) * (1 - t ** 2.2) ** 0.8;
        trace([
          ...steps(16, (t) => [s * lerp(inner, outer, t), arch(t) + body(t) * 0.5]),
          ...steps(16, (t) => [s * lerp(outer, inner, t), arch(1 - t) - body(1 - t) * 0.5]),
        ]);
        c.fillStyle = rgba(browCol, rough ? 0.75 : 0.36);
        c.fill();
        for (let i = 0; !rough && i < 260; i++) {
          const t = r() ** 0.85,
            x = lerp(inner, outer, t),
            y = arch(t) + (r() - 0.5) * body(t),
            rise = lerp(1.25, 0.1, Math.min(1, t * 1.7)) - (y > arch(t) ? 0.35 : -0.1),
            q = 0.0042 * (0.7 + 0.6 * r());
          line([[s * x, y], [s * (x + q * Math.cos(rise)), y + q * Math.sin(rise)]], 0.24, browCol, 0.62); // prettier-ignore
        }
      }
    },
    seed,
  );
}

/** Aufgemaltes Auge für Leute im Hintergrund, die keine echten Augäpfel haben. */
function paintEye(c, at, px, s, { eyes, T }) {
  const rim = (dir) =>
    Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      return at(
        s * lerp(0.0205, 0.0475, t),
        0.0005 + 0.0012 * (t - 0.5) * T.tilt + dir * 0.0052 * T.open * Math.sin(Math.PI * t) ** 0.8,
      );
    });
  c.save();
  c.beginPath();
  for (const q of [...rim(1), ...rim(-1).reverse()]) c.lineTo(...q);
  c.fillStyle = '#b9ada2';
  c.fill();
  c.clip();
  const [X, Y] = at(s * 0.0335, 0.001);
  c.fillStyle = eyes;
  c.beginPath();
  c.arc(X, Y, 5.9 * px, 0, 7);
  c.fill();
  c.fillStyle = '#0c0807';
  c.beginPath();
  c.arc(X, Y, 3 * px, 0, 7);
  c.fill();
  c.restore();
  c.beginPath();
  for (const q of rim(1)) c.lineTo(...q);
  c.strokeStyle = 'rgba(36,20,14,.9)';
  c.lineWidth = Math.max(0.8, (T.f ? 1.5 : 1) * px);
  c.stroke();
}
