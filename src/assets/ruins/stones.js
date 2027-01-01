import * as THREE from 'three';
import { MIRROR_GLSL } from '../../world/mirror.js';
import { surfaceMaterial } from '../../core/materials.js';
import { rng, clamp } from '../../core/noise.js';
import { COURT, linesGLSL } from '../../world/court.js';

/**
 * Boden aus großen Platten in versetzten Reihen, von geraden Terrassenplatten bis zu alten, krummen Straßensteinen. Bild und Physik benutzen dieselbe Liste: Jede Platte kann einzeln
 * zu Lava werden, und mit `rough` hat jede eine feste Neigung und Härte, dann verspringen die Bälle.
 * `at(x, z)` liefert die Platte unter einem Punkt, `slope(x, z)` ihre Schräge dort für die Ballphysik.
 */
export class StoneField {
  /** `cell`: mittlere Plattengröße [x, z] in Metern, `jitter`: 0 = alle gleich groß, 1 = sehr verschieden, `rough`: wie stark Bälle verspringen (0 = gar nicht).
   * `sway`: 0 = schnurgerade Fugen und rechte Winkel, 1 = krumm und schief wie in einer alten Straße, `turn`: Drehung der Reihen, `corner`: Halbmesser der Ecken in Metern. */
  constructor({
    cell = [0.92, 0.8],
    x = 6.6,
    z = [-52, 30],
    jitter = 1,
    rough = 1,
    sway = 1,
    turn = 0.24 * sway,
    corner = 0.17,
    seed = 11,
  } = {}) {
    const r = rng(seed),
      byte = (v) => Math.round(255 * (0.5 + jitter * (r() - 0.5) * v));
    this.cell = cell;
    Object.assign(this, { sway, corner, cos: Math.cos(turn), sin: Math.sin(turn) });
    const { cos, sin } = this;
    this.rough = rough;
    // Gedreht braucht das Raster mehr Platz als die Fläche
    const far = Math.max(-z[0], z[1]) * sin + 1;
    this.nx = Math.ceil((2 * (x + far)) / cell[0]) + 3;
    this.nz = Math.ceil((z[1] - z[0] + 2 * x * sin) / cell[1]) + 3;
    this.x0 = -(this.nx * cell[0]) / 2;
    this.z0 = z[0] - x * sin - cell[1];
    // Oberkante jeder Reihe, danach je Platte: linke Fuge, deren Schräge, Zufallszahl und Hitze
    this.rows = Uint8Array.from({ length: this.nz + 1 }, () => byte(0.62 * sway));
    this.data = new Uint8Array(this.nx * this.nz * 4);
    this.stones = [];
    for (let j = 0; j < this.nz; j++)
      for (let i = 0; i < this.nx; i++)
        this.data.set([byte(0.7), byte(0.66 * sway), Math.round(r() * 255), 0], (j * this.nx + i) * 4);
    for (let j = 0; j < this.nz; j++)
      for (let i = 0; i < this.nx; i++) {
        const k = j * this.nx + i,
          a = r() * 6.283,
          t = 0.03 + 0.11 * r(),
          u = this.x0 + ((this.joint(i, j, 0.5) + this.joint(i + 1, j, 0.5)) / 2) * cell[0],
          v = this.z0 + ((this.row(j) + this.row(j + 1)) / 2) * cell[1];
        this.stones.push({
          k,
          i,
          j,
          x: cos * u + sin * v,
          z: cos * v - sin * u,
          id: this.data[k * 4 + 2] / 255,
          tilt: [Math.cos(a) * t, Math.sin(a) * t],
          bounce: 0.68 + 0.17 * r(),
        });
      }
    const tex = (data, w, h, format) => {
      const t = new THREE.DataTexture(data, w, h, format);
      t.magFilter = t.minFilter = THREE.NearestFilter;
      t.unpackAlignment = 1;
      t.needsUpdate = true;
      return t;
    };
    this.texture = tex(this.data, this.nx, this.nz, THREE.RGBAFormat);
    this.rowTexture = tex(this.rows, this.nz + 1, 1, THREE.RedFormat);
  }

  /** Dreht die Reihen und lässt krumme Fugen hin und her schwingen. Gleiche Formel wie `bend` im Shader. */
  bend(x, z) {
    const { cos, sin, sway } = this;
    return [
      cos * x -
        sin * z +
        sway * (0.14 * Math.sin(z * 1.3 + 0.5 * Math.sin(x * 0.7)) + 0.05 * Math.sin(z * 3.1 + x * 0.9)),
      sin * x +
        cos * z +
        sway * (0.2 * Math.sin(x * 0.9 + 0.6 * Math.sin(z * 0.6)) + 0.05 * Math.sin(x * 2.7 - z * 0.8)),
    ];
  }
  /** Vorderkante der Reihe `j` in Reihenhöhen. */
  row(j) {
    return j + this.rows[clamp(j, 0, this.nz)] / 255 - 0.5;
  }
  /** Fuge links von Platte `i` in Reihe `j` auf der Höhe `t` (0..1), in Plattenbreiten. Jede zweite Reihe ist versetzt. */
  joint(i, j, t) {
    const k = (j * this.nx + clamp(i, 0, this.nx - 1)) * 4;
    return i + (j % 2) * 0.5 + this.data[k] / 255 - 0.5 + (this.data[k + 1] / 255 - 0.5) * (t - 0.5);
  }

  /** Platte unter (x, z), dazu `edge`: Abstand zur nächsten Fuge in Metern. */
  at(x, z) {
    const R = this.corner,
      [px, pz] = this.bend(x, z),
      u = (px - this.x0) / this.cell[0],
      v = (pz - this.z0) / this.cell[1];
    let j = Math.floor(v);
    j += v >= this.row(j + 1) ? 1 : v < this.row(j) ? -1 : 0;
    if (j < 0 || j >= this.nz) return null;
    const t = (v - this.row(j)) / (this.row(j + 1) - this.row(j));
    let i = Math.floor(u - (j % 2) * 0.5);
    i += u >= this.joint(i + 1, j, t) ? 1 : u < this.joint(i, j, t) ? -1 : 0;
    if (i < 0 || i >= this.nx) return null;
    const a = Math.min(u - this.joint(i, j, t), this.joint(i + 1, j, t) - u) * this.cell[0],
      b = Math.min(v - this.row(j), this.row(j + 1) - v) * this.cell[1],
      edge = Math.min(a, b, R - Math.hypot(Math.max(0, R - a), Math.max(0, R - b)));
    return { stone: this.stones[j * this.nx + i], edge: Math.max(0, a > R && b > R ? Math.min(a, b) : edge) };
  }

  /** Schräge am Aufprallpunkt: Neigung des Steins, Wölbung zum Rand hin und ein Ruck an der Fugenkante. */
  slope(x, z) {
    const hit = this.at(x, z);
    if (!hit) return null;
    const { stone: s, edge } = hit,
      dome = 0.09 + 0.12 * clamp(1 - edge / 0.12),
      R = this.rough;
    return {
      x: R * (s.tilt[0] + ((x - s.x) / this.cell[0]) * dome * 2),
      z: R * (s.tilt[1] + ((z - s.z) / this.cell[1]) * dome * 2),
      bounce: 0.76 + (s.bounce - 0.76) * R,
    };
  }

  /** Hitze eines Steins: 0 = kalt, bis 0.5 = er glüht als Warnung, 0.5 bis 1 = flüssige Lava. */
  heat(stone, h) {
    this.data[stone.k * 4 + 3] = Math.round(clamp(h) * 255);
    this.texture.needsUpdate = true;
  }
}

/** GLSL: malt Warnung und Lava auf eine Platte, wie die anderen Spielgegenstände. Braucht `heat`, `id`, `edge` (Abstand zur Fuge), `ww` und `p`. */
const LAVA_GLSL = /* glsl */ `
      if (heat > .01) {
        float hot = smoothstep(.5, .62, heat), warn = min(heat * 2., 1.) * (1. - hot), beat = .55 + .45 * sin(uTime * 13. - id * 3.), T = uTime * .16;
        vec2 fl = p * .55 + vec2(T * .25, -T * .3) + id; vec4 l1 = texture2D(uNoise, fl), l2 = texture2D(uNoise, p * .95 - vec2(T * .35, T * .2) + l1.rg * .28); float v = l1.r * .5 + l2.g * .5 + .06 * sin(uTime * 2. + id * 40.) - .16 * smoothstep(.16, .03, edge);
        vec3 L = vec3(.36, .03, .05); L = mix(L, vec3(.62, .035, .01), smoothstep(.38, .4, v)); L = mix(L, vec3(1., .2, .01), smoothstep(.47, .49, v)); L = mix(L, vec3(1., .46, .02), smoothstep(.585, .605, v)); L = mix(L, vec3(1., .86, .3), smoothstep(.7, .72, v));
        float ink = 1. - smoothstep(.06, .075 + ww, edge); L = mix(L, vec3(.05, .012, .03), ink);
        float vein = smoothstep(.05, .015, abs(l1.g - .5)) * .9, rim = smoothstep(.13, .05, edge) * (1. - ink); vec3 W = mix(col * vec3(.75, .5, .5), vec3(1., .45, .05), clamp(vein + rim, 0., 1.) * beat); W = mix(W, vec3(1., .42, .04), .45 * beat);
        W = mix(W, vec3(.05, .012, .03), ink * .9); col = mix(col, W, step(.02, warn) * min(1., warn * 3.)); totalEmissiveRadiance += vec3(1., .4, .05) * clamp(vein + rim + .22, 0., 1.) * beat * warn * 1.9 * (1. - ink);
        col = mix(col, L * .3, hot); totalEmissiveRadiance += L * hot * .95; rough = mix(rough, .9, max(hot, warn)); bump *= 1. - hot * .8; }`;

/** Nasse Platten: überall ein dünner Film, in Senken und an den Fugen steht das Wasser spiegelglatt. Glühende Steine sind trocken. */
const WET_GLSL = /* glsl */ `
      { float dip = texture2D(uNoise, p * vec2(.045, .032) + .37).r * .62 + big.g * .16 + mid.r * .1 + id * .12, dry = smoothstep(.02, .25, heat), pud = smoothstep(0., .1, dip - mix(.78, .4, uPuddle)) * (1. - dry), film = (.55 + .45 * smoothstep(.35, .65, mid.g)) * (1. - dry);
      col = mix(col, col * .55, pud); rough = mix(rough, .06, pud); bump *= (1. - pud * .95) * .4;
      float up = 1. - normalize(cameraPosition - vWPos).y, fr = (.05 + 1.05 * pow(up, 3.)) * mix(.6 * film * (1. - ln * keep * .4), 1., pud);
      totalEmissiveRadiance += mirrored(vWPos + vec3(id - .5, 0., id2 - .5) * .09 * (1. - pud) + vec3(mid.r - .5, 0., fine.g - .5) * .03, mix(.05 + .05 * fine.g, .004, pud)) * fr; }`;

/** Belag aus großen Steinplatten zu einem `StoneField`, mit aufgemaltem Tennisplatz. `age`: 0 = glatte Terrassenplatten mit schmalen Fugen, 1 = uralte Straße mit Erde, Moos und Rissen. `dust`: Erde in den Fugen und auf den Platten, `relief`: Höhe der Platten (bei tief stehender Sonne weniger), `mirror`: aus `createMirror`, dann glänzen nasse Platten und `puddles` 0..1 bestimmt die Pfützen. */
export function createStreet(
  shared,
  field,
  {
    size = [13.2, 82],
    z = -11,
    stone = '#6f757c',
    line = '#f3efe2',
    wear = 0.3,
    kerb = 6.1,
    dust = '#aa9a80',
    relief = 1,
    age = 1,
    puddles = 0.5,
    mirror = null,
    glint = 0,
  } = {},
) {
  const f = field,
    mat = surfaceMaterial(shared, {
      roughness: 0.6,
      glint,
      key: `slabs${COURT.halfWidth}${mirror ? '-nass' : ''}`,
      uniforms: {
        uStones: { value: f.texture },
        uRows: { value: f.rowTexture },
        uCell: { value: new THREE.Vector4(f.x0, f.z0, ...f.cell) },
        uCount: { value: new THREE.Vector2(f.nx, f.nz) },
        cStone: { value: new THREE.Color(stone) },
        cLine: { value: new THREE.Color(line) },
        uBend: { value: new THREE.Vector4(f.cos, f.sin, f.sway, f.corner) },
        uAge: { value: age },
        uWear: { value: wear },
        uKerb: { value: kerb },
        uRelief: { value: relief },
        cDust: { value: new THREE.Color(dust) },
        ...(mirror && { uPuddle: { value: puddles }, ...mirror.uniforms }),
      },
      pars: `uniform sampler2D uStones, uRows; uniform vec4 uCell; uniform vec2 uCount; uniform vec3 cStone, cLine, cDust; uniform vec4 uBend; uniform float uWear, uKerb, uRelief, uAge;\n${linesGLSL(COURT.halfWidth)}${mirror ? `uniform float uPuddle; ${MIRROR_GLSL}` : ''}
      vec2 bend(vec2 p){ return vec2(uBend.x * p.x - uBend.y * p.y, uBend.y * p.x + uBend.x * p.y) + uBend.z * vec2(.14 * sin(p.y * 1.3 + .5 * sin(p.x * .7)) + .05 * sin(p.y * 3.1 + p.x * .9), .2 * sin(p.x * .9 + .6 * sin(p.y * .6)) + .05 * sin(p.x * 2.7 - p.y * .8)); }
      float rowAt(float j){ return j + texelFetch(uRows, ivec2(int(clamp(j, 0., uCount.y)), 0), 0).r - .5; }
      vec4 slab(float i, float j){ return texelFetch(uStones, ivec2(int(clamp(i, 0., uCount.x - 1.)), int(clamp(j, 0., uCount.y - 1.))), 0); }
      float jointAt(float i, float j, float t){ vec4 s = slab(i, j); return i + mod(j, 2.) * .5 + s.r - .5 + (s.g - .5) * (t - .5); }`,
      surface: /* glsl */ `
      vec2 p = vWPos.xz, w = max(fwidth(p), vec2(.002)); float ww = max(w.x, w.y), nearF = smoothstep(.2, .03, ww);
      vec4 big = texture2D(uNoise, p * .05), mid = texture2D(uNoise, p * .31), fine = texture2D(uNoise, p * 1.7), grit = texture2D(uNoise, p * 5.3);
      vec2 q = bend(p) + (fine.rg - .5) * (.035 * uBend.z + .004), c0 = (q - uCell.xy) / uCell.zw;
      float j = floor(c0.y); j += c0.y >= rowAt(j + 1.) ? 1. : c0.y < rowAt(j) ? -1. : 0.;
      float r0 = rowAt(j), r1 = rowAt(j + 1.), tt = (c0.y - r0) / (r1 - r0), i = floor(c0.x - mod(j, 2.) * .5);
      i += c0.x >= jointAt(i + 1., j, tt) ? 1. : c0.x < jointAt(i, j, tt) ? -1. : 0.;
      float l0 = jointAt(i, j, tt), l1 = jointAt(i + 1., j, tt); vec4 S = slab(i, j);
      vec2 m = vec2(min(c0.x - l0, l1 - c0.x) * uCell.z, min(c0.y - r0, r1 - c0.y) * uCell.w), cr = max(vec2(0.), uBend.w - m);
      float edge = (m.x > uBend.w && m.y > uBend.w) ? min(m.x, m.y) : uBend.w - length(cr); edge = max(edge, 0.);
      float id = S.b, id2 = fract(id * 57.3), id3 = fract(id * 131.7); vec2 lp = p + id * 31.;
      // Fuge: dunkle Erde, stellenweise Moos. An den Kanten ist der Stein rund gelaufen, in der Mitte blank
      float gapW = mix(.007, .016 + .03 * mid.r, uAge), joint = 1. - smoothstep(gapW, gapW + mix(.006, .016, uAge) + ww * .9, edge), round_ = smoothstep(gapW, gapW + mix(.022, .1, uAge), edge), flat_ = mix(1., smoothstep(.05, .42, edge), uAge);
      vec4 grain = texture2D(uNoise, lp * vec2(.9, .55)), vein = texture2D(uNoise, lp * .17 + .3);
      vec3 c = cStone * (.78 + .4 * id2) * (.9 + .2 * big.r); c = mix(c, c * vec3(.86, .95, 1.1), step(.6, id3) * .75); c = mix(c, c * vec3(1.13, 1.02, .86), step(id3, .3) * .7);
      c *= .78 + .3 * grain.r + .18 * (vein.g - .5) + .12 * (fine.g - .5); c = mix(c, c * 1.22, flat_ * smoothstep(.42, .7, vein.r * .6 + grain.b * .4) * .55);
      // Löcher und Absplitterungen, ein paar Platten sind gesprungen
      float pit = (.35 + .65 * uAge) * smoothstep(.63, .7, fine.b * .55 + grit.g * .45) * nearF, crack = uAge * step(.8, id2) * (1. - smoothstep(.006 + ww * .3, .016 + ww, abs(dot(q, normalize(vec2(id3 - .5, id - .5) + .01)) - dot(vec2(uCell.x + (i + .75 + mod(j, 2.) * .5) * uCell.z, uCell.y + (j + .5) * uCell.w), normalize(vec2(id3 - .5, id - .5) + .01)) + (mid.g - .5) * .5)));
      c *= 1. - .38 * pit; c = mix(c, c * .35, crack * .8); c *= mix(.62, 1., round_);
      vec3 gap = mix(cDust * .34, vec3(.12, .14, .05), uAge * smoothstep(.55, .68, big.b * .6 + mid.b * .4)); c = mix(c, gap * (.7 + .6 * grit.r), joint * mix(.75, .97, nearF));
      c *= 1. - .3 * smoothstep(uKerb - .5, uKerb, abs(p.x));
      // Staub liegt in Senken und am Rand der Platten
      c = mix(c, cDust * .9, smoothstep(.5, .74, big.g * .6 + mid.b * .4) * .34 * (1. - .6 * flat_) * (.3 + .7 * uAge));
      float flake = mid.r * .35 + fine.g * .35 + grain.r * .2 + big.r * .1, keep = (1. - smoothstep(0., .1, flake - mix(.74, .46, uWear)) * .8) * (1. - joint * .8 * nearF);
      float ln = max(courtLinesWide(p, w, .012), courtLinesWide(p, w * 1.25, .012)); c = mix(c, cLine * (.86 + .18 * fine.r), ln * keep);
      float wet = clamp(uWet + smoothstep(.6, .72, big.r) * .15, 0., 1.); c *= 1. - wet * .4; col = c;
      rough = mix(.74 - .2 * flat_ * vein.r + .16 * (grit.r - .5), .16, wet * .75); rough = mix(rough, .85, max(ln * keep * .8, joint));
      // Rutschfester Belag auf der Spielfläche. Das Gegenlicht darf die Linien nicht verschlucken.
      float matte = cov(p.x, 4.2, w.x) * cov(p.y, 12., w.y);
      rough = max(rough, matte * (.89 - .52 * wet));
      col = mix(col, vec3(.8, .84, .89), uSnow * smoothstep(.36, .62, mid.r * .5 + big.g * .5) * .85);
      // Die Kante wird im Relief nie schmaler als ein paar Bildpunkte, sonst zerfällt sie in Treppen
      float soft = smoothstep(gapW * .5, gapW + max(mix(.022, .1, uAge), ww * 5.), edge); bump = (soft * mix(.014, .034, uAge) * min(1., .02 / ww) + flat_ * .012 + (vein.r - .5) * mix(.008, .05, uAge) + (grain.g - .5) * .012 + (id - .5) * .012 * soft - pit * .004 + (fine.b - .5) * .006) * nearF * uRelief;
      float heat = S.a; ${mirror ? WET_GLSL : ''}${LAVA_GLSL}`,
    });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(...size).rotateX(-Math.PI / 2), mat);
  m.receiveShadow = true;
  m.position.z = z;
  return m;
}
