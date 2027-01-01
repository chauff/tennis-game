import { roomBox, roomMaterial } from '../interiors.js';
import * as THREE from 'three';
import { surfaceMaterial } from '../../core/materials.js';
import { hipRoof } from '../sky/monastery.js';

/** Materialien für Dörfer: Putz, Schindeln, Ziegel, Holz, Fenster. `lit`: so hell leuchten die Fenster. */
export function villageMaterials(shared, { lit = 0.3 } = {}) {
  const m = (key, surface, params) =>
    surfaceMaterial(shared, { vertexColors: true, roughness: 0.92, key: `dorf-${key}`, surface, ...params });
  return {
    putz: m('putz', 'vec4 n = texture2D(uNoise, vec2(vWPos.x + vWPos.z, vWPos.y) * .13); col *= .78 + .36 * n.r; col = mix(col, col * vec3(.6, .55, .5), smoothstep(.55, .75, n.g) * .5);'), // prettier-ignore
    schindel: m('schindel', 'vec4 n = texture2D(uNoise, vec2(vWPos.x + vWPos.z, vWPos.y) * .4); float r = fract(vWPos.y * 2.6); col *= .6 + .55 * n.r + .2 * r; col = mix(col, vec3(.13, .15, .07), smoothstep(.55, .7, n.b) * .4);'), // prettier-ignore
    holz: m('holz', 'vec4 n = texture2D(uNoise, vec2(vWPos.x + vWPos.z, vWPos.y * .2) * .8); col *= .62 + .6 * n.r;'),
    heu: m('heu', 'vec4 n = texture2D(uNoise, vec2(vWPos.x + vWPos.z, vWPos.y * .35) * .9); col *= .6 + .75 * n.r;'),
    licht: roomMaterial(shared, 'cabin', lit),
    kirche: roomMaterial(shared, 'chapel', lit, 0.45),
    burg: roomMaterial(shared, 'tower', lit),
  };
}

const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);

/** Bauernhaus: weiß oder farbig verputzt, Holzveranda, steiles Walmdach. */
export function addCottage(b, r, x, y, z, turn = 0) {
  b.at.makeRotationY(turn).setPosition(x, y, z);
  const w = 8 + r() * 4,
    d = 6 + r() * 1.6,
    h = 2.9 + (r() < 0.25 ? 2.3 : 0),
    wall = ['#e9e1cf', '#dfe5e4', '#8fb3c4', '#e3cf9e', '#d8b39a', '#eee8db'][(r() * 6) | 0],
    top = ['#8f3f28', '#a34a2d', '#5d4a3c', '#7b3a2a'][(r() * 4) | 0];
  b.box('putz', w, h + 2, d, 0, h / 2 - 1, 0, wall);
  b.add('schindel', hipRoof(w + 1.6, d + 2.2, d * 0.62), 0, h - 0.05, 0.3, top);
  b.box('holz', 0.7, 1.5, 0.7, w * 0.2, h + d * 0.5, -0.4, '#8c5a48');
  b.box('holz', w, 0.1, 0.1, 0, 1, d / 2 + 1.1, '#6b4a30');
  for (let i = 0; i < 5; i++) b.box('holz', 0.14, h, 0.14, (i / 4 - 0.5) * (w - 0.3), h / 2, d / 2 + 1.1, '#6b4a30');
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      roomBox(b, 'licht', 0.95, 1.05, 0.12, (i - 1) * (w / 3.2), h - 1.35, s * (d / 2 + 0.02));
  for (const s of [-1, 1]) roomBox(b, 'licht', 0.12, 1.05, 0.95, s * (w / 2 + 0.02), h - 1.35, 0);
}

/** Holzkirche mit himmelhohem, spitzem Turm, wie sie im Norden Rumäniens stehen. */
export function addWoodenChurch(b, x, y, z, turn = 0) {
  b.at.makeRotationY(turn).setPosition(x, y, z);
  const W = '#5a4130',
    R = '#3d2f27';
  b.box('holz', 7, 5, 14, 0, 1.5, 0, W);
  b.add('schindel', hipRoof(9.6, 17, 5.2), 0, 3.9, 0, R);
  b.add('schindel', hipRoof(7, 13, 5.6), 0, 6.4, 0, R);
  b.box('holz', 3.6, 9, 3.6, 0, 9, 5, W);
  b.box('holz', 4.8, 2.1, 4.8, 0, 14.4, 5, '#6b4e38');
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) roomBox(b, 'kirche', 0.7, 1.2, 0.1, (i - 1.5) * 1.1, 14.4, 5 + s * 2.42);
  b.add('schindel', cone(3.7, 4, 4), 0, 17.3, 5, R, { ry: Math.PI / 4 });
  b.add('schindel', cone(1.5, 17, 8), 0, 26, 5, R);
  for (const s of [-1, 1]) for (const t of [-1, 1]) b.add('schindel', cone(0.5, 4.2, 6), s * 2, 17.6, 5 + t * 2, R);
  b.box('holz', 0.12, 2.2, 0.12, 0, 35.2, 5, '#c9b27a');
  b.box('holz', 1.1, 0.12, 0.12, 0, 35.4, 5, '#c9b27a');
}

/** Burg auf ihrem Felsen: heller Putz, rote Spitzdächer, enge Türme. `h`: so weit reichen die Mauern nach unten in den Fels. */
export function addBranCastle(b, x, y, z, turn = 0, h = 10) {
  b.at.makeRotationY(turn).setPosition(x, y, z);
  const W = '#ded2bb',
    R = '#8a3b26',
    S = '#a79a86',
    tower = (tx, tz, r, up, top, n = 16) => {
      b.add('putz', new THREE.CylinderGeometry(r, r * 1.12, up + h, n), tx, (up - h) / 2, tz, W);
      b.add('putz', new THREE.CylinderGeometry(r * 1.14, r * 1.02, 1.6, n), tx, up - 0.6, tz, S);
      b.add('schindel', cone(r * 1.42, top, n), tx, up + top / 2, tz, R);
      for (let i = 0; i < 5; i++) roomBox(b,'burg', 0.7, 1.4, 0.16, tx + Math.sin(i * 1.26) * r * 1.04, up - 3.4, tz + Math.cos(i * 1.26) * r * 1.04, { ry: i * 1.26 }); // prettier-ignore
    },
    hall = (tx, tz, w, d, up, top) => {
      b.box('putz', w, up + h, d, tx, (up - h) / 2, tz, W);
      b.add('schindel', hipRoof(w + 1.2, d + 1.2, top), tx, up - 0.05, tz, R);
      for (const s of [-1, 1])
        for (let i = 0; i < Math.round(w / 2.6); i++)
          for (const v of [2, 5.4]) if (up - v > 3) roomBox(b,'burg', 0.75, 1.3, 0.16, tx + (i + 0.5) * 2.6 - w / 2, up - v, tz + s * (d / 2 + 0.03)); // prettier-ignore
      for (const s of [-1, 1])
        for (let i = 0; i < Math.round(d / 2.8); i++) roomBox(b,'burg', 0.16, 1.3, 0.75, tx + s * (w / 2 + 0.03), up - 2.2, tz + (i + 0.5) * 2.8 - d / 2); // prettier-ignore
    };
  hall(0, 0, 15, 11, 14, 6);
  hall(-11, 4, 9, 13, 10, 5);
  hall(9, -5, 11, 9, 11, 5);
  hall(2, 9, 12, 7, 8, 4);
  tower(-6, -7, 3.4, 23, 9);
  tower(9.5, 3.5, 2.9, 19, 8);
  tower(-16, -3, 2.6, 14, 7);
  tower(15, -8, 2.4, 15, 6.5);
  tower(3.5, -4, 1.6, 27, 7, 10);
}

/** Heuschober um eine Stange, wie sie auf den Wiesen Siebenbürgens stehen. */
export function addHaystack(b, r, x, y, z) {
  b.at.makeRotationY(r() * 6).setPosition(x, y, z);
  const k = 0.85 + r() * 0.4,
    form = [[0.001, 4.6], [0.35, 4.2], [0.9, 3.4], [1.5, 2.3], [1.85, 1.2], [1.7, 0.3], [1.55, -0.4]].map((p) => new THREE.Vector2(p[0] * k, p[1] * k)); // prettier-ignore
  b.add('heu', new THREE.LatheGeometry(new THREE.SplineCurve(form.reverse()).getPoints(14), 14), 0, 0, 0, r() < 0.4 ? '#b99a52' : '#c9a95a'); // prettier-ignore
  b.add('holz', new THREE.CylinderGeometry(0.06, 0.08, 6 * k, 6), 0, 2.6 * k, 0, '#6b4f36', { rz: 0.04 });
}

/** Holzzaun von Punkt zu Punkt, `floor(x, z)`: Höhe des Bodens. */
export function addFence(b, points, floor) {
  b.at.identity();
  for (let i = 1; i < points.length; i++) {
    const [a, c] = [points[i - 1], points[i]],
      len = Math.hypot(c[0] - a[0], c[1] - a[1]),
      n = Math.max(1, Math.round(len / 2.6)),
      turn = Math.atan2(-(c[1] - a[1]), c[0] - a[0]);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n,
        x = a[0] + (c[0] - a[0]) * t,
        z = a[1] + (c[1] - a[1]) * t,
        y = floor(x, z);
      b.box('holz', 0.12, 1.3, 0.12, x, y + 0.5, z, '#7a624a', { ry: turn });
      for (const v of [0.45, 0.95]) b.box('holz', len / n + 0.1, 0.09, 0.05, x, y + v, z, '#8a715a', { ry: turn });
    }
  }
}
