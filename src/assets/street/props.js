import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../../core/materials.js';
import { rng } from '../../core/noise.js';

/** Hängende Kübel und Kästen blühen je Pflanze in einer Hauptfarbe, eine zweite mischt sich darunter. */
const duo = (r, colors) => {
  const main = colors[(r() * colors.length) | 0],
    other = colors[(r() * colors.length) | 0];
  return () => (r() < 0.8 ? main : other);
};

let art;
/** Bild aus zwei Hälften: links eine kleine Blüte mit fünf Blättern, rechts ein rundes, gelapptes Geranienblatt mit dunklem Ring. */
const petals = () =>
  (art ??= canvasTexture(256, 128, (g, r) => {
    g.clearRect(0, 0, 256, 128);
    for (let i = 0; i < 5; i++) {
      g.save();
      g.translate(64, 64);
      g.rotate((i / 5) * 6.283 + 0.3);
      const k = g.createRadialGradient(0, 0, 4, 0, 0, 62);
      k.addColorStop(0, '#b9aeb2');
      k.addColorStop(0.35, '#efeaec');
      k.addColorStop(1, '#ffffff');
      g.fillStyle = k;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(12, -14, 36, -34, 22, -56);
      g.quadraticCurveTo(0, -64, -22, -56);
      g.bezierCurveTo(-36, -34, -12, -14, 0, 0);
      g.fill();
      g.strokeStyle = 'rgba(90,60,80,.3)';
      g.lineWidth = 1.2;
      for (const q of [-0.22, 0, 0.22]) {
        g.beginPath();
        g.moveTo(0, -6);
        g.lineTo(q * 60, -40);
        g.stroke();
      }
      g.restore();
    }
    g.fillStyle = '#e8d78a';
    g.beginPath();
    g.arc(64, 64, 6, 0, 7);
    g.fill();
    g.translate(192, 64);
    const edge = (k) => {
      g.beginPath();
      for (let i = 0; i <= 90; i++) {
        const a = (i / 90) * 5.7 + 0.29 - Math.PI * 1.5,
          q = k * (52 + 7 * Math.cos((i / 90) * 6.283 * 7 - Math.PI) + 2.5 * Math.cos(i * 1.9));
        g.lineTo(Math.cos(a + Math.PI) * q, Math.sin(a + Math.PI) * q);
      }
      g.closePath();
    };
    edge(1);
    g.fillStyle = '#e6ecd8';
    g.fill();
    edge(0.72);
    g.fillStyle = '#9da08a';
    g.fill();
    edge(0.5);
    g.fillStyle = '#dbe4c8';
    g.fill();
    g.strokeStyle = 'rgba(255,255,240,.8)';
    g.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const a = (i / 6 - 0.5) * 4.6 - Math.PI / 2;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * 44 + r(), Math.sin(a) * 44);
      g.stroke();
    }
  }));

/** Kugeliger Blütenstand aus elf kleinen Blüten, zeigt nach +y. */
function umbel() {
  const list = [],
    at = new THREE.Object3D();
  for (let i = 0; i < 11; i++) {
    const v = 1 - (i / 10) * 1.05,
      a = i * 2.4,
      q = Math.sqrt(Math.max(0, 1 - v * v)),
      g = new THREE.PlaneGeometry(0.98, 0.98),
      uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * 0.5);
    at.position.set(Math.cos(a) * q * 0.78, v * 0.6, Math.sin(a) * q * 0.78);
    at.lookAt(at.position.x * 2.2, at.position.y * 2 + 0.5, at.position.z * 2.2);
    at.rotateZ(i * 1.7);
    at.updateMatrix();
    list.push(g.applyMatrix4(at.matrix));
  }
  return mergeGeometries(list);
}

/** Geranien und andere Balkonpflanzen in zwei Instanz-Netzen. `ball` = Kübel oder Hängekorb, `row` = Blumenkasten oder Girlande. */
export class Flowers {
  constructor(seed = 4) {
    this.r = rng(seed);
    this.leaf = [];
    this.bloom = [];
  }
  /** (nx, ny, nz) zeigt aus der Pflanze heraus. */
  bit(list, m, x, y, z, s, color, nx, ny, nz) {
    list.push([
      new THREE.Vector3(x, y, z).applyMatrix4(m),
      s,
      color,
      new THREE.Vector3(nx, ny, nz).transformDirection(m),
    ]);
  }
  ball(at, x, y, z, R = 0.36, colors = ['#d8327c', '#f0e8f0', '#8a3cc0', '#e84a3a']) {
    const r = this.r,
      pick = duo(r, colors);
    for (let i = 0; i < 130; i++) {
      const l = i % 10 < 3,
        a = r() * 6.283,
        v = l ? r() * 1.7 - 0.7 : r() * 2 - 1,
        k = R * (l ? 0.94 + r() * 0.16 : 0.62 + r() * 0.36),
        q = Math.sqrt(1 - v * v),
        py = v * k * 0.9 - (v < 0 ? r() * 0.18 : 0);
      this.bit(l ? this.bloom : this.leaf, at, x + Math.cos(a) * q * k, y + py, z + Math.sin(a) * q * k, l ? 0.055 + r() * 0.03 : 0.085 + r() * 0.05, l ? pick() : null, Math.cos(a) * q, v + 0.35, Math.sin(a) * q); // prettier-ignore
    }
  }
  row(at, x, y, z, w, colors = ['#e84a3a', '#f2e6ea', '#d8327c', '#f0c23a']) {
    const r = this.r,
      plants = Math.max(1, Math.round(w / 0.35)),
      picks = Array.from({ length: plants }, () => duo(r, colors)),
      n = Math.round(w * 62);
    for (let i = 0; i < n; i++) {
      const l = i % 10 < 3,
        u = r(),
        h = r() < 0.25 ? -r() * 0.3 : r() * 0.24,
        d = (r() - 0.5) * 0.24;
      this.bit(l ? this.bloom : this.leaf, at, x + (u - 0.5) * w, y + h + (l ? 0.04 : 0), z + d + (l ? 0.03 * Math.sign(d) : 0), l ? 0.05 + r() * 0.03 : 0.08 + r() * 0.05, l ? picks[Math.min(plants - 1, (u * plants) | 0)]() : null, (r() - 0.5) * 0.8, 0.5 + h * 2, d * 6); // prettier-ignore
    }
  }
  build() {
    const g = new THREE.Group(),
      r = this.r,
      o = new THREE.Object3D(),
      c = new THREE.Color(),
      up = new THREE.Vector3(0, 1, 0),
      map = petals(),
      leaf = new THREE.PlaneGeometry(1.7, 1.7, 2, 2).rotateX(-Math.PI / 2);
    {
      // leicht gewölbt, rechte Bildhälfte
      const p = leaf.attributes.position,
        uv = leaf.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        p.setY(i, -0.2 * (p.getX(i) ** 2 + p.getZ(i) ** 2));
        uv.setX(i, 0.5 + uv.getX(i) * 0.5);
      }
      leaf.computeVertexNormals();
    }
    for (const [list, geo, rough] of [
      [this.leaf, leaf, 0.75],
      [this.bloom, umbel(), 0.7],
    ]) {
      const m = new THREE.InstancedMesh(
        geo,
        new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: rough }),
        list.length,
      );
      list.forEach(([p, s, col, n], i) => {
        o.position.copy(p);
        o.quaternion.setFromUnitVectors(up, n);
        o.rotateY(r() * 6.283);
        o.rotateX((r() - 0.5) * (col ? 0.5 : 1.3));
        o.scale.setScalar(s * (col ? 1.15 : 1));
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        m.setColorAt(i, col ? c.set(col) : c.setHSL(0.24 + r() * 0.08, 0.45, 0.16 + r() * 0.16));
      });
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    return g;
  }
}

/** Wandlaterne an einem Arm. Der Ort bekommt die Stelle der Lampe zurück. */
export function wallLantern(b, x, y, z = 0) {
  b.box('iron', 0.05, 0.05, 0.6, x, y + 0.35, z + 0.3, '#1b1c1f');
  b.box('iron', 0.12, 0.4, 0.04, x, y + 0.25, z + 0.02, '#1b1c1f');
  b.add('lamp', new THREE.CylinderGeometry(0.13, 0.08, 0.32, 6), x, y, z + 0.56, '#e9dcb8');
  b.add('iron', new THREE.ConeGeometry(0.19, 0.16, 6), x, y + 0.24, z + 0.56, '#1b1c1f');
  b.add('iron', new THREE.CylinderGeometry(0.09, 0.05, 0.06, 6), x, y - 0.18, z + 0.56, '#1b1c1f');
  return new THREE.Vector3(x, y, z + 0.6).applyMatrix4(b.at);
}

/** Blumenkasten auf einem Fenstersims, `len` Meter lang. */
export function windowBox(b, flowers, x, y, z, len, colors) {
  b.box('wood', len, 0.2, 0.24, x, y + 0.05, z, '#3a2a20');
  flowers.row(b.at, x, y + 0.1, z, len, colors);
}

/** Korb an einem Eisenarm; die Blumen kommen aus `Flowers`. */
export function hangingBasket(b, flowers, x, y, z) {
  b.box('iron', 0.035, 0.035, z + 0.1, x, y + 0.72, z / 2, '#1b1c1f');
  for (const s of [-1, 1]) b.box('iron', 0.012, 0.5, 0.012, x + s * 0.1, y + 0.46, z, '#1b1c1f', { rz: s * 0.35 });
  b.add('iron', new THREE.SphereGeometry(0.27, 12, 6, 0, 7, 1.57, 1.57), x, y + 0.05, z, '#4a3a28');
  flowers.ball(b.at, x, y + 0.12, z);
}

/** Aushängeschild quer zur Fassade. */
export function hangingSign(b, x, y, color, mark) {
  b.box('iron', 0.04, 0.04, 1, x, y + 0.62, 0.5, '#1b1c1f');
  b.box('wood', 0.06, 0.8, 0.7, x, y + 0.14, 0.58, color);
  for (const s of [-1, 1])
    b.add(
      'iron',
      new THREE.CylinderGeometry(0.21, 0.21, 0.015, 6).rotateZ(Math.PI / 2),
      x + s * 0.036,
      y + 0.14,
      0.58,
      mark,
    );
}

/** Marktschirm. */
export function parasol(b, x, y, z, color, size = 1.5) {
  b.add('iron', new THREE.CylinderGeometry(0.03, 0.03, 2.5, 8), x, y + 1.25, z, '#d8d2c4');
  b.add('cloth', new THREE.ConeGeometry(size, 0.62, 4, 1, true).rotateY(Math.PI / 4), x, y + 2.5, z, color);
  for (const [w, d, dx, dz] of [
    [1.415, 0.02, 0, 0.7075],
    [1.415, 0.02, 0, -0.7075],
    [0.02, 1.415, 0.7075, 0],
    [0.02, 1.415, -0.7075, 0],
  ])
    b.box('cloth', w * size, 0.18, d * (d > 1 ? size : 1), x + dx * size, y + 2.11, z + dz * size, color);
}

/** Abgestelltes Fahrrad mit Korb, längs zur Fassade gelehnt. */
export function bicycle(b, flowers, x, z, color = '#9fd0c8') {
  const tyre = new THREE.TorusGeometry(0.33, 0.018, 6, 30),
    rod = (x0, y0, x1, y1, r = 0.016, c = color, z0 = 0) => {
      const l = Math.hypot(x1 - x0, y1 - y0);
      b.add('iron', new THREE.CylinderGeometry(r, r, l, 6), x + (x0 + x1) / 2, (y0 + y1) / 2, z + z0, c, {
        rz: Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2,
      });
    };
  for (const s of [-0.52, 0.52]) {
    b.add('iron', tyre, x + s, 0.35, z, '#17181a');
    for (let i = 0; i < 7; i++) b.box('iron', 0.006, 0.64, 0.006, x + s, 0.35, z, '#a8adb0', { rz: (i * Math.PI) / 7 });
  }
  rod(-0.52, 0.35, -0.12, 0.33);
  rod(-0.12, 0.33, -0.24, 0.82);
  rod(-0.52, 0.35, -0.22, 0.74, 0.011);
  rod(-0.12, 0.33, 0.36, 0.78);
  rod(-0.22, 0.6, 0.36, 0.72);
  rod(0.33, 0.98, 0.52, 0.35);
  b.box('wood', 0.26, 0.05, 0.14, x - 0.27, 0.88, z, '#5a3a22');
  b.box('iron', 0.03, 0.03, 0.52, x + 0.31, 1, z, '#c8ccce');
  b.box('wood', 0.3, 0.22, 0.34, x + 0.55, 0.86, z, '#8a6238');
  flowers.row(b.at, x + 0.55, 0.98, z, 0.26);
}

/** Runder Pflanzkübel mit Büschen. */
export function planter(b, flowers, x, z, color = '#3a3d42') {
  b.add('wood', new THREE.CylinderGeometry(0.34, 0.27, 0.6, 14), x, 0.3, z, color);
  flowers.ball(b.at, x, 0.8, z, 0.42, ['#f0e8f0', '#d8327c']);
}
