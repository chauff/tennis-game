import * as THREE from 'three';
import { rng } from '../../core/noise.js';
import { canvas, dab, brushed, INK, COLORS } from '../../map/paint.js';
import { inkLine, toon } from '../../map/ink.js';
import { sandbagGeometry } from './silk-deck.js';

/** Farben der gemalten Säcke: Stoff hell und dunkel, Streifen. */
const SACKS = [
  ['#e0a85a', '#f6cf8a', '#b87a34', COLORS.orange],
  ['#e8b75f', '#ffe0a0', '#c08a3a', COLORS.teal],
  ['#d99a55', '#f2c284', '#a86a30', '#c23f7c'],
];

function cloth(k, weight, font) {
  const [base, light, dark, stripe] = SACKS[k % SACKS.length],
    [c, g] = canvas(1024, 512),
    r = rng(k + 31);
  g.fillStyle = base;
  g.fillRect(0, 0, 1024, 512);
  brushed(g, 0, 0, 1024, 512, [light, dark, base], { count: 220, len: 80, wide: 20, alpha: 0.38, seed: k + 3 });
  for (const y of [440]) {
    g.fillStyle = INK;
    g.fillRect(0, y - 24, 1024, 48);
    g.fillStyle = stripe;
    g.fillRect(0, y - 16, 1024, 32);
    for (let x = 0; x < 1024; x += 30) dab(g, x, y, 50, 14, 0.1, '#ffffff', 0.2, r);
  }
  g.font = `150px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  for (const x of [256, 768]) {
    g.lineWidth = 28;
    g.strokeStyle = INK;
    g.strokeText(weight, x, 338);
    g.fillStyle = COLORS.cream;
    g.fillText(weight, x, 338);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Gemalter Sandsack mit Seil. `body`: der Sack, Mitte im Ursprung; `rope`: das Seil nach oben, Länge 1. `h`: Höhe, `r`: Radius. */
export function createSack(k, { h = 0.95, r = 0.4, font = 'sans-serif' } = {}) {
  const g = new THREE.Group(),
    geo = sandbagGeometry(r, h).translate(0, h / 2, 0),
    line = inkLine(0.028),
    m = new THREE.Mesh(geo, toon({ map: cloth(k, 5 * (1 + (k % 3)), font) })),
    hull = new THREE.Mesh(geo, line),
    knot = new THREE.Mesh(
      new THREE.TorusGeometry(r * 0.26, 0.035, 8, 18).rotateX(Math.PI / 2),
      toon({ color: '#c4302b' }),
    );
  // Die Zahl schaut nach vorn
  m.rotation.y = Math.PI / 2;
  knot.position.y = h / 2 - 0.09;
  g.add(m, hull, knot);
  g.traverse((o) => (o.castShadow = o.isMesh && o !== hull));
  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 1, 6).translate(0, 0.5, 0),
    toon({ color: '#6b4a2a' }),
  );
  return { body: g, rope };
}

/** Gemalte Flamme, Fuß im Ursprung, 2 m hoch. Über `scale` flackert sie. */
export function paintedFlame() {
  const g = new THREE.Group(),
    drop = (r, h) => new THREE.LatheGeometry(new THREE.SplineCurve([[0.001, 0], [r * 0.8, h * 0.08], [r, h * 0.28], [r * 0.55, h * 0.62], [0.001, h]].map((p) => new THREE.Vector2(...p))).getPoints(20), 18), // prettier-ignore
    outer = drop(0.3, 2);
  g.add(new THREE.Mesh(outer, inkLine(0.035)));
  g.add(
    new THREE.Mesh(
      outer,
      new THREE.MeshBasicMaterial({ color: '#ff8a1f', transparent: true, opacity: 0.92, depthWrite: false }),
    ),
  );
  const inner = new THREE.Mesh(
    drop(0.17, 1.25),
    new THREE.MeshBasicMaterial({ color: '#ffe06a', transparent: true, depthTest: false }),
  );
  inner.renderOrder = 1;
  g.add(inner);
  return g;
}
