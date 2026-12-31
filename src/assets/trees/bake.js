import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { canvasTexture } from '../../core/materials.js';
import { spruceShape } from '../alpine/spruce.js';
import { growTree } from './grow.js';
import { SPECIES } from './species.js';

/** Acht Ansichten rundherum, in 4 mal 2 Feldern. `INSET`: Rand je Feld, damit sich Nachbarn beim Verkleinern nicht mischen. */
export const VIEWS = 8,
  GRID = [4, 2],
  INSET = 0.035;

/** Teile eines Baums: [{ geometry, map oder color, leafy }], Höhe 1. */
export function treeParts(kind, seed = 7, detail = 1) {
  const s = SPECIES[kind],
    map = canvasTexture(256, 256, s.paint, seed);
  map.premultiplyAlpha = true;
  if (s.spruce) {
    const g = spruceShape(seed, 22, 10),
      ao = new Float32Array(g.attributes.color.count);
    ao.forEach((_, i) => (ao[i] = Math.min(1, g.attributes.color.getX(i))));
    g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
    return [
      { geometry: g, group: 0, map, leafy: true },
      { geometry: g, group: 1, color: s.bark },
    ];
  }
  const { wood, leaves, blossom } = growTree(s, seed, detail),
    parts = [{ geometry: wood, color: s.bark, scars: s.scars ?? 0 }];
  if (s.cards) parts.unshift({ geometry: leaves, map, leafy: true });
  if (blossom) {
    const m = canvasTexture(256, 256, s.blossom.paint, seed + 1);
    m.premultiplyAlpha = true;
    parts.push({ geometry: blossom, map: m, leafy: true });
  }
  return parts;
}

const VERTEX = /* glsl */ `
  attribute float ao; varying vec2 vT; varying vec3 vN; varying float vAo; varying vec3 vP;
  void main(){ vP = position; vT = uv; vN = normalMatrix * normal; vAo = ao; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
/** Farbe als Wurzel gespeichert, damit dunkles Laub in 8 Bit nicht streift. */
const COLOR = /* glsl */ `
  uniform sampler2D uMap; uniform vec3 uColor; uniform float uLeafy, uScars; varying vec2 vT; varying vec3 vP;
  float h(vec2 p){ return fract(sin(dot(floor(p), vec2(12.98, 78.2))) * 43758.5); }
  void main(){ vec3 c = uColor * (.75 + .4 * h(vec2(atan(vP.z, vP.x) * 2., vP.y * 60.))); c *= 1. - uScars * (.8 * step(.72, h(vec2(atan(vP.z, vP.x) * 1.2, vP.y * 95.))) + .55 * smoothstep(.16, .02, vP.y)); if (uLeafy > .5) { vec4 t = texture2D(uMap, vT); if (t.a < .45) discard; c = t.rgb / t.a; } gl_FragColor = vec4(sqrt(c), 1.); }`;
const NORMAL = /* glsl */ `
  uniform sampler2D uMap; uniform float uLeafy; varying vec2 vT; varying vec3 vN; varying float vAo;
  void main(){ if (uLeafy > .5 && texture2D(uMap, vT).a < .45) discard; vec3 n = normalize(vN); if (uLeafy < .5 && !gl_FrontFacing) n = -n; gl_FragColor = vec4(n * .5 + .5, vAo); }`;

/**
 * Fotografiert einen gewachsenen Baum rundherum: { color, normal } als Texturen mit acht Ansichten.
 * So steht fern jeder Baum als eine einzige Fläche da und wird trotzdem vom Licht des Orts beleuchtet.
 */
export function bakeTree(renderer, kind, seed) {
  const cell = quality.trees < 0.5 ? 192 : quality.trees < 1 ? 320 : 512,
    target = () =>
      new THREE.WebGLRenderTarget(cell * GRID[0], cell * GRID[1], {
        samples: 4,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
        anisotropy: 2,
      }),
    // Alle Ansichten in einem einzigen Bild: acht gedrehte Bäume nebeneinander
    camera = new THREE.OrthographicCamera(0, GRID[0], GRID[1], 0, 0.1, 10),
    parts = treeParts(kind, seed),
    none = new THREE.MeshBasicMaterial({ visible: false }),
    before = [renderer.getRenderTarget(), renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha()],
    materials = [none],
    shots = [COLOR, NORMAL].map((fragmentShader) => {
      const scene = new THREE.Scene(),
        meshes = parts.map(({ geometry, group, map, color, scars = 0, leafy }) => {
          const material = new THREE.ShaderMaterial({
            vertexShader: VERTEX,
            fragmentShader,
            side: THREE.DoubleSide,
            uniforms: {
              uMap: { value: map ?? null },
              uColor: { value: new THREE.Color(color ?? '#fff') },
              uLeafy: { value: leafy ? 1 : 0 },
              uScars: { value: scars },
            },
          });
          materials.push(material);
          return [geometry, group === undefined ? material : [0, 1].map((k) => (k === group ? material : none))];
        });
      for (let i = 0; i < VIEWS; i++) {
        const tree = new THREE.Group();
        for (const [g, m] of meshes) tree.add(new THREE.Mesh(g, m));
        tree.position.set((i % GRID[0]) + 0.5, Math.floor(i / GRID[0]) + INSET, -5);
        tree.rotation.y = -(i / VIEWS) * Math.PI * 2;
        tree.scale.setScalar(1 - 2 * INSET);
        scene.add(tree);
      }
      const to = target();
      renderer.setRenderTarget(to);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(scene, camera);
      return to;
    });
  renderer.setRenderTarget(before[0]);
  renderer.setClearColor(before[1], before[2]);
  for (const m of materials) m.dispose();
  for (const { geometry, map } of parts) (geometry.dispose(), map?.dispose());
  return { color: shots[0].texture, normal: shots[1].texture, dispose: () => shots.forEach((t) => t.dispose()) };
}
