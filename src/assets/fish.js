import * as THREE from 'three';
import { clamp, damp, lerp } from '../core/noise.js';

/** Forelle von 1 m Länge, Kopf bei -z. `aTail` sagt der Schlängelbewegung, wie weit hinten ein Punkt liegt. */
export function troutGeometry() {
  // [z, halbe Breite, halbe Höhe]
  const keys = [
      [-0.5, 0.004, 0.006],
      [-0.47, 0.03, 0.035],
      [-0.38, 0.058, 0.075],
      [-0.2, 0.078, 0.112],
      [0, 0.072, 0.11],
      [0.18, 0.05, 0.08],
      [0.32, 0.026, 0.045],
      [0.4, 0.014, 0.034],
      [0.42, 0.004, 0.034],
    ],
    around = 12,
    p = [],
    c = [],
    ix = [],
    back = new THREE.Color('#3d452a'),
    side = new THREE.Color('#a8935c'),
    belly = new THREE.Color('#d9cfb6'),
    t = new THREE.Color();
  keys.forEach(([z, w, h], j) => {
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2,
        up = Math.cos(a);
      p.push(Math.sin(a) * w, up * h, z);
      if (up > 0) t.copy(side).lerp(back, Math.min(1, up * 1.9));
      else t.copy(side).lerp(belly, -up);
      c.push(t.r, t.g, t.b);
      if (j && i) {
        const k = j * (around + 1) + i;
        ix.push(k - around - 2, k - 1, k - around - 1, k - 1, k, k - around - 1);
      }
    }
  });
  const fin = (color, ...pts) => {
    t.set(color);
    const k = p.length / 3;
    for (const q of pts) {
      p.push(...q);
      c.push(t.r, t.g, t.b);
    }
    for (let i = 2; i < pts.length; i++) ix.push(k, k + i - 1, k + i, k, k + i, k + i - 1);
  };
  fin('#a8884c', [0, 0, 0.38], [0, 0.13, 0.54], [0, 0.03, 0.49], [0, -0.03, 0.49], [0, -0.13, 0.54]);
  fin('#6d6a3c', [0, 0.1, -0.06], [0, 0.18, 0.02], [0, 0.17, 0.09], [0, 0.09, 0.1]);
  for (const s of [-1, 1]) {
    fin(
      '#c89a4e',
      [s * 0.06, -0.05, -0.27],
      [s * 0.19, -0.08, -0.17],
      [s * 0.16, -0.08, -0.12],
      [s * 0.065, -0.05, -0.2],
    );
    fin('#c89a4e', [s * 0.05, -0.08, 0.04], [s * 0.12, -0.1, 0.12], [s * 0.045, -0.07, 0.11]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/**
 * Die Wasserfläche ist undurchsichtig. Fische unter Wasser werden deshalb entlang des Sehstrahls auf die Oberfläche geholt:
 * Sie erscheinen genau dort, wo man sie durch klares Wasser sähe, und Felsen verdecken sie richtig.
 */
const material = (shared, { waterY, light, water, shadow }) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -60,
    uniforms: {
      uTime: shared.uTime,
      uNoise: shared.uNoise,
      uY: { value: waterY },
      uLight: { value: new THREE.Color(light) },
      uWater: { value: new THREE.Color(water) },
    },
    vertexShader: /* glsl */ `attribute vec3 color; attribute vec3 aSwim; uniform float uTime, uY; varying vec3 vC, vP, vN; varying float vDeep; varying vec2 vS;
      void main(){ vC = color; vS = position.zy; vec3 q = position; float back = smoothstep(-.35, .55, q.z);
        q.x += sin(aSwim.x - q.z * 5.5) * aSwim.y * (.12 + back * back) + aSwim.z * q.z * q.z * .8;
        vec4 w = modelMatrix * instanceMatrix * vec4(q, 1.); vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vDeep = uY - w.y; vP = w.xyz;
        if (vDeep > 0.) { float k = (uY + .03 - cameraPosition.y) / (w.y - cameraPosition.y); w.xyz = cameraPosition + (w.xyz - cameraPosition) * k;
          w.x += sin(w.z * 7. + uTime * 2.1) * .012 + sin(w.z * 17. - uTime * 3.) * .005; }
        gl_Position = vDeep > 0. && cameraPosition.y < uY ? vec4(9.) : projectionMatrix * viewMatrix * w; }`, // im Spiegelbild fehlen sie
    fragmentShader: shadow
      ? /* glsl */ `varying float vDeep; varying vec3 vC, vP, vN; varying vec2 vS; void main(){ gl_FragColor = vec4(0., .01, .012, .42); }`
      : /* glsl */ `uniform sampler2D uNoise; uniform vec3 uLight, uWater; uniform float uTime; varying vec3 vC, vP, vN; varying float vDeep; varying vec2 vS;
      void main(){ vec3 N = normalize(gl_FrontFacing ? vN : -vN); float under = smoothstep(-.02, .05, vDeep);
        // dunkle Tupfen auf dem Rücken, wandernde Lichtkringel aus den Wellen darüber
        vec2 c = vS * vec2(26., 30.), id = floor(c); float r = fract(sin(dot(id, vec2(12.98, 78.2))) * 43758.5), spot = smoothstep(.34, .2, length(fract(c) - .5 + (r - .5) * .3)) * step(.45, r) * smoothstep(-.02, .03, vS.y);
        vec3 col = vC * (1. - spot * .7); float ripple = texture2D(uNoise, vP.xz * .55 + uTime * .05).a * texture2D(uNoise, vP.zx * .4 - uTime * .04).a;
        col *= uLight * (.35 + .75 * max(N.y, 0.) + .25 * abs(N.x)) * (1. + ripple * 1.5 * under);
        col = mix(col, uWater, under * (1. - exp(-max(vDeep, 0.) * 1.1))); gl_FragColor = vec4(col, mix(1., .9, under));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

/**
 * Forellen, die in klarem Wasser nahe am Platz umherziehen, ab und zu springt eine. Der Ort braucht `place.depth(x, z)` (Wassertiefe) und `place.waterY`.
 * `areas`: Becken als [xMin, xMax, zMin, zMax], `count`: Fische je Becken, `size`: Länge in Metern, `jump`: Sekunden zwischen zwei Sprüngen, `light`: Farbe des Lichts.
 */
export function createFish(
  { areas, count = 6, size = [0.75, 1.15], jump = [14, 30], light = '#ffffff', water = '#0a3a33' },
  { shared, place },
) {
  const object = new THREE.Group(),
    n = areas.length * count,
    geo = troutGeometry(),
    swim = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage),
    between = ([a, b]) => lerp(a, b, Math.random()),
    waterY = place.waterY,
    o = new THREE.Object3D();
  o.rotation.order = 'YXZ';
  geo.setAttribute('aSwim', swim);
  const [dark, body] = [true, false].map((shadow, i) => {
    const m = new THREE.InstancedMesh(geo, material(shared, { waterY, light, water, shadow }), n);
    m.frustumCulled = false;
    m.renderOrder = 2 + i;
    object.add(m);
    return m;
  });
  const deep = (x, z, d) => place.depth(x, z) > d,
    spot = ([x0, x1, z0, z1], d = 0.55) => {
      for (let i = 0; i < 60; i++) {
        const x = between([x0, x1]),
          z = between([z0, z1]);
        if (deep(x, z, d)) return { x, z };
      }
      return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
    },
    fish = Array.from({ length: n }, (_, i) => {
      const area = areas[Math.floor(i / count)],
        at = spot(area);
      return {
        area,
        ...at,
        to: spot(area),
        yaw: Math.random() * 6.28,
        v: 0.4,
        phase: Math.random() * 6,
        turn: 0,
        size: between(size),
        low: 0.16 + Math.random() * 0.4,
        hop: -1,
        rest: 0,
      };
    });
  let next = between(jump) * 0.5;
  const steer = (f, dt) => {
    const dx = f.to.x - f.x,
      dz = f.to.z - f.z;
    f.rest -= dt;
    if (Math.hypot(dx, dz) < 0.7 || f.rest < -9) {
      f.to = spot(f.area);
      f.rest = Math.random() < 0.35 ? 1.5 + Math.random() * 2 : 0;
    }
    let want = Math.atan2(-dx, -dz);
    // vor Fels und flachem Ufer rechtzeitig abdrehen
    const free = (a, l) => deep(f.x - Math.sin(a) * l, f.z - Math.cos(a) * l, 0.4);
    if (!free(f.yaw, 1.1)) want = f.yaw + (free(f.yaw + 0.9, 1.1) ? 1.4 : free(f.yaw - 0.9, 1.1) ? -1.4 : 2.6);
    const off = Math.atan2(Math.sin(want - f.yaw), Math.cos(want - f.yaw)),
      rate = clamp(off * 1.6, -1.7, 1.7);
    f.turn = damp(f.turn, rate, 4, dt);
    f.yaw += f.turn * dt;
    f.v = damp(f.v, f.rest > 0 ? 0.1 : 0.45 + Math.abs(f.turn) * 0.2 + f.size * 0.3, 1.6, dt);
  };
  return {
    object,
    update(dt) {
      if (dt > 0.2) dt = 0.2;
      next -= dt;
      if (next < 0) {
        next = between(jump);
        const f = fish[Math.floor(Math.random() * n)];
        // nur springen, wo sie auch wieder ins Tiefe fällt
        if (f.hop < 0 && deep(f.x - Math.sin(f.yaw) * 1.2, f.z - Math.cos(f.yaw) * 1.2, 0.5)) f.hop = 0;
      }
      fish.forEach((f, i) => {
        let y = waterY - f.low - 0.1,
          pitch = 0;
        if (f.hop >= 0) {
          const T = 0.95,
            was = f.hop;
          f.hop += dt / T;
          const u = f.hop;
          y += (0.75 + f.low) * 4 * u * (1 - u);
          pitch = 0.95 * (1 - 2 * u);
          f.v = 1.3;
          for (const at of [0.12, 0.88]) if (was < at && u >= at) place.onWater?.(f.x, f.z, at < 0.5 ? 0.45 : 0.8);
          if (u >= 1) f.hop = -1;
        } else steer(f, dt);
        f.x -= Math.sin(f.yaw) * f.v * dt;
        f.z -= Math.cos(f.yaw) * f.v * dt;
        f.phase += dt * (3.5 + f.v * 9);
        swim.setXYZ(i, f.phase, 0.05 + Math.min(0.09, f.v * 0.09), clamp(-f.turn * 0.35, -0.5, 0.5));
        o.position.set(f.x, y, f.z);
        o.rotation.set(pitch, f.yaw, 0);
        o.scale.setScalar(f.size);
        o.updateMatrix();
        body.setMatrixAt(i, o.matrix);
        // Schatten am Grund
        o.position.y = waterY - Math.min(1.1, Math.max(f.low + 0.25, place.depth(f.x, f.z)));
        o.rotation.x = 0;
        o.scale.set(f.size, f.size * 0.1, f.size);
        o.updateMatrix();
        dark.setMatrixAt(i, o.matrix);
      });
      swim.needsUpdate = body.instanceMatrix.needsUpdate = dark.instanceMatrix.needsUpdate = true;
    },
  };
}
