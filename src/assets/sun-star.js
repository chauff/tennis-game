import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';
import { clamp, damp, noiseTexture } from '../core/noise.js';

/** Strahlenkranz, wie ihn eine Kamera mit kleiner Blende um die Sonne zeichnet. */
const rays = () =>
  canvasTexture(1024, 1024, (g, r, w) => {
    const c = w / 2;
    g.clearRect(0, 0, w, w);
    g.globalCompositeOperation = 'lighter';
    const spikes = 18;
    for (let i = 0; i < spikes; i++) {
      const a = (i / spikes) * 6.283 + 0.11,
        len = c * (i % 2 ? 0.62 : 0.97) * (0.8 + r() * 0.2);
      // Jeder Strahl fächert sich in einige feine auf
      for (let k = -3; k <= 3; k++) {
        const b = a + k * 0.013 + (r() - 0.5) * 0.006,
          l = len * (1 - 0.09 * Math.abs(k)) * (0.85 + r() * 0.15),
          x = c + Math.cos(b) * l,
          y = c + Math.sin(b) * l,
          f = g.createLinearGradient(c, c, x, y);
        f.addColorStop(0, 'rgba(255,214,130,.5)');
        f.addColorStop(0.25, 'rgba(255,168,52,.24)');
        f.addColorStop(1, 'rgba(255,110,10,0)');
        g.fillStyle = f;
        g.beginPath();
        const n = b + Math.PI / 2,
          t = 7;
        g.moveTo(c + Math.cos(n) * t, c + Math.sin(n) * t);
        g.lineTo(x, y);
        g.lineTo(c - Math.cos(n) * t, c - Math.sin(n) * t);
        g.fill();
      }
    }
    const f = g.createRadialGradient(c, c, 0, c, c, c * 0.62);
    f.addColorStop(0, 'rgba(255,250,232,1)');
    f.addColorStop(0.05, 'rgba(255,240,190,.95)');
    f.addColorStop(0.12, 'rgba(255,196,84,.4)');
    f.addColorStop(0.4, 'rgba(255,140,40,.12)');
    f.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = f;
    g.fillRect(0, 0, w, w);
  });

/**
 * Tief stehende Sonne als Stern: Die Strahlen liegen über allem, was vor ihr steht, wie im Foto. Jeder Strahl flackert für sich, und der ganze Kranz atmet.
 * `dir`: Richtung der Sonne, `size`: Durchmesser in Grad, `hidden(origin, dir)`: wahr, wenn ein Gebäude sie verdeckt.
 * `clouds`: aus `createClouds`, dann verlischt der Stern, sobald eine Wolke vor die Sonne zieht.
 */
export function createSunStar(dir, { size = 34, power = 1, hidden, clouds } = {}) {
  const d = 900,
    uniforms = {
      map: { value: rays() },
      uNoise: { value: noiseTexture() },
      uTime: { value: 0 },
      uPower: { value: power },
    },
    mat = new THREE.ShaderMaterial({
      uniforms,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      fog: false,
      transparent: true,
      vertexShader:
        'varying vec2 vP; void main(){ vP = position.xy * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `
        varying vec2 vP; uniform sampler2D map, uNoise; uniform float uTime, uPower;
        vec3 ring(float turn, float grow){ float c = cos(turn), s = sin(turn); vec2 q = mat2(c, -s, s, c) * vP / grow; vec4 t = texture2D(map, q * .5 + .5); return t.rgb * t.a * step(dot(q, q), 1.); }
        void main(){
          float r = length(vP); if (r > 1. || uPower < .004) discard;
          // Der Winkel läuft als Kreis durch das Rauschen, so gibt es keine Naht
          vec2 way = vP / max(r, 1e-3); float t = uTime;
          float a = texture2D(uNoise, way * .23 + vec2(t * .021, -t * .013)).r, b = texture2D(uNoise, way * .61 + vec2(-t * .05, t * .037)).g, c = texture2D(uNoise, way * .4 + vec2(t * .09, t * .07)).g;
          float ray = smoothstep(.3, .72, a * .5 + b * .5), breath = 1. + .07 * sin(t * .9) + .04 * sin(t * 2.3);
          vec3 star = ring(.05 * sin(t * .21), breath) * mix(1., .25 + 1.5 * ray, smoothstep(.05, .3, r)) + ring(.35 - .07 * sin(t * .17), .72 * breath) * smoothstep(.42, .7, c) * .8 * smoothstep(.03, .2, r);
          // Halb verdeckt bleiben nur der Kern und die stärksten Strahlen übrig
          star *= mix(smoothstep(.75, .0, r / max(uPower, .05)), 1., smoothstep(.5, 1., uPower)) * uPower;
          gl_FragColor = vec4(star * star * 1.25, 1.);
          #include <colorspace_fragment>
        }`,
    }),
    object = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  object.scale.setScalar(2 * d * Math.tan((size * Math.PI) / 360));
  object.renderOrder = 30;
  object.frustumCulled = false;
  let k = power;
  return {
    object,
    update(dt, t, camera) {
      if (!camera) return;
      object.position.copy(camera.position).addScaledVector(dir, d);
      object.quaternion.copy(camera.quaternion);
      k = damp(k, hidden?.(camera.position, dir) ? 0 : power * (1 - 0.94 * (clouds?.cover ?? 0)), 6, dt);
      uniforms.uPower.value = clamp(k);
      uniforms.uTime.value = t;
      object.visible = k > 0.01;
    },
  };
}
