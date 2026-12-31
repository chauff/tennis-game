import * as THREE from 'three';
import { clamp, damp, rng } from '../core/noise.js';
import { canvas, brushed, dab, INK, COLORS } from '../map/paint.js';
import { inkLine, toon } from '../map/ink.js';

/** Größe einer Platte in Metern: Breite, Länge, Dicke. */
export const TILE = { w: 1.72, l: 2.35, t: 0.12 };
const W = 420,
  H = Math.round((W * TILE.l) / TILE.w),
  /** Aufgedeckte Platten lehnen sich so weit zur Kamera (Bogenmaß) und stehen dafür etwas höher. */
  LEAN = 0.26,
  RISE = (Math.sin(LEAN) * TILE.l) / 2;

/** Zeichnet eine Fläche mit kräftigem Tuscherand. */
const shape = (g, fill, path, width = 0.09) => {
  g.beginPath();
  path();
  g.lineJoin = g.lineCap = 'round';
  g.lineWidth = width;
  g.strokeStyle = INK;
  g.stroke();
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
};
const line = (g, color, width, path) => {
  for (const [c, w] of [
    [INK, width + 0.09],
    [color, width],
  ]) {
    g.beginPath();
    path();
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = w;
    g.strokeStyle = c;
    g.stroke();
  }
};
const dot = (g, x, y, r, color = INK) => {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};

/** Zeichen im Quadrat von -1 bis 1, y zeigt nach unten. Jedes hat eine eigene Grundfarbe, damit man es von weitem erkennt. */
export const MOTIFS = [
  {
    name: 'Leuchtturm',
    ground: ['#2a7fc4', '#4f9fdd', '#1c5f9c'],
    draw(g) {
      shape(g, '#fff0a8', () => {
        g.moveTo(0, -0.55);
        g.lineTo(-1, -0.95);
        g.lineTo(-1, -0.25);
        g.closePath();
        g.moveTo(0, -0.55);
        g.lineTo(1, -0.95);
        g.lineTo(1, -0.25);
        g.closePath();
      });
      for (let i = 0; i < 4; i++) {
        const y0 = -0.32 + i * 0.3,
          a = 0.24 + i * 0.05,
          b = a + 0.05;
        shape(g, i % 2 ? '#fff6e6' : '#d8312c', () => {
          g.moveTo(-a, y0);
          g.lineTo(a, y0);
          g.lineTo(b, y0 + 0.3);
          g.lineTo(-b, y0 + 0.3);
          g.closePath();
        });
      }
      shape(g, COLORS.yellow, () => g.rect(-0.19, -0.7, 0.38, 0.36));
      shape(g, '#d8312c', () => {
        g.moveTo(-0.3, -0.7);
        g.lineTo(0, -0.98);
        g.lineTo(0.3, -0.7);
        g.closePath();
      });
    },
  },
  {
    name: 'Segelboot',
    ground: ['#ffc233', '#ffdc74', '#e89e1e'],
    draw(g) {
      line(g, '#8a4d2c', 0.07, () => {
        g.moveTo(0, -0.92);
        g.lineTo(0, 0.4);
      });
      shape(g, '#fffaf0', () => {
        g.moveTo(0.1, -0.85);
        g.quadraticCurveTo(0.95, -0.2, 0.85, 0.24);
        g.lineTo(0.1, 0.24);
        g.closePath();
      });
      shape(g, '#d8312c', () => {
        g.moveTo(-0.1, -0.68);
        g.quadraticCurveTo(-0.72, -0.1, -0.7, 0.24);
        g.lineTo(-0.1, 0.24);
        g.closePath();
      });
      shape(g, '#1f6f8c', () => {
        g.moveTo(-0.95, 0.4);
        g.lineTo(0.95, 0.4);
        g.quadraticCurveTo(0.75, 0.88, 0.45, 0.88);
        g.lineTo(-0.5, 0.88);
        g.quadraticCurveTo(-0.8, 0.8, -0.95, 0.4);
      });
    },
  },
  {
    name: 'Seestern',
    ground: ['#1f9a94', '#4cc4b0', '#12706f'],
    draw(g) {
      shape(g, '#ff7a3a', () => {
        for (let i = 0; i <= 10; i++) {
          const a = i * 0.6283 - 1.5708,
            q = i % 2 ? 0.42 : 1,
            b = a - 0.314;
          if (!i) g.moveTo(Math.cos(a) * q, Math.sin(a) * q);
          else g.quadraticCurveTo(Math.cos(b) * 0.62, Math.sin(b) * 0.62, Math.cos(a) * q, Math.sin(a) * q);
        }
        g.closePath();
      });
      for (let i = 0; i < 5; i++) {
        const a = i * 1.2566 - 1.5708;
        for (const q of [0.28, 0.5, 0.7]) dot(g, Math.cos(a) * q, Math.sin(a) * q, 0.075 - q * 0.045, '#fff0d6');
      }
    },
  },
  {
    name: 'Robbe',
    ground: ['#f48aa4', '#ffb0c0', '#d9607e'],
    draw(g) {
      shape(g, '#7d8797', () => {
        g.moveTo(-0.72, -0.1);
        g.quadraticCurveTo(-0.2, 0.18, 0.42, 0.3);
        g.quadraticCurveTo(0.72, 0.28, 0.98, 0.02);
        g.quadraticCurveTo(0.98, 0.32, 0.8, 0.44);
        g.quadraticCurveTo(0.98, 0.54, 0.94, 0.76);
        g.quadraticCurveTo(0.62, 0.68, 0.42, 0.7);
        g.quadraticCurveTo(-0.4, 0.95, -0.72, 0.6);
        g.closePath();
      });
      shape(g, '#8f99a8', () => g.ellipse(-0.48, -0.34, 0.45, 0.46, 0, 0, 7));
      shape(g, '#667082', () => {
        g.moveTo(-0.32, 0.45);
        g.quadraticCurveTo(-0.05, 0.62, -0.12, 0.92);
        g.quadraticCurveTo(-0.45, 0.88, -0.55, 0.55);
        g.closePath();
      });
      for (const x of [-0.66, -0.3]) dot(g, x, -0.42, 0.075);
      shape(g, '#e8ebf0', () => g.ellipse(-0.48, -0.14, 0.24, 0.16, 0, 0, 7), 0.05);
      dot(g, -0.48, -0.22, 0.07);
    },
  },
  {
    name: 'Fahne',
    ground: ['#fff0d6', '#ffffff', '#e6cda6'],
    draw(g) {
      line(g, '#a8623a', 0.1, () => {
        g.moveTo(-0.72, -0.95);
        g.lineTo(-0.72, 0.95);
      });
      const wave = (y) => {
        g.moveTo(-0.62, y);
        g.bezierCurveTo(-0.1, y - 0.22, 0.3, y + 0.22, 0.95, y - 0.02);
      };
      shape(g, '#cf1f34', () => {
        wave(-0.8);
        g.lineTo(0.95, 0.3);
        g.bezierCurveTo(0.3, 0.54, -0.1, 0.1, -0.62, 0.32);
        g.closePath();
      });
      g.strokeStyle = '#ffffff';
      g.lineCap = 'butt';
      g.lineWidth = 0.2;
      g.beginPath();
      wave(-0.24);
      g.moveTo(-0.16, -0.84);
      g.lineTo(-0.16, 0.24);
      g.stroke();
    },
  },
];

const texture = (c) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
/** Fläche einer Platte: breiter Rand, bemaltes Feld, darauf `draw` im Quadrat von -1 bis 1. */
function side([base, light, shade], rim, draw, seed) {
  const [c, g] = canvas(W, H),
    e = 22;
  g.fillStyle = rim;
  g.fillRect(0, 0, W, H);
  g.fillStyle = INK;
  g.fillRect(e - 7, e - 7, W - 2 * e + 14, H - 2 * e + 14);
  g.save();
  g.beginPath();
  g.rect(e, e, W - 2 * e, H - 2 * e);
  g.clip();
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  brushed(g, 0, 0, W, H, [light, base, shade], { count: 90, len: 170, wide: 36, alpha: 0.4, seed });
  g.restore();
  g.save();
  // Aus der Kamera sieht man die Platte schräg, deshalb ist das Zeichen etwas in die Länge gezogen
  g.translate(W / 2, H / 2);
  g.scale(W * 0.37, H * 0.37);
  draw(g);
  g.restore();
  const r = rng(seed + 9);
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 14; i++) dab(g, r() * W, r() * H, 130, 12, -0.35, i % 2 ? '#ffffff' : INK, 0.12, r);
  return texture(c);
}

/** Rückseite aller Platten: Tennisball mit Fragezeichen. */
function back(g) {
  shape(g, COLORS.ball, () => g.arc(0, 0, 0.86, 0, 7));
  g.save();
  g.beginPath();
  g.arc(0, 0, 0.82, 0, 7);
  g.clip();
  g.strokeStyle = '#fffdf0';
  g.lineWidth = 0.13;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(s * 1.22, 0, 0.78, 0, 7);
    g.stroke();
  }
  g.restore();
  line(g, '#fff0d6', 0.17, () => {
    g.arc(0, -0.25, 0.26, -2.9, 1.0);
    g.quadraticCurveTo(0, 0.08, 0, 0.24);
  });
  dot(g, 0, 0.52, 0.17);
  dot(g, 0, 0.52, 0.115, '#fff0d6');
}

/** Baut Platten für ein Memory. `make(symbol)` liefert eine Platte, die sich aufdecken, zudecken und wegnehmen lässt. */
export function createTileSet() {
  const { w, l, t } = TILE,
    rim = '#f4dfba',
    paper = (map) => toon({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.3 }),
    cover = paper(side(['#7b2f63', '#a14a83', '#5a1f49'], rim, back, 3)),
    fronts = MOTIFS.map((m, i) => paper(side(m.ground, rim, (g) => m.draw(g), i * 5 + 11))),
    edge = toon({ color: rim, emissive: rim, emissiveIntensity: 0.2 }),
    slab = new THREE.BoxGeometry(w, t, l),
    face = new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).translate(0, t / 2 + 0.003, 0),
    under = face.clone().rotateX(Math.PI),
    hull = inkLine(0.035),
    glow = new THREE.RingGeometry(1, 1.13, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
  return {
    make(symbol) {
      const object = new THREE.Group(),
        body = new THREE.Group(),
        box = new THREE.Mesh(slab, edge),
        // Rahmen, der zeigt, welche Platte gerade anvisiert ist
        mark = new THREE.Mesh(
          glow,
          new THREE.MeshBasicMaterial({ color: COLORS.yellow, transparent: true, depthWrite: false, fog: false }),
        );
      box.castShadow = box.receiveShadow = true;
      const up = new THREE.Mesh(face, cover),
        down = new THREE.Mesh(under, fronts[symbol]);
      up.receiveShadow = down.receiveShadow = true;
      body.add(box, up, down, new THREE.Mesh(slab, hull));
      mark.scale.set((w / 2 + 0.1) * Math.SQRT2, 1, (l / 2 + 0.1) * Math.SQRT2);
      mark.position.y = 0.02;
      mark.visible = false;
      object.add(body, mark);
      let turn = 0,
        want = 0,
        jump = 0,
        leave = -1,
        wait = 0;
      return {
        object,
        mark,
        /** Deckt auf (`true`) oder zu. */
        flip(open) {
          want = open ? 1 : 0;
        },
        /** Die Platte wackelt, weil sie getroffen wurde. */
        nudge() {
          jump = 1;
        },
        /** Nach `delay` Sekunden hüpft die Platte hoch, dreht sich und verschwindet. */
        remove(delay = 0.6) {
          leave = 0;
          wait = delay;
        },
        get gone() {
          return !object.visible;
        },
        update(dt) {
          if (!object.visible) return;
          turn = clamp(turn + Math.sign(want - turn) * dt * 2.9, Math.min(want, turn), Math.max(want, turn));
          jump = damp(jump, 0, 7, dt);
          const s = turn * turn * (3 - 2 * turn),
            lift = Math.sin(s * Math.PI);
          body.rotation.x = s * (Math.PI + LEAN);
          body.position.y =
            t / 2 + 0.02 + s * RISE + lift * (l / 2 + 0.25) + 0.12 * jump * Math.abs(Math.sin(jump * 9));
          if (leave < 0 || (wait -= dt) > 0) return;
          leave = Math.min(1, leave + dt * 1.9);
          body.position.y += leave * (2.4 - leave);
          body.rotation.y = leave * leave * 9;
          body.scale.setScalar(Math.max(0.001, 1 - leave ** 3));
          if (leave >= 1) object.visible = false;
        },
      };
    },
  };
}
