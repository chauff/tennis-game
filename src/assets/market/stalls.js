import * as THREE from 'three';
import { canvasTexture, surfaceMaterial } from '../../core/materials.js';
import { rng } from '../../core/noise.js';
import { createBulbs } from '../fairy-lights.js';
import { createGlow } from '../glow.js';
import { Batch } from '../street/batch.js';
import { createSmoke } from '../winter/smoke.js';

/** Maße einer Bude in Metern: Breite, Tiefe, Höhe der Wand und des Giebels, Höhe der Theke. */
const W = 2.9,
  D = 1.9,
  EAVE = 2.35,
  RIDGE = 3.25,
  TOP = 1.02,
  OVER = 0.42;

/** Was eine Bude verkauft. `sign`: Schild, `goods(b, r)`: legt Ware auf Theke, Regal und an den Balken. */
const KINDS = {
  gluehwein: {
    sign: 'Glühwein',
    steam: true,
    goods(b, r) {
      // Kupferkessel mit Kelle, dazu Becher in Reihen
      b.add('metal', new THREE.CylinderGeometry(0.3, 0.26, 0.34, 28), -0.75, TOP + 0.21, -0.22, '#c06a35');
      b.add('metal', new THREE.TorusGeometry(0.3, 0.018, 8, 28).rotateX(1.571), -0.75, TOP + 0.38, -0.22, '#e09a5c');
      b.add('goods', new THREE.CircleGeometry(0.28, 28).rotateX(-1.571), -0.75, TOP + 0.35, -0.22, '#5a0f18');
      b.add('metal', new THREE.CylinderGeometry(0.01, 0.01, 0.5, 6), -0.6, TOP + 0.5, -0.25, '#c9c4b8', { rz: -0.5 });
      for (let i = 0; i < 13; i++) mug(b, -0.2 + i * 0.115, TOP + 0.05, 0.12 - (i % 2) * 0.12, i % 3 ? '#b3282d' : '#f1ead8'); // prettier-ignore
      for (let i = 0; i < 22; i++) mug(b, -1.2 + (i % 11) * 0.235, 1.55 + (i > 10) * 0.36, -D + 0.22, r() < 0.6 ? '#b3282d' : '#1f4a3a'); // prettier-ignore
    },
  },
  lebkuchen: {
    sign: 'Lebkuchen',
    goods(b, r) {
      const heart = heartGeometry();
      for (let i = 0; i < 11; i++) {
        const x = -1.2 + i * 0.24,
          y = EAVE - 0.42 - (i % 2) * 0.17,
          s = 0.8 + r() * 0.35,
          turn = { rz: (r() - 0.5) * 0.12, s };
        b.box('goods', 0.012, 0.32, 0.006, x, y + 0.2, 0.14, '#c8232f');
        b.add('goods', heart, x, y, 0.14, '#7a431f', turn);
        b.add('goods', heart.clone().scale(0.86, 0.86, 1.25), x, y, 0.137, ['#f6eee0', '#f2b6c4', '#f6eee0'][i % 3], turn); // prettier-ignore
        b.add('goods', heart.clone().scale(0.74, 0.74, 1.5), x, y, 0.134, '#83491f', turn);
      }
      for (let i = 0; i < 34; i++) b.add('goods', new THREE.CylinderGeometry(0.065, 0.065, 0.035, 12), -1.2 + (i % 17) * 0.15, TOP + 0.05 + ((i / 17) | 0) * 0.035, 0.02 + (i % 2) * 0.13, ['#6b3a1a', '#8a5226', '#e9dcc4'][(r() * 3) | 0]); // prettier-ignore
      shelf(b, r, ['#c8232f', '#d9a53c', '#1f4a3a', '#f1ead8']);
    },
  },
  schmuck: {
    sign: 'Christbaumschmuck',
    goods(b, r) {
      const tones = ['#c8161e', '#e0b040', '#1f6fae', '#c9ccd4', '#2f8a4a', '#8a2f8a'];
      for (let row = 0; row < 3; row++)
        for (let i = 0; i < 14; i++) {
          const x = -1.27 + i * 0.195,
            y = EAVE - 0.3 - row * 0.2 - r() * 0.05,
            z = 0.12 - row * 0.12;
          b.box('goods', 0.004, 0.2, 0.004, x, y + 0.12, z, '#d9d4c4');
          b.add('shiny', new THREE.SphereGeometry(0.052 + r() * 0.022, 16, 12), x, y, z, tones[(r() * 6) | 0]);
        }
      for (let i = 0; i < 26; i++) b.add('shiny', new THREE.SphereGeometry(0.06, 14, 10), -1.2 + (i % 13) * 0.2, TOP + 0.08, 0.02 + ((i / 13) | 0) * 0.16, tones[(r() * 6) | 0]); // prettier-ignore
      shelf(b, r, tones);
    },
  },
  kerzen: {
    sign: 'Kerzen & Sterne',
    goods(b, r) {
      const tones = ['#f3ead6', '#c8232f', '#e0b040', '#2f6a4a', '#f3ead6', '#7a3f6a'];
      for (let i = 0; i < 24; i++) {
        const x = -1.25 + (i % 12) * 0.225 + r() * 0.04,
          z = 0.1 - ((i / 12) | 0) * 0.2,
          h = 0.1 + r() * 0.2;
        b.add('goods', new THREE.CylinderGeometry(0.036, 0.038, h, 12), x, TOP + 0.04 + h / 2, z, tones[(r() * 6) | 0]);
        if (i % 3) continue;
        b.add('hot', new THREE.SphereGeometry(0.014, 8, 6).scale(1, 2, 1), x, TOP + 0.075 + h, z, '#ffc25a');
      }
      // Laternen aus Blech an der Stange
      for (let i = 0; i < 6; i++) {
        const x = -1.1 + i * 0.44,
          y = EAVE - 0.42 - (i % 2) * 0.1;
        b.box('goods', 0.004, 0.26, 0.004, x, y + 0.24, 0.12, '#d9d4c4');
        b.add(
          'hot',
          new THREE.CylinderGeometry(0.05, 0.05, 0.13, 6),
          x,
          y,
          0.12,
          ['#ffb24a', '#ff8a5a', '#ffd27a'][i % 3],
        );
        b.add('metal', new THREE.ConeGeometry(0.085, 0.08, 6), x, y + 0.11, 0.12, '#7a6a4a');
        b.add('metal', new THREE.CylinderGeometry(0.07, 0.07, 0.02, 6), x, y - 0.075, 0.12, '#7a6a4a');
      }
      shelf(b, r, tones);
    },
  },
  wurst: {
    sign: 'Bratwurst',
    steam: true,
    goods(b, r) {
      // Rost mit Glut, Würstchen, Brötchen und Senf
      b.box('metal', 1.2, 0.16, 0.42, -0.6, TOP + 0.1, -0.12, '#2b2a2c');
      b.box('hot', 1.1, 0.02, 0.34, -0.6, TOP + 0.175, -0.12, '#ff5a1a');
      for (let i = 0; i < 24; i++) b.box('metal', 0.008, 0.012, 0.4, -1.17 + i * 0.05, TOP + 0.21, -0.12, '#8a8a8c');
      for (let i = 0; i < 13; i++) b.add('goods', new THREE.CapsuleGeometry(0.02, 0.17, 4, 8).rotateX(1.571), -1.12 + i * 0.088, TOP + 0.235, -0.12 + (r() - 0.5) * 0.08, r() < 0.5 ? '#8a4a24' : '#a86234', { ry: (r() - 0.5) * 0.3 }); // prettier-ignore
      for (let i = 0; i < 16; i++) b.add('goods', new THREE.SphereGeometry(0.06, 12, 8).scale(1.25, 0.75, 0.9), 0.25 + (i % 6) * 0.13, TOP + 0.08 + ((i / 6) | 0) * 0.07, 0.02 + (i % 2) * 0.08, '#d29a55'); // prettier-ignore
      for (const [x, c] of [[1.12, '#e0b030'], [1.22, '#b3282d']]) b.add('goods', new THREE.CylinderGeometry(0.035, 0.04, 0.17, 10), x, TOP + 0.12, 0.1, c); // prettier-ignore
      shelf(b, r, ['#d9a53c', '#a3322c', '#f1ead8', '#8a5226']);
    },
  },
  maronen: {
    sign: 'Heiße Maronen',
    steam: true,
    goods(b, r) {
      b.add('metal', new THREE.CylinderGeometry(0.42, 0.34, 0.24, 30), -0.5, TOP + 0.15, -0.15, '#2b2a2c');
      b.add('hot', new THREE.CylinderGeometry(0.35, 0.35, 0.03, 30), -0.5, TOP + 0.03, -0.15, '#ff6a1e');
      for (let i = 0; i < 90; i++) {
        const a = r() * 6.28,
          q = Math.sqrt(r()) * 0.36;
        b.add('goods', new THREE.SphereGeometry(0.034, 8, 6).scale(1, 0.75, 0.9), -0.5 + Math.cos(a) * q, TOP + 0.28 + (0.36 - q) * 0.12, -0.15 + Math.sin(a) * q, r() < 0.8 ? '#4a2412' : '#d9b888'); // prettier-ignore
      }
      for (let i = 0; i < 9; i++) b.add('goods', new THREE.ConeGeometry(0.055, 0.17, 10, 1, true).rotateX(Math.PI), 0.25 + i * 0.12, TOP + 0.1, 0.05 + (i % 2) * 0.1, '#e9dfc8'); // prettier-ignore
      shelf(b, r, ['#6b3a1a', '#d9a53c', '#a3322c', '#f1ead8']);
    },
  },
  spielzeug: {
    sign: 'Holzspielzeug',
    goods(b, r) {
      // Lichterbogen, Nussknacker und bunte Klötze
      b.add('goods', new THREE.TorusGeometry(0.42, 0.028, 6, 26, Math.PI), -0.7, TOP + 0.06, 0, '#a8763e');
      b.box('goods', 0.95, 0.05, 0.14, -0.7, TOP + 0.04, 0, '#a8763e');
      for (let i = 0; i < 7; i++) {
        const q = (i / 6) * Math.PI;
        b.add('hot', new THREE.SphereGeometry(0.02, 8, 6).scale(1, 1.7, 1), -0.7 + Math.cos(q) * 0.42, TOP + 0.14 + Math.sin(q) * 0.42, 0, '#ffb54a'); // prettier-ignore
      }
      for (let i = 0; i < 7; i++) {
        const x = 0 + i * 0.19,
          c = ['#c8232f', '#1f5f9e', '#2f7a4a'][i % 3];
        b.box('goods', 0.09, 0.14, 0.07, x, TOP + 0.17, 0.05, c);
        b.box('goods', 0.08, 0.1, 0.06, x, TOP + 0.06, 0.05, '#efe6d2');
        b.add('goods', new THREE.SphereGeometry(0.04, 10, 8), x, TOP + 0.28, 0.05, '#e9c39c');
        b.add('goods', new THREE.CylinderGeometry(0.036, 0.04, 0.075, 10), x, TOP + 0.34, 0.05, '#1d1a1c');
      }
      shelf(b, r, ['#c8232f', '#1f5f9e', '#e0b040', '#2f7a4a', '#efe6d2']);
    },
  },
};
const mug = (b, x, y, z, color) => {
  b.add('goods', new THREE.CylinderGeometry(0.041, 0.035, 0.1, 12), x, y, z, color);
  b.add('goods', new THREE.TorusGeometry(0.025, 0.007, 5, 10), x + 0.045, y, z, color);
};
/** Regal an der Rückwand voller bunter Schachteln. */
function shelf(b, r, tones) {
  for (const y of [1.35, 1.75])
    for (let x = -1.25; x < 1.2;) {
      const w = 0.1 + r() * 0.14,
        h = 0.14 + r() * 0.16;
      b.box('goods', w, h, 0.16, x + w / 2, y + h / 2, -D + 0.18, tones[(r() * tones.length) | 0]);
      x += w + 0.03;
    }
}
function heartGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.12);
  s.bezierCurveTo(-0.17, 0.0, -0.14, 0.13, -0.065, 0.13);
  s.bezierCurveTo(-0.02, 0.13, 0, 0.09, 0, 0.07);
  s.bezierCurveTo(0, 0.09, 0.02, 0.13, 0.065, 0.13);
  s.bezierCurveTo(0.14, 0.13, 0.17, 0.0, 0, -0.12);
  return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.01);
}

const NAMES = Object.keys(KINDS);
/** Alle Schilder untereinander auf einem Bild: goldene Schrift auf dunklem Holz. */
const signs = () =>
  canvasTexture(1024, 160 * NAMES.length, (c) => {
    NAMES.forEach((k, i) => {
      c.fillStyle = '#4a1f16';
      c.fillRect(0, i * 160, 1024, 160);
      c.strokeStyle = '#d9a53c';
      c.lineWidth = 7;
      c.strokeRect(14, i * 160 + 14, 996, 132);
      c.fillStyle = '#f7dc9a';
      c.font = 'bold 104px Georgia, "Times New Roman", serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(KINDS[k].sign, 512, i * 160 + 86, 930);
    });
  });

const polygon = (p) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));

/** Eine Bude, Theke bei +z, Mitte der Theke im Ursprung. */
function stall(b, kind, r, wood) {
  const H = W / 2,
    plank = (w, h, d, x, y, z, k = 1) =>
      b.box('wood', w, h, d, x, y, z, new THREE.Color(wood).multiplyScalar(k * (0.85 + r() * 0.3)).getStyle());
  // Bretter: vorn bis zur Theke, seitlich und hinten ganz hoch
  for (let x = -H + 0.1; x < H; x += 0.2) plank(0.19, TOP - 0.06, 0.05, x, (TOP - 0.06) / 2, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) plank(0.05, EAVE, 0.205, s * H, EAVE / 2, -0.1 - i * 0.21, 0.92);
  b.box('inside', W, EAVE, 0.05, 0, EAVE / 2, -D, '#8a5a34');
  b.box('wood', W - 0.1, 0.05, 0.22, 0, 1.33, -D + 0.18, '#6a4529');
  b.box('wood', W - 0.1, 0.05, 0.22, 0, 1.73, -D + 0.18, '#6a4529');
  b.box('wood', W + 0.24, 0.07, 0.62, 0, TOP, 0.02, '#8a5f3a');
  for (const s of [-1, 1]) b.box('wood', 0.11, EAVE, 0.11, s * (H - 0.02), EAVE / 2, 0.02, '#4a2e1b');
  b.box('wood', W + 0.1, 0.13, 0.1, 0, EAVE - 0.03, 0.02, '#4a2e1b');
  // Giebel mit Schild
  b.add('wood', new THREE.ExtrudeGeometry(polygon([[-H, EAVE], [H, EAVE], [0, RIDGE]]), { depth: 0.05, bevelEnabled: false }), 0, 0, 0, '#5f3c24'); // prettier-ignore
  const sign = new THREE.PlaneGeometry(1.75, 0.275),
    uv = sign.attributes.uv,
    row = NAMES.indexOf(kind);
  for (let i = 0; i < 4; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / NAMES.length);
  b.add('sign', sign, 0, EAVE + 0.24, OVER + 0.03);
  b.box('wood', 1.83, 0.34, 0.03, 0, EAVE + 0.24, OVER + 0.01, '#3a1a12');
  // Dach
  const k = (RIDGE - EAVE) / H,
    X = H + 0.32,
    y0 = EAVE - 0.32 * k,
    len = D + OVER + 0.3;
  b.add('wood', new THREE.ExtrudeGeometry(polygon([[-X, y0], [0, RIDGE], [X, y0], [X, y0 + 0.08], [0, RIDGE + 0.09], [-X, y0 + 0.08]]), { depth: len, bevelEnabled: false }), 0, 0, -D - 0.3, '#3f2918'); // prettier-ignore
  KINDS[kind].goods(b, r);
  // Tannengirlande am Dachrand
  const rim = [];
  for (const s of [-1, 1])
    for (let i = 0; i < 15; i++) {
      const t = i / 15,
        x = s * X * t,
        y = RIDGE + (y0 - RIDGE) * t - 0.02;
      rim.push([x, y, OVER + 0.04]);
      for (let q = 0; q < 9; q++) b.add('fir', new THREE.ConeGeometry(0.02, 0.15, 4), x + (r() - 0.5) * 0.14, y + (r() - 0.5) * 0.11, OVER + 0.02 + (r() - 0.5) * 0.1, r() < 0.5 ? '#1f3d22' : '#2f5a30', { rx: r() * 6, rz: r() * 6 }); // prettier-ignore
    }
  return rim;
}
/** Schneedecke auf dem Dach. */
function roofSnow(b) {
  const H = W / 2,
    k = (RIDGE - EAVE) / H,
    X = H + 0.32,
    y0 = EAVE - 0.32 * k,
    s = new THREE.Shape(),
    t = 0.2;
  s.moveTo(-X, y0 + 0.09);
  s.lineTo(0, RIDGE + 0.1);
  s.lineTo(X, y0 + 0.09);
  s.quadraticCurveTo(X + 0.07, y0 + t * 0.8, X - 0.13, y0 + 0.12 + t);
  s.quadraticCurveTo(0.2, RIDGE + t + 0.06, 0, RIDGE + t + 0.1);
  s.quadraticCurveTo(-0.2, RIDGE + t + 0.06, -X + 0.13, y0 + 0.12 + t);
  s.quadraticCurveTo(-X - 0.07, y0 + t * 0.8, -X, y0 + 0.09);
  b.add('snow', new THREE.ExtrudeGeometry(s, { depth: D + OVER + 0.16, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 8 }), 0, 0, -D - 0.24, '#e6edf6'); // prettier-ignore
}

/**
 * Buden eines Weihnachtsmarkts mit Schild, Ware, Lichtern und Tannengrün.
 * `list`: { at: [x, z], turn, kind, wood, light }, die Theke zeigt bei `turn` 0 nach +z. Arten: gluehwein, lebkuchen, schmuck, maronen, kerzen, wurst, spielzeug.
 * `ground(x, z)`: Höhe, `snowy`: Schnee auf den Dächern, `lights`: so viele der Buden mit `light: true` werfen echtes Licht auf den Boden.
 */
export function createStalls(shared, list, { ground = () => 0, snowy = true, lights = 0 } = {}) {
  const object = new THREE.Group(),
    b = new Batch(),
    r = rng(77),
    points = [],
    warm = [],
    smokes = [];
  let lit = 0;
  list.forEach(({ at: [x, z], turn = 0, kind, wood = '#7a5232', light }, i) => {
    b.at = new THREE.Matrix4().makeRotationY(turn).setPosition(x, ground(x, z), z);
    const at = (p) => new THREE.Vector3(...p).applyMatrix4(b.at);
    points.push(...stall(b, kind, r, wood).map((p) => at(p).toArray()));
    if (snowy) roofSnow(b);
    warm.push(at([0, 1.9, -0.7]));
    if (KINDS[kind].steam) {
      const s = createSmoke(at([-0.65, TOP + 0.45, -0.2]), { color: '#d9d2cc', count: 7, wind: 0.02 });
      s.object.scale.setScalar(0.22);
      smokes.push(s);
      object.add(s.object);
    }
    if (light && lit++ < lights) {
      const l = new THREE.PointLight('#ffae5e', 44, 13, 1.6);
      l.position.copy(at([0, 2.05, 0.9]));
      object.add(l);
    }
  });
  const plain = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, ...o });
  object.add(
    b.build({
      wood: surfaceMaterial(shared, {
        vertexColors: true,
        roughness: 0.85,
        key: 'stall-wood',
        surface:
          'vec4 n = texture2D(uNoise, vec2(vWPos.x + vWPos.z, vWPos.y * .16) * 1.8); col *= .6 + .62 * n.r; totalEmissiveRadiance += col * vec3(1., .6, .3) * .12; bump = n.g * .003;',
      }),
      // Die Rückwand liegt im Schein der Lampen
      inside: plain({ emissive: '#ff9a45', emissiveIntensity: 0.55 }),
      goods: plain({ emissive: '#ffffff', emissiveIntensity: 0 }),
      shiny: plain({ roughness: 0.12, metalness: 0.45 }),
      metal: plain({ roughness: 0.28, metalness: 0.75 }),
      hot: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      fir: plain({ roughness: 1 }),
      snow: plain({ roughness: 0.95 }),
      sign: new THREE.MeshStandardMaterial({
        map: signs(),
        roughness: 0.6,
        emissive: '#ffb060',
        emissiveIntensity: 0.1,
      }),
    }),
  );
  // Ware glänzt im Licht der Bude
  object.traverse((o) => {
    if (o.material?.emissiveIntensity === 0) {
      o.material.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          'totalEmissiveRadiance = diffuseColor.rgb * vec3(1., .72, .45) * .55;',
        );
      };
      o.material.customProgramCacheKey = () => 'stall-goods';
    }
  });
  const bulbs = createBulbs(points, { colors: ['#ffc987'], size: 0.026, glow: 0.42, strength: 0.42 });
  object.add(bulbs.object, createGlow(warm, { color: '#ffa04a', size: 3.4, strength: 0.5 }));
  // Vor jeder Theke ist Platz für zwei, dahinter steht jemand und verkauft
  const spot = ({ at: [x, z], turn = 0 }, side, out) => [x + side * Math.cos(turn) + out * Math.sin(turn), z - side * Math.sin(turn) + out * Math.cos(turn), out > 0 ? turn : turn + Math.PI]; // prettier-ignore
  return {
    object,
    stops: list.flatMap((o) => [-0.95, -0.1, 0.75].map((s) => spot(o, s, 0.85))),
    counters: list.map((o, i) => [...spot(o, i % 2 ? 0.4 : 0.15, -0.72), ground(...o.at)]),
    update(dt, time) {
      bulbs.update(time);
      for (const s of smokes) s.update(dt);
    },
  };
}
