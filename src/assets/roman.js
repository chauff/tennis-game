import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';
import { Batch } from './street/batch.js';

/** Helm mit rotem Kamm. */
export function createHelmet() {
  const g = new THREE.Group(),
    brass = new THREE.MeshStandardMaterial({ color: '#d2a047', metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide }), // prettier-ignore
    dome = new THREE.Mesh(new THREE.SphereGeometry(0.124, 26, 14, 0, 7, 0, 1.65).scale(1, 1.05, 1.12), brass),
    neck = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.165, 0.06, 24, 1, true, -1.2, 2.4), brass),
    crest = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.036, 8, 26, 2.7)
        .rotateZ(0.22)
        .rotateY(Math.PI / 2)
        .scale(0.62, 1.15, 1),
      new THREE.MeshStandardMaterial({ color: '#c01e1a', roughness: 0.95 }),
    );
  neck.position.y = -0.04;
  crest.position.y = 0.012;
  g.add(dome, neck, crest);
  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10).scale(0.012, 0.065, 0.045), brass);
    cheek.position.set(s * 0.108, -0.055, -0.045);
    g.add(cheek);
  }
  g.position.y = 0.045;
  return g;
}

/** Lorbeerkranz für den Kopf. */
export function createWreath() {
  const b = new Batch();
  for (let i = 0; i < 22; i++) {
    const a = 0.32 + (i / 21) * 5.64,
      q = i % 2 ? 1 : -1;
    b.add('m', new THREE.SphereGeometry(1, 6, 5).scale(0.009, 0.013, 0.032), Math.sin(a) * 0.105, 0.075 + 0.008 * q, -Math.cos(a) * 0.118, i % 3 ? '#7d8a35' : '#b59a3e', { ry: -a + Math.PI / 2 + 0.5 * q }); // prettier-ignore
  }
  return b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }) }, { shadow: false });
}

/** Schärpe quer über der Toga. */
export function createSash(color) {
  const m = new THREE.Mesh(
    new THREE.TorusGeometry(0.21, 0.034, 8, 30).scale(1, 1.25, 0.72),
    new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
  );
  m.geometry.rotateX(Math.PI / 2);
  m.position.y = 0.24;
  m.rotation.z = 0.72;
  m.castShadow = true;
  return m;
}

/** Feldzeichen: Stange mit Querholz, rotem Tuch und goldenem Kranz. Die Hand greift im Ursprung. */
export function createVexillum(text = 'SPQR') {
  const b = new Batch(),
    g = new THREE.Group(),
    map = canvasTexture(256, 256, (c, _, w, h) => {
      c.fillStyle = '#9c1d1a';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#d8a93c';
      c.lineWidth = 14;
      c.strokeRect(14, 14, w - 28, h - 28);
      c.fillStyle = '#e6bb4e';
      c.font = 'bold 84px Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, w / 2, h / 2 + 6, w - 60);
    }),
    cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.62, 8, 8),
      new THREE.MeshStandardMaterial({
        side: THREE.DoubleSide,
        roughness: 0.9,
        map,
        // Von den Fackeln ringsum angestrahlt
        emissive: '#ffffff',
        emissiveMap: map,
        emissiveIntensity: 0.12,
      }),
    );
  b.add('wood', new THREE.CylinderGeometry(0.018, 0.02, 2.5, 8), 0, 0.55, 0, '#5a3a22');
  b.add('wood', new THREE.CylinderGeometry(0.013, 0.013, 0.72, 8).rotateZ(Math.PI / 2), 0, 1.62, -0.03, '#5a3a22');
  b.add('gold', new THREE.TorusGeometry(0.1, 0.022, 8, 22), 0, 1.92, 0, '#d2a047');
  b.add('gold', new THREE.ConeGeometry(0.035, 0.13, 8), 0, 2.08, 0, '#d2a047');
  cloth.position.set(0, 1.3, -0.045);
  cloth.rotation.y = Math.PI;
  cloth.castShadow = true;
  g.add(
    b.build({
      wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
      gold: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.3 }),
    }),
    cloth,
  );
  return g;
}

/** Trommel vor dem Bauch. */
export function createDrum() {
  const b = new Batch();
  b.add('m', new THREE.CylinderGeometry(0.17, 0.17, 0.3, 20, 1, true), 0, 0, 0, '#8c1f1a');
  for (const y of [-0.14, 0.14]) b.add('m', new THREE.TorusGeometry(0.172, 0.014, 6, 24).rotateX(Math.PI / 2), 0, y, 0, '#c9963c'); // prettier-ignore
  b.add('m', new THREE.CylinderGeometry(0.165, 0.165, 0.01, 20), 0, 0.14, 0, '#eadfc4');
  const g = b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) });
  g.position.set(0, 0.1, -0.33);
  g.rotation.x = -0.25;
  return g;
}
