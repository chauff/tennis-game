import * as THREE from 'three';
import { surfaceMaterial } from '../core/materials.js';
import { rng } from '../core/noise.js';
import { COURT, createNet, netHeight } from '../world/court.js';

/** Legt eine Form an viele Stellen und macht ein einziges Netz daraus, damit alles mit den Maschen nachgibt. `places`: [x, y, z, Drehung um z, Größe]. */
function scatter(shape, places) {
  const p = shape.attributes.position,
    n = shape.attributes.normal,
    pos = [],
    nor = [],
    ix = [],
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    v = new THREE.Vector3();
  places.forEach(([x, y, z, turn = 0, size = 1], i) => {
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(0, 0, turn)), new THREE.Vector3(size, size, size));
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k).applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, k).applyQuaternion(q);
      nor.push(v.x, v.y, v.z);
    }
    for (const k of shape.index.array) ix.push(k + i * p.count);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(ix);
  return g;
}

/** Ein Seil entlang des Netzes in Höhe `y(x)`. */
function line(y, radius) {
  const X = COURT.postX,
    at = Array.from({ length: 33 }, (_, i) => {
      const x = -X + (i / 32) * 2 * X;
      return new THREE.Vector3(x, y(x), 0);
    });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at), 96, radius, 7);
}

const mat = (color, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }),
  brass = () => mat('#c99a3f', 0.28, 0.85),
  tube = (r0, r1, h, y, n = 20) => new THREE.CylinderGeometry(r1, r0, h, n).translate(0, y, 0);

/** Pfosten, gebaut um ihren Fußpunkt. Jede Funktion liefert [[Form, Material], …]. */
const POSTS = {
  /** Rundholz mit umwickeltem Seil. */
  timber: (shared, { color = '#6a4e36', rope = '#b79c6c' }) => {
    const wood = surfaceMaterial(shared, {
      color,
      roughness: 0.85,
      key: 'netpost-wood',
      surface:
        'vec4 n = texture2D(uNoise, vec2(vWPos.x * 3. + vWPos.z * 5., vWPos.y * .5)); col *= .72 + .55 * n.r; col = mix(col, col * .5, smoothstep(.62, .7, n.g)); bump = n.r * .006;',
    });
    const coil = [];
    for (let i = 0; i < 6; i++) coil.push(new THREE.TorusGeometry(0.078, 0.014, 6, 20).rotateX(1.5708 + 0.05).translate(0, 0.9 + i * 0.025, 0)); // prettier-ignore
    return [[tube(0.082, 0.07, 1.2, 0.6, 16), wood], ...coil.map((g) => [g, mat(rope, 0.95)])];
  },
  /** Vom Meer glatt geschliffenes Treibholz, krumm und grau. */
  driftwood: (shared, { side = 1 }) => {
    const wood = surfaceMaterial(shared, {
      color: '#a89a85',
      roughness: 0.9,
      key: 'netpost-drift',
      surface:
        'vec4 n = texture2D(uNoise, vec2(vWPos.x * 6. + vWPos.z * 4., vWPos.y * .45)); col *= .62 + .7 * n.r; bump = n.r * .01;',
    });
    const at = [
      [0, -0.1, 0],
      [0.03, 0.35, 0.02],
      [-0.015, 0.75, -0.015],
      [0.03, 1.1, 0.01],
      [0.075, 1.36, -0.03],
    ].map(([x, y, z]) => new THREE.Vector3(x * side, y, z));
    const trunk = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at), 20, 0.066, 10),
      branch = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([[0, 0.98, 0], [0.1, 1.12, 0.03], [0.22, 1.2, 0.02]].map(([x, y, z]) => new THREE.Vector3(x * side, y, z))), // prettier-ignore
        8,
        0.026,
        7,
      ),
      coil = [0, 1, 2, 3].map((i) => new THREE.TorusGeometry(0.076, 0.013, 6, 18).rotateX(1.6).translate(0.02 * side, 1.0 + i * 0.024, 0)); // prettier-ignore
    return [
      [trunk, wood],
      [new THREE.SphereGeometry(0.066, 10, 8).translate(0.075 * side, 1.36, -0.03), wood],
      [branch, wood],
      ...coil.map((g) => [g, mat('#3d8f7d', 0.9)]),
      // Eine Boje baumelt daran
      [
        new THREE.SphereGeometry(0.115, 18, 14).scale(1, 1.15, 1).translate(0.16 * side, 0.62, 0.05),
        mat('#e2571f', 0.45),
      ],
      [tube(0.006, 0.006, 0.4, 0.95, 5).translate(0.16 * side, 0, 0.05), mat('#3d8f7d')],
    ];
  },
  /** Messing mit Fuß und Kugel. */
  brass: () => {
    const m = brass();
    return [
      [tube(0.045, 0.045, 1.08, 0.54), m],
      [tube(0.12, 0.07, 0.06, 0.03), m],
      [tube(0.06, 0.06, 0.03, 1.05), m],
      [new THREE.SphereGeometry(0.062, 20, 14).translate(0, 1.13, 0), m],
    ];
  },
  /** Gusseisen wie die alten Straßenpoller, mit goldener Spitze. */
  iron: () => {
    const m = mat('#15191b', 0.42, 0.35);
    return [
      [tube(0.1, 0.075, 0.26, 0.13, 8), m],
      [tube(0.052, 0.044, 0.86, 0.66, 16), m],
      ...[0.28, 0.62, 1.02].map((y) => [tube(0.068, 0.068, 0.035, y), m]),
      [new THREE.SphereGeometry(0.06, 16, 12).scale(1, 1.25, 1).translate(0, 1.12, 0), m],
      [new THREE.ConeGeometry(0.026, 0.09, 12).translate(0, 1.22, 0), brass()],
    ];
  },
  /** Birkenstamm mit Schneehaube. */
  birch: (shared) => [
    [
      tube(0.072, 0.066, 1.16, 0.58, 16),
      surfaceMaterial(shared, {
        color: '#dcd8cf',
        roughness: 0.8,
        key: 'netpost-birch',
        surface:
          'float a = atan(vWNor.x, vWNor.z); vec4 n = texture2D(uNoise, vec2(a * .22, vWPos.y * 3.1)), m = texture2D(uNoise, vec2(a * .1, vWPos.y * .6)); col = mix(col, vec3(.05, .045, .04), smoothstep(.6, .68, n.r) * .9); col = mix(col, vec3(.16, .12, .09), smoothstep(.62, .75, m.g));',
      }),
    ],
    [
      new THREE.SphereGeometry(0.085, 16, 10, 0, 6.3, 0, 1.7).scale(1, 0.75, 1).translate(0, 1.15, 0),
      mat('#f4f7fb', 0.9),
    ],
  ],
  /** Kleine Säule aus Travertin mit Fuß und Kapitell. */
  column: (shared) => {
    const stone = surfaceMaterial(shared, {
        color: '#d2c09c',
        roughness: 0.85,
        key: 'netpost-stone',
        surface:
          'vec4 n = texture2D(uNoise, vec2(vWPos.x + vWPos.z, vWPos.y * 4.) * .7); col *= .8 + .35 * n.r; col = mix(col, col * .5, smoothstep(.68, .74, n.g)); bump = n.r * .004;',
      }),
      box = (s, h, y) => new THREE.BoxGeometry(s, h, s).translate(0, y, 0);
    return [
      [box(0.26, 0.09, 0.045), stone],
      [tube(0.115, 0.095, 0.06, 0.12), stone],
      [tube(0.08, 0.07, 0.86, 0.56, 14), stone],
      [tube(0.075, 0.11, 0.07, 1.02), stone],
      [box(0.23, 0.05, 1.08), stone],
      [new THREE.SphereGeometry(0.06, 16, 12).translate(0, 1.15, 0), brass()],
    ];
  },
  /** Messing, darauf ein kleiner Heißluftballon als Knauf. */
  ballon: (shared, { color = '#c4302b' }) => {
    const m = brass(),
      gores = new THREE.SphereGeometry(0.15, 32, 20),
      p = gores.attributes.position,
      c = [],
      [a, b] = [new THREE.Color(color), new THREE.Color('#fbf3df')];
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 0.15,
        k = y < 0 ? 1 - 0.42 * y * y : 1,
        turn = Math.floor(((Math.atan2(p.getX(i), p.getZ(i)) / Math.PI + 1) / 2) * 12 + 0.01);
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * (y < 0 ? 1.25 : 1) + 1.52, p.getZ(i) * k);
      const q = turn % 2 ? a : b;
      c.push(q.r, q.g, q.b);
    }
    gores.computeVertexNormals();
    gores.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return [
      [tube(0.045, 0.04, 1.12, 0.56), m],
      [tube(0.13, 0.07, 0.06, 0.03), m],
      [tube(0.055, 0.062, 0.09, 1.15), mat('#8a5a30', 0.8)],
      ...[0, 1, 2, 3].map((i) => [tube(0.05, 0.004, 0.2, 1.27, 4).rotateY(i * 1.57), mat('#6d5a3a')]),
      [gores, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })],
    ];
  },
  /** Gusseisen und Messing, oben eine kleine Signallaterne. */
  signal: (shared, { side = 1 }) => {
    const iron = mat('#1d2430', 0.42, 0.4),
      m = brass();
    return [
      [tube(0.1, 0.06, 0.1, 0.05), iron],
      [tube(0.042, 0.042, 1.1, 0.6), iron],
      [tube(0.06, 0.06, 0.03, 0.14), m],
      [tube(0.06, 0.06, 0.03, 1.08), m],
      [new THREE.BoxGeometry(0.17, 0.2, 0.17).translate(0, 1.26, 0), iron],
      [new THREE.ConeGeometry(0.14, 0.09, 4).rotateY(0.785).translate(0, 1.4, 0), m],
      ...[0, 1, 2, 3].map((i) => [
        new THREE.CylinderGeometry(0.055, 0.055, 0.012, 20)
          .rotateX(1.5708)
          .translate(0, 1.26, 0.09)
          .rotateY(i * 1.5708),
        new THREE.MeshStandardMaterial({ color: side > 0 ? '#ff5a3a' : '#5affa0', emissive: side > 0 ? '#ff3a1a' : '#1affa0', emissiveIntensity: 1.6, roughness: 0.2 }), // prettier-ignore
      ]),
    ];
  },
  /** Weiß und rot geringelter Pfahl aus dem Hafen. */
  harbour: () => [
    ...[0, 1, 2, 3, 4].map((i) => [
      tube(0.062, 0.062, 0.24, 0.12 + i * 0.24),
      mat(i % 2 ? '#f1efe8' : '#b32a24', 0.45),
    ]),
    [new THREE.SphereGeometry(0.064, 18, 10, 0, 6.3, 0, 1.57).translate(0, 1.2, 0), mat('#b32a24', 0.45)],
  ],
};

const fill = (c, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
  },
  zigzag = (c, w, y, high, n, color, thick) => {
    c.strokeStyle = color;
    c.lineWidth = thick;
    c.beginPath();
    for (let i = -1; i <= n * 2 + 1; i++) c.lineTo((i / (n * 2)) * w, y + (i % 2 ? -high : high));
    c.stroke();
  };

/** Bänder für die Oberkante. Ein Stück ist viermal so lang wie hoch und wiederholt sich. */
const RIBBONS = {
  tartan(c, w, h) {
    fill(c, w, h, '#1d3f36');
    const s = h;
    for (let x = 0; x < w; x += s) {
      for (const [at, wide, color] of [
        [0, 0.28, 'rgba(178,32,34,.92)'],
        [0.42, 0.18, 'rgba(18,30,66,.85)'],
        [0.82, 0.05, 'rgba(240,214,110,.95)'],
      ]) {
        c.fillStyle = color;
        c.fillRect(x + at * s, 0, wide * s, h);
        c.globalAlpha = 0.6;
        c.fillRect(0, at * h, w, wide * h);
        c.globalAlpha = 1;
      }
    }
    // Köper: feine schräge Fäden
    c.strokeStyle = 'rgba(0,0,0,.14)';
    c.lineWidth = 1.5;
    for (let x = -h; x < w; x += 5) {
      c.beginPath();
      c.moveTo(x, h);
      c.lineTo(x + h, 0);
      c.stroke();
    }
  },
  sami(c, w, h) {
    fill(c, w, h, '#b3231f');
    for (const y of [0.08, 0.92]) {
      c.fillStyle = '#1f3f94';
      c.fillRect(0, h * y - 5, w, 10);
    }
    zigzag(c, w, h / 2, h * 0.2, 6, '#f5f1e4', 6);
    c.fillStyle = '#f2c230';
    for (let i = 0; i < 12; i++) {
      c.beginPath();
      c.arc(((i + 0.5) / 12) * w, h * (i % 2 ? 0.34 : 0.66), 4, 0, 7);
      c.fill();
    }
  },
  /** Mäander in Gold auf dunklem Rot. */
  meander(c, w, h) {
    fill(c, w, h, '#7d1c1f');
    c.strokeStyle = c.fillStyle = '#e0b04a';
    c.lineWidth = 5;
    c.fillRect(0, 2, w, 5);
    c.fillRect(0, h - 7, w, 5);
    const n = 5,
      s = w / n,
      t = 14,
      b = h - 14;
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const x = i * s;
      c.moveTo(x, b);
      for (const [u, v] of [
        [0.08, b],
        [0.08, t],
        [0.8, t],
        [0.8, b - 10],
        [0.36, b - 10],
        [0.36, (t + b) / 2 - 2],
        [0.56, (t + b) / 2 - 2],
      ])
        c.lineTo(x + u * s, v);
      c.moveTo(x + 0.08 * s, b);
      c.lineTo(x + s, b);
    }
    c.stroke();
  },
  edelweiss(c, w, h) {
    fill(c, w, h, '#a8231f');
    c.fillStyle = '#1f5a38';
    c.fillRect(0, 0, w, 7);
    c.fillRect(0, h - 7, w, 7);
    for (let i = 0; i < 4; i++) {
      const x = ((i + 0.5) / 4) * w,
        y = h / 2;
      c.fillStyle = '#f7f5ec';
      for (let k = 0; k < 8; k++) {
        c.beginPath();
        c.ellipse(x + Math.cos(k * 0.785) * 11, y + Math.sin(k * 0.785) * 11, 11, 4.2, k * 0.785, 0, 7);
        c.fill();
      }
      c.fillStyle = '#e5b93a';
      c.beginPath();
      c.arc(x, y, 6, 0, 7);
      c.fill();
    }
  },
  /** Blaue Kreuze auf weißem Leinen, dazwischen kleine Webmuster. */
  leinen(c, w, h) {
    fill(c, w, h, '#f7f5ee');
    c.fillStyle = '#1f4f9c';
    c.fillRect(0, 0, w, 6);
    c.fillRect(0, h - 6, w, 6);
    for (let i = 0; i < 4; i++) {
      const x = (i / 4) * w;
      c.fillRect(x + w * 0.03, h * 0.42, w * 0.13, h * 0.18);
      c.fillRect(x + w * 0.065, h * 0.16, w * 0.03, h * 0.7);
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        const u = x + w * (0.18 + k * 0.024);
        c.moveTo(u, h * 0.3);
        c.lineTo(u + w * 0.012, h * 0.51);
        c.lineTo(u, h * 0.72);
        c.lineTo(u - w * 0.012, h * 0.51);
        c.fill();
      }
    }
  },
  /** Flaggen aus dem Hafen. */
  signals(c, w, h) {
    const n = 4,
      s = w / n,
      [red, blue, yellow, white] = ['#c62a26', '#1c3f8f', '#f0c22c', '#f4f2ea'],
      box = (color, x, y, a, b) => {
        c.fillStyle = color;
        c.fillRect(x, y, a, b);
      };
    [
      (x) => (box(blue, x, 0, s, h), box(white, x + s * 0.32, h * 0.3, s * 0.36, h * 0.4)),
      (x) => (box(yellow, x, 0, s / 2, h), box(red, x + s / 2, 0, s / 2, h)),
      (x) => {
        box(white, x, 0, s, h);
        box(red, x + s * 0.4, 0, s * 0.2, h);
        box(red, x, h * 0.38, s, h * 0.24);
      },
      (x) => (box(blue, x, 0, s, h), box(yellow, x, h * 0.3, s, h * 0.4)),
    ].forEach((f, i) => f(i * s));
  },
  /** Weiße Punkte auf Rot wie bei einem Flamencokleid, unten eine Rüsche. */
  lunares(c, w, h) {
    fill(c, w, h, '#c81f2c');
    c.fillStyle = '#fbf6ec';
    for (let i = 0; i < 9; i++)
      for (const [k, y] of [0.24, 0.62].entries()) {
        c.beginPath();
        c.arc(((i + (k ? 0.5 : 0)) / 9) * w, h * y, 6.2, 0, 7);
        c.fill();
      }
    c.fillRect(0, h - 7, w, 7);
  },
  /** Cremeweiß mit zwei goldenen Paspeln. */
  piped(c, w, h) {
    fill(c, w, h, '#fbf8ef');
    c.fillStyle = '#c99a3f';
    c.fillRect(0, h * 0.14, w, 5);
    c.fillRect(0, h * 0.8, w, 5);
  },
  /** Rot-weiß kariert wie eine Bistrotischdecke. */
  karo(c, w, h) {
    fill(c, w, h, '#fbf6ea');
    c.fillStyle = 'rgba(190,28,36,.62)';
    const s = h / 4;
    for (let x = 0; x < w; x += s * 2) c.fillRect(x, 0, s, h);
    for (let y = 0; y < h; y += s * 2) c.fillRect(0, y, w, s);
  },
  /** Zacken in den Farben der Ballons. */
  zacken(c, w, h) {
    fill(c, w, h, '#fbf3df');
    zigzag(c, w, h * 0.5, h * 0.3, 5, '#c4302b', 13);
    zigzag(c, w, h * 0.5 + 15, h * 0.3, 5, '#e2a62a', 6);
    zigzag(c, w, h * 0.5 - 15, h * 0.3, 5, '#14606b', 6);
  },
  /** Nachtblau mit goldener Borte und Sternen wie ein alter Luxuszug. */
  salon(c, w, h) {
    fill(c, w, h, '#16254a');
    c.fillStyle = '#d9ac52';
    c.fillRect(0, 5, w, 4);
    c.fillRect(0, h - 9, w, 4);
    for (let i = 0; i < 4; i++) {
      const x = ((i + 0.5) / 4) * w;
      c.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * 6.2832,
          r = k % 2 ? 5 : k % 4 ? 11 : 17;
        c.lineTo(x + Math.sin(a) * r, h / 2 - Math.cos(a) * r);
      }
      c.fill();
    }
  },
  /** Klaviertasten: je sieben weiße mit den fünf schwarzen darüber. */
  keys(c, w, h) {
    fill(c, w, h, '#fbf6ea');
    const s = w / 14;
    c.fillStyle = '#b9ae9a';
    for (let i = 0; i <= 14; i++) c.fillRect(i * s - 1, 0, 2, h);
    c.fillStyle = '#0e0b0b';
    for (let o = 0; o < 2; o++)
      for (const k of [1, 2, 4, 5, 6]) c.fillRect((o * 7 + k) * s - s * 0.3, 0, s * 0.6, h * 0.62);
  },
};
/** Gedrehtes Seil in zwei Farben als Band. */
const twisted = (a, b) => (c, w, h) => {
  fill(c, w, h, a);
  c.strokeStyle = b;
  c.lineWidth = 10;
  for (let x = -h * 2; x < w + h; x += 32) {
    c.beginPath();
    c.moveTo(x, h + 4);
    c.bezierCurveTo(x + 14, h * 0.7, x + 18, h * 0.3, x + 32, -4);
    c.stroke();
  }
  const round = c.createLinearGradient(0, 0, 0, h);
  for (const [t, o] of [
    [0, 0.05],
    [0.3, 0],
    [1, 0.55],
  ])
    round.addColorStop(t, `rgba(20,10,0,${o})`);
  fill(c, w, h, round);
};

/** Schwimmer aus Kork am Kopfseil und Blei am Grundseil. */
function corks(g) {
  const X = COURT.postX - 0.2,
    n = Math.round((2 * X) / 0.36),
    r = rng(4),
    cork = [],
    bright = [],
    lead = [];
  for (let i = 0; i <= n; i++) {
    const x = -X + (i / n) * 2 * X;
    (i % 5 === 2 ? bright : cork).push([x, netHeight(x) - 0.012, 0, (r() - 0.5) * 0.14, 0.9 + r() * 0.25]);
    lead.push([x + 0.1, 0.045, 0, 0, 1]);
  }
  const add = (geo, m) => {
    g.userData.soften(m);
    const o = new THREE.Mesh(geo, m);
    o.castShadow = true;
    g.add(o);
  };
  const float = new THREE.CapsuleGeometry(0.038, 0.075, 4, 12).rotateZ(Math.PI / 2);
  add(scatter(float, cork), mat('#b98a56', 0.92));
  add(scatter(float, bright), mat('#e2571f', 0.5));
  add(scatter(new THREE.SphereGeometry(0.02, 8, 6), lead), mat('#5a6066', 0.5, 0.4));
  add(
    line((x) => netHeight(x) - 0.012, 0.012),
    mat('#2f7f6f', 0.9),
  );
  add(
    line(() => 0.045, 0.009),
    mat('#2f7f6f', 0.9),
  );
}

/** Karabiner und farbige Endknoten, damit man dem Netz das Kletterseil ansieht. */
function carabiners(g) {
  const X = COURT.postX,
    ring = new THREE.TorusGeometry(0.045, 0.009, 8, 20).scale(0.72, 1.25, 1),
    m = mat('#c9d0d6', 0.25, 0.8);
  g.userData.soften(m);
  g.add(
    new THREE.Mesh(
      scatter(ring, [-1, 1].flatMap((s) => [[s * (X - 0.12), COURT.netPost - 0.05, 0.02, s * 1.2], [s * (X - 0.12), 0.5, 0.02, s * 1.2], [s * (X - 0.12), 0.12, 0.02, s * 1.2]])), // prettier-ignore
      m,
    ),
  );
}

/** Netze, die zu einem Ort passen. `net`: Einstellungen für `createNet`, `post`: Bauart der Pfosten, `extra`: was noch daran hängt. */
export const NETS = {
  /** Grobes Tauwerk vom Bootssteg. */
  tau: { net: { wear: 0.3, cord: '#7f6a45', cell: 0.13, thick: 4.4, ribbon: twisted('#c2a873', '#7d6436'), band: '#b79c6c', bandHeight: 0.07 }, post: ['timber', { color: '#5a4a3c' }] }, // prettier-ignore
  tartan: {
    net: { wear: 0.1, cord: '#16201c', ribbon: RIBBONS.tartan, band: '#1d3f36', bandHeight: 0.095, glow: 0.14 },
    post: ['iron'],
  },
  samisch: {
    net: { wear: 0.1, cord: '#241d1a', ribbon: RIBBONS.sami, band: '#b3231f', bandHeight: 0.09 },
    post: ['birch'],
  },
  fischernetz: { net: { wear: 0.3, mesh: 'diamond', cord: '#1a5e51', cell: 0.155, thick: 4.4, bandHeight: 0 }, post: ['driftwood'], extra: corks }, // prettier-ignore
  riviera: {
    net: { wear: 0, cord: '#1d2a22', ribbon: RIBBONS.piped, band: '#fbf8ef', bandHeight: 0.075 },
    post: ['brass'],
  },
  roemisch: { net: { wear: 0.1, cord: '#3a2c1e', thick: 2.8, ribbon: RIBBONS.meander, band: '#7d1c1f', bandHeight: 0.1 }, post: ['column'] }, // prettier-ignore
  saiten: { net: { wear: 0, mesh: 'strings', cord: '#ffdf9a', cell: 0.06, thick: 3.6, ribbon: RIBBONS.keys, band: '#fbf6ea', bandHeight: 0.1, glow: 0.4 }, post: ['brass'] }, // prettier-ignore
  kletterseil: { net: { wear: 0.15, cord: '#27517f', cell: 0.17, thick: 3.8, ribbon: twisted('#f08a24', '#8e2f16'), band: '#f08a24', bandHeight: 0.07 }, post: ['timber', { color: '#5b4430', rope: '#f08a24' }], extra: carabiners }, // prettier-ignore
  edelweiss: { net: { wear: 0, cord: '#2a2018', ribbon: RIBBONS.edelweiss, band: '#a8231f', bandHeight: 0.095 }, post: ['timber', { color: '#7a5434', rope: '#a8231f' }] }, // prettier-ignore
  tanzboden: { net: { wear: 0.05, cord: '#22303f', ribbon: RIBBONS.leinen, band: '#f7f5ee', bandHeight: 0.1 }, post: ['timber', { color: '#e4ddce', rope: '#1f4f9c' }] }, // prettier-ignore
  hafen: { net: { wear: 0.1, cord: '#1c2430', cell: 0.12, thick: 3, ribbon: RIBBONS.signals, band: '#f4f2ea', bandHeight: 0.105 }, post: ['harbour'] }, // prettier-ignore
  ballonfahrt: { net: { wear: 0.1, cord: '#5b4426', cell: 0.15, thick: 3.6, ribbon: RIBBONS.zacken, band: '#fbf3df', bandHeight: 0.1 }, post: ['ballon'] }, // prettier-ignore
  bistro: { net: { wear: 0, cord: '#f3efe4', cell: 0.13, thick: 3, ribbon: RIBBONS.karo, band: '#fbf6ea', bandHeight: 0.095 }, post: ['iron'] }, // prettier-ignore
  gepaecknetz: { net: { wear: 0.1, mesh: 'diamond', cord: '#c9a35a', cell: 0.13, thick: 3.2, ribbon: RIBBONS.salon, band: '#16254a', bandHeight: 0.1 }, post: ['signal'] }, // prettier-ignore
  spitze: { net: { wear: 0, mesh: 'lace', cord: '#fffaf0', cell: 0.19, thick: 2.2, ribbon: RIBBONS.lunares, band: '#c81f2c', bandHeight: 0.095 }, post: ['brass'] }, // prettier-ignore
};

/** Tennisnetz im Stil eines Orts, `name` aus `NETS`. Es beult sich aus wie jedes andere (`createNet`). */
export function createThemedNet(shared, name) {
  const { net, post, extra } = NETS[name],
    g = createNet(shared, { ...net, post: null });
  for (const side of [-1, 1])
    for (const [geo, m] of POSTS[post[0]](shared, { ...post[1], side })) {
      const o = new THREE.Mesh(geo.translate(side * COURT.postX, 0, 0), m);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
    }
  extra?.(g);
  return g;
}
