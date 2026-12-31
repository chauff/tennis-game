import * as THREE from 'three';
import { noiseTexture } from '../core/noise.js';

/**
 * Sichtbarer Lichtstrahl in dunstiger Luft, für Suchlampen, Leuchttürme und Scheinwerfer. Er geht vom Ursprung nach -z.
 *   length: Reichweite in Metern, spread: halber Öffnungswinkel im Bogenmaß, start: Radius an der Lampe
 */
export function createBeam({ length = 14, spread = 0.16, start = 0.05, color = '#ffd08a', strength = 0.5 } = {}) {
  const geo = new THREE.CylinderGeometry(start, start + Math.tan(spread) * length, length, 40, 12, true)
      .translate(0, -length / 2, 0)
      .rotateX(Math.PI / 2),
    uniforms = {
      uNoise: { value: noiseTexture() },
      uTime: { value: 0 },
      uCol: { value: new THREE.Color(color) },
      uA: { value: strength },
    },
    mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        vertexShader: `varying vec3 vN, vP, vW; varying float vT; void main(){ vT = 1. - uv.y; vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(position, 1.); vP = mv.xyz; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `varying vec3 vN, vP, vW; varying float vT; uniform sampler2D uNoise; uniform float uTime, uA; uniform vec3 uCol;
        void main(){ float edge = abs(dot(normalize(vN), normalize(vP))); float fog = .45 + 1.1 * texture2D(uNoise, vW.xz * .045 + vec2(uTime * .05, vW.y * .12)).r;
          float a = pow(edge, 1.7) * pow(1. - vT, 1.6) * smoothstep(0., .02, vT) * fog * uA; gl_FragColor = vec4(uCol * a, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }),
    );
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return {
    object: mesh,
    set strength(v) {
      uniforms.uA.value = v;
    },
    update(dt) {
      uniforms.uTime.value += dt;
    },
  };
}
