import * as THREE from 'three';
import { folds, shoeGeometries } from '../tennis/body.js';
import { createRacket } from '../tennis/figure.js';
import { outfitColors } from '../tennis/player.js';
import { rng } from '../core/noise.js';
import { tartanCloth } from './kilt.js';
import { softShadow } from './animal.js';
import { Batch } from './street/batch.js';
import { scallopGeometry } from './sea/shell.js';

/**
 * Sportsachen der beiden Spieler am Spielfeldrand: Sitz, Tasche, Handtuch, Flasche, Ersatzschläger und Kleinkram.
 * Maße in Metern, jede Garnitur schaut nach +z zum Platz. Materialien: cloth (Stoff), smooth (Leder, Kunststoff), wood, metal.
 */

const R = Math.PI / 2,
  WHITE = '#f4f1e8',
  LEATHER = '#6b4226',
  WOOD = '#8a6440';

/** Pralles Kissen mit runden Ecken, `k` klein = eckiger. Grundform fast aller Taschen. */
function pillow(w, h, d, k = 0.42) {
  const g = new THREE.SphereGeometry(1, 26, 18),
    p = g.attributes.position,
    f = (v) => Math.sign(v) * Math.abs(v) ** k;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, (f(p.getX(i)) * w) / 2, (f(p.getY(i)) * h) / 2, (f(p.getZ(i)) * d) / 2);
  g.computeVertexNormals();
  return g;
}
const turned = (...pts) =>
  new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)),
    20,
  );
const handle = (r, thick = 0.012, arc = Math.PI) => new THREE.TorusGeometry(r, thick, 7, 20, arc);

/** Tuch mit Streifen, das einer Linie aus Punkten [y, z] folgt. `colors` laufen quer über die Breite `w`. */
function sheet(b, key, line, w, colors, x = 0) {
  const n = colors.length,
    s = w / n;
  colors.forEach((c, i) => {
    const p = [],
      uv = [],
      ix = [],
      x0 = x - w / 2 + i * s;
    line.forEach(([y, z], j) => {
      p.push(x0, y, z, x0 + s, y, z);
      uv.push(i / n, j / 4, (i + 1) / n, j / 4);
      const a = j * 2;
      if (j) ix.push(a - 2, a, a - 1, a - 1, a, a + 1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    b.add(key, g, 0, 0, 0, c);
  });
}

/** Sitzgelegenheiten: bauen sich auf und liefern die Höhe der Ablage. */
const SEATS = {
  none: () => 0,
  bench(b, { wood = WOOD, metal = '#3a3d40' }) {
    for (const z of [-0.13, 0, 0.13]) b.box('wood', 1.25, 0.035, 0.115, 0, 0.43, z, wood);
    for (const s of [-1, 1]) {
      b.box('metal', 0.045, 0.41, 0.045, s * 0.5, 0.205, -0.13, metal);
      b.box('metal', 0.045, 0.41, 0.045, s * 0.5, 0.205, 0.13, metal);
      b.box('metal', 0.045, 0.04, 0.36, s * 0.5, 0.4, 0, metal);
    }
    return 0.448;
  },
  /** Grob gezimmerte Bank aus einem halben Stamm. */
  log(b, { wood = WOOD }) {
    b.add(
      'wood',
      new THREE.CylinderGeometry(0.2, 0.2, 1.3, 18, 1, false, 0, Math.PI).rotateX(R).rotateY(R),
      0,
      0.42,
      0,
      wood,
      {
        rx: -Math.PI / 2,
      },
    );
    b.box('wood', 1.3, 0.03, 0.4, 0, 0.42, 0, '#b08a5c');
    for (const s of [-1, 1]) b.add('wood', new THREE.CylinderGeometry(0.1, 0.11, 0.3, 12), s * 0.42, 0.15, 0, wood);
    return 0.435;
  },
  /** Zwei Würfel Zucker nebeneinander. */
  sugar(b) {
    for (const [x, t] of [
      [-0.3, 0.05],
      [0.3, -0.04],
    ])
      b.add(
        'stone',
        new THREE.ExtrudeGeometry(
          new THREE.Shape(
            [
              [-0.25, -0.19],
              [0.25, -0.19],
              [0.25, 0.19],
              [-0.25, 0.19],
            ].map((p) => new THREE.Vector2(...p)),
          ),
          { depth: 0.46, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 },
        ).translate(0, 0, -0.23),
        x,
        0.22,
        0,
        '#f7f2e9',
        { ry: t },
      );
    return 0.44;
  },
  crate(b, { wood = WOOD }) {
    for (let i = 0; i < 4; i++)
      for (const s of [-1, 1]) {
        b.box('wood', 0.98, 0.088, 0.02, 0, 0.055 + i * 0.1, s * 0.22, wood);
        b.box('wood', 0.02, 0.088, 0.42, s * 0.48, 0.055 + i * 0.1, 0, wood);
      }
    for (let i = 0; i < 4; i++) b.box('wood', 0.99, 0.02, 0.105, 0, 0.41, -0.17 + i * 0.113, wood);
    return 0.42;
  },
  block(b, { stone = '#cdbb9a' }) {
    b.add('stone', pillow(1.15, 0.42, 0.46, 0.13), 0, 0.2, 0, stone);
    b.add('stone', pillow(1.24, 0.1, 0.52, 0.16), 0, 0.41, 0, stone);
    return 0.455;
  },
  /** Holzschlitten mit gebogenen Kufen. */
  sled(b, { wood = '#a8773f' }) {
    for (const s of [-1, 1]) {
      b.box('wood', 1.15, 0.03, 0.035, 0.05, 0.02, s * 0.2, wood);
      b.add('wood', new THREE.TorusGeometry(0.17, 0.017, 6, 14, R), 0.62, 0.19, s * 0.2, wood, { rz: -R });
      for (const x of [-0.35, 0.3]) b.box('wood', 0.035, 0.28, 0.03, x, 0.17, s * 0.2, wood);
    }
    for (let i = 0; i < 4; i++) b.box('wood', 1.2, 0.022, 0.085, 0.05, 0.32, -0.17 + i * 0.113, wood);
    return 0.335;
  },
  /** Gepolsterter Hocker aus rotem Samt. */
  velvet(b, { color = '#7d1a24' }) {
    b.add('cloth', pillow(1.1, 0.14, 0.44, 0.3), 0, 0.41, 0, color);
    b.box('smooth', 1.08, 0.05, 0.42, 0, 0.33, 0, '#1c1512');
    for (const s of [-1, 1])
      for (const k of [-1, 1])
        b.add('smooth', new THREE.CylinderGeometry(0.026, 0.017, 0.31, 10), s * 0.48, 0.155, k * 0.16, '#1c1512');
    return 0.475;
  },
  /** Große Muschelschale auf einem Marmorfuß. */
  shell(b, { seatColor = '#f7b8b4' }) {
    b.add('smooth', scallopGeometry(0.72, { depth: 0.12, nu: 88, nv: 14 }), 0, 0.47, -0.34, seatColor, {
      rx: -R,
      rz: Math.PI,
    });
    b.add('stone', turned([0.27, 0], [0.27, 0.04], [0.19, 0.08], [0.13, 0.18], [0.14, 0.28], [0.24, 0.4]).scale(1.35, 1, 0.85), 0, 0, 0, '#e6dfce'); // prettier-ignore
    return 0.43;
  },
};

/** Taschen, Unterkante auf y = 0, rund 60 cm breit. */
const BAGS = {
  /** Schlägertasche: lang, in der Mitte weit, aus einem Ende schauen Griffe. */
  sport(b, y, { color, trim, racket }) {
    b.add('cloth', pillow(0.72, 0.29, 0.3, 0.5), 0, y + 0.145, 0, color);
    for (const x of [-0.17, 0.17]) b.add('cloth', pillow(0.05, 0.3, 0.31, 0.5), x, y + 0.146, 0, trim);
    b.add('cloth', pillow(0.3, 0.15, 0.05, 0.4), 0, y + 0.12, 0.15, trim);
    b.add('smooth', handle(0.13), 0, y + 0.26, 0, trim);
    for (const z of [-0.05, 0.05]) {
      b.add('smooth', new THREE.CylinderGeometry(0.017, 0.019, 0.26, 10), 0.41, y + 0.2, z, '#1c1a19', { rz: -1.25 });
      b.add('smooth', new THREE.CylinderGeometry(0.021, 0.021, 0.02, 10), 0.53, y + 0.24, z, racket, { rz: -1.25 });
    }
  },
  backpack(b, y, { color, trim, roll }) {
    b.add('cloth', pillow(0.37, 0.46, 0.24, 0.5), 0, y + 0.23, 0, color);
    b.add('cloth', pillow(0.4, 0.13, 0.28, 0.5), 0, y + 0.45, 0.01, trim);
    b.add('cloth', pillow(0.27, 0.2, 0.09, 0.45), 0, y + 0.15, 0.13, trim);
    for (const s of [-1, 1]) {
      b.box('smooth', 0.028, 0.22, 0.012, s * 0.1, y + 0.36, 0.137, LEATHER, { rx: -0.08 });
      b.add('cloth', pillow(0.09, 0.22, 0.16, 0.5), s * 0.21, y + 0.13, 0, color);
    }
    b.add('smooth', handle(0.05, 0.009), 0, y + 0.5, -0.06, LEATHER);
    if (roll) {
      b.add('cloth', new THREE.CapsuleGeometry(0.075, 0.36, 6, 16).rotateZ(R), 0, y + 0.57, 0, roll);
      for (const s of [-1, 1])
        b.add('smooth', new THREE.TorusGeometry(0.078, 0.008, 6, 18).rotateY(R), s * 0.12, y + 0.57, 0, LEATHER);
    }
  },
  /** Reisetasche aus Leder, `color` ist das Leder. */
  holdall(b, y, { color = LEATHER, trim }) {
    b.add('smooth', pillow(0.6, 0.32, 0.29, 0.45), 0, y + 0.16, 0, color);
    b.add('smooth', pillow(0.52, 0.03, 0.04, 0.5), 0, y + 0.325, 0, '#c9a553');
    for (const x of [-0.16, 0.16]) b.add('smooth', pillow(0.045, 0.33, 0.3, 0.45), x, y + 0.16, 0, trim);
    for (const z of [-0.07, 0.07]) b.add('smooth', handle(0.13, 0.011).scale(1, 1.1, 1), 0, y + 0.29, z, trim);
    b.box('smooth', 0.06, 0.09, 0.008, 0.24, y + 0.2, 0.147, WHITE);
  },
  /** Geflochtener Korb, oben schaut das Handtuch heraus. */
  basket(b, y, { straw = '#cfa765', color, trim }) {
    const g = turned([0.001, 0], [0.17, 0], [0.2, 0.1], [0.235, 0.27], [0.24, 0.29]).scale(1.25, 1, 0.8);
    b.add('straw', g, 0, y, 0, straw);
    b.add('straw', new THREE.TorusGeometry(0.24, 0.014, 7, 30).rotateX(R).scale(1.25, 1, 0.8), 0, y + 0.29, 0, trim);
    b.add('cloth', pillow(0.44, 0.16, 0.28, 0.6), 0, y + 0.28, 0, color);
    b.add('cloth', pillow(0.2, 0.17, 0.2, 0.7), 0.1, y + 0.33, 0.03, trim);
    for (const z of [-0.14, 0.14]) b.add('smooth', handle(0.13, 0.011).scale(1, 1.3, 1), 0, y + 0.27, z, LEATHER);
  },
  /** Kleine Schatztruhe, einen Spalt offen, innen schimmert Gold. */
  chest(b, y, { wood = '#6d4526', trim }) {
    b.box('wood', 0.58, 0.24, 0.32, 0, y + 0.12, 0, wood);
    const lid = new THREE.CylinderGeometry(0.165, 0.165, 0.58, 20, 1, false, 0, Math.PI).rotateZ(R);
    b.add('wood', lid, 0, y + 0.27, -0.03, wood, { rx: -0.35 });
    const r = rng(3);
    b.box('metal', 0.54, 0.02, 0.28, 0, y + 0.22, 0, '#8a5f1c');
    for (let i = 0; i < 46; i++) b.add('metal', new THREE.CylinderGeometry(0.026, 0.026, 0.007, 12), (r() - 0.5) * 0.46, y + 0.235 + r() * 0.045, (r() - 0.4) * 0.24, r() < 0.8 ? '#ffc94a' : '#f4f4ee', { rx: (r() - 0.5) * 1.6, rz: (r() - 0.5) * 1.6 }); // prettier-ignore
    for (const x of [-0.22, 0, 0.22]) {
      b.box('metal', 0.045, 0.25, 0.335, x, y + 0.122, 0, trim);
      b.add('metal', new THREE.TorusGeometry(0.166, 0.012, 6, 18, Math.PI).rotateY(R), x, y + 0.27, -0.03, trim, {
        rx: -0.35,
      });
    }
    b.box('metal', 0.09, 0.1, 0.02, 0, y + 0.18, 0.17, trim);
  },
  /** Wasserdichter Rollsack. */
  drybag(b, y, { color, trim }) {
    b.add('smooth', pillow(0.3, 0.52, 0.3, 0.55), 0, y + 0.25, 0, color);
    b.add('smooth', pillow(0.32, 0.055, 0.09, 0.4), 0, y + 0.52, 0, color);
    b.add('smooth', pillow(0.34, 0.03, 0.1, 0.4), 0, y + 0.555, 0, trim);
    b.add('smooth', handle(0.11, 0.01), 0, y + 0.53, 0, trim);
    b.add('smooth', new THREE.TorusGeometry(0.151, 0.01, 6, 24).rotateX(R), 0, y + 0.13, 0, trim);
  },
  /** Geigenkasten: darin liegen heute die Schläger. */
  violin(b, y, { color, trim }) {
    b.add('smooth', pillow(0.78, 0.13, 0.24, 0.34), 0, y + 0.065, 0, color);
    b.add('smooth', pillow(0.79, 0.012, 0.25, 0.34), 0, y + 0.07, 0, trim);
    for (const x of [-0.25, 0.25]) b.box('smooth', 0.05, 0.05, 0.01, x, y + 0.075, 0.121, trim);
    b.add('smooth', handle(0.055, 0.01).rotateX(-R), 0, y + 0.075, 0.12, trim);
  },
};

const BOTTLES = {
  /** Kleine römische Amphore mit zwei Henkeln. */
  amphora(b, x, y, z, { trim }) {
    b.add('stone', turned([0.001, 0], [0.03, 0.004], [0.022, 0.03], [0.075, 0.13], [0.078, 0.18], [0.03, 0.25], [0.027, 0.3], [0.042, 0.315], [0.03, 0.32]), x, y, z, '#c9764a'); // prettier-ignore
    b.add('metal', turned([0.0785, 0.15], [0.0805, 0.165], [0.079, 0.18]), x, y, z, trim);
    for (const s of [-1, 1]) b.add('stone', handle(0.055, 0.008, 3.4), x + s * 0.035, y + 0.235, z, '#c9764a', { rz: s * -1.55 }); // prettier-ignore
  },
  sport(b, x, y, z, { trim }) {
    b.add(
      'smooth',
      turned([0.001, 0], [0.036, 0], [0.037, 0.09], [0.031, 0.105], [0.037, 0.12], [0.036, 0.19]),
      x,
      y,
      z,
      '#cfe6ee',
    );
    b.add(
      'smooth',
      turned([0.038, 0.185], [0.038, 0.215], [0.013, 0.225], [0.012, 0.25], [0.001, 0.25]),
      x,
      y,
      z,
      trim,
    );
  },
  thermos(b, x, y, z, { color }) {
    b.add('metal', new THREE.CylinderGeometry(0.045, 0.045, 0.25, 18), x, y + 0.125, z, color);
    b.add('metal', new THREE.CylinderGeometry(0.047, 0.047, 0.03, 18), x, y + 0.02, z, '#c8ccd0');
    b.add('metal', turned([0.046, 0.25], [0.04, 0.32], [0.001, 0.325]), x, y, z, '#c8ccd0');
    // Becher daneben, mit Tee
    b.add('metal', turned([0.001, 0], [0.032, 0], [0.04, 0.06]), x + 0.12, y, z + 0.04, '#c8ccd0');
    b.add('smooth', new THREE.CircleGeometry(0.036, 16).rotateX(-R), x + 0.12, y + 0.05, z + 0.04, '#7a3f16');
  },
  glass(b, x, y, z, { glass = '#3f7a5c', trim }) {
    b.add(
      'metal',
      turned([0.001, 0], [0.038, 0], [0.038, 0.17], [0.015, 0.225], [0.014, 0.3], [0.001, 0.3]),
      x,
      y,
      z,
      glass,
    );
    b.add('smooth', new THREE.CylinderGeometry(0.0392, 0.0392, 0.075, 18, 1, true), x, y + 0.1, z, WHITE);
    b.add('smooth', new THREE.CylinderGeometry(0.0165, 0.0165, 0.025, 12), x, y + 0.3, z, trim);
  },
  /** Feldflasche mit Filzbezug und Riemen. */
  canteen(b, x, y, z, { color }) {
    b.add('cloth', new THREE.CylinderGeometry(0.095, 0.095, 0.06, 24).rotateX(R), x, y + 0.095, z, color, {
      rx: -0.12,
    });
    b.add('metal', new THREE.CylinderGeometry(0.018, 0.018, 0.05, 12), x, y + 0.21, z - 0.01, '#c8ccd0');
    b.add('smooth', new THREE.TorusGeometry(0.097, 0.008, 6, 28), x, y + 0.095, z, LEATHER, { rx: -0.12 });
  },
};

/** Kleinkram. Jeder Eintrag: (b, o, top) mit `o` = Farben der Garnitur, `top` = Höhe der Ablage. */
const EXTRAS = {
  /** Muschelschale voller Perlen. */
  pearls(b, _, top) {
    b.add('smooth', scallopGeometry(0.24, { depth: 0.3, nu: 44, nv: 8 }), 0.16, top + 0.075, -0.08, '#fbd7d0', {
      rx: R,
    });
    for (let i = 0; i < 7; i++) b.add('metal', new THREE.SphereGeometry(0.02, 10, 8), 0.16 + Math.sin(i * 2.4) * 0.045 * (i > 0), top + 0.04 + (i % 3) * 0.012, 0.045 + Math.cos(i * 2.4) * 0.04 * (i > 0), '#fffaf2'); // prettier-ignore
  },
  /** Schuhe ordentlich nebeneinander, für alle, die barfuß spielen. */
  shoes(b, { shoes = LEATHER }) {
    const [upper, sole, trim] = shoeGeometries();
    for (const s of [-1, 1]) {
      b.add('smooth', upper, 0.16 + s * 0.065, 0, 0.42, shoes, { ry: Math.PI + s * 0.12 });
      b.add('smooth', sole, 0.16 + s * 0.065, 0, 0.42, WHITE, { ry: Math.PI + s * 0.12 });
      b.add('smooth', trim, 0.16 + s * 0.065, 0, 0.42, WHITE, { ry: Math.PI + s * 0.12 });
    }
  },
  /** Zugeklappter Stockschirm, lehnt am Sitz. */
  umbrella(b, { color, trim }) {
    const o = { rz: 0.2, rx: -0.12 };
    b.add('cloth', new THREE.ConeGeometry(0.055, 0.62, 10).rotateX(Math.PI), -0.72, 0.4, 0.05, color, o);
    b.add('metal', new THREE.CylinderGeometry(0.007, 0.007, 0.95, 6), -0.72, 0.47, 0.05, '#c8ccd0', o);
    b.add('smooth', handle(0.045, 0.012), -0.86, 0.93, -0.01, trim, { ry: 0.3 });
  },
  hat(b, { straw = '#dcbf83', band = '#b8322c' }, top) {
    const x = 0.12;
    b.add(
      'straw',
      turned([0.001, 0.115], [0.07, 0.11], [0.09, 0.07], [0.095, 0.012], [0.19, 0], [0.195, 0.006]),
      x,
      top,
      0.05,
      straw,
    );
    b.add('smooth', turned([0.0965, 0.014], [0.094, 0.045]), x, top, 0.05, band);
  },
  /** Mütze mit Bommel und ein Paar Fäustlinge. */
  woolly(b, { color, trim }, top) {
    b.add('cloth', turned([0.105, 0], [0.108, 0.04], [0.1, 0.1], [0.06, 0.155], [0.001, 0.17]), 0.12, top, 0.05, color);
    b.add('cloth', turned([0.111, 0], [0.114, 0.022], [0.111, 0.045]), 0.12, top, 0.05, trim);
    b.add('cloth', new THREE.IcosahedronGeometry(0.045, 2), 0.12, top + 0.19, 0.05, trim);
    for (const s of [-1, 1])
      b.add('cloth', pillow(0.075, 0.04, 0.15, 0.7), -0.1 + s * 0.05, 0.02, 0.42, trim, { ry: s * 0.3 });
  },
  /** Kleine Sturmlaterne. */
  lantern(b, { trim }) {
    b.add('metal', new THREE.CylinderGeometry(0.07, 0.08, 0.05, 14), -0.62, 0.025, 0.36, trim);
    b.add('metal', new THREE.ConeGeometry(0.08, 0.06, 14), -0.62, 0.26, 0.36, trim);
    b.add('lit', new THREE.CylinderGeometry(0.045, 0.05, 0.17, 12), -0.62, 0.14, 0.36);
    b.add('metal', handle(0.07, 0.005), -0.62, 0.28, 0.36, trim);
  },
  /** Bronzehelm eines Gladiators mit Kamm und Krempe. */
  helmet(b, { trim }, top) {
    const x = 0.19,
      z = 0.1,
      m = '#b98a3c';
    b.add('metal', turned([0.115, 0], [0.12, 0.1], [0.1, 0.19], [0.05, 0.235], [0.001, 0.245]), x, top, z, m);
    b.add('metal', new THREE.RingGeometry(0.115, 0.185, 30).rotateX(-R), x, top + 0.115, z, m, { rx: 0.14 });
    b.add('metal', new THREE.RingGeometry(0.115, 0.185, 30).rotateX(R), x, top + 0.115, z, m, { rx: 0.14 });
    b.add(
      'cloth',
      new THREE.TorusGeometry(0.16, 0.034, 8, 20, 2.3).rotateZ(0.42).rotateY(R).scale(0.7, 1, 1),
      x,
      top + 0.12,
      z,
      trim,
    );
    for (const s of [-1, 1])
      b.add('smooth', new THREE.CircleGeometry(0.03, 14), x + s * 0.045, top + 0.06, z + 0.123, '#1c1510');
  },
  /** Brotzeit: Laib und Käse auf einem Brett. */
  snack(b, _, top) {
    b.box('wood', 0.3, 0.018, 0.18, 0.13, top + 0.009, 0.06, '#c19a62');
    b.add('cloth', pillow(0.15, 0.08, 0.1, 0.8), 0.08, top + 0.055, 0.05, '#b87a38');
    b.box('smooth', 0.08, 0.045, 0.06, 0.2, top + 0.04, 0.07, '#f0c64a', { ry: 0.4 });
  },
  /** Großer Brezelkranz in der Papiertüte. */
  pretzel(b, _, top) {
    b.add('smooth', new THREE.TorusGeometry(0.052, 0.015, 8, 22).rotateX(R), 0.09, top + 0.016, 0.06, '#a85a22');
    b.add('smooth', new THREE.TorusGeometry(0.052, 0.015, 8, 22).rotateX(R), 0.17, top + 0.016, 0.06, '#a85a22');
    b.add(
      'smooth',
      new THREE.TorusGeometry(0.075, 0.015, 8, 22, Math.PI).rotateX(R),
      0.13,
      top + 0.018,
      0.07,
      '#a85a22',
    );
  },
  /** Karaffe und Glas auf einem Tablett. */
  carafe(b, _, top) {
    b.add('metal', new THREE.CylinderGeometry(0.15, 0.15, 0.012, 26), 0.14, top + 0.006, 0.03, '#d9dcdf');
    b.add(
      'metal',
      turned([0.001, 0.012], [0.055, 0.012], [0.062, 0.06], [0.026, 0.16], [0.036, 0.21]),
      0.11,
      top,
      0,
      '#cfe6ee',
    );
    b.add('metal', turned([0.001, 0.012], [0.026, 0.012], [0.032, 0.1]), 0.21, top, 0.06, '#cfe6ee');
    b.add('smooth', new THREE.SphereGeometry(0.028, 12, 8), 0.12, top + 0.225, 0, '#f0c64a');
  },
  /** Notenblätter. */
  score(b, _, top) {
    for (const [r, h] of [
      [0.1, 0.004],
      [-0.15, 0.008],
    ])
      b.box('cloth', 0.21, 0.003, 0.29, 0.14, top + h, 0.02, WHITE, { ry: r });
    for (let i = 0; i < 5; i++)
      b.box('smooth', 0.17, 0.002, 0.006, 0.14, top + 0.011, -0.07 + i * 0.045, '#3a3634', { ry: -0.15 });
  },
};

/** Aufgespannter Schirm in einem Fuß, der Tasche und Handtuch trocken hält. `colors` wechseln sich von Bahn zu Bahn ab. */
function shelter(b, colors, { h = 1.72, r = 0.92 } = {}) {
  const n = 8,
    lay = b.at.clone(),
    from = new THREE.Vector3(-0.1, 0, -0.3);
  b.add('metal', new THREE.CylinderGeometry(0.19, 0.22, 0.07, 22), from.x, 0.035, from.z, '#34373b');
  // Leicht zum Platz geneigt, damit man auch darunter sehen kann
  b.at = lay.clone().multiply(new THREE.Matrix4().makeRotationX(0.1).setPosition(from.x, 0.05, from.z));
  b.add('metal', new THREE.CylinderGeometry(0.016, 0.016, h, 10), 0, h / 2, 0, '#c8ccd0');
  b.add('metal', new THREE.ConeGeometry(0.02, 0.12, 8), 0, h + 0.05, 0, '#c8ccd0');
  for (let i = 0; i < n; i++) {
    const g = new THREE.SphereGeometry(1, 6, 8, (i / n) * Math.PI * 2, (Math.PI * 2) / n, 0, 1.12),
      p = g.attributes.position;
    // Zwischen den Speichen hängt der Stoff durch und ist am Rand eingezogen
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k),
        z = p.getZ(k),
        q = Math.hypot(x, z),
        sag = 0.5 - 0.5 * Math.cos(Math.atan2(z, -x) * n),
        w = (r / Math.sin(1.12)) * (1 - 0.08 * sag * q);
      p.setXYZ(k, x * w, h - 0.02 - (1 - p.getY(k)) * r * 0.74 + 0.05 * sag * q * q, z * w);
    }
    g.computeVertexNormals();
    b.add('cloth', g, 0, 0, 0, colors[i % colors.length]);
    const a = (i / n) * Math.PI * 2,
      e = new THREE.Vector3(-Math.cos(a) * r, h - 0.02 - (1 - Math.cos(1.12)) * r * 0.74, Math.sin(a) * r),
      hub = new THREE.Vector3(0, h - 0.34, 0),
      mid = new THREE.Vector3(0, h, 0).lerp(e, 0.55).setY(h - 0.17);
    const strut = new THREE.CylinderGeometry(0.006, 0.006, hub.distanceTo(mid), 5).rotateX(R);
    strut.lookAt(mid.clone().sub(hub)).translate(...hub.clone().lerp(mid, 0.5).toArray());
    b.add('metal', strut, 0, 0, 0, '#9a9ea2');
  }
  b.at = lay;
}

/** Handtuch: hängt vorn über die Kante, liegt gefaltet oder flach auf dem Boden. */
function towel(b, key, { style = 'hang', colors }, top) {
  if (style === 'folded') {
    for (let i = 0; i < 3; i++)
      b.add(key, pillow(0.3, 0.045, 0.24, 0.35), 0.42, top + 0.024 + i * 0.043, 0, colors[i % colors.length]);
    return;
  }
  const wide = (n) => Array.from({ length: n }, (_, i) => colors[i % colors.length]);
  if (style === 'flat')
    sheet(
      b,
      key,
      [
        [0.03, -0.62],
        [0.035, -0.3],
        [0.022, 0.1],
        [0.034, 0.45],
        [0.025, 0.8],
      ],
      0.95,
      wide(9),
      0.0,
    );
  else
    sheet(
      b,
      key,
      [
        [top - 0.24, -0.25],
        [top - 0.02, -0.235],
        [top + 0.012, -0.2],
        [top + 0.012, 0.19],
        [top - 0.02, 0.235],
        [top - 0.18, 0.25],
        [top - 0.31, 0.244],
      ],
      0.34,
      wide(7),
      0.43,
    );
}

/**
 * Beide Garnituren eines Orts. `spec` steht als `gear` in der Datei des Orts:
 *   side: -1 links oder 1 rechts vom Netz, x: Abstand von der Mitte, z: Abstand vom Netz, y: Höhe des Bodens, size: Maßstab
 *   mine, theirs: { seat, bag, towel: { style, colors }, bottle, extras: [...], parasol: Farben eines Schirms darüber } und Farben (`color`, `trim`, `wood`, `straw` …)
 * Ohne eigene Angaben kommen die Farben aus der Kleidung der Figuren. `looks`: Aussehen von [Spieler, Gegner].
 */
export function createGear({ side = -1, x, z = 1.75, y = 0, size = 1.15, turn = 0, mine = {}, theirs = {} }, looks) {
  const b = new Batch(),
    object = new THREE.Group(),
    fabric = (o = {}) =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.93,
        side: THREE.DoubleSide,
        bumpMap: folds(),
        bumpScale: 2,
        ...o,
      }),
    mats = {
      cloth: fabric(),
      smooth: fabric({ roughness: 0.48, bumpMap: null }),
      wood: fabric({ roughness: 0.8 }),
      metal: fabric({ roughness: 0.28, metalness: 0.55, bumpMap: null }),
      stone: fabric({ roughness: 0.95, bumpScale: 5 }),
      straw: fabric({ roughness: 0.9, bumpScale: 6 }),
      lit: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc46a').multiplyScalar(2) }),
    },
    r = rng(7);
  [mine, theirs].forEach((set, i) => {
    const look = looks[i],
      [main, second] = outfitColors(look),
      s = i ? -1 : 1,
      o = {
        color: main,
        trim: second,
        racket: look.racket ?? '#c9d43a',
        shoes: look.shoes,
        band: look.straw?.band,
        ...set,
      },
      at = new THREE.Matrix4()
        .makeRotationY(-side * R + s * turn + (r() - 0.5) * 0.12)
        .scale(new THREE.Vector3(size, size, size))
        .setPosition(side * x, y, s * z);
    b.at = at;
    const top = SEATS[set.seat ?? 'none'](b, o),
      cloth = look.kilt ? `tartan${i}` : 'cloth';
    if (look.kilt) mats[cloth] = tartanCloth(look.bottom, 1, 0.4);
    const rag = { colors: [main, second], ...set.towel };
    towel(b, cloth, look.kilt ? { ...rag, colors: ['#ffffff'] } : rag, top);
    b.at = at.clone().multiply(new THREE.Matrix4().makeTranslation(-0.24, 0, top ? 0 : -0.1));
    BAGS[set.bag ?? 'sport'](b, top || 0.03, o);
    b.at = at;
    BOTTLES[set.bottle ?? 'sport'](b, top ? -0.5 : 0.36, 0, top ? 0.36 : 0.3, o);
    for (const e of set.extras ?? []) EXTRAS[e](b, o, top || 0.03);
    if (set.parasol) shelter(b, set.parasol);
    // Ersatzschläger: lehnt am Sitz, ohne Sitz liegt er auf der Tasche
    const spare = createRacket(o.racket),
      hold = new THREE.Group();
    hold.applyMatrix4(at);
    if (top) {
      spare.position.set(0.76, 0.62, 0.16);
      spare.rotation.set(0.12, -0.35, Math.PI - 0.16);
    } else {
      spare.position.set(0.05, 0.07, 0.36);
      spare.rotation.set(-R + 0.1, 0, 0.9);
    }
    const shade = softShadow(1.7, 1);
    shade.position.y = 0.012;
    hold.add(spare, shade);
    object.add(hold);
  });
  object.add(b.build(mats));
  return object;
}
