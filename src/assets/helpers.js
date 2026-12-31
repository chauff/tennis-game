import * as THREE from 'three';
import { lerp } from '../core/noise.js';

export const between = ([a, b]) => lerp(a, b, Math.random());

/** Wecker für seltene Ereignisse: `tick(dt)` ist einmal wahr, wenn die Wartezeit um ist. `rest()` stellt ihn neu. */
export function sometimes(every, first = every) {
  let left = between(first);
  return {
    tick: (dt) => left > 0 && (left -= dt) <= 0,
    rest: () => {
      left = between(every);
    },
  };
}

/** Ruft `react()` bei jedem Punkt auf, zusätzlich zu allen, die schon auf `place.cheer` hören. */
export function onCheer(place, react) {
  const before = place.cheer;
  place.cheer = () => {
    before?.();
    react();
  };
}

/** Netz mit Schatten an die Stelle (x, y, z) von `parent` hängen. */
export function attach(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Lässt Leute und Dinge nachts ein wenig in ihren eigenen Farben leuchten, damit sie weit weg vom Platz zu sehen sind. */
export function litUp(object, color = '#ffb070', strength = 0.4) {
  const done = new Map();
  object.traverse((o) => {
    const old = o.isMesh && o.material;
    if (!old?.emissive || old.emissiveIntensity * old.emissive.getHex()) return;
    if (!done.has(old)) {
      // Fell hat eigene Shader, die eine Kopie verlieren würde
      const m = Object.hasOwn(old, 'onBeforeCompile') ? old : old.clone(),
        before = m.onBeforeCompile,
        key = m.customProgramCacheKey();
      m.emissive.set(color);
      m.emissiveIntensity = strength;
      m.onBeforeCompile = (shader, renderer) => {
        before.call(m, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= diffuseColor.rgb;',
        );
      };
      m.customProgramCacheKey = () => `${key}-lit`;
      done.set(old, m);
    }
    o.material = done.get(old);
  });
}

const f = new THREE.Vector3();
/** Höhe des oberen Bildrands in `dist` Metern Entfernung. */
export function skyline(camera, dist) {
  camera.getWorldDirection(f);
  return camera.position.y + Math.tan(Math.asin(f.y) + (camera.fov * Math.PI) / 360) * dist;
}

/** Punkt im Blickfeld: `dist` Meter vor der Kamera, `side` von -1 (linker Bildrand) bis 1 (rechter). Höhe ist 0. */
export function inView(camera, dist, side) {
  camera.getWorldDirection(f);
  f.y = 0;
  f.normalize();
  const half = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * dist * side;
  return new THREE.Vector3(camera.position.x + f.x * dist - f.z * half, 0, camera.position.z + f.z * dist + f.x * half);
}

/** Punkt im Bild der Kamera, zum Beispiel für ein Insekt dicht davor: `u` und `v` von -1 (links, unten) bis 1, `d` Meter entfernt. */
export function onScreen(camera, u, v, d, out) {
  const k = d / camera.projectionMatrix.elements[5];
  return out.set(u * k * camera.aspect, v * k, -d).applyMatrix4(camera.matrixWorld);
}
/** Am Bildrand, damit in der Mitte der Ball frei bleibt. */
export const atEdge = () => [(Math.random() < 0.5 ? -1 : 1) * (0.66 + Math.random() * 0.4), Math.random() * 1.3 - 0.85];

/** Lässt etwas auf dem Wasser schaukeln, zum Aufrufen nach dem Setzen der Stelle. `calm`: groß = träge und schwer, `wind` wie im Ort. */
export function afloat(o, time, { calm = 1, wind = 0.3, yaw = 0, seed = 0 } = {}) {
  const k = (0.4 + wind) / calm,
    t = time / Math.sqrt(calm) + seed;
  o.position.y += Math.sin(t * 1.15) * 0.06 * k;
  o.rotation.set(Math.sin(t * 0.93 + 1) * 0.055 * k, yaw, Math.sin(t * 0.77) * 0.075 * k, 'YXZ');
}
