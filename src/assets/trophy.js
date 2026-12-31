import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';
import { LETTERING } from '../map/paint.js';

/** Maße in Metern: Höhe des Sockels und des ganzen Pokals, halber Abstand der Griffe und wo Hände sie fassen. */
export const TROPHY = { base: 0.09, height: 0.47, grip: 0.165, hold: 0.2 };

/** Ein Studio aus Leuchtflächen, das sich im Metall spiegelt. Unter freiem Himmel sieht Gold sonst nachts schwarz aus. `sky` färbt es zum Ort passend. */
function studio(renderer, sky) {
  const scene = new THREE.Scene(),
    glow = (c, k) =>
      new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }),
    room = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), glow(sky, 0.28)),
    panel = (w, h, x, y, z, k, c = '#fff4e2') => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(c, k));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      scene.add(m);
    };
  scene.add(room);
  panel(3, 9, -6, 2.5, 5, 5);
  panel(1.2, 9, 6.5, 2, 4, 7);
  panel(8, 3, 0, 8, 0, 4);
  panel(5, 5, 2, 1, -8, 1.6, sky);
  panel(16, 5, 0, -7, 0, 0.35, '#3a1c10');
  const pmrem = new THREE.PMREMGenerator(renderer),
    target = pmrem.fromScene(scene, 0.015, 0.5, 40);
  pmrem.dispose();
  scene.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  return target;
}

/** Goldschild mit eingraviertem Namen. */
const plate = (name, year) =>
  canvasTexture(512, 128, (g, r, w, h) => {
    g.fillStyle = '#e8bf62';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7a4d12';
    g.lineWidth = 5;
    g.strokeRect(9, 9, w - 18, h - 18);
    g.fillStyle = '#3c2206';
    g.textAlign = 'center';
    g.font = `58px ${LETTERING}`;
    const fit = Math.min(1, (w - 60) / g.measureText(name).width);
    g.font = `${58 * fit}px ${LETTERING}`;
    g.fillText(name, w / 2, 70);
    g.font = '600 30px "Barlow Semi Condensed", sans-serif';
    g.fillText(year, w / 2, 107);
  });

/**
 * Siegerpokal: goldener Kelch mit zwei Griffen auf einem Sockel aus dunklem Holz, auf dem Schild steht der Ort.
 * Der Ursprung liegt zwischen den Griffen, dort halten ihn zwei Hände.
 */
export function createTrophy(renderer, { name = '', year = '', sky = '#8fa6b8' } = {}) {
  const group = new THREE.Group(),
    env = studio(renderer, sky),
    gold = new THREE.MeshStandardMaterial({
      color: '#f2b63f',
      metalness: 1,
      roughness: 0.16,
      envMap: env.texture,
      envMapIntensity: 1,
      side: THREE.DoubleSide,
    }),
    wood = new THREE.MeshStandardMaterial({
      color: '#2a120b',
      roughness: 0.3,
      envMap: env.texture,
      envMapIntensity: 0.6,
    }),
    add = (geo, m, y = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.position.y = y - TROPHY.hold;
      o.castShadow = true;
      group.add(o);
      return o;
    },
    lathe = (points, m, n = 48) => add(new THREE.LatheGeometry(new THREE.SplineCurve(points.map((p) => new THREE.Vector2(...p))).getPoints(points.length * 7), n), m); // prettier-ignore
  const B = TROPHY.base,
    H = TROPHY.height;
  add(new THREE.CylinderGeometry(0.078, 0.092, B, 40), wood, B / 2);
  add(new THREE.CylinderGeometry(0.096, 0.1, 0.012, 40), gold, 0.006);
  add(new THREE.CylinderGeometry(0.081, 0.081, 0.008, 40), gold, B);
  // Fuß, Knauf und Kelch mit umgelegtem Rand, innen wieder hinunter
  lathe([[0.066, B], [0.058, B + 0.016], [0.024, B + 0.036], [0.014, B + 0.06], [0.016, B + 0.072], [0.027, B + 0.082], [0.027, B + 0.09], [0.015, B + 0.1], [0.018, B + 0.11], [0.06, B + 0.13], [0.098, B + 0.175], [0.113, B + 0.24], [0.117, B + 0.31], [0.128, H - 0.004], [0.132, H], [0.124, H], [0.108, B + 0.3], [0.09, B + 0.19], [0.04, B + 0.14], [0, B + 0.13]], gold); // prettier-ignore
  // Zierrippen unten am Kelch
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2,
      rib = add(new THREE.SphereGeometry(1, 10, 10), gold, B + 0.15);
    rib.scale.set(0.011, 0.04, 0.009);
    rib.position.x = Math.sin(a) * 0.078;
    rib.position.z = Math.cos(a) * 0.078;
    rib.rotation.set(Math.cos(a) * 0.62, 0, -Math.sin(a) * 0.62);
  }
  add(new THREE.TorusGeometry(0.1165, 0.005, 8, 48).rotateX(Math.PI / 2), gold, B + 0.27);
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3(
      [
        [0.106, H - 0.045],
        [0.145, H - 0.02],
        [TROPHY.grip + 0.012, H - 0.07],
        [TROPHY.grip, 0.32],
        [0.153, 0.22],
        [0.088, B + 0.165],
      ].map(([x, y]) => new THREE.Vector3(s * x, y, 0)),
    );
    add(new THREE.TubeGeometry(curve, 36, 0.0085, 10), gold);
  }
  const front = add(new THREE.CylinderGeometry(0.0915, 0.0955, B * 0.62, 24, 1, true, -0.62, 1.24), new THREE.MeshStandardMaterial({ map: plate(name, year), metalness: 0.55, roughness: 0.35, envMap: env.texture, envMapIntensity: 0.8 }), B * 0.5); // prettier-ignore
  front.castShadow = false;
  group.scale.setScalar(0.9);
  const shiny = [];
  group.traverse((o) => o.material?.envMap && !shiny.some(([m]) => m === o.material) && shiny.push([o.material, o.material.envMapIntensity])); // prettier-ignore
  return {
    object: group,
    /** Gleicht eine dunkle Belichtung aus, damit das Gold glänzt. */
    set gain(k) {
      for (const [m, was] of shiny) m.envMapIntensity = was * k;
    },
    dispose: () => env.dispose(),
  };
}
