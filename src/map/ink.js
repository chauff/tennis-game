import * as THREE from 'three';

/** Gezeichneter Look für Figuren: Licht in drei Stufen und eine Tuschelinie außen herum. */
const ramp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([70, 70, 150, 150, 235, 255, 255, 255]), 8, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  t.userData.shared = true;
  return t;
})();

export const toon = (o) => new THREE.MeshToonMaterial({ gradientMap: ramp, ...o });

export function inkLine(width = 0.014, color = '#1d0b18') {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uInk = { value: width };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uInk;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * uInk;');
  };
  m.customProgramCacheKey = () => `ink${width}`;
  return m;
}

/** Stellt eine Spielfigur auf den gezeichneten Look um. */
export function inkFigure(root, line = inkLine()) {
  const seen = new Map(),
    meshes = [];
  root.traverse((o) => o.isMesh && meshes.push(o));
  const drawn = (m) => {
    if (!seen.has(m))
      seen.set(
        m,
        toon({ color: m.color, map: m.map, side: m.side, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, alphaTest: m.alphaTest, vertexColors: m.vertexColors }), // prettier-ignore
      );
    return seen.get(m);
  };
  for (const o of meshes) {
    const m = o.material;
    o.material = Array.isArray(m) ? m.map(drawn) : drawn(m);
    if (m.transparent || m.alphaTest) continue;
    const hull = o.isSkinnedMesh
      ? o.clone(false)
      : o.isInstancedMesh
        ? new THREE.InstancedMesh(o.geometry, line, o.count)
        : new THREE.Mesh(o.geometry);
    // Arme und Beine mehrerer Leute stecken in einem Netz: Die Linie folgt denselben Lagen
    if (o.isInstancedMesh) {
      hull.instanceMatrix = o.instanceMatrix;
      hull.frustumCulled = false;
    }
    hull.material = line;
    hull.castShadow = false;
    hull.raycast = () => {};
    o.add(hull);
  }
  return root;
}
