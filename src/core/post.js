import * as THREE from 'three';
import { quality } from './quality.js';

/**
 * Nachbearbeitung wie bei einer Filmkamera: Das Bild entsteht mit vollem Helligkeitsumfang, dann kommen
 * Schatten in Ecken und unter Gegenständen (`quality.corners`), Überstrahlen heller Lichter, Farbstimmung und Randabdunklung dazu.
 * Was ein Ort anders will, steht in seiner `atmosphere` unter `grade`, Standard siehe `GRADE`.
 */
export const GRADE = {
  bloom: 0.066,
  contrast: 1.075,
  saturation: 1.085,
  vignette: 0.26,
  corners: 0.75,
  tint: '#ffffff',
};
const LEVELS = 5;

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const shader = (uniforms, fragmentShader, o) =>
  new THREE.ShaderMaterial({
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
    vertexShader: VERT,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    ...o,
  });

const COPY =
  'varying vec2 vUv; uniform sampler2D tMap; void main(){ gl_FragColor = vec4(texture2D(tMap, vUv).rgb, 1.); }';
const DOWN = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel; uniform float uFirst;
  vec3 s(float x, float y){ return min(texture2D(tMap, vUv + uTexel * vec2(x, y)).rgb, vec3(24.)); }
  float w(vec3 c){ return 1. / (1. + max(c.r, max(c.g, c.b)) * uFirst); }
  void main(){
    vec3 a = s(-1., -1.), b = s(1., -1.), c = s(-1., 1.), d = s(1., 1.), e = s(0., 0.);
    float wa = w(a), wb = w(b), wc = w(c), wd = w(d), we = w(e) * 2.;
    gl_FragColor = vec4((a * wa + b * wb + c * wc + d * wd + e * we) / (wa + wb + wc + wd + we), 1.); }`;
const UP = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel;
  vec3 s(float x, float y){ return texture2D(tMap, vUv + uTexel * vec2(x, y)).rgb; }
  void main(){ gl_FragColor = vec4((s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.) + 2. * (s(-1., 0.) + s(1., 0.) + s(0., -1.) + s(0., 1.)) + 4. * s(0., 0.)) / 16., .62); }`;

/** Wie viel Himmelslicht in eine Ecke fällt, geschätzt aus der Tiefe des Bilds. */
const CORNERS = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uUnproject; uniform vec2 uSize, uNear; uniform float uFocal;
  float far(vec2 uv){ float d = texture2D(tDepth, uv).r; return uNear.x * uNear.y / (uNear.y - d * (uNear.y - uNear.x)); }
  vec3 at(vec2 uv){ float z = far(uv); vec4 q = uUnproject * vec4(uv * 2. - 1., .5, 1.); vec3 r = q.xyz / q.w; return r / -r.z * z; }
  void main(){
    vec3 p = at(vUv); float z = -p.z;
    if (z > 95.) { gl_FragColor = vec4(1., 1., 0., 1.); return; }
    vec2 t = 1. / uSize; vec3 l = at(vUv - vec2(t.x, 0.)), r = at(vUv + vec2(t.x, 0.)), d = at(vUv - vec2(0., t.y)), u = at(vUv + vec2(0., t.y));
    vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(d.z - p.z) < abs(u.z - p.z) ? p - d : u - p;
    vec3 n = normalize(cross(dx, dy));
    float R = .55 + z * .012, px = clamp(R * uFocal / z, 3. * t.y, .09);
    float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, sum = 0.;
    for (int i = 0; i < 12; i++) {
      float k = (float(i) + .5) / 12., a = turn + float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a)) * px * sqrt(k); o.x *= uSize.y / uSize.x;
      vec3 v = at(vUv + o) - p; float q = dot(v, v);
      sum += max(dot(v, n) - .012 - z * .0012, 0.) / (q + .02) * smoothstep(R * R * 2.2, R * R * .3, q);
    }
    gl_FragColor = vec4(mix(clamp(1. - sum * R * .33, 0., 1.), 1., smoothstep(45., 95., z)), clamp(z / 100., 0., 1.), 0., 1.); }`;
const SOFTEN = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel;
  void main(){ vec2 c = texture2D(tMap, vUv).rg; float s = 0., w = 0.;
    for (int j = -2; j < 2; j++) for (int i = -2; i < 2; i++) { vec2 q = texture2D(tMap, vUv + (vec2(float(i), float(j)) + .5) * uTexel).rg; float k = exp(-abs(q.g - c.g) / (.0025 + c.g * .02)); s += q.r * k; w += k; }
    gl_FragColor = vec4(w > .01 ? s / w : c.r, c.g, 0., 1.); }`;

/** Lichtbahnen: Jeder Bildpunkt sammelt auf dem Weg zur Sonne, was dort hell ist. Zieht eine Wolke oder ein Turm davor, entsteht dahinter ein Schatten in der Luft. */
const RAYS = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tMap; uniform vec3 uSun; uniform float uFrom;
  void main(){
    vec2 way = (uSun.xy - vUv) * .82, step_ = way / 22.; float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    vec2 p = vUv + step_ * turn; vec3 sum = vec3(0.); float w = 1.;
    for (int i = 0; i < 22; i++) { vec3 c = texture2D(tMap, p).rgb; float l = max(c.r, max(c.g, c.b)); sum += c * smoothstep(uFrom, uFrom * 2.2, l) / max(l, 1.) * w * step(0., p.y); w *= .965; p += step_; }
    vec2 d = (vUv - uSun.xy) * vec2(uSun.z, 1.); gl_FragColor = vec4(sum / 22. * exp(-dot(d, d) * 2.2), 1.); }`;

const FINISH = /* glsl */ `
  #define saturate(a) clamp(a, 0., 1.)
  varying vec2 vUv; uniform sampler2D tMap, tBloom, tCorners, tRays; uniform float uRays, uExposure, uBloom, uContrast, uSaturation, uVignette, uCorners; uniform vec3 uTint;
  // ACES wie in three.js, damit das Bild mit und ohne Nachbearbeitung gleich hell ist
  vec3 fit(vec3 v){ return (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .4329510) + .238081); }
  vec3 aces(vec3 c){
    const mat3 I = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777), O = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
    return saturate(O * fit(I * (c * uExposure / .6))); }
  void main(){
    vec3 c = min(texture2D(tMap, vUv).rgb, vec3(60.));
    #ifdef CORNERS
    float open = texture2D(tCorners, vUv).r; open = mix(1., open, uCorners); c *= mix(vec3(open), vec3(1.), (1. - open) * vec3(.12, .06, .02));
    #endif
    c = mix(c, texture2D(tBloom, vUv).rgb, uBloom);
    if (uRays > 0.) c += texture2D(tRays, vUv).rgb * uRays;
    vec2 q = vUv - .5; c *= 1. - uVignette * smoothstep(.12, .62, dot(q, q) * 1.35);
    c = aces(c * uTint);
    c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c));
    // Kühles Himmelslicht im Schatten, warme Mitteltöne. Neutrales Weiß und Schwarz bleiben stehen.
    float luma = dot(c, vec3(.299, .587, .114));
    vec3 split = mix(vec3(-.022, .007, .03), vec3(.022, .006, -.018), smoothstep(.23, .72, luma));
    c = mix(vec3(luma), c, uSaturation) + split * (4. * luma * (1. - luma));
    vec3 s = c * c * (3. - 2. * c); c = mix(c, s, (uContrast - 1.) * 2.);
    c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
    gl_FragColor = vec4(c, 1.); }`;

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.size = new THREE.Vector2();
    /** Anteil der vollen Auflösung, mit dem die Szene gemalt wird, siehe pace.js. Die Leinwand behält ihre Größe, das Ändern kostet also nichts. */
    this.scale = 1;
    this.paper = null;
    // Drei Farben in 32 statt vier in 64 Bit: kaum zu sehen, spart auf einem Mac mit M1 aber 3 von 16 Millisekunden je Bild
    const small = renderer.getContext().getExtension('EXT_color_buffer_float');
    this.hdr = small ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : { type: THREE.HalfFloatType };
    this.copy = shader({ tMap: null }, COPY);
    this.turn = new THREE.Quaternion();
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const v = () => new THREE.Vector2();
    this.down = shader({ tMap: null, uTexel: v(), uFirst: 0 }, DOWN);
    this.up = shader({ tMap: null, uTexel: v() }, UP, {
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.corners = shader(
      { tDepth: null, uUnproject: new THREE.Matrix4(), uSize: v(), uNear: v(), uFocal: 1 },
      CORNERS,
    );
    this.soften = shader({ tMap: null, uTexel: v() }, SOFTEN);
    this.rays = shader({ tMap: null, uSun: new THREE.Vector3(), uFrom: 1.2 }, RAYS);
    this.finish = shader(
      {
        tRays: null,
        uRays: 0,
        tMap: null,
        tBloom: null,
        tCorners: null,
        uExposure: 1,
        uBloom: 0,
        uContrast: 1,
        uSaturation: 1,
        uVignette: 0,
        uCorners: 0,
        uTint: new THREE.Color(),
      },
      FINISH,
    );
    this.grade(null);
  }

  /** Farbstimmung des Orts, siehe `GRADE`. `beams`: { dir, power, from } Lichtbahnen einer Sonne, die im Bild steht. */
  grade(g, beams = null) {
    this.look = { ...GRADE, ...g };
    this.beams = beams;
  }

  /** Zwischenbilder in der Größe der Leinwand, kleiner mit `scale`. */
  fit() {
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2()).multiplyScalar(this.scale).round(),
      deep = !!quality.corners;
    if (this.main && s.equals(this.size) && this.deep === deep) return;
    this.release();
    this.size.copy(s);
    this.deep = deep;
    const hdr = { ...this.hdr, depthBuffer: false, minFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(s.x, s.y, { ...hdr, depthBuffer: true, samples: quality.msaa ? 4 : 0 });
    if (deep) {
      this.main.depthTexture = new THREE.DepthTexture(s.x, s.y, THREE.FloatType);
      this.shade = [0, 1].map(
        () =>
          new THREE.WebGLRenderTarget(Math.ceil(s.x / 2), Math.ceil(s.y / 2), {
            depthBuffer: false,
            minFilter: THREE.LinearFilter,
          }),
      );
    }
    this.chain = Array.from({ length: LEVELS }, (_, i) => {
      const k = 2 ** (i + 1);
      return new THREE.WebGLRenderTarget(Math.max(2, Math.round(s.x / k)), Math.max(2, Math.round(s.y / k)), hdr);
    });
  }

  release() {
    this.main?.depthTexture?.dispose();
    this.air?.dispose();
    this.air = null;
    for (const t of [this.main, ...(this.chain ?? []), ...(this.shade ?? [])]) t?.dispose();
    this.main = this.chain = this.shade = null;
  }

  pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
  }

  /** Malt die Lichtbahnen in ein kleines Zwischenbild. Gibt zurück, wie stark sie sind, 0 = keine Sonne im Bild. */
  shine(camera) {
    const b = this.beams;
    if (!b?.power) return 0;
    const u = this.rays.uniforms,
      p = u.uSun.value.copy(b.dir).applyQuaternion(this.turn.copy(camera.quaternion).invert());
    if (p.z > -0.1) return 0;
    p.applyMatrix4(camera.projectionMatrix).multiplyScalar(0.5).addScalar(0.5);
    // Kurz vor dem Bildrand klingen sie aus
    const out = Math.max(Math.abs(p.x - 0.5), Math.abs(p.y - 0.5)),
      k = Math.min(1, Math.max(0, (0.62 - out) / 0.1));
    if (!k) return 0;
    p.z = camera.aspect;
    const from = this.chain[1];
    this.air ??= new THREE.WebGLRenderTarget(from.width, from.height, {
      ...this.hdr,
      depthBuffer: false,
      minFilter: THREE.LinearFilter,
    });
    u.tMap.value = from.texture;
    u.uFrom.value = b.from ?? 1.2;
    this.pass(this.rays, this.air);
    this.finish.uniforms.tRays.value = this.air.texture;
    return b.power * k;
  }

  /**
   * Flache Ansichten wie die Karte: nur Kantenglättung. Die Leinwand selbst hat keine, denn hinter der Nachbearbeitung wäre sie umsonst
   * und kostet auf einem Mac mit M1 bei hoher Auflösung 2 Millisekunden je Bild.
   */
  flat(scene, camera) {
    const r = this.renderer,
      s = r.getDrawingBufferSize(this.size);
    if (this.main) this.release();
    if (this.paper?.width !== s.x || this.paper.height !== s.y) {
      this.paper?.dispose();
      const p = (this.paper = new THREE.WebGLRenderTarget(s.x, s.y, { samples: 4, colorSpace: THREE.SRGBColorSpace }));
      // So behandelt three.js das Zwischenbild wie den Bildschirm: gleiche Tonwerte, gleiche Farben
      p.isXRRenderTarget = true;
      p.texture.internalFormat = 'RGBA8';
    }
    r.setRenderTarget(this.paper);
    r.render(scene, camera);
    this.copy.uniforms.tMap.value = this.paper.texture;
    this.pass(this.copy, null);
  }

  render(scene, camera) {
    this.paper?.dispose();
    this.paper = null;
    this.fit();
    const r = this.renderer,
      auto = r.shadowMap.autoUpdate,
      { main, chain, shade, look } = this;
    r.setRenderTarget(main);
    r.render(scene, camera);
    const { calls, triangles } = r.info.render;
    r.autoClear = false;
    r.shadowMap.autoUpdate = false;
    let from = main;
    this.down.uniforms.uFirst.value = 1;
    for (const to of chain) {
      this.down.uniforms.tMap.value = from.texture;
      this.down.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
      this.pass(this.down, to);
      this.down.uniforms.uFirst.value = 0;
      from = to;
    }
    for (let i = LEVELS - 1; i > 0; i--) {
      this.up.uniforms.tMap.value = chain[i].texture;
      this.up.uniforms.uTexel.value.set(1 / chain[i].width, 1 / chain[i].height);
      this.pass(this.up, chain[i - 1]);
    }
    if (shade) {
      const u = this.corners.uniforms;
      u.tDepth.value = main.depthTexture;
      u.uUnproject.value.copy(camera.projectionMatrixInverse);
      u.uSize.value.set(shade[0].width, shade[0].height);
      u.uNear.value.set(camera.near, camera.far);
      u.uFocal.value = camera.projectionMatrix.elements[5] * 0.5;
      this.pass(this.corners, shade[0]);
      this.soften.uniforms.tMap.value = shade[0].texture;
      this.soften.uniforms.uTexel.value.set(1 / shade[0].width, 1 / shade[0].height);
      this.pass(this.soften, shade[1]);
    }
    const u = this.finish.uniforms;
    u.uRays.value = this.shine(camera);
    if (!!this.finish.defines?.CORNERS !== !!shade) {
      this.finish.defines = shade ? { CORNERS: 1 } : {};
      this.finish.needsUpdate = true;
    }
    u.tMap.value = main.texture;
    u.tBloom.value = chain[0].texture;
    u.tCorners.value = shade?.[1].texture ?? null;
    u.uExposure.value = r.toneMappingExposure;
    u.uBloom.value = look.bloom;
    u.uContrast.value = look.contrast;
    u.uSaturation.value = look.saturation;
    u.uVignette.value = look.vignette;
    u.uCorners.value = look.corners;
    u.uTint.value.set(look.tint);
    this.pass(this.finish, null);
    r.autoClear = true;
    r.shadowMap.autoUpdate = auto;
    // Für Messungen zählt das eigentliche Bild, nicht die Nachbearbeitung
    r.info.render.calls = calls;
    r.info.render.triangles = triangles;
  }
}
