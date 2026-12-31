import { clamp, lerp, smoothstep as smooth } from '../../core/noise.js';

const TAU = Math.PI * 2,
  AROUND = 26,
  RINGS = [0, 0.16, 0.3, 0.42, 0.53, 0.64, 0.74, 0.83, 0.92, 1];
/** Buckel um `m` mit Breite `w`. */
const hump = (x, m, w) => Math.exp(-(((x - m) / w) ** 2));

/** Ohren mit eingerolltem Rand, Gegenleiste, Muschel und Ohrläppchen. Kommen mit in das Netz der Haut, `uv` ist eine Stelle mit glatter Hautfarbe. */
export function addEars(g, shape, uv, size = 1) {
  const p = shape.at(1.72, -0.09);
  for (const s of [-1, 1]) {
    g.fresh();
    const put = (r, sink = 0) => {
      const list = [],
        shades = [];
      for (let i = 0; i <= AROUND; i++) {
        const q = (i / AROUND) * TAU,
          c = Math.cos(q), // 1 = oben, -1 = Läppchen
          b = Math.sin(q), // 1 = hinten, -1 = am Kopf
          lobe = smooth(-0.45, -0.95, c),
          // Umriss: oben breit, unten schmal
          h = b * lerp(0.0175, 0.0105, smooth(0.4, -0.9, c)) * r + 0.0025 * c * r,
          v = c * 0.0315 * r,
          back = smooth(-0.75, 0.1, b + 0.55 * clamp(c)),
          rim = hump(r, 0.9, 0.12) * back * (1 - lobe),
          anti = hump(r, 0.52, 0.13) * smooth(-0.25, 0.45, b) * (1 - lobe),
          shell = hump(r, 0, 0.38),
          tragus = hump(r, 0.62, 0.2) * smooth(-0.6, -0.95, b) * hump(c, -0.12, 0.3);
        let o = 0.002 + 0.0062 * rim + 0.0058 * anti - 0.0062 * shell + 0.006 * tragus + 0.0045 * lobe * (1 - r ** 4);
        o -= sink;
        // Das Ohr steht nach hinten ab
        const out = 0.0045 + (h + 0.0175) * 0.3 + o;
        list.push([s * (p.x + out * size - 0.0045), p.y + v * size, p.z + (0.0045 + h * 0.92 - o * 0.3) * size]);
        shades.push(
          clamp(1.02 - 0.55 * shell - 0.3 * hump(r, 0.74, 0.09) * back * (1 - lobe) + 0.08 * (rim + anti), 0, 1.1) *
            (sink ? 0.7 : 1),
        );
      }
      g.row(list, Array(AROUND + 1).fill(uv), s > 0, shades);
    };
    for (const r of RINGS) put(r);
    put(0.97, 0.005);
    put(0.7, 0.016);
  }
}
