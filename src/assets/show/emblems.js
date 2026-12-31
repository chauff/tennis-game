import { LETTERING } from '../../map/paint.js';

/**
 * Bilder für den Lichterschwarm, gemalt auf 100 × 100 Einheiten. Jeder farbige Bildpunkt kann ein Licht werden, die Farbe bleibt.
 * Ein neuer Ort bekommt hier ein Bild unter seiner `id`. Kräftige Farben und klare Umrisse wirken am besten.
 */
const RED = '#ff3b2f',
  ORANGE = '#ff8a1f',
  GOLD = '#ffc233',
  YELLOW = '#fff04a',
  GREEN = '#3dff7a',
  TEAL = '#25e6d0',
  BLUE = '#3f8dff',
  VIOLET = '#b45cff',
  PINK = '#ff5fae',
  WHITE = '#ffffff';

/** Pinsel: `line(Farbe, Breite, Pfad)` und `fill(Farbe, Pfad)` mit Pfaden wie in SVG. */
const brush = (g) => ({
  g,
  line(color, width, path) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = g.lineJoin = 'round';
    g.stroke(new Path2D(path));
  },
  fill(color, path) {
    g.fillStyle = color;
    g.fill(new Path2D(path));
  },
  /** Malt dasselbe noch einmal gespiegelt. */
  both(draw) {
    draw();
    g.save();
    g.translate(100, 0);
    g.scale(-1, 1);
    draw();
    g.restore();
  },
});
const ray = (cx, cy, a, r0, r1) => {
  const [c, s] = [Math.sin(a), -Math.cos(a)];
  return `M${cx + c * r0} ${cy + s * r0}L${cx + c * r1} ${cy + s * r1}`;
};
const star = (cx, cy, R, r, n = 5) =>
  `M${Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / n) * Math.PI,
      q = i % 2 ? r : R;
    return `${cx + Math.sin(a) * q} ${cy - Math.cos(a) * q}`;
  }).join('L')}Z`;

export const EMBLEMS = {
  /** Distel */
  'loch-ness'({ line, both, fill }) {
    for (let i = -4; i <= 4; i++) line(i % 2 ? VIOLET : PINK, 3.2, ray(50, 56, i * 0.21, 20, 50 - Math.abs(i) * 1.6));
    fill(GREEN, 'M35 48Q30 70 50 74Q70 70 65 48Q50 40 35 48Z');
    line(GREEN, 3.6, 'M50 74V98');
    both(() => line(TEAL, 3.4, 'M50 92Q40 78 27 80L33 72L18 71L25 63L10 60'));
  },
  /** Katze */
  edinburgh({ line, fill, both }) {
    fill(ORANGE, 'M50 44Q74 52 72 92H28Q26 52 50 44Z');
    fill(ORANGE, 'M32 8L42 18H58L68 8L69 32Q66 48 50 48Q34 48 31 32Z');
    line(GOLD, 5, 'M70 90Q92 90 88 70Q84 56 92 48');
    both(() => {
      fill(GREEN, 'M38 28a5 5 0 1 0 .1 0Z');
      line(WHITE, 2, 'M40 41L24 38');
      line(YELLOW, 2.4, 'M42 90V74');
    });
  },
  /** Rentier mit roter Nase */
  lapland({ line, fill, both }) {
    both(() => {
      line(GOLD, 4, 'M44 46Q34 40 28 26Q26 14 30 4');
      line(GOLD, 3.4, 'M29 28Q18 26 12 12');
      line(GOLD, 3.4, 'M27 18Q36 16 40 6');
      line(GOLD, 3.4, 'M34 38Q22 40 16 32');
      line(ORANGE, 5, 'M40 54Q30 48 22 54');
      fill(WHITE, 'M43 60a3 3 0 1 0 .1 0Z');
    });
    line(ORANGE, 5, 'M40 50Q50 44 60 50Q64 62 58 78Q56 92 50 92Q44 92 42 78Q36 62 40 50Z');
    fill(RED, 'M50 76a8 8 0 1 0 .1 0Z');
  },
  /** Drachen im Wind */
  skagen({ line, fill }) {
    fill(RED, 'M56 6L56 40L28 34Z');
    fill(YELLOW, 'M60 6L88 34L60 40Z');
    fill(TEAL, 'M56 44L56 72L28 38Z');
    fill(BLUE, 'M60 44L88 38L60 72Z');
    line(WHITE, 2.4, 'M58 74Q66 84 52 86Q36 87 40 96');
    for (const [x, y] of [[59, 82], [44, 87]]) fill(PINK, `M${x} ${y}l-7 -5v10zl7 -5v10z`); // prettier-ignore
  },
  /** Segelboot */
  gardasee({ line, fill }) {
    fill(WHITE, 'M52 6Q82 38 84 66H52Z');
    fill(ORANGE, 'M46 16V66H18Q34 46 46 16Z');
    fill(RED, 'M12 72H90Q84 88 72 88H28Q18 88 12 72Z');
    line(TEAL, 3, 'M4 95q8 -6 16 0t16 0t16 0t16 0t16 0t12 -2');
  },
  /** Kolosseum */
  rom({ line }) {
    line(GOLD, 3.4, 'M8 88V38Q26 30 44 30M44 30L48 18Q74 16 92 26V88Q50 98 8 88');
    line(ORANGE, 2.6, 'M9 62Q50 70 91 62M44 40Q70 38 91 44M9 40Q30 36 44 40');
    for (let i = 0; i < 6; i++) {
      const x = 15 + i * 13.4;
      line(YELLOW, 2.8, `M${x} 86V74Q${x + 3.6} 68 ${x + 7.2} 74V86`);
      line(YELLOW, 2.8, `M${x} 60V51Q${x + 3.6} 45 ${x + 7.2} 51V60`);
    }
    for (let i = 0; i < 3; i++) line(YELLOW, 2.8, `M${54 + i * 13} 36V27M${59 + i * 13} 36V27`);
  },
  /** Leier */
  athen({ line, fill, both }) {
    both(() => {
      line(GOLD, 5, 'M38 78Q12 62 24 36Q30 22 20 10');
      fill(GOLD, 'M20 4a6 6 0 1 0 .1 0Z');
    });
    fill(ORANGE, 'M34 74Q50 66 66 74Q66 92 50 94Q34 92 34 74Z');
    line(GOLD, 4.6, 'M24 26H76');
    for (const x of [38, 46, 54, 62]) line(WHITE, 2, `M${x} 28V70`);
  },
  /** Heißluftballon */
  meteora({ line, fill, both }) {
    fill(RED, 'M50 4C22 4 10 26 15 44C19 58 34 68 40 76H60C66 68 81 58 85 44C90 26 78 4 50 4Z');
    fill(GOLD, 'M50 4C36 4 30 26 32 44C34 60 42 68 45 76H55C58 68 66 60 68 44C70 26 64 4 50 4Z');
    both(() => line(ORANGE, 2.6, 'M41 77L44 85'));
    fill(ORANGE, 'M41 85H59L57 97H43Z');
  },
  /** Dampflok von vorn */
  'orient-express'({ line, fill, both }) {
    both(() => line(WHITE, 4, 'M42 12Q30 2 20 10Q12 4 6 12'));
    fill(BLUE, 'M42 14H58L55 28H45Z');
    line(BLUE, 5, 'M50 28A24 24 0 1 1 49.9 28Z');
    line(GOLD, 3.4, 'M50 38A14 14 0 1 1 49.9 38Z');
    fill(YELLOW, star(50, 52, 9, 4));
    fill(RED, 'M12 80H88V89H12Z');
    both(() => {
      fill(YELLOW, 'M24 66A5 5 0 1 1 23.9 66Z');
      line(GOLD, 4, 'M28 90L20 99');
    });
  },
  /** Birke am See mit Mitternachtssonne */
  saimaa({ line, fill, both }) {
    fill(GOLD, 'M64 30A15 15 0 1 1 63.9 30Z');
    line(WHITE, 6, 'M30 96Q28 60 34 20');
    both(() => line(BLUE, 4.4, 'M50 72Q58 66 66 72T82 72'));
    both(() => line(BLUE, 4.4, 'M50 85Q62 79 72 85T92 85'));
    line(GREEN, 5, 'M33 26Q18 32 16 48');
    line(GREEN, 5, 'M32 34Q46 38 48 54');
    line(GREEN, 5, 'M32 46Q20 52 18 66');
    line(GREEN, 5, 'M34 20Q40 12 48 16');
  },
  /** Eiffelturm */
  paris({ line, fill, both }) {
    both(() => line(GOLD, 4.4, 'M50 6Q47 48 16 97'));
    both(() => line(ORANGE, 3, 'M34 97Q36 78 50 77'));
    line(GOLD, 4, 'M29 72H71');
    line(GOLD, 3.6, 'M39 48H61');
    both(() => line(YELLOW, 2.4, 'M47 26L56 47M41 50L62 71'));
    fill(WHITE, star(50, 7, 7, 3));
  },
  /** Doppelbogenbrücke mit Mond */
  verzasca({ line, fill }) {
    fill(WHITE, 'M66 6A17 17 0 1 0 82 34A14 14 0 0 1 66 6Z');
    line(GOLD, 4, 'M4 58Q26 42 50 50Q74 42 96 58');
    line(ORANGE, 3.6, 'M12 78Q12 60 28 58Q44 60 44 78M56 78Q56 60 72 58Q88 60 88 78');
    line(GOLD, 3.6, 'M50 58V80');
    line(TEAL, 3, 'M4 88q8 -6 16 0t16 0t16 0t16 0t16 0t12 -2');
    line(BLUE, 3, 'M12 96q8 -6 16 0t16 0t16 0t16 0t10 -2');
  },
  /** Edelweiß */
  alm({ line, fill }) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2,
        far = i % 2 ? 38 : 47,
        [s, c] = [Math.sin(a), -Math.cos(a)],
        at = (r, w) => `${50 + s * r + c * w} ${46 + c * r - s * w}`;
      fill(WHITE, `M${at(12, 0)}Q${at(26, 14)} ${at(far, 0)}Q${at(26, -14)} ${at(12, 0)}Z`);
    }
    fill(YELLOW, 'M50 35a11 11 0 1 0 .1 0Z');
    line(GREEN, 3.6, 'M50 84V99');
  },
  /** Brückentor mit Herz */
  heidelberg({ line, fill, both }) {
    both(() => {
      line(ORANGE, 3.4, 'M12 94V42H36V94');
      fill(TEAL, 'M10 40Q12 30 20 28V22L24 12L28 22V28Q36 30 38 40Z');
      fill(YELLOW, 'M20 52H28V62H20Z');
    });
    line(ORANGE, 3.4, 'M36 58H64M38 94Q38 74 50 72Q62 74 62 94');
    fill(RED, 'M50 44C36 34 36 20 44 20Q49 20 50 26Q51 20 56 20C64 20 64 34 50 44Z');
  },
  /** Anker */
  hamburg({ line, both }) {
    line(WHITE, 4.6, 'M50 8a8 8 0 1 0 .1 0Z');
    line(WHITE, 6, 'M50 26V90');
    line(GOLD, 5, 'M32 36H68');
    both(() => line(TEAL, 6, 'M50 91Q20 88 14 60M14 60L6 70M14 60L25 67'));
    line(RED, 3, 'M58 20Q74 28 62 44Q48 56 60 68Q70 76 82 72');
  },
  /** Fächer */
  sevilla({ line, both }) {
    for (let i = -5; i <= 5; i++) {
      line(i % 2 ? GOLD : RED, 3, ray(50, 88, i * 0.25, 10, 60));
      line(i % 2 ? RED : GOLD, 4.4, ray(50, 88, i * 0.25, 62, 74));
    }
    both(() => line(PINK, 3, 'M50 12Q18 12 1 46'));
    line(GOLD, 6, 'M50 90V96');
  },
  /** Muschel mit Perle */
  unterwasser({ line, fill, both }) {
    for (let i = -4; i <= 4; i++) line(i % 2 ? PINK : VIOLET, 4, ray(50, 84, i * 0.27, 20, 68 - Math.abs(i) * 2));
    both(() => line(PINK, 3.4, 'M50 12Q12 16 6 60Q18 84 40 86'));
    fill(WHITE, 'M50 66a11 11 0 1 0 .1 0Z');
    line(TEAL, 3.4, 'M24 96Q50 88 76 96');
  },
  /** Krone, nach einem Minispiel */
  crown({ line, fill }) {
    line(GOLD, 6, 'M14 74L8 28L30 50L50 14L70 50L92 28L86 74Z');
    line(ORANGE, 6, 'M16 86H84');
    for (const [x, y, c] of [[8, 22, RED], [50, 8, TEAL], [92, 22, RED]]) fill(c, `M${x} ${y - 6}a6 6 0 1 0 .1 0Z`); // prettier-ignore
    fill(PINK, star(50, 60, 11, 5));
  },
  /** Von oben, Kopf nach oben: So fliegt der Feuervogel. */
  phoenix({ line, fill, both }) {
    fill(YELLOW, 'M50 4Q56 12 55 22Q60 40 55 62L50 70L45 62Q40 40 45 22Q44 12 50 4Z');
    both(() => {
      line(YELLOW, 4, 'M46 26Q28 14 12 24L1 36');
      for (let i = 0; i < 7; i++) line(i % 2 ? RED : ORANGE, 3.2, `M${44 - i * 6.4} ${27 - Math.sin(i * 0.5) * 6}L${40 - i * 6.6} ${54 - i * 3}`); // prettier-ignore
      line(RED, 3, 'M49 66Q46 82 34 98');
    });
    line(ORANGE, 3, 'M50 68V99');
  },
  /** Von oben: ein Mantarochen für den Meeresgrund. */
  manta({ line, both }) {
    both(() => {
      line(TEAL, 4, 'M50 18Q42 14 40 6M50 20Q30 22 1 48Q28 50 44 72L50 78');
      line(BLUE, 3, 'M48 30Q32 34 18 45M48 40Q38 44 30 49M48 52Q44 56 42 62');
    });
    line(WHITE, 3, 'M50 22V70');
    line(VIOLET, 3, 'M50 78Q46 88 52 99');
  },
};

/** Schriftbild wie „3 : 1“, darunter ein Bogen aus Sternen. */
export const lettering = (text) => (b) => {
  const { g, fill } = b;
  g.font = `60px ${LETTERING}`;
  const k = Math.min(1, 96 / g.measureText(text).width);
  g.font = `${60 * k}px ${LETTERING}`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const paint = g.createLinearGradient(0, 14, 0, 66);
  paint.addColorStop(0, YELLOW);
  paint.addColorStop(1, ORANGE);
  g.fillStyle = paint;
  g.fillText(text, 50, 38 + 22 * k);
  for (let i = -2; i <= 2; i++) fill(i % 2 ? WHITE : TEAL, star(50 + i * 19, 86 - i * i * 2.4, 8 - Math.abs(i), 3.4));
};

/**
 * Verteilt `count` Lichter gleichmäßig auf ein Bild aus `EMBLEMS` oder eine Malfunktion.
 * Liefert `{ at, color }`, je drei Zahlen pro Licht: Stelle von -0.5 bis 0.5 (y nach oben) und lineare Farbe.
 */
export function lights(draw, count, S = 200) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.scale(S / 100, S / 100);
  (typeof draw === 'string' ? EMBLEMS[draw] : draw)(brush(g));
  const { data } = g.getImageData(0, 0, S, S),
    spots = [];
  for (let i = 0; i < S * S; i++) if (data[i * 4 + 3] > 130) spots.push(i);
  for (let i = spots.length; i--;) {
    const j = Math.floor(Math.random() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  // Der größte Abstand, bei dem noch genug Lichter Platz finden, ergibt ein ruhiges Bild
  let low = 0,
    high = 14,
    best = spots.slice(0, count);
  for (let step = 0; step < 7; step++) {
    const r = (low + high) / 2,
      cell = Math.max(1, r / Math.SQRT2),
      n = Math.ceil(S / cell),
      grid = new Int32Array(n * n).fill(-1),
      taken = [];
    for (const i of spots) {
      const x = i % S,
        y = (i / S) | 0,
        cx = (x / cell) | 0,
        cy = (y / cell) | 0;
      let free = true;
      for (let a = Math.max(0, cy - 2); free && a <= Math.min(n - 1, cy + 2); a++)
        for (let b = Math.max(0, cx - 2); b <= Math.min(n - 1, cx + 2); b++) {
          const o = grid[a * n + b];
          if (o >= 0 && ((o % S) - x) ** 2 + (((o / S) | 0) - y) ** 2 < r * r) {
            free = false;
            break;
          }
        }
      if (!free) continue;
      grid[cy * n + cx] = i;
      taken.push(i);
    }
    if (taken.length >= count) [low, best] = [r, taken];
    else high = r;
  }
  const at = new Float32Array(count * 3),
    color = new Float32Array(count * 3);
  for (let k = 0; k < count; k++) {
    const i = best[k % best.length];
    at.set([(i % S) / S - 0.5, 0.5 - ((i / S) | 0) / S, 0], k * 3);
    for (let c = 0; c < 3; c++) color[k * 3 + c] = (data[i * 4 + c] / 255) ** 2.2;
  }
  return { at, color };
}
