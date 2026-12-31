import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';
import { damp, smoothstep } from '../../core/noise.js';
import { V, span } from '../animal.js';
import { createDrinks } from '../drinks.js';
import { createGlow } from '../glow.js';
import { attach, litUp, onCheer, sometimes } from '../helpers.js';
import { createLimbs, createPerson, peopleFabric, standing } from '../people.js';

const LOOK = {
  top: '#fbf8f0',
  vest: '#a3141f',
  front: { shirt: '#fbf8f0', bow: '#1b1b20' },
  pants: '#1e1e24',
  shoes: '#141316',
  gloves: '#ffffff',
  hair: '#2a1d14',
};

/** Wasserstrahl von a nach b, unten breiter. `flow(dt)` lässt ihn strömen. */
function createJet() {
  const map = canvasTexture(64, 256, (g, r) => {
    g.fillStyle = 'rgba(214,236,246,.42)';
    g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(255,255,255,${0.2 + 0.7 * r()})`;
      const x = r() * 64,
        y = r() * 256,
        h = 8 + r() * 50,
        w = 0.8 + r() * 2.4;
      for (const oy of [0, -256]) g.fillRect(x, y + oy, w, h);
    }
  });
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1.4);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.36, 1, 18, 5, true).translate(0, 0.5, 0),
    new THREE.MeshStandardMaterial({ map, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, roughness: 0.3, emissive: '#bfe6ff', emissiveMap: map, emissiveIntensity: 0.4 }), // prettier-ignore
  );
  mesh.frustumCulled = false;
  return { mesh, flow: (dt) => (map.offset.y = (map.offset.y - dt * 3.4) % 1) };
}

/**
 * Ein Ober schwebt auf zwei Wasserstrahlen über dem See und balanciert dabei ein volles Tablett. Bei jedem Punkt dreht er eine Schraube.
 *   at: [x, z] Mitte, range: so weit fährt er nach links und rechts, height: [tief, hoch] über dem Wasser
 */
export function createJetWaiter(
  { at: [x, z], range = 7, height = [2.6, 5.2], size = 1.15 },
  { place, sound, atmosphere },
) {
  const object = new THREE.Group(),
    limbs = createLimbs([LOOK]),
    p = createPerson(LOOK, 0, limbs, peopleFabric(), size),
    board = new THREE.Group(),
    tray = new THREE.Group(),
    jets = [createJet(), createJet()],
    spray = sometimes([0.12, 0.3], [0, 0.1]),
    hiss = sometimes([7, 14], [2, 5]),
    hip = standing(p.body),
    hand = V(),
    pole = V(),
    foot = V(),
    a = V(),
    b = V(),
    dark = new THREE.MeshStandardMaterial({ color: '#20242c', roughness: 0.35, metalness: 0.5 }),
    silver = new THREE.MeshStandardMaterial({ color: '#dfe4e8', roughness: 0.2, metalness: 0.85 });
  p.object.children[1].visible = false;
  attach(board, new THREE.BoxGeometry(0.62, 0.05, 0.34), dark, 0, -0.03, 0);
  for (const s of [-1, 1]) {
    attach(board, new THREE.CylinderGeometry(0.075, 0.095, 0.24, 18), silver, s * 0.36, -0.12, 0);
    attach(board, new THREE.TorusGeometry(0.095, 0.02, 8, 20).rotateX(Math.PI / 2), dark, s * 0.36, -0.24, 0);
  }
  attach(tray, new THREE.CylinderGeometry(0.27, 0.25, 0.02, 36), silver);
  createDrinks(5).forEach(({ object: glass }, i) => {
    glass.position.set(i ? Math.cos(i * 1.571) * 0.16 : 0, 0.01, i ? Math.sin(i * 1.571) * 0.16 : 0);
    glass.scale.setScalar(1.25);
    tray.add(glass);
  });
  tray.scale.setScalar(size);
  board.scale.setScalar(size);
  object.add(p.object, limbs.object, board, tray, ...jets.map((j) => j.mesh));
  if (atmosphere.stars > 0) {
    litUp(p.object, '#ffd9b0', 0.5);
    litUp(limbs.object, '#ffd9b0', 0.5);
    board.add(createGlow([[-0.36, -0.3, 0], [0.36, -0.3, 0]], { color: '#8fd8ff', size: 2.4, strength: 0.8 })); // prettier-ignore
  }
  let joy = 0,
    roll = 0,
    lean = 0,
    was = 0;
  onCheer(place, () => {
    if (joy <= 0) joy = 1.7;
  });
  return {
    object,
    update(dt, time) {
      joy = Math.max(0, joy - dt);
      // Schraube: zwei Umdrehungen, dabei steigt er höher
      const turn = joy ? smoothstep(0, 1, 1 - joy / 1.7) * Math.PI * 4 : 0,
        side = Math.sin(time * 0.31) * range + Math.sin(time * 0.83) * 0.9,
        rise = 0.5 + 0.5 * Math.sin(time * 0.52 + 1) + (joy ? 0.35 * Math.sin((joy / 1.7) * Math.PI) : 0),
        o = p.object;
      lean = damp(lean, THREE.MathUtils.clamp(-((side - was) / Math.max(dt, 1e-3)) * 0.1, -0.32, 0.32), 3, dt);
      was = side;
      roll = 0.05 * Math.sin(time * 2.3);
      o.position.set(
        x + side,
        place.waterY + height[0] + (height[1] - height[0]) * rise + 0.08 * Math.sin(time * 3.1),
        z,
      );
      // Er schaut zum Platz
      o.rotation.set(0.06, Math.PI + turn + 0.25 * Math.sin(time * 0.4), -lean - roll, 'YXZ');
      p.trunk.position.set(0, hip - 0.09 - 0.03 * Math.sin(time * 3.1), 0.02);
      p.trunk.rotation.set(-0.06, 0, (lean + roll) * -0.7);
      p.head.rotation.set(-0.08, 0.3 * Math.sin(time * 0.7), 0);
      p.ready();
      for (const s of [0, 1]) p.leg(s, foot.set((s ? 1 : -1) * 0.17, 0.088, 0), pole.set((s ? 1 : -1) * 0.3, 0, -1));
      // Tablett hoch auf der rechten Hand, der linke Arm hält das Gleichgewicht
      hand.set(0.34, p.trunk.position.y + 0.78, -0.12);
      p.arm(1, hand, pole.set(0.9, -0.6, 0.1));
      tray.position.set(hand.x, hand.y + 0.05, hand.z - 0.03).applyMatrix4(o.matrix);
      tray.rotation.set(0.03 * Math.sin(time * 2.7), o.rotation.y, 0.04 * Math.sin(time * 2.1));
      hand.set(-0.62, p.trunk.position.y + 0.32 + 0.1 * Math.sin(time * 1.9), -0.06);
      p.arm(0, hand, pole.set(-0.4, -0.8, 0.3));
      board.position.copy(o.position);
      board.rotation.copy(o.rotation);
      board.updateMatrix();
      jets.forEach((j, i) => {
        a.set((i ? 1 : -1) * 0.36, -0.22, 0).applyMatrix4(board.matrix);
        b.set(a.x + lean * -1.6 + (i ? 0.25 : -0.25), place.waterY - 0.15, a.z + 0.12);
        span(j.mesh, b, a);
        j.flow(dt);
      });
      if (spray.tick(dt)) {
        place.onWater?.(o.position.x + (Math.random() - 0.5) * 1.1, z + Math.random() * 0.4, 0.5 + Math.random() * 0.4);
        spray.rest();
      }
      if (hiss.tick(dt)) {
        sound?.call('splash', { at: o.position, level: 0.16 });
        hiss.rest();
      }
      limbs.flush();
    },
  };
}
