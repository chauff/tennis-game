import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { damp, fbm, rng, smoothstep } from '../../core/noise.js';
import { V } from '../animal.js';
import { createGlow } from '../glow.js';
import { attach, litUp, onCheer } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric } from '../people.js';
import { createSash, createWreath } from '../roman.js';
import { Batch } from '../street/batch.js';

const ZEUS = { top: '#f4efe2', gown: '#f4efe2', shoes: '#c9963c', hair: '#f4f2ec', beard: true, skin: '#dba883', sleeve: 'short', bulk: 1.15 }; // prettier-ignore

/** Zeus ist größer als seine Wolke vermuten lässt. */
const TALL = 1.35;

/** Bauschige Wolke aus vielen Ballen, oben hell, unten blaugrau. */
export function createCloud() {
  const r = rng(21),
    balls = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4,
      d = Math.sqrt(i / 26),
      s = 0.62 * (1 - 0.5 * d) + 0.12 * r(),
      g = new THREE.SphereGeometry(s, 22, 16).translate(Math.cos(a) * d * 1.75, -0.28 + 0.1 * r() + (1 - d) * 0.02, Math.sin(a) * d * 0.95); // prettier-ignore
    balls.push(g);
  }
  // Rückenlehne
  for (const [x, y, z, s] of [[-0.55, 0.25, 0.75, 0.5], [0.1, 0.42, 0.85, 0.55], [0.7, 0.2, 0.75, 0.48], [-1.1, 0.02, 0.4, 0.42], [1.2, 0.0, 0.35, 0.4]]) balls.push(new THREE.SphereGeometry(s, 22, 16).translate(x, y, z)); // prettier-ignore
  const g = mergeGeometries(balls),
    p = g.attributes.position,
    n = g.attributes.normal,
    c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = 0.1 * fbm(p.getX(i) * 2.2 + 9, p.getY(i) * 2.2 + p.getZ(i) * 1.7, 4);
    p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k);
    const t = smoothstep(-0.85, 0.35, p.getY(i));
    [0.42 + 0.56 * t, 0.48 + 0.49 * t, 0.62 + 0.36 * t].forEach((q, j) => (c[i * 3 + j] = q));
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#8fa4d8', emissiveIntensity: 0.2 })); // prettier-ignore
}

/** Gezackter Blitz als dünnes Band von a nach b. */
function boltGeometry(a, b, seed) {
  const r = rng(seed),
    points = Array.from({ length: 12 }, (_, i) => {
      const t = i / 11,
        w = Math.sin(t * Math.PI) * 0.55 + 0.05;
      return V()
        .lerpVectors(a, b, t)
        .add(V((r() - 0.5) * 2 * w, (r() - 0.5) * w, (r() - 0.5) * w * 0.6));
    }),
    path = new THREE.CurvePath();
  for (let i = 0; i < 11; i++) path.add(new THREE.LineCurve3(points[i], points[i + 1]));
  return new THREE.TubeGeometry(path, 66, 0.028, 5);
}

/**
 * Göttervater Zeus schaut von einer kleinen Wolke aus zu und isst Popcorn. Bei jedem Punkt schleudert er einen Blitz.
 *   at: [x, y, z], strike: [x, y, z] dort schlägt der Blitz ein, size: Größe
 */
export function createZeusCloud({ at: [x, y, z], strike, size = 1.5 }, { place, sound }) {
  const object = new THREE.Group(),
    craft = new THREE.Group(),
    limbs = createLimbs([ZEUS]),
    p = createPerson(ZEUS, 0, limbs, peopleFabric(), TALL),
    gold = new THREE.MeshStandardMaterial({ color: '#ffd46a', emissive: '#ffb52a', emissiveIntensity: 1.6, roughness: 0.3, metalness: 0.4 }), // prettier-ignore
    bolt = new THREE.Group(),
    shape = new THREE.Shape(),
    hand = V(),
    pole = V(),
    foot = V(),
    rest = V();
  // Handlicher Blitz: Zickzack aus Gold
  [[-0.02, 0.34], [0.1, 0.34], [0.03, 0.09], [0.12, 0.09], [-0.05, -0.36], [0.0, -0.04], [-0.09, -0.04]].forEach((q, i) => shape[i ? 'lineTo' : 'moveTo'](...q)); // prettier-ignore
  attach(bolt, new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 }).translate(0, 0, -0.017), gold); // prettier-ignore
  bolt.add(createGlow([[0, 0, 0]], { color: '#ffcf5a', size: 2.6, strength: 0.7 }));
  // Popcorn im gestreiften Eimer
  const b = new Batch(),
    r = rng(4);
  for (let i = 0; i < 12; i++) b.add('m', new THREE.CylinderGeometry(0.115, 0.085, 0.2, 3, 1, true, (i / 12) * 6.283, 0.524), 0, 0, 0, i % 2 ? '#d5202c' : '#ffffff'); // prettier-ignore
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4,
      d = Math.sqrt(i / 34) * 0.1;
    b.add('m', new THREE.IcosahedronGeometry(0.021 + 0.01 * r(), 1), Math.cos(a) * d, 0.1 + 0.05 * (1 - d * 9) + 0.02 * r(), Math.sin(a) * d, i % 3 ? '#fff3cf' : '#ffe08a'); // prettier-ignore
  }
  const bucket = b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }) }); // prettier-ignore
  p.head.add(createWreath());
  p.trunk.add(createSash('#c9963c'));
  p.object.children[1].visible = false;
  craft.add(createCloud(), p.object, limbs.object, bolt, bucket);
  bucket.scale.setScalar(TALL);
  bolt.scale.setScalar(TALL);
  craft.scale.setScalar(size);
  object.add(craft, createGlow([[x, y - 0.4, z + 0.6]], { color: '#8fb0ff', size: 9, strength: 0.16 }));
  litUp(p.object, '#ffe2b0', 0.5);
  litUp(limbs.object, '#ffe2b0', 0.5);
  // Der große Blitz liegt schon bereit und ist nur kurz zu sehen
  const from = V(x + 0.6, y + 1.0, z + 0.4),
    to = V(...strike),
    flash = new THREE.Group(),
    light = new THREE.MeshBasicMaterial({ color: new THREE.Color('#dfe9ff').multiplyScalar(3), toneMapped: false });
  flash.add(new THREE.Mesh(boltGeometry(from, to, 5), light), new THREE.Mesh(boltGeometry(V().lerpVectors(from, to, 0.4), V(to.x + 1.6, to.y + 0.6, to.z + 0.6), 9), light)); // prettier-ignore
  flash.add(createGlow([to, V().lerpVectors(from, to, 0.5)], { color: '#bcd0ff', size: 6, strength: 1 }));
  object.add(flash);
  let act = 0,
    throwing = 0;
  onCheer(place, () => {
    if (act <= 0) act = 1.9;
  });
  return {
    object,
    update(dt, time) {
      const was = act;
      act = Math.max(0, act - dt);
      if (was > 1.2 && act <= 1.2) sound?.call('thunder', { at: craft.position, level: 0.4 });
      flash.visible = act > 0.85 && act <= 1.2 && Math.sin(act * 61) > -0.3;
      throwing = damp(throwing, act > 1.2 ? 1 : 0, act > 1.2 ? 9 : 5, dt);
      craft.position.set(x + 0.5 * Math.sin(time * 0.23), y + 0.16 * Math.sin(time * 0.7), z);
      // Blick zum Platz (+z)
      craft.rotation.set(
        0.02 * Math.sin(time * 0.9),
        Math.PI + 0.14 * Math.sin(time * 0.31),
        0.03 * Math.sin(time * 0.6),
      );
      const swing = act > 0 && act <= 1.2 ? smoothstep(1.2, 1.0, act) * smoothstep(0.1, 0.7, act) : 0;
      p.object.position.set(0, 0.06, 0.1);
      p.trunk.position.set(0, 0.42, 0);
      p.trunk.rotation.set(0.12 + 0.12 * throwing - 0.4 * swing, -0.3 * throwing + 0.3 * swing, 0);
      const f = place.focus,
        side = f ? THREE.MathUtils.clamp((f.x - x) * -0.05, -0.6, 0.6) : 0;
      p.head.rotation.set(-0.3 + 0.03 * Math.sin(time * 6), damp(p.head.rotation.y, side, 4, dt), 0);
      p.ready();
      for (const s of [0, 1]) p.leg(s, foot.set((s ? 1 : -1) * 0.15, 0.06 + 0.04 * Math.sin(time * 1.3 + s * 2), -0.55), pole.set((s ? 1 : -1) * 0.2, 1, -0.4), { toe: -0.4 }); // prettier-ignore
      // Rechte Hand: Blitz im Schoß, beim Punkt hoch und nach vorn. Linke hält den Eimer
      hand.set(0.34, 0.66, -0.34);
      hand.lerp(rest.set(0.42, 1.3, 0.16), throwing).lerp(rest.set(0.2, 0.75, -0.62), swing);
      const eat = smoothstep(0.35, 0.85, Math.sin(time * 1.15)) * (1 - throwing) * (1 - swing);
      p.arm(1, hand, pole.set(0.9, -0.4, 0.4));
      bolt.position
        .copy(hand)
        .add(rest.set(0.02, 0.06, -0.05))
        .applyMatrix4(p.object.matrix);
      bolt.rotation.set(0, 0.4, 0.35 * throwing - 0.9 * swing + 0.05 * Math.sin(time * 2));
      gold.emissiveIntensity = 1.6 + 3 * throwing + 0.3 * Math.sin(time * 9);
      bucket.position.set(-0.24, 0.62, -0.34).applyMatrix4(p.object.matrix);
      hand.set(-0.2, 0.78, -0.34).lerp(rest.set(-0.03, 1.02, -0.25), eat);
      p.arm(0, hand, pole.set(-0.9, -0.4, 0.3));
      limbs.flush();
    },
  };
}
