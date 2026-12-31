import * as THREE from 'three';
import { clamp, fbm, lerp, rng, smoothstep } from '../../core/noise.js';
import { Batch } from '../street/batch.js';

const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t)));
/** Umriss des Eiffelturms: halbe Breite in Höhe `h` (0..1). */
const tower = (h) => (h < 0 || h > 1 ? 0 : h > 0.94 ? 0.004 : 0.115 * Math.exp(-h * 3.4) + 0.006);
const inTower = (x, h) =>
  Math.abs(x) < tower(h) && !(h < 0.13 && Math.hypot(x / 0.062, h / 0.12) < 1) && !(h > 0.2 && h < 0.33 && Math.abs(x) < 0.012); // prettier-ignore

/** Zwei Motive: `farbe(x, y)` liefert [r, g, b] 0..1, `zug(x, y)` die Richtung des Pinsels. x läuft von 0 bis `w`, y von 0 (unten) bis 1. */
const MOTIFS = {
  /** Sonnenaufgang über der Seine. */
  morgen: (w) => {
    const sun = [w * 0.27, 0.62],
      T = w * 0.62,
      river = 0.36;
    return {
      paint(x, y, r) {
        const sky = (h) => {
          const c = mix(
              mix([0.98, 0.66, 0.36], [0.93, 0.58, 0.6], (h - 0.38) * 5),
              [0.34, 0.5, 0.78],
              (h - 0.56) * 2.7,
            ),
            d = Math.hypot(x - sun[0], h - sun[1]),
            cloud = smoothstep(0.02, 0.28, fbm(x * 2.2, h * 7, 3));
          return d < 0.062 ? [1, 0.42, 0.13] : mix(mix(c, [1, 0.87, 0.68], cloud * 0.6), [1, 0.78, 0.36], 0.6 * Math.exp(-d * 7)); // prettier-ignore
        };
        if (y > river) {
          if (inTower(x - T, (y - river - 0.04) / 0.56)) return mix([0.36, 0.25, 0.42], [0.62, 0.4, 0.42], r() * 0.8);
          const bank = river + 0.045 + 0.05 * Math.abs(fbm(x * 3.1 + 4, 2, 3)) + 0.02 * Math.sin(x * 19);
          return y < bank ? mix([0.25, 0.36, 0.42], [0.45, 0.42, 0.55], r()) : sky(y);
        }
        const wave = 0.012 * Math.sin(y * 140 + x * 7),
          c = mix(sky(river + (river - y) * 1.35), [0.2, 0.42, 0.55], 0.45 + 0.3 * r());
        if (Math.abs(x - sun[0] + wave * 3) < 0.03 + 0.05 * (river - y) && r() < 0.75) return [1, 0.52, 0.2];
        if (inTower(x - T + wave, (river - y) / 0.5)) return mix(c, [0.36, 0.27, 0.46], 0.65);
        const boat = Math.hypot((x - w * 0.4) / 0.13, (y - 0.13) / 0.022);
        return boat < 1 ? [0.13, 0.17, 0.3] : c;
      },
      way: (x, y) => (y > river ? 0.5 * fbm(x * 1.6, y * 3, 2) : 0),
    };
  },
  /** Sternennacht über den Dächern. */
  sterne: (w) => {
    const stars = [[0.08, 0.86, 0.05], [0.24, 0.7, 0.04], [0.36, 0.9, 0.045], [0.55, 0.78, 0.035], [0.9, 0.62, 0.04], [0.14, 0.52, 0.03]].map(([x, y, r]) => [x * w, y, r]), // prettier-ignore
      moon = [w * 0.86, 0.84, 0.075],
      eddy = [w * 0.42, 0.6],
      T = w * 0.72;
    return {
      paint(x, y, r) {
        const roof =
          0.2 + 0.05 * ((Math.floor(x * 7) * 37) % 5 === 0 ? 1 : 0.35) + 0.03 * Math.sin(Math.floor(x * 7) * 5.1);
        if (inTower(x - T, (y - 0.12) / 0.72)) return r() < 0.35 ? [1, 0.75, 0.22] : [0.35, 0.24, 0.16];
        if (y < roof) {
          const lit = Math.sin(Math.floor(x * 24) * 12.9 + Math.floor(y * 17) * 78.2) > 0.62;
          return lit ? [1, 0.76, 0.24] : mix([0.07, 0.1, 0.24], [0.17, 0.22, 0.4], r());
        }
        for (const [a, b, s] of [...stars, moon]) {
          const d = Math.hypot(x - a, y - b);
          if (d < s * 0.45) return [1, 0.95, 0.62];
          if (d < s * 2.1 && Math.sin(d * 150) > -0.1) return mix([1, 0.84, 0.32], [0.3, 0.52, 0.72], d / s / 2.2);
        }
        const d = Math.hypot(x - eddy[0], (y - eddy[1]) * 1.4),
          band = Math.sin(d * 42 - 2.2 * Math.atan2(y - eddy[1], x - eddy[0]));
        return mix(mix([0.06, 0.13, 0.4], [0.2, 0.42, 0.72], 0.5 + 0.5 * band), [0.72, 0.86, 0.86], (band > 0.6 ? 0.55 : 0) * r()); // prettier-ignore
      },
      way(x, y) {
        const near = [...stars, moon].find(([a, b, s]) => Math.hypot(x - a, y - b) < s * 2.4) ?? eddy;
        return y < 0.25 ? 1.4 : Math.atan2(y - near[1], x - near[0]) + Math.PI / 2;
      },
    };
  },
};

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}
function texture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Malt ein Motiv mit Tausenden Pinselstrichen, erst grob, dann fein. */
function finished(motif, W, H) {
  const [c, g] = canvas(W, H),
    r = rng(3),
    w = W / H,
    { paint, way } = MOTIFS[motif](w),
    css = (q, k) => `rgb(${q.map((v) => Math.round(255 * clamp(v * k))).join()})`;
  g.lineCap = 'round';
  for (const [n, long, thick, k] of [
    [900, 0.13, 0.055, 0.86],
    [3200, 0.07, 0.022, 0.96],
    [5200, 0.035, 0.0115, 1],
  ])
    for (let i = 0; i < n; i++) {
      const x = r() * w,
        y = r(),
        a = way(x, y) + (r() - 0.5) * 0.5,
        l = (long * (0.6 + 0.7 * r()) * H) / 2,
        X = x * H,
        Y = (1 - y) * H,
        col = paint(x, y, r);
      for (const [off, light, wide] of [
        [0, k * (0.9 + 0.2 * r()), 1],
        [-0.28, k * 1.14, 0.3],
      ]) {
        // prettier-ignore
        g.strokeStyle = css(col, light);
        g.lineWidth = thick * H * wide;
        g.beginPath();
        g.moveTo(X - Math.cos(a) * l, Y + Math.sin(a) * l + off * thick * H);
        g.quadraticCurveTo(X, Y + l * 0.12 + off * thick * H, X + Math.cos(a) * l, Y - Math.sin(a) * l + off * thick * H); // prettier-ignore
        g.stroke();
      }
    }
  return c;
}
/** Leere Leinwand mit Bleistift: Umrisse des Motivs und die Felder. */
function sketched(motif, W, H, cols, rows) {
  const [c, g] = canvas(W, H),
    r = rng(9),
    w = W / H,
    { paint } = MOTIFS[motif](w);
  g.fillStyle = '#f3ecdc';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? '255,255,250' : '150,130,100'},.12)`;
    g.fillRect(r() * W, r() * H, r() < 0.5 ? 9 : 2, r() < 0.5 ? 2 : 9);
  }
  // Wo sich die Farbe stark ändert, verläuft eine Linie
  const still = () => 0.5,
    e = 0.008;
  g.strokeStyle = 'rgba(70,66,74,.5)';
  g.lineWidth = H * 0.004;
  g.lineCap = 'round';
  for (let i = 0; i < 26000; i++) {
    const x = r() * w,
      y = r(),
      a = paint(x, y, still),
      dx = paint(x + e, y, still).reduce((s, v, k) => s + v - a[k], 0),
      dy = paint(x, y + e, still).reduce((s, v, k) => s + v - a[k], 0);
    if (Math.hypot(dx, dy) < 0.32) continue;
    const t = Math.atan2(dx, -dy);
    g.beginPath();
    g.moveTo(x * H - Math.cos(t) * 7, (1 - y) * H + Math.sin(t) * 7);
    g.lineTo(x * H + Math.cos(t) * 7, (1 - y) * H - Math.sin(t) * 7);
    g.stroke();
  }
  g.strokeStyle = '#2b2830';
  g.lineWidth = H * 0.016;
  g.setLineDash([H * 0.035, H * 0.022]);
  for (let i = 1; i < cols; i++) g.strokeRect((i / cols) * W, -9, 0.01, H + 18);
  for (let i = 1; i < rows; i++) g.strokeRect(-9, (i / rows) * H, W + 18, 0.01);
  return c;
}

const SHARP = 4;
/**
 * Große Leinwand auf einer Staffelei, Malen nach Feldern: `splash(x, y)` (Meter, von der Mitte der Leinwand aus) füllt das Feld und liefert,
 * wie viele neu dazugekommen sind. Die Farbe läuft aus der Mitte zum Rand und tropft nach unten.
 *   pixels: Höhe des Bilds, cols, rows: Felder, cell: [breit, hoch] eines Felds in Metern, low: Unterkante, motif: 'morgen' oder 'sterne'
 */
export function createPainting({
  cols = 3,
  rows = 3,
  cell = [1.5, 0.9],
  low = 0.75,
  motif = 'morgen',
  pixels: H = 720,
} = {}) {
  const object = new THREE.Group(),
    w = cols * cell[0],
    h = rows * cell[1],
    W = Math.round((H * w) / h),
    [cover, g] = canvas(Math.round(W / SHARP), H / SHARP),
    done = finished(motif, W, H),
    uniforms = { tDone: { value: texture(done) }, tCover: { value: new THREE.CanvasTexture(cover) } },
    mat = new THREE.MeshStandardMaterial({ map: texture(sketched(motif, W, H, cols, rows)), roughness: 0.62 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tDone, tCover;')
      .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
        { vec4 wet = texture2D(tDone, vMapUv); float on = texture2D(tCover, vMapUv).r; on += .22 * (dot(wet.rgb, vec3(.33)) - .4) * on * (1. - on) * 4.;
          float edge = smoothstep(.42, .5, on); diffuseColor.rgb = mix(diffuseColor.rgb, wet.rgb * (1. - .35 * edge * (1. - smoothstep(.5, .66, on))), edge); }`); // prettier-ignore
  };
  // Kleine Kopie, aus der die Spritzer ihre Farbe holen
  const palette = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext('2d', {
    willReadFrequently: true,
  });
  palette.drawImage(done, 0, 0, 64, 64);
  g.fillStyle = '#000';
  g.fillRect(0, 0, cover.width, cover.height);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat),
    b = new Batch(),
    mid = low + h / 2,
    pine = '#b07a44';
  sheet.position.set(0, mid, 0.045);
  sheet.receiveShadow = true;
  // Keilrahmen, Ablage, drei Beine, Querholz und Rollen
  b.box('wood', w, h, 0.07, 0, mid, 0, '#e2d7c0');
  b.box('wood', w * 0.9, 0.08, 0.3, 0, low - 0.05, 0.05, pine);
  b.box('wood', w * 0.4, 0.1, 0.14, 0, low + h + 0.03, 0, pine);
  const leg = (x0, x1, y1, z0, z1) => {
    const d = new THREE.Vector3(x1 - x0, y1, z1 - z0),
      q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    b.add('wood', new THREE.BoxGeometry(0.11, d.length(), 0.09).applyQuaternion(q), (x0 + x1) / 2, y1 / 2, (z0 + z1) / 2, pine); // prettier-ignore
    b.add('wood', new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16).rotateZ(Math.PI / 2), x0, 0.09, z0, '#2a2622');
  };
  for (const s of [-1, 1]) leg(s * w * 0.36, s * w * 0.12, low + h + 0.35, -0.12, -0.12);
  leg(0, 0, low + h + 0.1, -1.25, -0.16);
  const wood = b.build({ wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }) });
  object.add(wood, sheet);

  const fields = Array.from({ length: cols * rows }, () => false),
    wet = [];
  let fresh = false;
  /** Zeichnet ein Feld, das zu `q` (0..1) vollgelaufen ist. */
  const spill = ({ i, j, x, y, seed }, q) => {
    const k = H / SHARP / h,
      X = (x + w / 2) * k,
      Y = (h / 2 - y) * k,
      a = (i / cols) * cover.width,
      c = (j / rows) * cover.height,
      cw = cover.width / cols,
      ch = cover.height / rows,
      grow = 1 - (1 - q) ** 3;
    g.save();
    g.fillStyle = '#fff';
    g.filter = 'none';
    g.beginPath();
    for (let n = 0; n <= 60; n++) {
      const t = (n / 60) * Math.PI * 2,
        dx = Math.cos(t),
        dy = Math.sin(t),
        // bis zum Rand des Felds, etwas darüber hinaus
        far = Math.min(
          dx > 0 ? (a + cw - X) / dx : dx < 0 ? (a - X) / dx : 1e9,
          dy > 0 ? (c + ch - Y) / dy : dy < 0 ? (c - Y) / dy : 1e9,
        ),
        l = (Math.max(far, 2) * 1.02 + 2.5 + 2 * Math.sin(n * 1.7 + seed) + 1.6 * Math.sin(n * 3.1 + seed * 2)) * grow;
      g.lineTo(X + dx * l, Y + dy * l);
    }
    g.fill();
    for (let n = 0; n < 3; n++) {
      const at = a + cw * (0.2 + 0.3 * n + 0.07 * Math.sin(seed + n * 4)),
        l = ch * (0.12 + 0.16 * Math.abs(Math.sin(seed * 3 + n))) * smoothstep(0.35, 1, q);
      if (l > 1)
        (g.fillRect(at, c + ch - 2, 2.4, l), g.beginPath(), g.arc(at + 1.2, c + ch - 2 + l, 1.9, 0, 7), g.fill());
    }
    g.restore();
    fresh = true;
  };
  return {
    object,
    w,
    h,
    mid,
    front: 0.05,
    get left() {
      return fields.filter((f) => !f).length;
    },
    splash(x, y) {
      let n = 0;
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const dx = Math.abs(x - ((i + 0.5) / cols - 0.5) * w) - cell[0] / 2,
            dy = Math.abs(y - (0.5 - (j + 0.5) / rows) * h) - cell[1] / 2;
          if (dx > 0 || dy > 0 || fields[j * cols + i]) continue;
          fields[j * cols + i] = true;
          wet.push({ i, j, x, y, seed: Math.random() * 6, q: 0 });
          n++;
        }
      return n;
    },
    /** Farbe des fertigen Bilds an dieser Stelle, für die Spritzer. */
    colorAt(x, y, out) {
      const [r, gr, bl] = palette.getImageData(
        clamp(x / w + 0.5, 0, 0.99) * 64,
        clamp(0.5 - y / h, 0, 0.99) * 64,
        1,
        1,
      ).data;
      return out.setRGB(r / 255, gr / 255, bl / 255, THREE.SRGBColorSpace);
    },
    update(dt) {
      for (const p of wet) {
        if (p.q >= 1) continue;
        p.q = Math.min(1, p.q + dt * 1.7);
        spill(p, p.q);
      }
      if (fresh) uniforms.tCover.value.needsUpdate = true;
      fresh = false;
    },
  };
}
