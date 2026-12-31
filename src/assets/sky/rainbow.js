import * as THREE from 'three';

const NEAR = 38.6,
  FAR = 44.4,
  RAD = Math.PI / 180;

/** Regenbogen gegenüber der Sonne, 42 Grad um ihren Gegenpunkt. `light`: Richtung zur Sonne. `update(k, camera)`: k 0..1, wie kräftig er ist. */
export function createRainbow(light, { distance = 1250 } = {}) {
  const uniforms = { uA: { value: 0 } },
    object = new THREE.Mesh(
      new THREE.RingGeometry(Math.tan(NEAR * RAD), Math.tan(FAR * RAD), 128, 1),
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', // prettier-ignore
        fragmentShader: /* glsl */ `varying vec2 vP; uniform float uA;
          void main(){ float t = (atan(length(vP)) / ${RAD.toFixed(6)} - ${NEAR.toFixed(1)}) / ${(FAR - NEAR).toFixed(1)};
            // innen violett, außen rot, darunter ein heller Schein
            vec3 c = clamp(vec3(1.5 - abs(t - .78) * 5.2, 1.25 - abs(t - .53) * 5., 1.2 - abs(t - .3) * 5.), 0., 1.) + vec3(.35, 0., .5) * smoothstep(.2, .08, abs(t - .14));
            float edge = smoothstep(0., .16, t) * smoothstep(1., .86, t); gl_FragColor = vec4(c * edge * uA * .34, 1.);
            #include <colorspace_fragment>
          }`,
      }),
    ),
    away = light.clone().negate();
  object.scale.setScalar(distance);
  object.frustumCulled = false;
  object.renderOrder = 1;
  return {
    object,
    update(k, camera) {
      uniforms.uA.value = k;
      object.position.copy(camera.position).addScaledVector(away, distance);
      object.lookAt(camera.position);
    },
  };
}
