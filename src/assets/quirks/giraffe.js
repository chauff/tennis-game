import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';
import { damp, lerp } from '../../core/noise.js';
import { V, loft } from '../animal.js';
import { atRest, furMaterial } from '../creature/fur.js';
import { earGeometry, sculpt } from '../creature/sculpt.js';
import { createTube } from '../creature/tube.js';
import { attach, onCheer } from '../helpers.js';

/** Große braune Flecken mit hellen Fugen dazwischen. */
const PATCHES = `vec2 cell(vec3 p){ vec3 i = floor(p), q = fract(p); float a = 9., b = 9.;
  for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 o = vec3(x, y, z), s = i + o;
    vec3 r = o + .5 + .38 * sin(vec3(dot(s, vec3(12.7, 31.1, 7.4)), dot(s, vec3(26.9, 18.3, 24.6)), dot(s, vec3(11.3, 27.1, 12.4)))) - q; float d = dot(r, r);
    if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return vec2(sqrt(a), sqrt(b)); }`;

/** Hals und Kopf einer Giraffe mit Karoschal und Südwester, Ursprung ist der Halsansatz, Blick nach -z. `pose(tip, look)`: `tip` = wo der Kopf ist, `look` = Drehung des Kopfs. */
export function createGiraffe(
  shared,
  { fur = '#7a3f16', pale = '#ecd2a0', hat = '#f2b90f', plaid = ['#8c1f2a', '#1f4a3a'] } = {},
) {
  const object = new THREE.Group(),
    head = new THREE.Group(),
    skull = new THREE.Group(),
    coat = (key, size, more = '', side = THREE.FrontSide) =>
      furMaterial(shared, {
        key: `giraffe-${key}`,
        flow: 'y',
        side,
        color: pale,
        roughness: 0.8,
        hair: 3,
        relief: 0.002,
        uniforms: { cPatch: { value: new THREE.Color(fur) } },
        pars: `uniform vec3 cPatch; ${PATCHES}`,
        pattern: `vec2 e = cell(vL * ${size.toFixed(1)} + n.rgb * .16); float patch_ = smoothstep(.1, .16, e.y - e.x); ${more} col = mix(col, cPatch * (.75 + .6 * f.r), patch_);`,
      }),
    std = (color, roughness = 0.5, o) => new THREE.MeshStandardMaterial({ color, roughness, ...o }),
    dark = std('#1a100a', 0.12),
    body = coat('neck', 3.1),
    neck = createTube([[0, 0.36, 0.62], [0.6, 0.27, 0.42], [1.4, 0.205, 0.28], [2.3, 0.165, 0.2], [3, 0.14, 0.16]], { seg: 22, rings: 12, soft: 0.5 }), // prettier-ignore
    mane = createTube([[0, 0.03, 0.16, -0.6], [0.6, 0.03, 0.14, -0.42], [1.4, 0.028, 0.12, -0.29], [2.3, 0.026, 0.11, -0.21], [3, 0.02, 0.08, -0.16]], { seg: 8, rings: 12, soft: 0.5 }), // prettier-ignore
    line = [V(), V(), V(), V()],
    skin = attach(object, neck.geometry, body),
    hair = attach(object, mane.geometry, std('#5a2c10', 1));
  skin.frustumCulled = hair.frustumCulled = false;
  object.add(head);
  head.add(skull);

  // Langer Schädel mit weicher Schnauze
  const face = coat('head', 6.5, 'patch_ *= smoothstep(-.36, -.2, vL.z) * .85;', THREE.DoubleSide);
  attach(
    skull,
    atRest(
      sculpt(
        loft([[0.2, 0, 0, 0], [0.16, 0.01, 0.12, 0.13], [0.02, 0.02, 0.155, 0.17], [-0.16, -0.02, 0.125, 0.145], [-0.36, -0.07, 0.088, 0.098], [-0.54, -0.1, 0.098, 0.092], [-0.63, -0.11, 0.078, 0.07], [-0.67, -0.115, 0, 0]], 26), // prettier-ignore
        [
          [[0.13, 0.08, -0.06], [0.05, 0.04, 0.07], 0.03],
          [[0.045, -0.06, -0.62], [0.02, 0.015, 0.03], -0.016],
          [[0.08, -0.125, -0.56], [0.06, 0.009, 0.1], -0.014],
        ],
      ),
    ),
    face,
  );
  const horn = std(fur, 0.9);
  for (const s of [-1, 1]) {
    attach(skull, new THREE.CapsuleGeometry(0.026, 0.13, 4, 12).translate(0, 0.08, 0), std(pale, 0.9), s * 0.065, 0.15, 0.05).rotation.z = -s * 0.12; // prettier-ignore
    attach(skull, new THREE.SphereGeometry(0.043, 14, 10), horn, s * 0.082, 0.32, 0.05);
    // Große dunkle Augen mit Wimpern
    attach(skull, new THREE.SphereGeometry(0.046, 20, 14), dark, s * 0.132, 0.055, -0.085);
    attach(skull, new THREE.TorusGeometry(0.05, 0.011, 6, 18, 2.6).rotateY(Math.PI / 2), dark, s * 0.142, 0.062, -0.085).rotation.x = -0.25; // prettier-ignore
  }
  const ears = [-1, 1].map((s) => {
    const e = attach(skull, atRest(earGeometry(0.27, 0.13, { cup: 0.5, point: 0.5 }), 0, 0, 0.3), face, s * 0.13, 0.1, 0.1); // prettier-ignore
    e.rotation.set(0.3, 0, -s * 1.25);
    return e;
  });
  // Südwester zwischen den Hörnern, hinten länger als vorn
  const wax = std(hat, 0.32),
    brim = new THREE.CylinderGeometry(0.14, 0.27, 0.06, 32, 2, true),
    P = brim.attributes.position;
  for (let i = 0; i < P.count; i++) if (P.getY(i) < 0) P.setXYZ(i, P.getX(i), P.getY(i) - 0.03 * Math.max(0, P.getZ(i)) * 9, P.getZ(i) * (P.getZ(i) > 0 ? 1.35 : 1)); // prettier-ignore
  brim.computeVertexNormals();
  wax.side = THREE.DoubleSide;
  attach(skull, brim, wax, 0, 0.215, 0.04);
  attach(skull, new THREE.SphereGeometry(0.15, 28, 14, 0, 7, 0, 1.57).scale(1, 0.95, 1.05), wax, 0, 0.23, 0.04);

  // Karoschal: Ring um den Hals und ein Ende, das herunterhängt
  const map = canvasTexture(128, 128, (g) => {
    g.fillStyle = plaid[0];
    g.fillRect(0, 0, 128, 128);
    for (const [c, a, w] of [
      [plaid[1], 0.7, 34],
      ['#f0e2b8', 0.9, 4],
    ]) {
      // prettier-ignore
      g.globalAlpha = a;
      g.fillStyle = c;
      g.fillRect(48 - w / 2, 0, w, 128);
      g.fillRect(0, 48 - w / 2, 128, w);
    }
  });
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const cloth = new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide }),
    scarf = new THREE.Group(),
    wrap = new THREE.TorusGeometry(0.215, 0.085, 12, 34).rotateX(Math.PI / 2).scale(1, 1.25, 1.25),
    u = wrap.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 7, u.getY(i) * 2);
  attach(scarf, wrap, cloth);
  const end = attach(scarf, new THREE.BoxGeometry(0.24, 0.95, 0.05, 1, 6, 1).translate(0, -0.45, 0), cloth, 0.1, 0.02, -0.25); // prettier-ignore
  object.add(scarf);

  const d = V(),
    side = V();
  return {
    object,
    head,
    ears,
    skull,
    pose(tip, look, time) {
      // S-Schwung: erst steil hinauf, dann nach vorn
      line[0].set(0, -0.5, 0.35);
      line[3].copy(tip);
      line[1].set(tip.x * 0.12, lerp(0, Math.max(tip.y, 1.6), 0.42), lerp(0, tip.z, 0.1) + 0.1);
      line[2].set(tip.x * 0.55, lerp(0, Math.max(tip.y, 1.6), 0.86), lerp(0, tip.z, 0.52));
      neck.pose(line);
      mane.pose(line);
      head.position.copy(tip);
      head.rotation.set(look.x, look.y, look.z, 'YXZ');
      scarf.position.lerpVectors(line[1], line[2], 0.55);
      scarf.quaternion.setFromUnitVectors(side.set(0, 1, 0), d.subVectors(line[2], line[1]).normalize());
      end.quaternion.copy(scarf.quaternion).invert();
      end.rotateX(0.14 + 0.1 * Math.sin(time * 1.6));
      end.rotateZ(0.09 * Math.sin(time * 1.2));
    },
  };
}

/**
 * Eine Giraffe steht oben auf der Terrasse, beugt sich über das Geländer und verfolgt den Ball.
 *   at: [x, y, z] Halsansatz, face: Drehung (0 = Blick nach -z), reach: [Höhe, Weite] des Kopfs über dem Ansatz
 */
export function createGiraffeWatch({ at, face = 0, reach = [2.1, 1.9], size = 1.25 }, { shared, place, sound }) {
  const g = createGiraffe(shared),
    { object } = g,
    tip = V(0, reach[0], -reach[1]),
    goal = V(),
    ball = V(),
    look = V();
  object.position.set(...at);
  object.rotation.y = face;
  object.scale.setScalar(size);
  object.updateMatrixWorld();
  const home = object.matrixWorld.clone().invert();
  let joy = 0,
    chew = 0;
  onCheer(place, () => {
    joy = 1.8;
    sound?.call('hum', { at: object.position, level: 0.25 });
  });
  return {
    object,
    update(dt, time) {
      joy -= dt;
      const f = place.focus;
      ball.set(0, 0, -9);
      if (f) ball.copy(f).applyMatrix4(home);
      // Der Kopf pendelt dem Ball hinterher, bei einem Punkt nickt er kräftig
      const nod = joy > 0 ? Math.sin(joy * 8) : 0;
      goal.set(
        THREE.MathUtils.clamp(ball.x * 0.13, -1.1, 1.1) + 0.1 * Math.sin(time * 0.5),
        reach[0] + 0.12 * Math.sin(time * 0.37) + 0.3 * nod,
        -reach[1] + 0.1 * Math.sin(time * 0.43),
      );
      tip.x = damp(tip.x, goal.x, 2.2, dt);
      tip.y = damp(tip.y, goal.y, 6, dt);
      tip.z = damp(tip.z, goal.z, 2.2, dt);
      const dx = ball.x - tip.x,
        dy = ball.y - tip.y,
        dz = ball.z - tip.z;
      look.x = damp(look.x, THREE.MathUtils.clamp(Math.atan2(dy, Math.hypot(dx, dz)) * 0.75, -0.95, 0.2) + 0.25 * nod, 4, dt); // prettier-ignore
      look.y = damp(look.y, THREE.MathUtils.clamp(Math.atan2(-dx, -dz), -1.1, 1.1), 4, dt);
      look.z = 0.07 * Math.sin(time * 0.8);
      g.pose(tip, look, time);
      // Wiederkäuen und Ohrenzucken
      chew += dt * (Math.sin(time * 0.3) > -0.2 ? 5 : 0);
      g.skull.position.x = 0.012 * Math.sin(chew);
      g.ears.forEach((e, i) => (e.rotation.x = 0.3 + 0.5 * Math.max(0, Math.sin(time * 1.1 + i * 2) - 0.85) * 6));
    },
  };
}
