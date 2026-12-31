import { rng } from './noise.js';

/**
 * Lässt Regen über ein Höhenfeld laufen: Tropfen fließen bergab, reißen Gestein mit und lassen es liegen, wo sie langsamer werden.
 * So entstehen Grate, Rinnen und Schuttfächer wie in echten Bergen. `h`: Höhen zeilenweise in Zellbreiten, wird verändert.
 */
export function erode(h, nx, nz, { drops = nx * nz * 0.6, steps = 48, seed = 1, bite = 0.3, inertia = 0.06 } = {}) {
  const r = rng(seed);
  for (let d = 0; d < drops; d++) {
    let x = r() * (nx - 2),
      z = r() * (nz - 2),
      dx = 0,
      dz = 0,
      speed = 1,
      water = 1,
      load = 0;
    for (let s = 0; s < steps; s++) {
      const i = x | 0,
        j = z | 0,
        u = x - i,
        v = z - j,
        k = j * nx + i,
        a = h[k],
        b = h[k + 1],
        c = h[k + nx],
        e = h[k + nx + 1],
        gx = (b - a) * (1 - v) + (e - c) * v,
        gz = (c - a) * (1 - u) + (e - b) * u,
        old = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + e * u * v;
      dx = dx * inertia - gx * (1 - inertia);
      dz = dz * inertia - gz * (1 - inertia);
      const len = Math.hypot(dx, dz);
      if (len < 1e-6) break;
      dx /= len;
      dz /= len;
      x += dx;
      z += dz;
      if (x < 0 || z < 0 || x >= nx - 2 || z >= nz - 2) break;
      const I = x | 0,
        J = z | 0,
        U = x - I,
        V = z - J,
        K = J * nx + I,
        now = h[K] * (1 - U) * (1 - V) + h[K + 1] * U * (1 - V) + h[K + nx] * (1 - U) * V + h[K + nx + 1] * U * V,
        fall = old - now,
        carry = Math.max(fall, 0.01) * speed * water * 4;
      let give;
      if (fall < 0) give = Math.min(-fall, load);
      else if (load > carry) give = (load - carry) * 0.3;
      else give = -Math.min((carry - load) * bite, fall);
      load -= give;
      h[k] += give * (1 - u) * (1 - v);
      h[k + 1] += give * u * (1 - v);
      h[k + nx] += give * (1 - u) * v;
      h[k + nx + 1] += give * u * v;
      speed = Math.sqrt(Math.max(0, speed * speed + fall * 3));
      water *= 0.98;
    }
  }
  return h;
}
