import * as THREE from 'three';
import { surfaceMaterial } from '../core/materials.js';
import { quality } from '../core/quality.js';
import { clamp, fbm, lerp, ridged, rng, smoothstep } from '../core/noise.js';

/**
 * Hohe Felswand am Wasser. Anders als das Gelände ist sie keine Höhenkarte, sondern ein Vorhang aus Punkten:
 * Pfeiler, Rinnen, Bänke und Überhänge schieben ihn vor und zurück, deshalb zieht sich in der Senkrechten nichts in die Länge.
 * Sie läuft an der Linie `foot(z)` entlang von z = `from` nach `to`, `side` 1: die Wand steht rechts und blickt nach -x.
 * `top(z)`: Höhe der Oberkante, `lean`: wie weit sie sich je Meter Höhe zurücklehnt, `bench`: Höhe einer Bank in Metern.
 * `palette`: rock, warm, dark, green, bush. Liefert `mesh` und `ledges(n)`: Plätze für Büsche und Bäume auf den Absätzen.
 */
export function createCliff(
  shared,
  { foot, top, from, to, base = -8, side = 1, lean = 0.42, bench = 46, seed = 3, palette, nz = 520, ny = 190 },
) {
  nz = Math.round(nz * quality.grid);
  ny = Math.round(ny * quality.grid);
  const wide = nz + 1,
    count = wide * (ny + 1),
    out = new Float32Array(count),
    pos = new Float32Array(count * 3),
    shade = new Float32Array(count * 3),
    ix = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nz; i++) {
      // Nah bei der Kamera liegen die Punkte dichter
      const z = lerp(from, to, (i / nz) ** 1.55),
        H = top(z),
        v = Math.min(1, j / (ny * 0.9)),
        over = Math.max(0, j / ny - 0.9) / 0.1,
        h = v * H,
        // Pfeiler laufen schräg nach oben, dazwischen graben sich Rinnen ein
        skew = z + h * 0.34 + 34 * fbm(h * 0.009, z * 0.004, 3, 256, seed),
        rib = ridged(skew * 0.0105, h * 0.0016 + seed, 4, seed + 2),
        gully = smoothstep(0.5, 0.16, ridged(skew * 0.0062 + 9, h * 0.0009, 3, seed + 5)),
        // Bänke: senkrechte Stufe, dann ein Absatz. Sie fallen leicht und brechen an jedem Pfeiler ab
        q = (h + z * 0.05) / bench + 0.9 * fbm(z * 0.013, h * 0.006, 3, 256, seed + 7) + rib * 0.6,
        f = q - Math.floor(q),
        ledge = (Math.floor(q) + smoothstep(0.5, 0.92, f)) * bench - h,
        crag = ridged(skew * 0.045, h * 0.03, 4, seed + 11) * 15 + ridged(z * 0.11, h * 0.06, 3, seed + 13) * 6,
        back = h * lean + ledge * 0.85 - rib * 40 + gully * 34 - crag + over * (120 + 80 * rib) + smoothstep(0.86, 1, v) * 16, // prettier-ignore
        k = j * wide + i;
      out[k] = back;
      pos[k * 3] = foot(z) + side * back;
      pos[k * 3 + 1] = base + h + over * (24 + 22 * fbm(z * 0.02, over * 2, 3, 256, seed)) + 5 * fbm(z * 0.06, h * 0.05, 2); // prettier-ignore
      pos[k * 3 + 2] = z;
      if (i < nz && j < ny) {
        const a = k + wide;
        if (side > 0 === to > from) ix.push(k, k + 1, a, k + 1, a + 1, a);
        else ix.push(k, a, k + 1, k + 1, a, a + 1);
      }
    }
  // Was tiefer liegt als seine Umgebung, steht im Schatten
  const at = (i, j) => out[clamp(j, 0, ny) * wide + clamp(i, 0, nz)];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nz; i++) {
      let near = 0,
        far = 0;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        near += at(i + a * 3, j + b * 3) / 4;
        far += at(i + a * 10, j + b * 8) / 4;
      }
      const k = j * wide + i,
        c = clamp(1 - Math.max(0, out[k] - near) * 0.09 - Math.max(0, out[k] - far) * 0.022, 0.25, 1);
      shade.fill(c, k * 3, k * 3 + 3);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  const c = (v) => ({ value: new THREE.Color(v) }),
    mesh = new THREE.Mesh(
      geo,
      surfaceMaterial(shared, {
        roughness: 1,
        vertexColors: true,
        facet: 0.35,
        key: 'cliff',
        uniforms: { cRock: c(palette.rock), cWarm: c(palette.warm), cDark: c(palette.dark), cGreen: c(palette.green), cBush: c(palette.bush) }, // prettier-ignore
        pars: 'uniform vec3 cRock, cWarm, cDark, cGreen, cBush;',
        surface: /* glsl */ `
        float ao = col.r, vBush = .3 * smoothstep(90., 0., vWPos.y), up = vWNor.y; vec2 q = vec2(vWPos.z + vWPos.x * .3, vWPos.y);
        vec4 big = texture2D(uNoise, q * .0031), mid = texture2D(uNoise, q * .014), fine = texture2D(uNoise, q * .063), run = texture2D(uNoise, vec2(q.x * .021, q.y * .0028)), lay = texture2D(uNoise, vec2(q.x * .004, (q.y + q.x * .05) * .034));
        vec3 rock = mix(cRock, cWarm, smoothstep(.45, .7, big.r * .5 + mid.g * .5)); rock *= .7 + .34 * fine.r + .3 * lay.g;
        // dunkle Wasserläufer, frische helle Abbrüche, Fugen zwischen den Schichten
        rock = mix(rock, cDark, smoothstep(.5, .68, run.r * .75 + fine.b * .25) * .62); rock = mix(rock, cRock * 1.25, smoothstep(.6, .72, big.b * .5 + mid.r * .5) * .5); rock *= 1. - .3 * smoothstep(.56, .62, lay.b);
        // Grün wächst auf den Absätzen und zieht von dort in Fahnen herunter
        float veg = smoothstep(.0, .16, up * 1.1 + (mid.b - .5) * .9 + (fine.g - .5) * .55 + (big.g - .5) * .7 - .17 + vBush);
        vec3 leaf = mix(cGreen, cBush, smoothstep(.35, .6, fine.b * .6 + mid.r * .4)) * (.45 + .95 * fine.r); col = mix(rock, leaf, veg) * ao;
        col = mix(col, cDark * .6, smoothstep(3., .4, vWPos.y + fine.r * 2.) * .8); col = mix(col, vec3(.8, .83, .88), uSnow * smoothstep(.4, .7, up)); rough = 1.;`,
      }),
    );
  mesh.receiveShadow = false;
  const n = geo.attributes.normal,
    ledges = (want, r = rng(seed + 40)) => {
      const list = [];
      for (let t = 0; t < want * 30 && list.length < want; t++) {
        const k = Math.floor(r() * count),
          flat = n.getY(k);
        if (pos[k * 3 + 1] > 3 && flat > 0.42 + r() * 0.3)
          list.push([pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2], flat]);
      }
      return list;
    };
  return { mesh, ledges };
}
