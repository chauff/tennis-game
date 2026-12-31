import * as THREE from 'three';
import { canvas } from '../../map/paint.js';
import { rng } from '../../core/noise.js';
import { quality } from '../../core/quality.js';

/** Ausschnitt des Hintergrunds in Grad: seitlich ±`side`, nach oben bis `up`, nach unten bis `down`. */
const VIEW = { side: 66, up: 40, down: 15 };

/**
 * Pariser Straße, wie sie ein Makroobjektiv sieht: völlig unscharf. Sie wird einmal gemalt, einmal mit runder Blende weichgezeichnet und steht dann still.
 * Davor bewegen sich weiche Flecken: Leute, Räder, Autos, und Lichter werden zu Kreisen.
 *   night: blaue Stunde mit Laternen und funkelndem Turm
 */
export function createBoulevard(renderer, { night = false, radius = 150, y = 9, power = 1, seed = 4 } = {}) {
  const object = new THREE.Group(),
    W = 2048,
    H = Math.round((W * (VIEW.up + VIEW.down)) / (2 * VIEW.side)),
    k = W / (2 * VIEW.side),
    X = (az) => (az + VIEW.side) * k,
    Y = (el) => (VIEW.up - el) * k,
    r = rng(seed),
    [c, g] = canvas(W, H),
    lights = [],
    TOWER = 8.5;

  // Himmel
  const sky = g.createLinearGradient(0, 0, 0, Y(0));
  for (const [t, col] of night ? [[0, '#0d1a40'], [0.55, '#2a3a72'], [0.82, '#8a5f7d'], [1, '#f0a066']] : [[0, '#6f9fd2'], [0.5, '#a8c5df'], [0.85, '#f3e2c8'], [1, '#ffe9c4']]) sky.addColorStop(t, col); // prettier-ignore
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  if (!night)
    for (let i = 0; i < 16; i++) {
      g.fillStyle = `rgba(255,250,240,${0.25 + r() * 0.3})`;
      g.beginPath();
      g.ellipse(X((r() - 0.5) * 130), Y(14 + r() * 24), 60 + r() * 160, 14 + r() * 30, 0, 0, 7);
      g.fill();
    }

  // Eiffelturm
  const tower = (el, w) => {
    g.beginPath();
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        pts.push([X(TOWER + s * w * (0.055 + 0.95 * (1 - t) ** 3.1)), Y(0.5 + el * t)]);
      }
      if (s > 0) pts.reverse();
      for (const p of pts) g.lineTo(...p);
    }
    g.fill();
  };
  g.fillStyle = night ? '#e08a2c' : '#5d4c40';
  tower(17, 4.2);
  g.fillStyle = night ? '#ffc861' : '#54443a';
  for (const [e, w] of [
    [2.9, 2],
    [5.6, 1.06],
    [12.7, 0.34],
  ])
    g.fillRect(X(TOWER - w), Y(e + 0.45), 2 * w * k, 0.45 * k);
  g.fillStyle = night ? '#6a4a68' : '#ecdcc0';
  g.beginPath();
  g.ellipse(X(TOWER), Y(0.4), 2 * k, 2.5 * k, 0, Math.PI, 0);
  g.fill();

  // Häuserzeilen links und rechts, sie laufen auf den Turm zu
  const top = (az) => 4.2 + Math.max(0, Math.abs(az - TOWER) - 5) ** 1.12 * 0.62;
  for (const s of [-1, 1]) {
    let a = s * 5.2;
    while (Math.abs(a) < VIEW.side + 20) {
      const wide = 1.8 + Math.abs(a) * 0.2,
        b = a + s * wide,
        [x0, x1] = [X(TOWER + a), X(TOWER + b)],
        [h0, h1] = [top(TOWER + a), top(TOWER + b)].map((h) => h * (0.96 + r() * 0.08)),
        shade = s < 0 ? 0.62 + r() * 0.12 : 0.9 + r() * 0.12,
        base = night ? [92, 84, 104] : [236, 218, 186],
        tone = (q) => `rgb(${base.map((v) => Math.round(Math.min(255, v * shade * q))).join()})`,
        quad = (e0, e1, col) => {
          g.fillStyle = col;
          g.beginPath();
          g.moveTo(x0, Y(h0 * e0));
          g.lineTo(x1, Y(h1 * e0));
          g.lineTo(x1, Y(h1 * e1));
          g.lineTo(x0, Y(h0 * e1));
          g.fill();
        };
      quad(-0.2, 0.82, tone(1));
      quad(0.82, 1, night ? '#2c3350' : `rgb(${[108, 120, 138].map((v) => Math.round(v * shade)).join()})`);
      for (const e of [0.2, 0.37, 0.68, 0.81]) quad(e, e + 0.014, tone(0.7));
      const n = Math.max(2, Math.round(wide / (0.9 + Math.abs(a) * 0.045)));
      for (let f = 0; f < 5; f++)
        for (let i = 0; i < n; i++) {
          const u = (i + 0.3) / n,
            x = x0 + (x1 - x0) * u,
            h = h0 + (h1 - h0) * u,
            w = ((x1 - x0) / n) * 0.42,
            e = 0.24 + f * 0.155,
            lit = night && r() < 0.5;
          g.fillStyle = lit ? '#ffc46a' : night ? '#2b2c44' : '#6f7480';
          g.fillRect(x, Y(h * (e + 0.1)), w, h * 0.1 * k);
          if (lit && r() < 0.35)
            lights.push([TOWER + a + (b - a) * u, h * (e + 0.05), 0.55 + Math.abs(a) * 0.012, '#ffb75c', 0.35]);
        }
      // Läden und Markisen
      const awn = ['#a3221f', '#1d5a44', '#c98a22', '#23406e', '#b5452a'][(r() * 5) | 0];
      quad(0.0, 0.16, night ? '#ffb45e' : '#5a4a40');
      quad(0.13, 0.2, awn);
      a = b;
    }
  }
  // Bäume am Straßenrand
  for (const s of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const a = TOWER + s * (4.6 + i * i * 1.15 + i * 1.6),
        q = 0.9 + i * 0.75;
      for (let j = 0; j < 34; j++) {
        g.fillStyle = night
          ? ['#26324a', '#33405a', '#4a4a50'][j % 3]
          : ['#6e8f3c', '#55772f', '#9db452', '#3f6128'][j % 4];
        g.beginPath();
        g.arc(X(a + (r() - 0.5) * 3.1 * q), Y(1.6 * q + r() * 2.7 * q), (0.25 + r() * 0.5) * q * k * 0.7, 0, 7);
        g.fill();
      }
      g.fillStyle = night ? '#1c1f30' : '#5b4a3a';
      g.fillRect(X(a - 0.1 * q), Y(1.9 * q), 0.2 * q * k, 2.6 * q * k);
      if (!night)
        for (let j = 0; j < 3; j++)
          lights.push([a + (r() - 0.5) * 2.6 * q, 1.8 * q + r() * 2.2 * q, 0.6 + 0.12 * i, '#f6ffb8', 0.22]);
    }
  // Pflaster und Fahrbahn
  const road = g.createLinearGradient(0, Y(0.2), 0, H);
  for (const [t, col] of night ? [[0, '#c98a5c'], [0.25, '#5a4a62'], [1, '#262a42']] : [[0, '#e8d6b8'], [0.3, '#c5b8a4'], [1, '#97908a']]) road.addColorStop(t, col); // prettier-ignore
  g.fillStyle = road;
  g.fillRect(0, Y(0.2), W, H);
  g.fillStyle = night ? 'rgba(255,180,100,.4)' : 'rgba(255,240,214,.55)';
  g.beginPath();
  g.moveTo(X(TOWER - 0.6), Y(0.2));
  g.lineTo(X(TOWER + 0.6), Y(0.2));
  g.lineTo(X(TOWER + 26), H);
  g.lineTo(X(TOWER - 34), H);
  g.fill();
  // Nachbartische und Stühle der Terrasse
  for (let i = 0; i < 22; i++) {
    const a = (i % 2 ? 1 : -1) * (17 + r() * 46),
      e = -2 - r() * 7,
      q = 1 - e * 0.32;
    g.fillStyle = ['#b23a2c', '#e6d3a8', '#2f5a48', '#c98a3a', '#7a4a2c'][(r() * 5) | 0];
    g.fillRect(X(a), Y(e + 2.2 * q), 1.5 * q * k, 1.9 * q * k);
    g.fillStyle = night ? '#7d7f98' : '#f6f0e4';
    g.beginPath();
    g.ellipse(X(a + 2 * q), Y(e + 1.3 * q), 1.3 * q * k, 0.34 * q * k, 0, 0, 7);
    g.fill();
  }

  // Zwei Bistrostühle gegenüber, näher und darum weniger unscharf
  const [c2, g2] = canvas(W, H);
  const chair = (a, col, tilt) => {
    g2.save();
    g2.translate(X(a), Y(-1.5));
    g2.rotate(tilt);
    const w = 11 * k,
      h = 9.4 * k,
      path = (q) => {
        g2.beginPath();
        g2.moveTo(-w * q, 9 * k);
        g2.bezierCurveTo(-w * 1.05 * q, -h * 0.9 * q, w * 1.05 * q, -h * 0.9 * q, w * q, 9 * k);
        g2.closePath();
      };
    path(1);
    g2.fillStyle = '#9a5f2a';
    g2.fill();
    path(0.86);
    g2.fillStyle = night ? '#c9b79a' : '#f3e7cd';
    g2.fill();
    g2.save();
    g2.clip();
    g2.fillStyle = col;
    for (let i = -12; i < 12; i++)
      for (let j = -9; j < 14; j++) if ((i + j) % 2) g2.fillRect(i * k, j * k, k * 0.96, k * 0.96);
    g2.restore();
    g2.restore();
  };
  chair(-19, '#a3221f', -0.06);
  chair(31, '#1d5a44', 0.08);

  // Blende: Jeder Punkt wird zur Scheibe, helle Punkte bleiben als Kreise stehen
  const blur = (source, size, w, boost) => {
    const map = new THREE.CanvasTexture(source),
      target = new THREE.WebGLRenderTarget(w, Math.round((w * H) / W), {
        type: THREE.HalfFloatType,
        depthBuffer: false,
      });
    map.colorSpace = THREE.SRGBColorSpace;
    map.generateMipmaps = true;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.premultiplyAlpha = true;
    const quad = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          uniforms: { t: { value: map }, uR: { value: new THREE.Vector2(size / W, size / H) } },
          depthTest: false,
          vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }',
          fragmentShader: `uniform sampler2D t; uniform vec2 uR; varying vec2 vU;
            void main(){ vec4 s = vec4(0.); float w = 0.; for (int i = 0; i < 160; i++) { float f = float(i) + .5, d = sqrt(f / 160.), a = f * 2.39996; vec4 c = textureLod(t, clamp(vU + vec2(cos(a), sin(a)) * d * uR, .002, .998), 2.); float l = dot(c.rgb, vec3(.3, .6, .1)), k = 1. + ${boost.toFixed(1)} * l * l * l; s += c * k; w += k; } gl_FragColor = s / w; }`,
        }),
      ),
      scene = new THREE.Scene().add(quad),
      before = renderer.getRenderTarget(),
      tone = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(scene, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
    renderer.setRenderTarget(before);
    renderer.toneMapping = tone;
    map.dispose();
    quad.geometry.dispose();
    quad.material.dispose();
    return target;
  };
  const rad = Math.PI / 180,
    /** Schale um die Bildmitte, auf der Winkel zu Texturkoordinaten werden. */
    dome = (R) => {
      const geo = new THREE.PlaneGeometry(1, 1, 64, 16),
        p = geo.attributes.position,
        u = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const a = (u.getX(i) * 2 - 1) * VIEW.side * rad,
          e = (u.getY(i) * (VIEW.up + VIEW.down) - VIEW.down) * rad;
        p.setXYZ(i, Math.sin(a) * R, Math.tan(e) * R, -Math.cos(a) * R);
      }
      return geo;
    },
    targets = [blur(c, night ? 24 : 27, 1024, night ? 5 : 1.5), blur(c2, 11, 1024, 0)];
  const shells = targets.map((t, i) => {
    const m = new THREE.Mesh(
      dome(radius - i * 45),
      new THREE.MeshBasicMaterial({ map: t.texture, fog: false, transparent: i > 0, depthWrite: false, color: new THREE.Color(1, 1, 1).multiplyScalar(power * (i && night ? 0.6 : 1)) }), // prettier-ignore
    );
    if (i)
      Object.assign(m.material, {
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      });
    m.renderOrder = -5 + i * 3;
    m.frustumCulled = false;
    object.add(m);
    return { m, color: m.material.color.clone() };
  });

  // Bewegte Unschärfe: Leute, Räder, Autos als weiche Flecken und Lichter als Scheiben
  const movers = [],
    COATS = night ? ['#3a3146', '#5a3a3a', '#2a3350', '#6a5a4a', '#7a2a2a'] : ['#b23a2c', '#2a3f66', '#e8dcc4', '#3a3a3e', '#c98a3a', '#5a7a4a', '#8a5a7a'], // prettier-ignore
    many = Math.round(16 * (0.5 + 0.5 * quality.scatter));
  for (let i = 0; i < many; i++) {
    const near = r();
    movers.push({ kind: 0, e: -0.6 - near * 5, h: 2.2 + near * 7.5, w: 1.1 + near * 3.4, v: (0.6 + near * 1.6) * (r() < 0.5 ? -1 : 1), a: (r() - 0.5) * 120, col: COATS[(r() * COATS.length) | 0], phase: r() * 6 }); // prettier-ignore
  }
  for (let i = 0; i < 4; i++) movers.push({ kind: 1, e: -0.9 - i * 0.35, h: 2.1 + i * 0.35, w: 4.6 + i * 0.7, v: (5 + r() * 3) * (i % 2 ? 1 : -1), a: (r() - 0.5) * 130, col: ['#c9ccd2', '#23262e', '#a3221f', '#e8dcc0'][i], phase: 0 }); // prettier-ignore
  const discs = [...lights];
  if (night) {
    for (let i = 0; i < 46; i++) {
      const t = r();
      discs.push([TOWER + (r() - 0.5) * 2 * 4 * (0.055 + 0.95 * (1 - t) ** 3.1), 0.8 + t * 13.2, 0.42, '#fff2cc', 1.2]);
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++)
        discs.push([TOWER + s * (3.6 + i * i * 1.25 + i * 1.5), 1.5 + i * 0.95, 0.9 + i * 0.22, '#ffbe6a', 0.85]);
  }
  const N = movers.length + discs.length + movers.filter((m) => m.kind).length * (night ? 2 : 0),
    quad = new THREE.PlaneGeometry(1, 1),
    geo = new THREE.InstancedBufferGeometry(),
    where = new Float32Array(N * 4),
    tint = new Float32Array(N * 4),
    col = new THREE.Color();
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('where', new THREE.InstancedBufferAttribute(where, 4));
  geo.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 4));
  geo.instanceCount = N;
  const place = (i, a, e, w, h) => where.set([a, e, w, h], i * 4),
    paint = (i, hex, kind, k = 1) => {
      col.set(hex);
      tint.set([col.r * k, col.g * k, col.b * k, kind], i * 4);
    };
  movers.forEach((m, i) => paint(i, m.col, m.kind, (night ? 0.55 : 1) * power));
  discs.forEach(([a, e, s, hex, p], i) => {
    place(movers.length + i, a, e, s * 2, s * 2);
    paint(movers.length + i, hex, 2, p * power);
  });
  const lamps = [];
  if (night)
    movers.filter((m) => m.kind).forEach((m, j) => {
      const i = movers.length + discs.length + j * 2;
      paint(i, '#fff0c8', 2, 1.1 * power);
      paint(i + 1, '#ff2a1a', 2, 0.9 * power);
      lamps.push([m, i]);
    }); // prettier-ignore
  const mesh = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uDim: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 where, tint; varying vec2 vU; varying vec4 vT; varying float vK; uniform float uTime;
        void main(){ vU = position.xy * 2.; vT = tint; vK = 1.; float a = radians(where.x + position.x * where.z), e = radians(where.y + position.y * where.w), R = ${(radius - 12).toFixed(1)};
          if (tint.a > 1.5) { float s = sin(where.x * 91.7 + where.y * 47.3) * 43.7; vK = ${night ? '.55 + .75 * pow(.5 + .5 * sin(uTime * (1.2 + 3. * fract(s)) + s * 9.), 3.)' : '.4 + .9 * pow(.5 + .5 * sin(uTime * (.4 + .7 * fract(s)) + s * 9.), 2.)'}; }
          gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * R, tan(e) * R, -cos(a) * R, 1.); }`,
      fragmentShader: `varying vec2 vU; varying vec4 vT; varying float vK; uniform float uDim;
        void main(){ float d, al; vec3 c = vT.rgb;
          if (vT.a > 1.5) { d = length(vU); al = smoothstep(1., .86, d) * (.72 + .28 * smoothstep(.5, .95, d)); gl_FragColor = vec4(c * al * vK, 0.); }
          else if (vT.a > .5) { vec2 q = abs(vU); d = pow(pow(q.x, 3.) + pow(q.y * 1.05 + .1 * q.x, 3.), .3333); al = smoothstep(1., .35, d); c = mix(c, vec3(.35, .4, .45), smoothstep(.0, .5, vU.y) * .5); gl_FragColor = vec4(c * al, al) * .85; }
          else { float w = mix(.62, .95, smoothstep(.9, .1, vU.y)); d = length(vec2(vU.x / w, max(0., abs(vU.y) - .35) / .65)); al = smoothstep(1., .25, d); c = mix(c, vec3(.55, .36, .26) * (.4 + dot(c, vec3(.4))), smoothstep(.52, .66, vU.y)); c = mix(c, c * .35, smoothstep(-.1, -.4, vU.y)); gl_FragColor = vec4(c * al, al) * .8; }
          gl_FragColor.rgb *= uDim;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  mesh.renderOrder = -3;
  mesh.frustumCulled = false;
  object.add(mesh);
  object.position.y = y;
  const SHINE = night ? 0.9 : 0.55,
    shine = { value: SHINE },
    hue = new THREE.Color();
  let time = 0;
  const update = (dt) => {
    time += dt;
    mesh.material.uniforms.uTime.value = time;
    movers.forEach((m, i) => {
      m.a += m.v * dt;
      if (Math.abs(m.a) > VIEW.side + 6) m.a = -Math.sign(m.a) * (VIEW.side + 6);
      place(i, m.a, m.e + (m.kind ? 0 : 0.05 * m.h * Math.abs(Math.sin(time * 4 + m.phase)) * 0.4), m.w, m.h);
    });
    for (const [m, i] of lamps) {
      const s = Math.sign(m.v);
      place(i, m.a + (s * m.w) / 2, m.e - 0.1, 1.5, 1.5);
      place(i + 1, m.a - (s * m.w) / 2, m.e - 0.1, 1.2, 1.2);
    }
    geo.attributes.where.needsUpdate = true;
  };
  geo.attributes.where.setUsage(THREE.DynamicDrawUsage);
  update(0);
  return {
    object,
    update,
    tower: TOWER,
    view: {
      map: targets[0].texture,
      span: new THREE.Vector4(-VIEW.side, -VIEW.down, 2 * VIEW.side, VIEW.up + VIEW.down),
      shine,
    },
    /** Zur Siegerehrung wird es Abend: 0 = wie gemalt, 1 = dunkel und blau. */
    dusk(k) {
      for (const { m, color } of shells)
        m.material.color.copy(color).multiply(hue.setRGB(1 - 0.84 * k, 1 - 0.86 * k, 1 - 0.7 * k));
      mesh.material.uniforms.uDim.value = 1 - 0.6 * k;
      shine.value = SHINE * (1 - 0.8 * k);
    },
    dispose: () => targets.forEach((t) => t.dispose()),
  };
}
