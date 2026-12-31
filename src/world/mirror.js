import * as THREE from 'three';
import { quality } from '../core/quality.js';

/**
 * Spiegelnder Boden für glatte Flächen in der Ebene y = 0 des Netzes, z. B. Parkett oder Eis. Anwendung:
 *   const mirror = createMirror(); surfaceMaterial(shared, { uniforms: mirror.uniforms, pars: MIRROR_GLSL, surface: '... totalEmissiveRadiance += mirrored(vWPos, .02) * .3;' }); mirror.attach(mesh);
 * `mirrored(p, blur)` liefert das Spiegelbild, je größer blur, desto matter die Fläche. Auf der niedrigsten Stufe bleibt es schwarz und kostet nichts.
 */
export const MIRROR_GLSL = /* glsl */ `uniform sampler2D uMirror; uniform mat4 uMirrorM; uniform float uMirrorOn;
vec3 mirrored(vec3 p, float blur){ if (uMirrorOn < .5) return vec3(0.); vec4 c = uMirrorM * vec4(p, 1.); vec2 uv = c.xy / c.w; vec3 s = vec3(0.); float n = 0., lod = log2(max(1., blur * float(textureSize(uMirror, 0).y) * .35));
  for (int i = 0; i < 9; i++) { float k = (float(i) - 4.) / 4., w = 1. - .7 * abs(k); s += min(textureLod(uMirror, uv + vec2(blur * .3 * sin(float(i) * 2.4), blur * k), lod).rgb, vec3(3.)) * w; n += w; } return s / n; }`;

let frame = 0;
/**
 * Spiegelbilder entstehen vor dem eigentlichen Bild. Mittendrin müsste die Grafikkarte ihr halb fertiges Bild weglegen und wieder holen,
 * auf einem Mac mit M1 kostet das bei hoher Auflösung 5 von 16 Millisekunden. `draw(renderer, scene, camera)` malt das Spiegelbild von `mesh`.
 */
export function reflecting(mesh, draw) {
  const own = mesh.userData;
  own.reflect = (...a) => {
    own.reflected = frame;
    draw(...a);
  };
  mesh.onBeforeRender = (...a) => own.reflected !== frame && draw(...a);
}
/** Je Bild einmal vor dem Zeichnen aufrufen. `force`: auch Spiegel, die in diesem Bild noch nicht wieder an der Reihe wären. */
export function drawReflections(renderer, scene, camera, force = false) {
  const all = (scene.userData.mirrors ??= []);
  if (!scene.userData.searched) {
    scene.userData.searched = true;
    scene.traverse((o) => o.userData.reflect && all.push(o));
  }
  frame++;
  if (!all.length) return;
  camera.updateMatrixWorld();
  for (const o of all) {
    let shown = true;
    for (let p = o; p; p = p.parent) shown &&= p.visible;
    if (!shown) continue;
    o.updateWorldMatrix(true, false);
    o.userData.reflect(renderer, scene, camera, force);
  }
}

export function createMirror() {
  const on = quality.mirrorEvery < 4,
    size = Math.round(quality.mirror * 0.75),
    uniforms = { uMirror: { value: null }, uMirrorM: { value: new THREE.Matrix4() }, uMirrorOn: { value: on ? 1 : 0 } };
  const cam = new THREE.PerspectiveCamera(),
    flip = new THREE.Matrix4(),
    bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1),
    plane = new THREE.Plane(),
    clip = new THREE.Vector4(),
    q = new THREE.Vector4(),
    pos = new THREE.Vector3(),
    last = new THREE.Matrix4();
  let n = 0,
    busy = false;
  return {
    uniforms,
    /** `more`: weitere Flächen in derselben Ebene, die dasselbe Spiegelbild benutzen. */
    attach(mesh, more = []) {
      if (!on) return mesh;
      const target = new THREE.WebGLRenderTarget(size, size, {
        type: THREE.HalfFloatType,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      });
      uniforms.uMirror.value = target.texture;
      mesh.userData.mirror = true;
      mesh.geometry.addEventListener('dispose', () => target.dispose());
      reflecting(mesh, (renderer, scene, camera, force) => {
        // Die Spielkamera steht fest: nur in jedem n-ten Bild neu zeichnen, außer sie hat sich bewegt
        // Andere Spiegel im selben Bild schauen von unten herauf, für die gibt es hier nichts zu spiegeln
        if (camera.matrixWorld.elements[13] < mesh.matrixWorld.elements[13]) return;
        const moved = !last.equals(camera.matrixWorld);
        if (
          busy ||
          (!force && n++ % (quality.mirrorEvery + (quality.relief ?? 0) * 2) && !(moved && quality.mirrorEvery < 3))
        )
          return;
        last.copy(camera.matrixWorld);
        const y = pos.setFromMatrixPosition(mesh.matrixWorld).y,
          e = camera.matrixWorld.elements;
        // Kamera an der Ebene spiegeln: Ort und Blickachsen, danach eine Achse umdrehen, damit die Drehrichtung der Dreiecke stimmt
        flip.set(e[0], -e[4], e[8], e[12], -e[1], e[5], -e[9], 2 * y - e[13], e[2], -e[6], e[10], e[14], 0, 0, 0, 1);
        cam.matrixWorld.copy(flip);
        cam.matrixWorldInverse.copy(flip).invert();
        cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
        cam.far = camera.far;
        cam.near = camera.near;
        cam.layers.mask = camera.layers.mask;
        const P = cam.projectionMatrix.copy(camera.projectionMatrix);
        uniforms.uMirrorM.value.copy(bias).multiply(P).multiply(cam.matrixWorldInverse);
        // Alles unter der Ebene abschneiden (schräge Nahebene nach Lengyel)
        plane.setComponents(0, 1, 0, -y - 0.002).applyMatrix4(cam.matrixWorldInverse);
        clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
        const p = P.elements;
        q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
        clip.multiplyScalar(2 / clip.dot(q));
        p[2] = clip.x;
        p[6] = clip.y;
        p[10] = clip.z + 1;
        p[14] = clip.w;
        cam.projectionMatrixInverse.copy(P).invert();
        const old = renderer.getRenderTarget(),
          shadows = renderer.shadowMap.autoUpdate;
        busy = true;
        for (const m of [mesh, ...more]) m.visible = false;
        renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(target);
        renderer.state.buffers.depth.setMask(true);
        if (!renderer.autoClear) renderer.clear();
        renderer.render(scene, cam);
        renderer.setRenderTarget(old);
        renderer.shadowMap.autoUpdate = shadows;
        for (const m of [mesh, ...more]) m.visible = true;
        busy = false;
      });
      return mesh;
    },
  };
}
