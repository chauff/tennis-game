import * as THREE from 'three';
import { canvasTexture } from '../../core/materials.js';
import { pixelsHigh } from '../../core/screen.js';
import { LETTERING } from '../../map/paint.js';
import { placeName } from '../../map/labels.js';
import { PEARL_GLSL } from './pearl-court.js';

/** Buchstabenhöhe der Ortsnamen und Radius einer Perle, in Karteneinheiten. */
const TEXT = 52,
  R = 27,
  /** Punkte je Teilstück des Lichtfadens. */
  STEPS = 28;

/** Ortsname aus Licht: heller Schriftzug mit weichem Schein. */
const label = (text) =>
  canvasTexture(512, 96, (g, r, w, h) => {
    g.font = `60px ${LETTERING}`;
    const k = Math.min(1, (w - 40) / g.measureText(text).width);
    g.font = `${60 * k}px ${LETTERING}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = '#02082c';
    g.shadowBlur = 14;
    g.fillStyle = '#f4feff';
    for (let i = 0; i < 3; i++) g.fillText(text, w / 2, h / 2);
  });

/**
 * Die Rundreise als Sternbild aus Perlen: Jeder Ort ist eine Perle an seiner Stelle der Karte, ein Faden aus Licht verbindet sie.
 * `stops`: [{ name, at: [x, y], side, nudge, lit, last }] in Karteneinheiten, `last` ist die letzte Station und hängt nicht am Faden,
 * `lit: false` bleibt blass. Der Ursprung ist die Mitte der Karte, `size` nennt Breite und Höhe in Karteneinheiten.
 *   `stretch`: dehnt die Karte in die Breite, `state[i]`: { pos, bright, name } je Perle, `reach`: so viele Teilstücke des Fadens leuchten.
 */
export function createPearlChart(stops) {
  const object = new THREE.Group(),
    n = stops.length,
    tour = stops.filter((s) => !s.last),
    box = [Infinity, Infinity, -Infinity, -Infinity],
    places = stops.map((s) => placeName(s.at, s.name, s.side, s.nudge));
  stops.forEach(({ at: [x, y] }, i) => {
    const b = places[i].box;
    box[0] = Math.min(box[0], x - 40, b[0]);
    box[1] = Math.min(box[1], y - 40, b[1]);
    box[2] = Math.max(box[2], x + 40, b[2]);
    box[3] = Math.max(box[3], y + 40, b[3]);
  });
  const mid = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];

  // ---- Perlen: Kugel, weiter Lichthof und vier feine Strahlen, alles auf einem Punkt gemalt ----
  const at = new Float32Array(n * 3),
    info = new Float32Array(n * 3),
    geo = new THREE.BufferGeometry(),
    uniforms = { uHigh: { value: 1 }, uTime: { value: 0 }, uScale: { value: 1 } },
    pearls = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: /* glsl */ `
          attribute vec3 aInfo; varying vec3 vInfo; uniform float uHigh, uScale;
          void main(){ vec4 w = modelViewMatrix * vec4(position, 1.); vInfo = aInfo; gl_Position = projectionMatrix * w; gl_PointSize = aInfo.x * uScale * 12. * projectionMatrix[1][1] * uHigh / max(-w.z, .1); }`,
        fragmentShader: /* glsl */ `
          varying vec3 vInfo; uniform float uTime; ${PEARL_GLSL}
          void main(){
            vec2 p = (gl_PointCoord - .5) * vec2(12., -12.); float d = length(p); if (d > 6.) discard;
            float in_ = smoothstep(1.05, .92, d), z = sqrt(max(1. - d * d, 0.)), lit = vInfo.y; vec3 N = vec3(p, z), hue = pearl(vInfo.z + uTime * .05);
            vec3 ball = mix(vec3(1., .96, .92), hue, .22 + .4 * (1. - z)) * (.45 + .6 * max(dot(N, normalize(vec3(-.35, .8, .5))), 0.)); ball *= .35 + 1.9 * lit; ball += pow(max(dot(N, normalize(vec3(-.35, .6, .7))), 0.), 30.) * (.3 + lit);
            float far = max(1. - d / 6., 0.), halo = pow(far, 2.2) * .42 + pow(far, 8.) * 1.2, beat = .85 + .15 * sin(uTime * 2.1 + vInfo.z * 40.);
            float ray = (exp(-abs(p.x) * 9.) * exp(-abs(p.y) * .9) + exp(-abs(p.y) * 9.) * exp(-abs(p.x) * .9)) * far * .8;
            vec3 glow = mix(vec3(1., .93, .8), hue, .45) * (halo * beat + ray * beat) * lit * .9;
            gl_FragColor = vec4(ball * in_ + glow * (1. - in_ * .7), in_);
            #include <colorspace_fragment>
          }`,
      }),
    );
  geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 3));
  pearls.frustumCulled = false;
  pearls.renderOrder = 9;
  pearls.onBeforeRender = (r) => (uniforms.uHigh.value = pixelsHigh(r) / 2);

  // ---- Faden: ein Band je Teilstück, leicht gebogen, über das Lichtpunkte wandern ----
  const m = tour.length,
    flat = new THREE.BufferGeometry(),
    line = new Float32Array(m * (STEPS + 1) * 2 * 3),
    along = new Float32Array(m * (STEPS + 1) * 2 * 2),
    index = [],
    thread = new THREE.Mesh(
      flat,
      new THREE.ShaderMaterial({
        uniforms: { uTime: uniforms.uTime, uReach: { value: 0 }, uFlash: { value: 0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'attribute vec2 aAlong; varying vec2 vA; void main(){ vA = aAlong; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: /* glsl */ `
          varying vec2 vA; uniform float uTime, uReach, uFlash;
          void main(){
            float on = smoothstep(uReach, uReach - .06, vA.x), head = exp(-abs(uReach - vA.x) * 14.) * step(.001, uReach) * step(uReach, ${m.toFixed(1)} - .001), x = abs(vA.y);
            float core = exp(-x * x * 160.), soft = exp(-x * x * 7.), run = pow(.5 + .5 * sin(vA.x * 12.5664 - uTime * 2.4), 14.);
            vec3 c = vec3(.25, .75, 1.) * soft * .22 + vec3(1., .86, .62) * core * .6; c *= .6 + 1.7 * run + uFlash * 1.6;
            gl_FragColor = vec4((c * on + vec3(1., .95, .85) * soft * head * 2.) * smoothstep(1., .7, x), 1.);
            #include <colorspace_fragment>
          }`,
      }),
    );
  for (let i = 0; i < m; i++)
    for (let k = 0; k <= STEPS; k++) {
      const v = (i * (STEPS + 1) + k) * 2;
      for (const s of [0, 1]) along.set([i + k / STEPS, s * 2 - 1], (v + s) * 2);
      if (k < STEPS) index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  flat.setAttribute('position', new THREE.BufferAttribute(line, 3));
  flat.setAttribute('aAlong', new THREE.BufferAttribute(along, 2));
  flat.setIndex(index);
  thread.frustumCulled = false;
  thread.renderOrder = 7;

  const signs = stops.map((s, i) => {
    const o = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: label(s.name), color: new THREE.Color(2.4, 2.4, 2.3), transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }), // prettier-ignore
    );
    o.renderOrder = 10;
    // Das Textfeld ist 512 mal 96 groß, 60 davon sind die Schrift
    o.scale.set((512 / 60) * TEXT, (96 / 60) * TEXT, 1);
    o.userData.of = places[i];
    object.add(o);
    return o;
  });
  object.add(thread, pearls);

  let stretch = 1;
  const flatAt = ([x, y]) => [(x - mid[0]) * stretch, mid[1] - y],
    state = stops.map((s, i) => ({ pos: new THREE.Vector3(), bright: 0, size: 0, name: 0, hue: i * 0.137 }));

  /** Legt Faden und Namen für die aktuelle Dehnung. */
  function lay() {
    const pts = tour.map((s) => flatAt(s.at));
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % m],
        bend = [(b[1] - a[1]) * 0.14, -(b[0] - a[0]) * 0.14],
        c = [(a[0] + b[0]) / 2 - bend[0], (a[1] + b[1]) / 2 - bend[1]];
      for (let k = 0; k <= STEPS; k++) {
        const t = k / STEPS,
          u = 1 - t,
          p = [0, 1].map((q) => u * u * a[q] + 2 * u * t * c[q] + t * t * b[q]),
          d = [0, 1].map((q) => 2 * u * (c[q] - a[q]) + 2 * t * (b[q] - c[q])),
          l = Math.hypot(...d) || 1,
          v = (i * (STEPS + 1) + k) * 2;
        for (const s of [0, 1]) line.set([p[0] - (d[1] / l) * 15 * (s * 2 - 1), p[1] + (d[0] / l) * 15 * (s * 2 - 1), 0], (v + s) * 3); // prettier-ignore
      }
    });
    flat.attributes.position.needsUpdate = true;
    signs.forEach((o, i) => {
      const { box: b } = o.userData.of,
        [px, py] = flatAt(stops[i].at);
      // Der Abstand zur Perle bleibt beim Dehnen gleich
      o.position.set(px + (b[0] + b[2]) / 2 - stops[i].at[0], py - ((b[1] + b[3]) / 2 - stops[i].at[1]), 0);
    });
  }
  lay();

  return {
    object,
    state,
    /** Wo Ort `i` im Sternbild steht, in dessen Koordinaten. */
    home: (i, out) => out.set(...flatAt(stops[i].at), 0),
    size: [box[2] - box[0], box[3] - box[1]],
    set stretch(k) {
      if (Math.abs(k - stretch) < 0.01) return;
      stretch = k;
      lay();
    },
    set reach(v) {
      thread.material.uniforms.uReach.value = v;
    },
    set flash(v) {
      thread.material.uniforms.uFlash.value = v;
    },
    update(dt, scale) {
      uniforms.uTime.value += dt;
      uniforms.uScale.value = scale;
      state.forEach((s, i) => {
        at.set(s.pos.toArray(), i * 3);
        info.set([s.size * R, s.bright, s.hue], i * 3);
        signs[i].material.opacity = s.name;
        signs[i].visible = s.name > 0.01;
      });
      geo.attributes.position.needsUpdate = geo.attributes.aInfo.needsUpdate = true;
    },
  };
}
