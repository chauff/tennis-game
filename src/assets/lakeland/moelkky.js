import * as THREE from 'three';
import { COLORS, INK } from '../../map/paint.js';
import { canvasTexture } from '../../core/materials.js';
import { toon } from '../../map/ink.js';

/** Halbe Höhe und Halbmesser eines Holzes. */
export const PIN = { half: 0.33, r: 0.15 };
const BANDS = ['#f0562a', '#1f9a94', '#ffc233', '#c23f7c'],
  SLANT = 0.13;

/** Nummeriertes Wurfholz im gemalten Stil, oben schräg abgesägt. Ursprung in der Mitte. */
export function createPin(n) {
  const { half: H, r: R } = PIN,
    band = BANDS[n % 4],
    side = new THREE.CylinderGeometry(R, R, H * 2, 30, 1, true),
    p = side.attributes.position,
    cap = new THREE.CircleGeometry(R, 30).rotateX(-Math.PI / 2),
    q = cap.attributes.position,
    // vorn (+z) niedriger, damit man die Zahl von oben und von vorn sieht
    top = (z) => H - SLANT * (z / R + 1) * 0.5;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, top(p.getZ(i)));
  for (let i = 0; i < q.count; i++) q.setY(i, top(q.getZ(i)));
  side.computeVertexNormals();
  cap.computeVertexNormals();
  const digit = (g, x, y, size) => {
    g.font = `900 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = size * 0.2;
    g.strokeStyle = INK;
    g.strokeText(n, x, y);
    g.fillStyle = COLORS.cream;
    g.fillText(n, x, y);
  };
  const bark = canvasTexture(512, 256, (g, r) => {
      g.fillStyle = '#e9c07c';
      g.fillRect(0, 0, 512, 256);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = i % 2 ? 'rgba(196,132,62,.35)' : 'rgba(255,232,180,.4)';
        g.fillRect(r() * 512, 0, 2 + r() * 7, 256);
      }
      g.fillStyle = band;
      g.fillRect(0, 56, 512, 160);
      g.strokeStyle = INK;
      g.lineWidth = 9;
      for (const y of [56, 216]) g.strokeRect(-20, y, 560, 0.01);
      g.lineWidth = 16;
      g.strokeRect(-20, 252, 560, 0.01);
      // Der Zylinder beginnt vorn (+z) bei u = 0
      for (const x of [0, 256, 512]) digit(g, x, 137, 150);
    }),
    face = canvasTexture(128, 128, (g) => {
      g.fillStyle = '#f7dca4';
      g.fillRect(0, 0, 128, 128);
      g.strokeStyle = 'rgba(190,130,66,.6)';
      g.lineWidth = 3;
      for (const k of [20, 34, 47]) g.beginPath(), g.arc(62, 66, k, 0, 7), g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = 12;
      g.beginPath();
      g.arc(64, 64, 60, 0, 7);
      g.stroke();
      digit(g, 64, 68, 92);
    }),
    group = new THREE.Group(),
    body = new THREE.Mesh(side, toon({ map: bark })),
    lid = new THREE.Mesh(cap, toon({ map: face })),
    // Umriss: etwas größere Hülle von innen
    edge = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.014, R + 0.014, H * 2 - SLANT * 0.4, 24).translate(0, -SLANT * 0.24, 0), new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide })); // prettier-ignore
  body.castShadow = true;
  group.add(body, lid, edge);
  return group;
}
