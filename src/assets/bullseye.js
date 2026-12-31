import * as THREE from 'three';
import { rng } from '../core/noise.js';
import { canvas, dab, INK, COLORS } from '../map/paint.js';
import { toon, inkLine } from '../map/ink.js';

/** Ringe von außen nach innen: Punkte, Grundfarbe, helle und dunkle Pinselfarbe. */
export const RINGS = [
  [1, '#fff0d6', '#ffffff', '#dcc3a4'],
  [2, '#1f8f8c', '#4cc4b0', '#12686a'],
  [4, '#ffc233', '#ffe07a', '#e2941c'],
  [7, '#f0662a', '#ff9a5a', '#c43f1c'],
  [10, '#c9274a', '#ee5a72', '#8f1734'],
];
/** Punkte für einen Treffer im Abstand `d` von der Mitte einer Scheibe mit Radius `R`; daneben ist 0. */
export const ringScore = (d, R) => (d >= R ? 0 : RINGS[RINGS.length - 1 - Math.floor((d / R) * RINGS.length)][0]);

const texture = (c) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

function face() {
  const S = 1024,
    [c, g] = canvas(S, S),
    r = rng(9),
    m = S / 2;
  g.fillStyle = INK;
  g.fillRect(0, 0, S, S);
  RINGS.forEach(([, base, hi, lo], i) => {
    const R = m * (1 - i / RINGS.length);
    g.save();
    g.beginPath();
    g.arc(m, m, R, 0, 7);
    g.clip();
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    for (let k = 0; k < 150; k++) {
      const a = r() * 6.283,
        q = R * (0.72 + r() * 0.3) * (i === 4 ? r() : 1);
      dab(g, m + Math.cos(a) * q, m + Math.sin(a) * q, 90 + r() * 60, 26, a + Math.PI / 2, r() < 0.5 ? hi : lo, 0.4, r);
    }
    g.restore();
    g.strokeStyle = INK;
    g.lineWidth = 13;
    g.beginPath();
    g.arc(m, m, R - (i ? 0 : 6), 0, 7);
    g.stroke();
  });
  return texture(c);
}

/** Gemalte Zielscheibe auf einem Rollwagen, Blick nach +z. `R`: Radius, `height`: Höhe der Mitte. */
export function createBullseye({ R = 1.7, height = 2.6 } = {}) {
  const object = new THREE.Group(),
    board = new THREE.Group(),
    line = inkLine(0.045),
    wood = toon({ color: '#a8623a' }),
    dark = toon({ color: COLORS.plum }),
    wheels = [];
  const add = (parent, geo, mat, x, y, z, ink = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    if (ink) m.add(new THREE.Mesh(geo, line));
    parent.add(m);
    return m;
  };
  board.position.y = height;
  object.add(board);
  add(board, new THREE.CylinderGeometry(R, R, 0.14, 56).rotateX(Math.PI / 2), dark, 0, 0, -0.08);
  add(board, new THREE.CircleGeometry(R, 56), toon({ map: face() }), 0, 0, 0, false);
  for (const s of [-1, 1]) {
    const leg = add(
      object,
      new THREE.BoxGeometry(0.16, height + 0.3, 0.14),
      wood,
      s * R * 0.62,
      height / 2 + 0.2,
      -0.3,
    );
    leg.rotation.z = s * 0.12;
    const w = add(
      object,
      new THREE.CylinderGeometry(0.26, 0.26, 0.12, 24).rotateX(Math.PI / 2),
      dark,
      s * R * 0.78,
      0.26,
      -0.1,
    );
    add(w, new THREE.BoxGeometry(0.4, 0.07, 0.14), toon({ color: COLORS.yellow }), 0, 0, 0.01, false);
    wheels.push(w);
  }
  add(object, new THREE.BoxGeometry(R * 1.9, 0.18, 0.4), wood, 0, 0.42, -0.3);

  // gelbe Farbkleckse, wo der Ball getroffen hat
  const [c, g] = canvas(128, 128),
    r = rng(4);
  g.fillStyle = INK;
  const drops = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 13) * 6.283,
      q = 30 + r() * 20;
    return [64 + Math.cos(a) * q, 64 + Math.sin(a) * q, 6 + r() * 8];
  });
  for (const [e, f] of [
    [6, INK],
    [0, COLORS.ball],
  ]) {
    g.fillStyle = f;
    g.beginPath();
    g.arc(64, 64, 32 + e, 0, 7);
    g.fill();
    for (const [x, y, q] of drops) {
      g.beginPath();
      g.arc(x, y, q + e, 0, 7);
      g.fill();
    }
  }
  const splat = new THREE.MeshBasicMaterial({
      map: texture(c),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    marks = [],
    ready = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), splat);
  // Liegt unsichtbar bereit, damit der erste Treffer nichts nachladen muss
  ready.visible = false;
  board.add(ready);
  let shake = 0,
    time = 0;

  return {
    object,
    board,
    R,
    height,
    get x() {
      return object.position.x;
    },
    /** Treffer an der Stelle (x, y) relativ zur Mitte. */
    hit(x, y) {
      shake = 1;
      time = 0;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), splat);
      m.position.set(x, y, 0.012 + marks.length * 0.0004);
      m.rotation.z = x * 9;
      m.renderOrder = marks.length + 1;
      board.add(m);
      marks.push(m);
      if (marks.length > 6) board.remove(marks.shift());
    },
    /** Fährt die Scheibe an die Stelle `x`. */
    move(x, dt) {
      const dx = x - object.position.x;
      object.position.x = x;
      for (const w of wheels) w.rotation.z -= dx / 0.26;
      time += dt;
      shake *= Math.exp(-3.5 * dt);
      board.rotation.x = -0.16 * shake * Math.cos(time * 17);
    },
  };
}

/** Gemalte Zahl, die aufsteigt und verschwindet. */
export function createPopups(parent, font) {
  const made = new Map(),
    live = [];
  const material = (text, color) => {
    if (!made.has(text)) {
      const [c, g] = canvas(256, 160);
      g.font = `110px ${font}`;
      // Lange Wörter bekommen ein breiteres Bild (danach ist die Schrift neu zu setzen)
      c.width = Math.max(256, Math.ceil(g.measureText(text).width) + 44);
      g.font = `110px ${font}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 30;
      g.strokeStyle = INK;
      g.strokeText(text, c.width / 2, 84);
      g.fillStyle = color;
      g.fillText(text, c.width / 2, 84);
      made.set(text, texture(c));
    }
    return new THREE.SpriteMaterial({
      map: made.get(text),
      transparent: true,
      depthTest: false,
      fog: false,
      toneMapped: false,
    });
  };
  // Eine unsichtbare Zahl steht immer bereit, sonst übersetzt die Grafikkarte die Schrift bei jedem Treffer neu, und das Spiel stockt
  const ready = new THREE.Sprite(material('0', '#fff'));
  ready.visible = false;
  parent.add(ready);
  return {
    add(text, color, x, y, z, size = 1.5) {
      const s = new THREE.Sprite(material(text, color));
      s.position.set(x, y, z);
      s.renderOrder = 30;
      parent.add(s);
      const { width, height } = s.material.map.image,
        wide = width / height;
      s.scale.set(size * wide, size, 1);
      live.push({ s, age: 0, size, wide });
    },
    update(dt) {
      for (let i = live.length; i--;) {
        const p = live[i];
        p.age += dt;
        p.s.position.y += dt * 1.1;
        p.s.material.opacity = Math.min(1, (1.1 - p.age) * 3);
        const k = p.size * (1 + (0.5 * Math.max(0, 0.18 - p.age)) / 0.18);
        p.s.scale.set(k * p.wide, k, 1);
        if (p.age > 1.1) {
          parent.remove(p.s);
          p.s.material.dispose();
          live.splice(i, 1);
        }
      }
    },
  };
}
