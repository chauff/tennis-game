import * as THREE from 'three';
import { beltGeometry, kiltGeometry, tartanCloth } from '../../assets/kilt.js';
import { cloth, createBeanie, createCap, createDrape, createStrawHat, createVisor } from '../body.js';
import { createCoralCrown, pearlBelt, veilSkirt } from '../enchanted.js';
import { createBeret, createFlyer, createKepi, createToque } from '../hats.js';
import { createHood, createSouwester, oilskin } from '../raincoat.js';
import { pleats } from './patterns.js';

/** Feste Dinge, die nicht wie Haut mitgehen: Mützen, Brillen, Kapuzen und Röcke. */

const std = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });
const put = (parent, geometry, material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(geometry, material);
  o.castShadow = o.receiveShadow = true;
  o.position.set(x, y, z);
  parent.add(o);
  return o;
};
/** Die Mützen sind für einen Kopf mit diesen halben Maßen gebaut: Breite und Tiefe über den Augen. */
const HAT = [0.079, 0.098],
  /** Länge des Tennisrocks. */
  SKIRT = 0.27;

/**
 * `torso`, `head` und `hips` sind Gruppen, die Brust, Kopf und Becken folgen. Der Kopf sitzt in seiner Mitte auf Augenhöhe (`headAt`), das Becken zwischen den Hüftgelenken.
 * Liefert { headAt, skirt, drape, veil }.
 */
export function accessories(l, build, fit, { torso, head, hips }) {
  const { eye } = build.rest,
    out = { headAt: [0, eye[1], fit.skull[1]] },
    rain = l.raincoat,
    hat = new THREE.Group();
  head.add(hat);
  hat.scale.set((fit.skull[0] + 0.004) / HAT[0], 0.98, (fit.skull[2] + 0.004) / HAT[1]);
  if (l.cap) hat.add(createCap(l.cap));
  if (l.visor) hat.add(createVisor(l.visor));
  if (l.straw) hat.add(createStrawHat(l.straw));
  if (l.crown) hat.add(createCoralCrown(l.crown));
  if (l.beanie) hat.add(createBeanie(l.beanie, l.band));
  if (l.flyer) hat.add(createFlyer(l.flyer));
  if (l.beret) hat.add(createBeret(l.beret));
  if (l.kepi) hat.add(createKepi(l.kepi));
  if (l.toque) hat.add(createToque(l.toque));
  if (l.scarf) scarf(l.scarf, build, fit, torso);
  if (rain) hat.add((rain.hat ? createSouwester : createHood)(oilskin(rain.color), std(rain.trim ?? '#e9e4d6', 0.6)));
  if (l.shades) {
    const g = std('#141414', 0.12),
      z = eye[2] - fit.skull[1] - 0.021;
    for (const s of [-1, 1]) {
      put(head, new THREE.SphereGeometry(0.026, 14, 10).scale(1, 0.78, 0.35), g, s * 0.0325, 0.001, z);
      put(head, new THREE.BoxGeometry(0.003, 0.005, 0.1), g, s * (fit.skull[0] + 0.001), 0.007, z + 0.052);
    }
    put(head, new THREE.BoxGeometry(0.02, 0.005, 0.005), g, 0, 0.007, z - 0.007);
  }
  if (l.parka) parkaHood(l, build, fit, torso);

  /** Höhe über dem Rumpfdrehpunkt in Koordinaten des Beckens. */
  const LIFT = 0.05,
    /** Rock um das Becken: `top` Höhe des Bunds, `size` [Radius in x, Radius in z] des Bunds der Vorlage, `half` ihre halbe Höhe. */
    skirt = (geometry, material, top, size, half, more = 0.012) => {
      const [w, z, d] = fit.ring(top);
      geometry.scale((w + more) / size[0], 1, (d + more) / size[1]);
      out.skirt = put(hips, geometry, material, 0, top + LIFT - half, z);
      out.skirt.userData = { at: out.skirt.position.clone(), half };
      out.drape = createDrape(out.skirt, build.thick);
    },
    belt = (o, y, size, more) => {
      const [w, z, d] = fit.ring(y);
      o.scale.set((w + more) / size[0], 1, (d + more) / size[1]);
      o.position.set(0, y + LIFT, z);
      hips.add(o);
    };
  if (l.kilt) {
    skirt(kiltGeometry(), tartanCloth(l.bottom), 0.045, [0.165, 0.15], 0.235, 0.014);
    belt(new THREE.Mesh(beltGeometry(), std('#231a14', 0.5)), 0.035, [0.165, 0.1285], 0.017);
  } else if (l.skirt) {
    const m = new THREE.MeshStandardMaterial({
      map: pleats(l.skirt.color ?? '#ffffff', l.skirt.trim ?? '#1f2f57'),
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    m.map.wrapS = THREE.RepeatWrapping;
    m.map.repeat.set(2, 1);
    const g = new THREE.CylinderGeometry(0.15, 0.225, SKIRT, 96, 6, true),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getX(i), p.getZ(i)),
        k = 1 + 0.07 * Math.sin(a * 32) * (0.5 - p.getY(i) / SKIRT);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    skirt(g, m, 0.055, [0.15, 0.15], SKIRT / 2, 0.016);
    // Bund
    const band = new THREE.CylinderGeometry(0.148, 0.156, 0.034, 48, 1, true);
    belt(
      new THREE.Mesh(band, std(l.skirt.color ?? '#ffffff', 0.85, { side: THREE.DoubleSide })),
      0.052,
      [0.15, 0.15],
      0.012,
    );
  } else if (l.veil) {
    const v = veilSkirt(l.veil);
    skirt(v.geometry, v.material, 0.03, [0.1484, 0.1372], 0.25);
    out.skirt.castShadow = false;
    out.skirt.renderOrder = 3;
    out.veil = v.time;
    belt(pearlBelt(), 0.03, [0.155, 0.141], 0.02);
  }
  return out;
}

/** Schal um den Hals, die Enden hängen über Brust und Rücken. */
function scarf(color, build, fit, torso) {
  const wool = cloth(color, 0.9, 1.1),
    y = build.shoulder.y + 0.052,
    [w, z, d] = fit.ring(y - 0.01),
    ring = (r, up, k) => put(torso, new THREE.TorusGeometry(1, r, 9, 36).rotateX(Math.PI / 2).scale(w * k, 1, d * k), wool, 0, y + up, z); // prettier-ignore
  wool.side = THREE.DoubleSide;
  const thick = 0.024;
  for (const [up, k] of [[0, 1.02], [0.026, 0.94]]) ring(thick, up, k).scale.y = 1; // prettier-ignore
  const tail = (side, len, front) => {
    const [, z1, d1] = fit.ring(y - 0.16),
      at = [
        [side * w * 0.55, y + 0.005, z + front * d * 0.9],
        [side * w * 0.62, y - 0.07, z1 + front * (d1 + 0.024)],
        [side * w * 0.7, y - len, z1 + front * (d1 + 0.03)],
      ].map((p) => new THREE.Vector3(...p)),
      g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at), 14, 0.034, 10);
    const p = g.attributes.position;
    // flach drücken
    const c = new THREE.CatmullRomCurve3(at);
    for (let i = 0; i < p.count; i++) {
      const m = c.getPointAt(Math.min(1, Math.floor(i / 11) / 14));
      p.setZ(i, m.z + (p.getZ(i) - m.z) * 0.32);
    }
    g.computeVertexNormals();
    put(torso, g, wool);
  };
  tail(1, 0.27, 1);
  tail(-0.7, 0.2, 1);
  tail(-1, 0.22, -1);
}

/** Zurückgeschlagene Kapuze mit Pelzrand. */
function parkaHood(l, build, fit, torso) {
  const yoke = cloth(l.yoke ?? l.parka, 0.62, 1.4),
    fur = std(l.fur ?? '#cdbb9e', 1),
    y = build.shoulder.y + 0.045,
    [, z, d] = fit.ring(y),
    back = z + d + 0.03;
  put(torso, new THREE.SphereGeometry(0.15, 24, 16).scale(1, 0.95, 0.5), yoke, 0, y - 0.01, back + 0.03).rotation.x =
    -0.22;
  const g = new THREE.TorusGeometry(0.112, 0.034, 9, 54),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.13 * Math.sin(p.getX(i) * 190 + p.getZ(i) * 230) * Math.sin(p.getY(i) * 210);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * (1 + (k - 1) * 3));
  }
  g.computeVertexNormals();
  put(torso, g, fur, 0, y + 0.075, z + 0.02).rotation.x = Math.PI / 2 - 0.42;
}
