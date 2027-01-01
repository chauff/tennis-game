import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';
import { displayColor } from '../core/display-color.js';
import { clamp } from '../core/noise.js';
import { BALL_SIZE, MARKER, RIM, YELLOW, perPixel } from './ball-marker.js';

/** Radius des Balls in Metern, überall gleich. Ein Ort darf nur Farben ändern. */
export { BALL_SIZE };
/** Aussehen des Balls, wenn der Ort nichts anderes sagt: `color` Filz, `shine` wie stark er von selbst leuchtet. */
const LOOK = { color: YELLOW, seam: '#f3f3ea', shine: 0.5 };
const W = 256,
  H = 128,
  UP = new THREE.Vector3(0, 1, 0);

let seamMap;
/** Abstand jedes Bildpunkts der Kugeloberfläche zur geschwungenen Naht (Radius 1). */
function seamDistance() {
  if (seamMap) return seamMap;
  const line = [],
    a = 0.72,
    b = 1 - a,
    c = 2 * Math.sqrt(a * b);
  for (let i = 0; i < 160; i++) {
    const t = (i / 160) * Math.PI * 2;
    line.push([a * Math.cos(t) + b * Math.cos(3 * t), c * Math.sin(2 * t), a * Math.sin(t) - b * Math.sin(3 * t)]);
  }
  seamMap = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = ((y + 0.5) / H) * Math.PI,
        u = ((x + 0.5) / W) * Math.PI * 2,
        p = [-Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v)];
      let best = 9;
      for (const q of line) best = Math.min(best, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2);
      seamMap[y * W + x] = Math.sqrt(best);
    }
  return seamMap;
}

const maps = new Map();
/** Filz in `color` mit heller Naht. Jede Farbe wird nur einmal gemalt. `fuzz`: wie unruhig der Filz ist. */
export function ballTexture(color, { seam = LOOK.seam, fuzz = 0.16 } = {}) {
  const key = `${color}${seam}${fuzz}`;
  if (maps.has(key)) return maps.get(key);
  const felt = new THREE.Color(color).convertLinearToSRGB(),
    line = new THREE.Color(seam).convertLinearToSRGB(),
    dist = seamDistance();
  const map = canvasTexture(W, H, (g) => {
    const img = g.createImageData(W, H);
    for (let i = 0; i < W * H; i++) {
      const d = dist[i],
        s = clamp((0.088 - d) / 0.028),
        // Neben der Naht liegt der Filz etwas tiefer und ist dunkler
        edge = 1 - 0.22 * clamp(1 - Math.abs(d - 0.108) / 0.045),
        k = (1 - fuzz / 2 + fuzz * Math.random()) * edge;
      for (const [j, n] of ['r', 'g', 'b'].entries())
        img.data[i * 4 + j] = 255 * clamp(felt[n] * k * (1 - s) + line[n] * s);
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;
  maps.set(key, map);
  return map;
}

/** Echter Tennisball: Filz mit Naht und einem hellen Flaum am Rand. Er leuchtet nur so weit, dass man ihn auch im Schatten sieht. */
export function createTennisBall(look, radius = BALL_SIZE) {
  const o = { ...LOOK, ...look },
    map = ballTexture(o.color, { seam: o.seam }),
    material = new THREE.MeshStandardMaterial({
      map,
      roughness: 0.95,
      emissive: '#ffffff',
      emissiveMap: map,
      emissiveIntensity: o.shine,
      // Auch im Nebel bleibt der Ball klar
      fog: false,
    });
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * .35 * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.);`,
    );
  };
  material.customProgramCacheKey = () => 'tennis-ball';
  const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), material);
  ball.castShadow = true;
  return ball;
}

const axis = new THREE.Vector3();
/** Dreht einen fliegenden Ball nach vorn (Topspin), langsamer als in echt, damit die Naht nicht flimmert. */
export function spinBall(mesh, vel, dt, slice = false) {
  axis.crossVectors(UP, vel);
  const l = axis.length();
  if (l > 0.01) mesh.rotateOnWorldAxis(axis.divideScalar(l), Math.min(15, l * 1.1) * dt * (slice ? -0.78 : 1));
}

const POINTS = 18;
/**
 * Bewegungsunschärfe hinter dem Ball: ein weicher Schweif, der `seconds` lang ist, schmaler wird und ausläuft.
 * Er hat denselben dunklen Rand wie der Ball und wird im Bild nie dünner als `MARKER.trail`, damit man ihn auf dem Handy sieht.
 * Ist der Ball groß genug zu sehen, wird der Schweif blasser und kürzer.
 * `follow(pos, dt)` jeden Schritt aufrufen, mit `null` läuft er aus. `clear()` vergisst ihn sofort.
 */
export function createStreak({ color, opacity = 0.9, rim = RIM, radius = BALL_SIZE, seconds = 0.2, edge = 0 }) {
  const geo = new THREE.BufferGeometry(),
    n = POINTS * 2,
    at = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage),
    dir = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage),
    uv = new THREE.BufferAttribute(new Float32Array(n * 2), 2),
    index = [];
  for (let i = 0; i < POINTS; i++) {
    uv.setXY(i * 2, i / (POINTS - 1), -1);
    uv.setXY(i * 2 + 1, i / (POINTS - 1), 1);
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  geo.setAttribute('position', at);
  geo.setAttribute('along', dir);
  geo.setAttribute('uv', uv);
  geo.setIndex(index);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uRimColor: { value: new THREE.Color(rim) },
      uOpacity: { value: opacity },
      uRadius: { value: radius },
      uPixel: { value: 0.002 },
      uWide: { value: MARKER.trail },
      uRim: { value: MARKER.rim * 0.6 * (1 + 0.45 * edge) },
      uEdge: { value: edge },
    },
    vertexShader: `
      attribute vec3 along; uniform float uRadius, uPixel, uWide, uRim; varying vec2 vAt; varying float vCore, vNear;
      void main() {
        vAt = uv;
        vec4 p = modelViewMatrix * vec4(position, 1.);
        vec3 side = cross(normalize((modelViewMatrix * vec4(along, 0.)).xyz + vec3(1e-5)), normalize(-p.xyz));
        float px = -p.z * uPixel, core = max(uRadius, uWide * .5 * px) * mix(1., .35, uv.x), wide = core + uRim * px;
        vCore = core / wide; vNear = smoothstep(1.6, 4.5, uRadius / px);
        p.xyz += normalize(side + vec3(1e-5)) * uv.y * wide;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform vec3 uColor, uRimColor; uniform float uOpacity, uEdge; varying vec2 vAt; varying float vCore, vNear;
      void main() {
        float y = abs(vAt.y), core = 1. - smoothstep(vCore * .8, vCore, y), rim = 1. - smoothstep(vCore, 1., y);
        gl_FragColor = vec4(mix(uRimColor, uColor, core), pow(1. - vAt.x, mix(1.3, 4., vNear)) * mix(rim * mix(.5, .85, uEdge), 1., core) * uOpacity * mix(1., .6, vNear));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    material.uniforms.uPixel.value = perPixel(renderer, camera);
    const key = `${color}${renderer.toneMappingExposure}`;
    if (key !== shown) displayColor(color, renderer.toneMappingExposure, material.uniforms.uColor.value);
    shown = key;
    material.uniformsNeedUpdate = true;
  };
  mesh.visible = false;
  let past = [],
    shown;
  const p = new THREE.Vector3(),
    q = new THREE.Vector3();
  /** Ort des Balls vor `age` Sekunden, zwischen den gemerkten Punkten gemittelt. */
  const sample = (age, out) => {
    for (let i = 1; i < past.length; i++)
      if (past[i].age >= age) {
        const a = past[i - 1],
          b = past[i];
        return out.lerpVectors(a.pos, b.pos, clamp((age - a.age) / Math.max(1e-5, b.age - a.age)));
      }
    return out.copy(past.at(-1).pos);
  };
  return {
    object: mesh,
    material,
    /** Andere Farbe, zum Beispiel für Schneebälle. */
    tint(to) {
      color = to;
    },
    clear() {
      past = [];
      mesh.visible = false;
    },
    follow(pos, dt) {
      for (const e of past) e.age += dt;
      if (pos) past.unshift({ pos: pos.clone(), age: 0 });
      while (past.length > 2 && past.at(-2).age > seconds) past.pop();
      mesh.visible = past.length > 1 && past[0].age < seconds;
      if (!mesh.visible) return;
      const from = past[0].age;
      for (let i = 0; i < POINTS; i++) {
        const age = from + ((seconds - from) * i) / (POINTS - 1);
        sample(age, p);
        sample(Math.max(from, age - 0.008), q);
        axis.copy(q);
        sample(age + 0.008, q);
        axis.sub(q);
        for (const k of [0, 1]) {
          at.setXYZ(i * 2 + k, p.x, p.y, p.z);
          if (axis.lengthSq() > 1e-8) dir.setXYZ(i * 2 + k, axis.x, axis.y, axis.z);
        }
      }
      at.needsUpdate = dir.needsUpdate = true;
    },
  };
}
