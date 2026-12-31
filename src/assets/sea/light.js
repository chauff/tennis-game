import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { noiseTexture, rng } from '../../core/noise.js';

/** GLSL `caustic(p, t)`: Netz aus gebündeltem Licht, wie es Wellen auf den Grund werfen, im Mittel etwa 0.25. `p` in Metern. */
export const CAUSTIC_GLSL = /* glsl */ `
  float causticCell(vec2 p, float t){
    vec2 c = floor(p), f = p - c; float a = 9., b = 9.;
    for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) {
      vec2 o = vec2(float(i), float(j)), h = fract(sin(vec2(dot(c + o, vec2(127.1, 311.7)), dot(c + o, vec2(269.5, 183.3)))) * 43758.5);
      float d = length(o + .5 + .42 * sin(t + 6.2831 * h) - f); if (d < a) { b = a; a = d; } else b = min(b, d);
    }
    float e = b - a; return exp(-e * 9.) + .35 * exp(-e * 2.6);
  }
  float caustic(vec2 p, float t){
    p += .22 * vec2(sin(p.y * 1.3 + t * .7), sin(p.x * 1.1 - t * .6));
    return causticCell(p * .62, t) * .62 + causticCell(p * 1.07 + 7.3, t * 1.25) * .38;
  }`;

/**
 * Tanzendes Licht unter Wasser: ein Strahler von oben, durch den ein bewegtes Lichtnetz auf alles fällt, auch auf Spieler und Ball.
 * `at` / `to`: Lage und Ziel, `radius`: so weit reicht es am Boden (Meter). Braucht den Renderer, weil das Netz je Bild neu gemalt wird.
 */
export function createCaustics(
  renderer,
  { at = [6, 46, 12], to = [0, 0, -4], radius = 30, color = '#c8fff2', power = 9 } = {},
) {
  const size = quality.shadow < 1500 ? 512 : 1024,
    target = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false }),
    distance = new THREE.Vector3(...at).distanceTo(new THREE.Vector3(...to)),
    material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vP; uniform float uTime; ${CAUSTIC_GLSL}
        void main(){ float t = uTime * .9, r = length(vP); vec2 p = vP * ${radius.toFixed(1)};
          // Rot, Grün und Blau brechen verschieden stark, deshalb haben helle Linien zarte Farbränder
          vec3 c = vec3(caustic(p, t), 0., 0.); c.g = caustic(p + .035, t); c.b = caustic(p + .07, t);
          gl_FragColor = vec4(c * smoothstep(1., .72, r), 1.); }`,
    }),
    scene = new THREE.Scene(),
    camera = new THREE.Camera(),
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material),
    light = new THREE.SpotLight(color, power, 0, Math.atan(radius / distance), 0.3, 0);
  quad.frustumCulled = false;
  scene.add(quad);
  light.position.set(...at);
  light.target.position.set(...to);
  light.map = target.texture;
  light.shadow.camera.near = 1;
  light.shadow.camera.far = distance * 1.6;
  let turn = 0;
  return {
    object: light,
    target: light.target,
    update(dt) {
      material.uniforms.uTime.value += dt;
      // Schwache Geräte malen das Netz nur in jedem zweiten Bild
      if (turn++ % (size > 600 ? 1 : 2)) return;
      const before = renderer.getRenderTarget(),
        tone = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(before);
      renderer.toneMapping = tone;
    },
    dispose() {
      target.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
  };
}

const tint = new THREE.Color();
/**
 * Das Wasser ringsum als Kuppel: oben die helle, bewegte Oberfläche von unten, in der Ferne tiefes Blau.
 * `colors`: { deep, far, near, top } vom Abgrund bis zur Oberfläche, `sun`: Richtung des hellsten Flecks.
 * `night(k, dunkel)` blendet zu anderen Farben über.
 */
export function createWaterDome({ colors, sun = [0.1, 1, -0.5], height = 26 }) {
  const c = (k) => ({ value: new THREE.Color(colors[k]) }),
    uniforms = {
      uNoise: { value: noiseTexture() },
      uTime: { value: 0 },
      uDeep: c('deep'),
      uFar: c('far'),
      uNear: c('near'),
      uTop: c('top'),
      uSun: { value: new THREE.Vector3(...sun).normalize() },
    },
    mesh = new THREE.Mesh(
      new THREE.SphereGeometry(400, 40, 24),
      new THREE.ShaderMaterial({
        uniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader:
          'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: /* glsl */ `
          varying vec3 vD; uniform sampler2D uNoise; uniform float uTime; uniform vec3 uDeep, uFar, uNear, uTop, uSun; ${CAUSTIC_GLSL}
          void main(){
            vec3 d = normalize(vD); float h = d.y, s = max(dot(d, uSun), 0.);
            vec3 col = mix(uDeep, uFar, smoothstep(-.12, .05, h)); col = mix(col, uNear, smoothstep(.0, .34, h)); col = mix(col, uTop, smoothstep(.3, .95, h));
            // Ferne Schwaden, damit das Blau nicht leer wirkt
            float a = atan(d.x, -d.z), n = texture2D(uNoise, vec2(a * .16 + uTime * .0012, h * .35)).r; col *= .82 + .4 * n;
            if (h > .05) {
              vec2 p = d.xz / h * ${height.toFixed(1)}; float w = caustic(p * .22 + 3., uTime * .8), v = caustic(p * .07, uTime * .5);
              float seen = smoothstep(.08, .5, h); col += uTop * (w * .5 + v * .7) * seen * (.25 + 1.6 * pow(s, 5.));
            }
            col += uTop * (pow(s, 5.) * .55 + pow(s, 40.) * .9);
            gl_FragColor = vec4(col, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return {
    object: mesh,
    night(k, dark) {
      for (const [u, name] of [['uDeep', 'deep'], ['uFar', 'far'], ['uNear', 'near'], ['uTop', 'top']]) uniforms[u].value.set(colors[name]).lerp(tint.set(dark[name]), k); // prettier-ignore
    },
    update(dt, t, camera) {
      uniforms.uTime.value = t;
      if (camera) mesh.position.copy(camera.position);
    },
  };
}

/**
 * Lichtstrahlen, die schräg von der Oberfläche herabfallen und langsam wandern.
 * `beams`: [x, z, Breite, Stärke], `lean`: Neigung zur Seite, `height`: Höhe der Oberfläche.
 */
export function createSunbeams({ beams, height = 26, lean = 0.32, color = '#b9fff0', strength = 0.35 }) {
  const n = beams.length,
    r = rng(4),
    geo = new THREE.InstancedBufferGeometry(),
    plane = new THREE.PlaneGeometry(1, 1, 1, 10),
    uniforms = {
      uNoise: { value: noiseTexture() },
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color).multiplyScalar(strength) },
    };
  geo.index = plane.index;
  geo.attributes.position = plane.attributes.position;
  geo.setAttribute('aBeam', new THREE.InstancedBufferAttribute(new Float32Array(beams.flat()), 4));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(beams.map(() => r())), 1));
  geo.instanceCount = n;
  const mesh = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      vertexShader: /* glsl */ `
        attribute vec4 aBeam; attribute float aSeed; varying vec2 vP; varying float vK; uniform float uTime;
        void main(){
          float y = position.y + .5, sway = sin(uTime * .16 + aSeed * 20.); vP = vec2(position.x, y);
          vK = aBeam.w * (.55 + .45 * sin(uTime * (.25 + aSeed * .3) + aSeed * 40.));
          // unten breiter als oben und immer zur Kamera gedreht
          float w = aBeam.z * mix(1.5, .55, y);
          vec3 p = vec3(aBeam.x + (y - .3) * ${(height * lean).toFixed(2)} + sway * 1.2 * (1. - y) + position.x * w, y * ${(height * 1.1).toFixed(2)} - 1., aBeam.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vP; varying float vK; uniform sampler2D uNoise; uniform float uTime; uniform vec3 uColor;
        void main(){
          float x = vP.x * 2., edge = pow(max(1. - x * x, 0.), 1.6), streak = texture2D(uNoise, vec2(vP.x * .35 + uTime * .006, uTime * .012 + vK * .05)).r * texture2D(uNoise, vec2(vP.x * .9 - uTime * .009, .4)).g;
          float a = edge * smoothstep(0., .4, vP.y) * smoothstep(1.05, .75, vP.y) * (.25 + 2.4 * streak) * vK;
          gl_FragColor = vec4(uColor * a, 1.); }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return {
    object: mesh,
    set strength(v) {
      uniforms.uColor.value.set(color).multiplyScalar(v);
    },
    update: (dt, t) => (uniforms.uTime.value = t),
  };
}
