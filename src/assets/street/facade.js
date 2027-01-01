import { roomPane, roomBox } from '../interiors.js';
import * as THREE from 'three';
import { shopUV } from './vitrines.js';
import { SIGN_ROWS } from './materials.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
/** Umriss einer Öffnung, unten links beginnend gegen den Uhrzeigersinn. */
export function outline(x, y, w, h, arch, grow = 0) {
  const a = x - w / 2 - grow,
    b = x + w / 2 + grow,
    r = w / 2 + grow,
    p = [V2(a, y), V2(b, y)];
  if (!arch) return [...p, V2(b, y + h + grow), V2(a, y + h + grow)];
  const top = y + h - w / 2;
  for (let i = 0; i <= 12; i++) {
    const t = (i / 12) * Math.PI;
    p.push(V2(x + Math.cos(t) * r, top + Math.sin(t) * r));
  }
  return p;
}
export const clad = (pts) => new THREE.Shape(pts);

/** Laibung: die Tiefe der Öffnung in der Wand. */
export function reveal(pts, depth) {
  const p = [],
    n = [],
    u = [],
    ix = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length],
      dx = b.x - a.x,
      dy = b.y - a.y,
      l = Math.hypot(dx, dy) || 1,
      k = p.length / 3;
    p.push(a.x, a.y, 0, b.x, b.y, 0, b.x, b.y, -depth, a.x, a.y, -depth);
    for (let q = 0; q < 4; q++) n.push(-dy / l, dx / l, 0);
    u.push(0, 0, l, 0, l, depth, 0, depth);
    ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setIndex(ix);
  return g;
}

/** Aufgeklappter Fensterladen: Rahmen, Querholz und schräge Lamellen. */
function louvers(b, x, y, w, h, color) {
  const t = 0.07;
  for (const k of [-1, 1]) b.box('wood', t, h, 0.05, x + (k * (w - t)) / 2, y + h / 2, 0.05, color);
  for (const q of [0.04, 0.5, 0.96]) b.box('wood', w, 0.09, 0.05, x, y + h * q, 0.05, color);
  const n = Math.round(h / 0.11);
  for (let i = 1; i < n; i++) if (Math.abs(i / n - 0.5) > 0.04) b.box('wood', w - t * 2, 0.085, 0.012, x, y + (i / n) * h, 0.045, color, { rx: 0.75 }); // prettier-ignore
}

/** Schiebefenster mit Laibung, Rahmen, Sprossen, Einfassung und Sims. `u.litShare`, `u.blinds`: Anteil mit Licht oder Rollo. */
export function sash(b, { x, y, w, h, arch }, u, r) {
  const D = 0.2,
    pts = outline(x, y, w, h, arch),
    wall = u.wall ?? 'stone',
    frame = u.frame ?? '#ece8de',
    top = arch ? h - w / 2 : h;
  b.add(wall, reveal(pts, D), 0, 0, 0, u.reveal ?? u.color);
  const lit = r() < (u.litShare ?? 0.4),
    kind = (arch && u.arcadeRoom) || u.room || 'glass';
  r(); // Früher der Glaston. Zufallsfolge für Rollos und Nachbarhäuser erhalten.
  roomPane(b, kind + (lit ? 'Lit' : ''), new THREE.ShapeGeometry(clad(pts)), 0, 0, -D);
  // manchmal ein Vorhang oder Rollo
  if (r() < (u.blinds ?? 0.45))
    b.box(
      'cloth',
      w * 0.94,
      top * (0.18 + r() * 0.3),
      0.01,
      x,
      y + top * 0.98 - top * 0.14,
      -D + 0.012,
      ['#cfc6b2', '#b9ad96', '#8f8a80'][(r() * 3) | 0],
    );
  const bar = (bw, bh, bx, by, z = -D + 0.05, d = 0.06) => b.box('wood', bw, bh, d, bx, by, z, frame),
    t = 0.07;
  bar(t, top, x - w / 2 + t / 2, y + top / 2);
  bar(t, top, x + w / 2 - t / 2, y + top / 2);
  bar(w, t * 1.3, x, y + t * 0.65);
  if (!arch) bar(w, t, x, y + top - t / 2);
  if (u.casement) {
    // Flügelfenster: zwei Flügel, darüber ein Oberlicht
    bar(w, 0.08, x, y + top * 0.7, -D + 0.07);
    bar(0.1, top * 0.7, x, y + top * 0.35, -D + 0.06);
    bar(0.03, top * 0.3, x, y + top * 0.85, -D + 0.035, 0.04);
  } else {
    bar(w, 0.06, x, y + top * 0.5, -D + 0.07);
    bar(0.03, top, x, y + top / 2, -D + 0.035, 0.04);
  }
  if (u.panes) for (const k of [0.25, 0.75]) bar(w, 0.028, x, y + top * k, -D + 0.035, 0.04);
  if (arch) {
    bar(w, 0.06, x, y + top);
    for (const a of [0.25, 0.5, 0.75]) {
      const q = a * Math.PI,
        l = w / 2;
      b.box('wood', 0.03, l, 0.04, x + (Math.cos(q) * l) / 2, y + top + (Math.sin(q) * l) / 2, -D + 0.035, frame, {
        rz: q - Math.PI / 2,
      });
    }
    const o = outline(x, y + top, w, w / 2, true),
      q = outline(x, y + top, w - 0.14, w / 2 - 0.07, true),
      ring = clad([...o.slice(1), o[0], q[0], ...q.slice(1).reverse()]);
    b.add('wood', new THREE.ShapeGeometry(ring), 0, 0, -D + 0.08, frame);
  }
  if (u.trim) {
    const g = u.trimWidth ?? 0.15,
      o = outline(x, y, w, h, arch, g),
      q = outline(x, y, w, h, arch),
      s = clad([...o.slice(1), o[0], q[0], ...q.slice(1).reverse()]);
    b.add(u.trimMat ?? 'render', new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false }), 0, 0, 0, u.trim);
    if (arch) b.box(u.trimMat ?? 'render', 0.2, 0.38, 0.14, x, y + h + 0.1, 0.07, u.trim);
  }
  b.box(u.trimMat ?? wall, w + 0.42, 0.11, 0.3, x, y - 0.06, 0.08, u.sill ?? u.trim ?? u.color);
  if (u.shutters)
    for (const s of [-1, 1]) louvers(b, x + s * (w * 0.76 + (u.trimWidth ?? 0.1)), y, w * 0.48, top, u.shutters);
  if (u.sillFeet)
    for (const s of [-1, 1])
      b.box(u.trimMat ?? wall, 0.12, 0.2, 0.18, x + s * (w / 2 + 0.02), y - 0.2, 0.05, u.sill ?? u.trim ?? u.color);
}

/** Ladenfront aus lackiertem Holz: Sockel, Schaufenster, Tür, Schild und Gesims. */
function rndShop(at) {
  const id = Math.sin(at.elements[12] * 51.03 + at.elements[14] * 3.91) * 1213;
  return id - Math.floor(id);
}
function shop(b, w, h, s, r) {
  const c = s.color,
    t = s.trim ?? c,
    door = 1.15,
    side = s.door ?? 1,
    dx = side * (w / 2 - door / 2 - 0.55),
    pane0 = side > 0 ? -w / 2 + 0.35 : -w / 2 + door + 0.9,
    pane1 = side > 0 ? w / 2 - door - 0.9 : w / 2 - 0.35,
    W = pane1 - pane0,
    mid = (pane0 + pane1) / 2,
    top = h - 0.95,
    cx = w / 2;
  b.box('wood', w, h, 0.2, cx, h / 2, -0.55, '#17120e');
  r(); // Vormals zufällige Auslage. Nachfolgende Gebäude behalten ihre Positionen.
  const pane = shopUV(new THREE.PlaneGeometry(W, top - 0.62), s.sign, Math.min(1, W / 3.2));
  const shopId = new THREE.Color(rndShop(b.at), W / (top - 0.62), 0);
  b.add('vitrine', pane, cx + mid, 0.62 + (top - 0.62) / 2, -0.12, shopId);
  b.box('wood', W + 0.1, 0.62, 0.26, cx + mid, 0.31, 0, c);
  const n = Math.max(1, Math.round(W / 1.5));
  for (let i = 0; i < n; i++) b.box('wood', W / n - 0.2, 0.36, 0.03, cx + pane0 + ((i + 0.5) * W) / n, 0.32, 0.14, t);
  for (let i = 0; i <= n; i++)
    b.box('wood', 0.075, top - 0.6, 0.12, cx + pane0 + (i * W) / n, 0.62 + (top - 0.62) / 2, -0.04, c);
  b.box('wood', W, 0.06, 0.1, cx + mid, top - 0.62, -0.04, c);
  for (const x of [0.17, w - 0.17, cx + dx - side * (door / 2 + 0.17)]) {
    b.box('wood', 0.3, h - 0.5, 0.3, x, (h - 0.5) / 2, 0.02, c);
    b.box('wood', 0.38, 0.16, 0.38, x, h - 0.86, 0.04, t);
    b.box('wood', 0.38, 0.22, 0.36, x, 0.11, 0.03, t);
  }
  // Tür etwas zurückgesetzt
  b.box('wood', door, 2.15, 0.07, cx + dx, 1.13, -0.36, s.doorColor ?? c);
  const dp = shopUV(new THREE.PlaneGeometry(door * 0.62, 1.05), s.sign, 0.3, 0.67);
  b.add('vitrine', dp, cx + dx, 1.5, -0.32, new THREE.Color(shopId.r, 0, 0));
  b.box('wood', door * 0.62, 0.55, 0.03, cx + dx, 0.5, -0.31, t);
  b.box('iron', 0.03, 0.22, 0.05, cx + dx - side * door * 0.4, 1.1, -0.3, '#b08a3c');
  const over = shopUV(new THREE.PlaneGeometry(door, top - 2.3), s.sign, 0.3, 0.67, 0.14);
  b.add('vitrine', over, cx + dx, 2.25 + (top - 2.25) / 2, -0.35, new THREE.Color(shopId.r, 0, 0));
  b.box('stone', door + 0.3, 0.1, 0.5, cx + dx, 0.05, -0.15, '#8b8478');
  // Schild und Gesims
  b.box('wood', w, 0.62, 0.3, cx, h - 0.55, 0.05, c);
  b.box('wood', w + 0.12, 0.13, 0.52, cx, h - 0.16, 0.14, t);
  b.box('wood', w + 0.04, 0.09, 0.4, cx, h - 0.27, 0.09, c);
  b.box('slate', w + 0.12, 0.05, 0.56, cx, h - 0.075, 0.14, '#4a4e54');
  if (s.sign != null) {
    const g = new THREE.PlaneGeometry(Math.min(w - 0.9, 5.4), 0.46),
      u = g.attributes.uv;
    for (let i = 0; i < 4; i++) u.setY(i, 1 - (s.sign + 1 - u.getY(i)) / SIGN_ROWS);
    b.add('sign', g, cx, h - 0.56, 0.206);
  }
  return { door: { x: cx + dx, w: door, hinge: side, color: s.doorColor ?? c }, window: { x: cx + mid, w: W } };
}

/** Schlanker Kamin mit Blechhaube, wie er auf süddeutschen Dächern steht. */
function flue(b, x, y, z, r) {
  const w = 0.55 + r() * 0.35,
    h = 1.9 + r() * 0.7;
  b.box('stone', w, h, 0.6, x, y + h / 2 - 0.3, z, '#8e5744');
  b.box('stone', w + 0.12, 0.1, 0.72, x, y + h - 0.3, z, '#8d8378');
  for (const s of [-1, 1]) b.box('iron', 0.04, 0.26, 0.04, x + s * w * 0.35, y + h - 0.12, z, '#4a4a4c');
  b.box('slate', w + 0.1, 0.04, 0.66, x, y + h + 0.03, z, '#4a4a4c');
}

/** Zwerchgiebel mit geschweiftem Umriss, der vor dem Dach steht. */
function gable(b, x, y, w, u, r, tiles) {
  const wall = u.wall ?? 'stone',
    trim = u.trim ?? u.color,
    m = u.trimMat ?? wall,
    half = [
      [0.5, 0],
      [0.5, 0.42],
      [0.44, 0.46],
      [0.4, 0.58],
      [0.31, 0.68],
      [0.28, 0.84],
      [0.17, 0.92],
      [0.12, 1.02],
      [0.0, 1.07],
    ],
    pts = [
      ...half,
      ...half
        .slice(0, -1)
        .reverse()
        .map(([a, h]) => [-a, h]),
    ].map(([a, h]) => V2(x + a * w, y + h * w)),
    s = clad(pts),
    hole = { x, y: y + w * 0.14, w: w * 0.26, h: w * 0.44 };
  s.holes.push(new THREE.Path(outline(hole.x, hole.y, hole.w, hole.h)));
  b.add(wall, new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }), 0, 0, -0.26, u.color);
  sash(b, hole, u, r);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1],
      q = pts[i];
    b.box(m, p.distanceTo(q) + 0.08, 0.12, 0.42, (p.x + q.x) / 2, (p.y + q.y) / 2, -0.1, trim, { rz: Math.atan2(q.y - p.y, q.x - p.x) }); // prettier-ignore
  }
  b.box(m, w * 0.98, 0.12, 0.2, x, y + w * 0.08, 0.08, trim);
  b.add(m, new THREE.SphereGeometry(0.2, 10, 8), x, y + w * 1.07 + 0.2, -0.1, trim);
  // Dach dahinter, läuft in das Hauptdach
  for (const k of [-1, 1])
    b.box('slate', w * 0.62, 0.08, 3, x + k * w * 0.24, y + w * 0.62, -1.7, tiles, { rz: -k * 0.72 });
}

/** Balkon mit Eisengeländer auf Konsolen. */
function balcony(b, x, y, w, u) {
  const m = u.trimMat ?? u.wall ?? 'stone',
    trim = u.trim ?? u.color;
  b.box(m, w, 0.16, 0.95, x, y, 0.45, trim);
  for (const k of [-0.36, 0.36]) b.box(m, 0.2, 0.42, 0.6, x + k * w, y - 0.28, 0.28, trim);
  const rail = (l, X, Z, ry = 0) => {
    for (const h of [0.14, 1]) b.box('iron', l, 0.05, 0.05, X, y + h, Z, '#26282a', { ry });
    for (let i = 0; i <= l / 0.16; i++) {
      const t = -l / 2 + i * 0.16;
      b.box('iron', 0.022, 0.86, 0.022, X + (ry ? 0 : t), y + 0.57, Z + (ry ? t : 0), '#26282a');
    }
  };
  rail(w - 0.06, x, 0.88);
  for (const k of [-1, 1]) rail(0.86, x + k * (w / 2 - 0.05), 0.45, Math.PI / 2);
}

function chimney(b, x, y, z, r) {
  const w = 1.5 + r() * 1.1,
    h = 1.7 + r() * 0.8;
  b.box('stone', w, h, 0.75, x, y + h / 2, z, '#8d7257');
  b.box('stone', w + 0.16, 0.16, 0.9, x, y + h, z, '#7c6650');
  const n = Math.round(w / 0.42);
  for (let i = 0; i < n; i++)
    b.add(
      'render',
      new THREE.CylinderGeometry(0.11, 0.14, 0.6, 10),
      x - w / 2 + (i + 0.5) * (w / n),
      y + h + 0.36,
      z,
      '#b0643c',
    );
}

/**
 * Eine Hausfassade in lokalen Koordinaten: x von 0 bis `w`, y nach oben, Straße bei +z.
 * u: { wall: 'stone'|'render', color, trim, shop, floors: [{ h, n, w, wh, arch }], roof: 'slate'|'gable'|'flat', roofColor, shutters: Farbe der Fensterläden, cornice, frame,
 *   casement: Flügelfenster, pipe: Farbe von Dachrinne und Fallrohr, flue: schlanke Kamine, gables: [[Mitte, Breite]] Zwerchgiebel, balconies: [[Mitte, Geschoss, Breite]] }
 * Liefert Haken für Blumen, Laternen und Schilder zurück, alle Fenster in `windows`, bei Läden dazu `door` { x, w, hinge, color } und `window` { x, w }.
 */
export function facade(b, w, u, r) {
  const wall = u.wall ?? 'stone',
    g0 = u.shop ? (u.shop.h ?? 3.7) : 0,
    hooks = { boxes: [], baskets: [], height: 0, windows: [] },
    holes = [];
  let y = g0;
  for (const f of u.floors) {
    const n = f.n ?? Math.max(1, Math.round(w / 2.5));
    for (let i = 0; i < n; i++)
      holes.push({
        x: ((i + 0.5) * w) / n,
        y: y + (f.sill ?? 0.75),
        w: f.w ?? 1.05,
        h: f.wh ?? 1.9,
        arch: f.arch,
        box: f.flowers && r() < f.flowers,
      });
    y += f.h;
  }
  const top = y,
    pts = [V2(0, g0), V2(w, g0), V2(w, top)];
  let peak = top;
  if (u.roof === 'gable') {
    const n = 6,
      gh = w * 0.52;
    for (let i = 0; i < n; i++) {
      const x = w - (i * w * 0.42) / n;
      pts.push(V2(x, top + (i * gh) / n + 0.45), V2(x - (w * 0.42) / n, top + (i * gh) / n + 0.45));
    }
    peak = top + gh;
    pts.push(V2(w * 0.58, peak + 0.3), V2(w * 0.42, peak + 0.3));
    for (let i = n - 1; i >= 0; i--) {
      const x = (i * w * 0.42) / n;
      pts.push(V2(x + (w * 0.42) / n, top + (i * gh) / n + 0.45), V2(x, top + (i * gh) / n + 0.45));
    }
    holes.push({ x: w / 2, y: top + 0.35, w: 0.85, h: 1.25 });
  } else pts.push(V2(0, top));
  const s = clad(pts);
  for (const o of holes) s.holes.push(new THREE.Path(outline(o.x, o.y, o.w, o.h, o.arch)));
  b.add(wall, new THREE.ShapeGeometry(s), 0, 0, 0, u.color);
  hooks.windows = holes;
  for (const o of holes) {
    sash(b, o, u, r);
    if (o.box) hooks.boxes.push([o.x, o.y + 0.02, 0.26, o.w + 0.2]);
  }
  // Seitenwände und Rücken, damit Nachbarn unterschiedlich hoch sein können
  const deep = u.depth ?? 8;
  for (const x of [0, w])
    b.box(wall, 0.04, top, deep, x ? w - 0.02 : 0.02, top / 2, -deep / 2 - 0.01, u.sideColor ?? u.color);
  if (u.shop) {
    Object.assign(hooks, shop(b, w, g0, u.shop, r));
    if (u.shop.baskets)
      for (let i = 0; i < u.shop.baskets; i++) hooks.baskets.push([((i + 0.5) * w) / u.shop.baskets, g0 - 0.95, 0.62]);
    if (u.shop.garland) hooks.boxes.push([w / 2, g0 + 0.02, 0.2, w - 0.4]);
  }
  if (u.bands) {
    let q = g0;
    for (const f of u.floors) {
      b.box(u.trimMat ?? wall, w, 0.14, 0.1, w / 2, q + 0.1, 0.04, u.bandColor ?? u.trim ?? u.color);
      q += f.h;
    }
  }
  for (const [x, floor, wide] of u.balconies ?? []) balcony(b, x, g0 + u.floors.slice(0, floor).reduce((q, f) => q + f.h, 0) + 0.12, wide, u); // prettier-ignore
  if (u.quoins)
    for (const x of [0.16, w - 0.16])
      for (let q = g0 + 0.2, i = 0; q < top - 0.3; q += 0.42, i++)
        b.box(
          'render',
          i % 2 ? 0.32 : 0.46,
          0.36,
          0.05,
          x < 1 ? (i % 2 ? 0.16 : 0.23) : w - (i % 2 ? 0.16 : 0.23),
          q + 0.2,
          0.025,
          u.quoins,
        );
  if (u.cornice !== false && u.roof !== 'gable') {
    const c = u.corniceColor ?? u.trim ?? u.color,
      m = u.trimMat ?? wall;
    b.box(m, w, 0.22, 0.34, w / 2, top - 0.05, 0.14, c);
    b.box(m, w, 0.12, 0.52, w / 2, top + 0.11, 0.22, c);
    for (let x = 0.3; x < w; x += 0.6) b.box(m, 0.13, 0.16, 0.26, x, top - 0.22, 0.13, c);
  }
  if (u.pipe) {
    // Dachrinne und Fallrohr mit Schellen
    b.add('iron', new THREE.CylinderGeometry(0.08, 0.08, w + 0.1, 8).rotateZ(Math.PI / 2), w / 2, top + 0.17, 0.52, u.pipe); // prettier-ignore
    const x = w - 0.62;
    b.add('iron', new THREE.CylinderGeometry(0.055, 0.055, top - 0.3, 8), x, (top - 0.3) / 2, 0.12, u.pipe);
    b.add('iron', new THREE.CylinderGeometry(0.055, 0.055, 0.62, 8), x, top - 0.1, 0.32, u.pipe, { rx: 0.85 });
    for (let q = 1.6; q < top - 0.6; q += 2.4) b.box('iron', 0.17, 0.05, 0.15, x, q, 0.1, u.pipe);
  }
  const tiles = u.roofColor ?? '#5c6068';
  if (u.roof === 'slate') {
    const rise = 2.7,
      run = 3.4,
      L = Math.hypot(rise, run),
      g = new THREE.PlaneGeometry(w, L),
      t = g.attributes.uv;
    for (let i = 0; i < 4; i++) t.setXY(i, t.getX(i) * w, t.getY(i) * L);
    b.add('slate', g, w / 2, top + 0.15 + rise / 2, 0.1 - run / 2, tiles, { rx: -Math.atan2(run, rise) });
    const stack = u.flue ? flue : chimney;
    stack(b, w * (0.1 + r() * 0.1), top + 1.4, -3.2, r);
    if (w > 6) stack(b, w * 0.86, top + 1.2, -3.6, r);
    for (const [x, wide] of u.gables ?? []) gable(b, x, top + 0.1, wide, u, r, tiles);
    peak = top + rise;
    if (u.dormers)
      for (let i = 0; i < u.dormers; i++) {
        const x = ((i + 0.5) * w) / u.dormers;
        if (u.gables?.some(([g, wide]) => Math.abs(g - x) < wide / 2 + 0.9)) continue;
        b.box('slate', 1.3, 1.5, 1.6, x, top + 1.05, -1.2, '#4c5058');
        roomBox(b, 'attic', 0.85, 1.05, 0.04, x, top + 1.05, -0.39);
        for (const k of [-1, 0, 1]) b.box('wood', 0.07, 1.15, 0.06, x + k * 0.45, top + 1.05, -0.37, '#ece8de');
        b.box('wood', 1, 0.07, 0.06, x, top + 1.05, -0.37, '#ece8de');
        for (const k of [-1, 1]) b.box('slate', 0.95, 0.07, 1.8, x + k * 0.38, top + 2, -1.15, tiles, { rz: -k * 0.6 });
      }
  }
  if (u.roof === 'gable') {
    for (const k of [-1, 1]) {
      const L = Math.hypot(w / 2, w * 0.52);
      b.box('slate', L, 0.1, deep, w / 2 + (k * w) / 4, top + w * 0.26, -deep / 2 - 0.2, tiles, {
        rz: -k * Math.atan2(w * 0.52, w / 2),
      });
    }
    chimney(b, w / 2, peak - 0.4, -deep * 0.7, r);
  }
  hooks.height = top;
  hooks.peak = peak;
  return hooks;
}
