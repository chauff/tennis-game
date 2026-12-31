import * as THREE from 'three';

/**
 * Brüstung aus Sandsteinquadern mit breiten Decksteinen, entlang z von `from` bis `to` bei `x`. Oberkante bei `h`.
 * Baut in einen `Batch` mit den Materialien von `streetMaterials`.
 */
export function parapet(b, { x, from, to, h = 0.95, w = 0.42, along = 'z', color = '#9a6046', cap = '#a87456' }, r) {
  const n = Math.max(1, Math.round(Math.abs(to - from) / 1.35)),
    step = (to - from) / n,
    shade = new THREE.Color(),
    put = (key, W, H, L, y, at, tone) =>
      along === 'z' ? b.box(key, W, H, L, x, y, at, tone) : b.box(key, L, H, W, at, y, x, tone);
  put('stone', w, h - 0.17, Math.abs(to - from), (h - 0.17) / 2, (from + to) / 2, color);
  for (let i = 0; i < n; i++) {
    const tone = `#${shade
      .set(cap)
      .multiplyScalar(0.82 + r() * 0.36)
      .getHexString()}`;
    put('cap', w + 0.14, 0.18 + r() * 0.012, Math.abs(step) - 0.016, h - 0.09, from + (i + 0.5) * step, tone);
  }
}

/** Gusseiserne Straßenlaterne in Grün: kannelierter Mast, Querarm, vierseitiger Glaskopf. `size` macht sie im Ganzen dicker. Liefert die Stelle des Lichts. */
export function lampPost(b, x, y, z, { h = 3.6, color = '#1f4a3e', size = 1 } = {}) {
  if (size !== 1) {
    const keep = b.at.clone();
    b.at.multiply(new THREE.Matrix4().makeScale(size, size, size).setPosition(x, y, z));
    lampPost(b, 0, 0, 0, { h: h / size, color });
    b.at.copy(keep);
    return new THREE.Vector3(x, y + h, z);
  }
  const c = (r0, r1, l, at, seg = 10) => b.add('iron', new THREE.CylinderGeometry(r0, r1, l, seg), x, y + at, z, color);
  c(0.13, 0.17, 0.34, 0.17, 8);
  c(0.085, 0.12, 0.26, 0.46);
  c(0.045, 0.065, h - 0.9, 0.55 + (h - 0.9) / 2);
  for (const t of [0.62, 1.25, h - 0.5]) c(0.085, 0.085, 0.07, t);
  b.box('iron', 0.62, 0.035, 0.035, x, y + h - 0.62, z, color);
  c(0.13, 0.05, 0.16, h - 0.3, 4);
  b.add('lamp', new THREE.CylinderGeometry(0.21, 0.13, 0.42, 4), x, y + h, z, '#e9efe9', { ry: Math.PI / 4 });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4,
      d = 0.172;
    b.box('iron', 0.022, 0.44, 0.022, x + Math.sin(a) * d, y + h, z + Math.cos(a) * d, color);
  }
  b.add('iron', new THREE.CylinderGeometry(0.07, 0.27, 0.17, 4), x, y + h + 0.29, z, color, { ry: Math.PI / 4 });
  b.add('iron', new THREE.SphereGeometry(0.05, 8, 6), x, y + h + 0.42, z, color);
  return new THREE.Vector3(x, y + h, z);
}

/** Schmiedeeiserner Zaun von `a` nach `b` ([x, z]) mit Spitzen. */
export function ironFence(b, [x0, z0], [x1, z1], { y = 0, h = 1.15, color = '#191a1d' } = {}) {
  const L = Math.hypot(x1 - x0, z1 - z0),
    ry = Math.atan2(-(z1 - z0), x1 - x0),
    n = Math.round(L / 0.14);
  for (const q of [0.12, h - 0.14]) b.box('iron', L, 0.045, 0.045, (x0 + x1) / 2, y + q, (z0 + z1) / 2, color, { ry });
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      x = x0 + (x1 - x0) * t,
      z = z0 + (z1 - z0) * t,
      post = i % 14 === 0 || i === n;
    b.box('iron', post ? 0.06 : 0.022, h, post ? 0.06 : 0.022, x, y + h / 2, z, color, { ry });
    b.add('iron', new THREE.ConeGeometry(post ? 0.055 : 0.025, 0.11, 4), x, y + h + 0.05, z, color);
  }
}
