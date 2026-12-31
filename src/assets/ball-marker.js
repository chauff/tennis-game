import * as THREE from 'three';
import { displayColor } from '../core/display-color.js';

/**
 * Damit man kleine schnelle Dinge auch auf dem Handy sieht. Alle Maße in Bildschirmpunkten, nicht in Metern:
 * core   so groß ist der farbige Kern mindestens (Durchmesser). Ist der Ball im Bild größer, bleibt er, wie er ist
 * rim    so breit läuft der dunkle Rand darum aus. Er trennt den Ball von hellem Boden, der Kern von dunklem
 * trail  so breit ist der Schweif mindestens
 */
export const MARKER = { core: 2.1, rim: 0.85, trail: 1.5 };
/** Echter Tennisball, 6,7 cm dick (Radius in Metern). Größer wird er nirgends, auch nicht auf dem Handy. */
export const BALL_SIZE = 0.0335;
/** Die beiden Ballfarben im Spiel. Welche es wird, entscheidet der Ort in `ball` nach dem Boden. */
export const YELLOW = '#fff01f',
  GOLD = '#e6a800';
/** Dunkler Rand, wenn der Ort nichts anderes sagt. */
export const RIM = '#0c0f16';

const size = new THREE.Vector2();
/** Meter je Bildschirmpunkt in einem Meter Abstand. */
export function perPixel(renderer, camera) {
  const h = renderer.domElement.clientHeight || renderer.getSize(size).y;
  return 2 / camera.projectionMatrix.elements[5] / h;
}

const VERT = /* glsl */ `
  uniform float uPixel, uRadius, uCore, uRim; varying vec2 vAt; varying float vBall, vCore, vEdge;
  void main() {
    vec4 p = modelViewMatrix * vec4(0., 0., 0., 1.);
    float px = -p.z * uPixel;
    // Radien in Bildschirmpunkten: echter Ball, Kern, Rand
    vBall = uRadius / px; vCore = max(vBall, uCore * .5); vEdge = vCore + uRim;
    vAt = position.xy * (vEdge + .5);
    p.xy += vAt * px;
    gl_Position = projectionMatrix * p;
    // Nur für die Tiefe etwas näher heran, sonst schneidet der Boden den Rand ab
    vec4 q = projectionMatrix * vec4(p.xy, p.z + min(.7, -p.z * .1), 1.);
    gl_Position.z = q.z / q.w * gl_Position.w;
  }`;
const FRAG = /* glsl */ `
  uniform vec3 uColor, uRimColor; uniform float uAlpha, uEdge; varying vec2 vAt; varying float vBall, vCore, vEdge;
  void main() {
    float d = length(vAt), core = 1. - smoothstep(vCore - .5, vCore + .5, d);
    // Aus der Nähe sieht man den Filz, der Kern blendet aus
    float felt = smoothstep(3., 5.5, vBall);
    float rim = pow(1. - smoothstep(vCore - .4, vEdge, d), mix(1.2, .5, uEdge)) * mix(mix(.85, 1., uEdge), .55, felt);
    float a = mix(rim, 1. - felt, core);
    gl_FragColor = vec4(mix(uRimColor, uColor, core), a * uAlpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Dunkel umrandeter Punkt um einen Ball, immer dem Betrachter zugewandt. Als Kind an den Ball hängen, Kopien des Balls nehmen ihn mit. */
export class BallMarker extends THREE.Mesh {
  /** `edge` 0..1: kräftigerer Rand für helle Böden, auf denen sich Gelb und Gold allein kaum abheben. */
  constructor({ color = YELLOW, rim = RIM, radius = BALL_SIZE, edge = 0 } = {}) {
    super(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          uPixel: { value: 0.002 },
          uRadius: { value: radius },
          uCore: { value: MARKER.core },
          uRim: { value: MARKER.rim * (1 + 0.45 * edge) },
          uEdge: { value: edge },
          uColor: { value: new THREE.Color() },
          uRimColor: { value: new THREE.Color(rim) },
          uAlpha: { value: 1 },
        },
      }),
    );
    this.color = color;
    /** 0..1, um den Punkt auszublenden. */
    this.alpha = 1;
    this.renderOrder = 4;
    this.frustumCulled = false;
  }
  copy(from, deep) {
    super.copy(from, deep);
    this.color = from.color;
    return this;
  }
  onBeforeRender(renderer, scene, camera) {
    const u = this.material.uniforms;
    u.uAlpha.value = this.alpha;
    u.uPixel.value = perPixel(renderer, camera);
    const key = `${this.color}${renderer.toneMappingExposure}`;
    if (key !== this.material.userData.key) displayColor(this.color, renderer.toneMappingExposure, u.uColor.value);
    this.material.userData.key = key;
    this.material.uniformsNeedUpdate = true;
  }
}
