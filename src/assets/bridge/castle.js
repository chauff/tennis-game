import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { fbm, rng } from '../../core/noise.js';
import { Batch } from '../street/batch.js';

const V2 = (x, y) => new THREE.Vector2(x, y);

/** Wand mit ausgebrochener Oberkante und Reihen von Fensteröffnungen, durch die man hindurchsieht. */
function ruinWall(w, h, { rows, cols, jag = 2, sill = 2.4, win = [1.5, 2.9], arch = false, seed = 1 }) {
  const s = new THREE.Shape([V2(0, 0), V2(w, 0)]),
    n = Math.round(w / 0.8);
  for (let i = 0; i <= n; i++) {
    const x = w - (i / n) * w;
    s.lineTo(x, h - jag * fbm(x * 0.35 + seed * 9, seed, 3) - (i % 2 ? 0.25 : 0));
  }
  const storey = (h - jag) / rows;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x = ((i + 0.5) / cols) * w,
        y = j * storey + sill * (storey / 5.4),
        [a, b] = [win[0] / 2, Math.min(win[1], storey * 0.62)],
        q = [V2(x - a, y), V2(x + a, y)];
      if (arch)
        for (let k = 0; k <= 8; k++) q.push(V2(x + Math.cos((k / 8) * Math.PI) * a, y + b - a + Math.sin((k / 8) * Math.PI) * a)); // prettier-ignore
      else q.push(V2(x + a, y + b), V2(x - a, y + b));
      s.holes.push(new THREE.Path(q));
    }
  return new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: false }).translate(0, 0, -1.5);
}
/** Runder oder achteckiger Turm, oben ausgebrochen. */
function ruinTower(r0, h, { seg = 32, jag = 4, seed = 1, gap = 0 }) {
  const g = new THREE.CylinderGeometry(r0, r0 * 1.04, h, seg, 10, true),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h + 0.5,
      a = Math.atan2(p.getX(i), p.getZ(i)),
      bite = gap * Math.max(0, Math.cos(a - 0.9)) ** 3;
    p.setY(i, h * t * (1 - t * (bite + (jag / h) * fbm(a * 2 + 8, seed, 3))));
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Schlossruine aus rotem Sandstein nach dem Vorbild des Heidelberger Schlosses, gut 110 m breit: Terrasse mit Bögen, Friedrichsbau mit Dach, leere Fassaden, gesprengter Turm.
 * Mitte der Terrassenkante im Ursprung, Blick nach +z. `lit` 0..1: Flutlicht von unten und Licht in den Fenstern, `snowy`: weiße Dächer kommen vom Wetter.
 */
export function createCastle(shared, { lit = 0, stone = '#9c7a6c', roof = '#4a4d57' } = {}) {
  const b = new Batch(),
    r = rng(3),
    tone = (k) => new THREE.Color(stone).multiplyScalar(k * (0.94 + r() * 0.12)).getStyle(),
    windows = (x, y, w, rows, cols, h, z, share) => {
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++)
          b.box(r() < share ? 'lamp' : 'dark', 1.35, h * 0.55, 0.12, x + ((i + 0.5) / cols) * w, y + (j + 0.52) * h, z + 0.04, '#ffffff'); // prettier-ignore
    };
  // Stützmauer und Altan mit großen Bögen
  b.add('stone', ruinWall(104, 15, { rows: 1, cols: 13, jag: 0.4, sill: 3.2, win: [4.2, 8], arch: true }), -52, -15, 0.8, tone(0.82)); // prettier-ignore
  b.box('stone', 104, 15, 1, 0, -7.5, -3, tone(0.4));
  b.box('stone', 105, 1.1, 5, 0, 0.1, -1.6, tone(1.05));
  for (let i = 0; i < 14; i++) b.box('stone', 1.4, 16, 2.6, -52 + i * 8, -8, 1.2, tone(0.9));
  // Friedrichsbau: der einzige mit Dach, zwei geschwungene Giebel
  b.box('stone', 25, 19, 15, -7, 9.5, -11, tone(1.08));
  windows(-19.5, 0.8, 25, 4, 8, 4.6, -3.5, 0.55);
  for (let j = 1; j < 5; j++) b.box('stone', 25.6, 0.5, 0.7, -7, j * 4.6 + 0.4, -3.3, tone(1.2));
  for (let i = 0; i < 9; i++) b.box('stone', 0.6, 19, 0.5, -19.5 + (i * 25) / 8, 9.5, -3.35, tone(1.16));
  const saddle = new THREE.Shape([V2(-8.2, 0), V2(8.2, 0), V2(0, 8.4)]);
  b.add('slate', new THREE.ExtrudeGeometry(saddle, { depth: 25.6, bevelEnabled: false }), -19.8, 19, -11, roof, {
    ry: Math.PI / 2,
  });
  for (const x of [-13.4, -0.8]) {
    const g = new THREE.Shape([V2(-5, 0), V2(5, 0), V2(4.6, 2.4), V2(3, 3.2), V2(2.8, 5), V2(1.4, 6), V2(1, 8), V2(0, 9.2), V2(-1, 8), V2(-1.4, 6), V2(-2.8, 5), V2(-3, 3.2), V2(-4.6, 2.4)]); // prettier-ignore
    b.add('stone', new THREE.ExtrudeGeometry(g, { depth: 1, bevelEnabled: false }), x, 19, -4.4, tone(1.15));
    windows(x - 2.6, 19.6, 5.2, 1, 2, 3.4, -3.3, 0.5);
    b.add('slate', new THREE.ExtrudeGeometry(new THREE.Shape([V2(-3.6, 0), V2(3.6, 0), V2(0, 7.6)]), { depth: 7, bevelEnabled: false }), x, 19, -11.3, roof); // prettier-ignore
  }
  // Englischer Bau links, Gläserner Saalbau und Ottheinrichsbau rechts: leere Fassaden
  b.add('stone', ruinWall(23, 17, { rows: 2, cols: 6, jag: 2.6, win: [1.7, 5], seed: 2 }), -44, 0, -5, tone(0.98));
  b.add('stone', ruinWall(16, 21, { rows: 3, cols: 5, jag: 2, seed: 4 }), 6.5, 0, -7, tone(1.02));
  b.add('stone', ruinWall(30, 23, { rows: 3, cols: 9, jag: 3.4, win: [1.5, 3.6], seed: 5 }), 21, 0, -14, tone(1.06));
  for (const q of [0.33, 0.66]) b.box('stone', 30, 0.6, 0.8, 36, 23 * q - 1, -13.6, tone(1.2));
  b.add('stone', ruinWall(30, 16, { rows: 3, cols: 9, jag: 5, seed: 7 }), 21, 0, -26, tone(0.6));
  // Dicker Turm ganz links, Glockenturm rechts vorn, gesprengter Turm rechts
  b.add('stone', ruinTower(9.5, 25, { jag: 5, seed: 2, gap: 0.35 }), -54, -9, -8, tone(1));
  b.add('stone', ruinTower(8.6, 24, { jag: 4, seed: 2, gap: 0.3 }), -54, -9, -8, tone(0.45));
  b.add('stone', ruinTower(5.8, 26, { seg: 24, jag: 0.4, seed: 3 }), 20, -7, -4.5, tone(1.05));
  b.add('stone', ruinTower(5.2, 14, { seg: 8, jag: 3, seed: 6, gap: 0.15 }), 20, 19, -4.5, tone(1.1));
  b.add('stone', new THREE.CylinderGeometry(6.4, 5.9, 1.1, 24), 20, 19, -4.5, tone(1.2));
  for (let i = 0; i < 5; i++)
    b.box('dark', 1.3, 4.6, 0.6, 20 + Math.sin(-1 + i * 0.6) * 5, 25.5, -4.5 + Math.cos(-1 + i * 0.6) * 5, '#ffffff', { ry: -1 + i * 0.6 }); // prettier-ignore
  b.add('stone', ruinTower(8.2, 22, { jag: 7, seed: 9, gap: 0.55 }), 56, -8, -14, tone(0.95));
  b.box('stone', 7, 24, 7, 51, 10, -20, tone(1));
  b.add('slate', new THREE.ConeGeometry(5.6, 8, 4), 51, 26, -20, roof, { ry: Math.PI / 4 });
  windows(47.5, 12, 7, 2, 2, 5, -16.5, 0.5);

  const object = b.build(
    {
      stone: surfaceMaterial(shared, {
        vertexColors: true,
        roughness: 0.95,
        side: THREE.DoubleSide,
        key: 'castle-stone',
        pars: 'varying vec3 vL; uniform float uLit;',
        vertexPars: 'varying vec3 vL;',
        vertex: 'vL = position;',
        uniforms: { uLit: { value: lit } },
        surface: /* glsl */ `
        vec4 n = texture2D(uNoise, vL.xy * .035 + vL.z * .02), f = texture2D(uNoise, vL.xy * vec2(.09, .3) + vL.z * .1);
        col *= .7 + .4 * n.r + .3 * f.g; col = mix(col, col * vec3(.5, .48, .5), smoothstep(.55, .75, n.g) * .6); col = mix(col, vec3(.8, .83, .88), uSnow * smoothstep(.5, .8, vWNor.y));
        col *= .75 + .25 * smoothstep(-.2, .9, vWNor.z);
        // Scheinwerfer stehen am Fuß der Mauern und strahlen nach oben
        float foot = vL.y < 0. ? (vL.y + 15.) : vL.y, beams = .55 + .45 * sin(vL.x * .55) * sin(vL.x * .23 + 1.);
        totalEmissiveRadiance += col * vec3(1., .56, .27) * uLit * (.1 + 1.9 * exp(-foot * .15) * beams) * smoothstep(-.5, .3, vWNor.z + .25);`,
      }),
      slate: surfaceMaterial(shared, {
        vertexColors: true,
        roughness: 0.8,
        key: 'castle-slate',
        surface: 'col = mix(col, vec3(.8,.83,.88), uSnow * .85);',
      }),
      dark: new THREE.MeshStandardMaterial({ color: '#141217', roughness: 0.4 }),
      lamp: new THREE.MeshStandardMaterial({
        color: '#2a2320',
        roughness: 0.4,
        emissive: '#ffb765',
        emissiveIntensity: lit * 3.2,
      }),
    },
    { shadow: false },
  );
  return object;
}
