import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceMaterial } from '../../core/materials.js';

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Kopf bei -z. uv.x: 0 Bauch, 1 Rücken, uv.y: wie weit außen am Flügel (0..1), dort schlägt er am stärksten. */
function tagged(g, out) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    t = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    t[i * 2] = n.getY(i) > 0 ? 1 : 0;
    t[i * 2 + 1] = out(p, i);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(t, 2));
  return g.index ? g.toNonIndexed() : g;
}

/** Manta mit 2 m Spannweite. */
function mantaGeometry() {
  const g = new THREE.SphereGeometry(1, 60, 24),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      a = Math.abs(x),
      chord = 0.5 * (1 - a) ** 0.75 + 0.02,
      sweep = 0.34 * a ** 1.6 - 0.08;
    // Flügel laufen spitz nach hinten aus
    p.setXYZ(i, x, y * (0.17 * (1 - a) ** 1.5 + 0.008), (z / Math.sqrt(1 - x * x + 1e-4)) * chord + sweep);
  }
  g.computeVertexNormals();
  const parts = [tagged(g, (q, i) => Math.abs(q.getX(i)))];
  const tail = new THREE.CylinderGeometry(0.005, 0.022, 0.62, 8, 6).rotateX(Math.PI / 2).translate(0, 0, 0.66);
  tail.computeVertexNormals();
  parts.push(tagged(tail, () => 0));
  for (const s of [-1, 1]) {
    const horn = new THREE.SphereGeometry(1, 10, 8).scale(0.035, 0.05, 0.13).rotateY(s * 0.25).translate(s * 0.17, -0.02, -0.6); // prettier-ignore
    parts.push(tagged(horn, () => 0));
  }
  return mergeGeometries(parts);
}
/** Meeresschildkröte von 1 m Panzerlänge. */
function turtleGeometry() {
  const parts = [],
    blob = (sx, sy, sz, x, y, z, out = () => 0, ry = 0) => {
      const g = new THREE.SphereGeometry(1, 26, 16).scale(sx, sy, sz).rotateY(ry).translate(x, y, z);
      g.computeVertexNormals();
      parts.push(tagged(g, out));
    };
  const shell = new THREE.SphereGeometry(1, 40, 22),
    p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      z = p.getZ(i),
      narrow = 1 - 0.28 * smooth(0, 1, z);
    p.setXYZ(i, p.getX(i) * 0.4 * narrow, y * (y > 0 ? 0.2 : 0.09), z * 0.5);
  }
  shell.computeVertexNormals();
  parts.push(tagged(shell, () => 0));
  blob(0.1, 0.085, 0.14, 0, 0.03, -0.62);
  blob(0.07, 0.06, 0.12, 0, 0.0, -0.5);
  for (const s of [-1, 1]) {
    const f = new THREE.SphereGeometry(1, 24, 10).scale(0.42, 0.018, 0.12),
      q = f.attributes.position;
    for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) + 0.34 * (q.getX(i) * s > -0.42 ? (q.getX(i) * s + 0.42) ** 1.7 : 0)); // prettier-ignore
    f.translate(s * 0.66, -0.02, -0.34);
    f.computeVertexNormals();
    parts.push(tagged(f, (g, i) => smooth(0.26, 1.05, Math.abs(g.getX(i)))));
    blob(0.14, 0.02, 0.07, s * 0.3, -0.02, 0.44, (g, i) => 0.3 * smooth(0.2, 0.45, Math.abs(g.getX(i))), s * -0.7);
  }
  return mergeGeometries(parts);
}

const KINDS = {
  manta: {
    make: mantaGeometry,
    beat: 1.1,
    lift: 0.42,
    top: '#15304f',
    belly: '#dfeaf0',
    // helle Schulterflecken und Sterne, die im Dunkeln leuchten
    skin: 'float v = smoothstep(.10, .0, abs(vO.z + .12 + abs(vO.x) * .35)) * smoothstep(.1, .3, abs(vO.x)) * smoothstep(.62, .4, abs(vO.x)); col = mix(col, vec3(.75, .85, .9), v * step(.5, vT.x) * .75); vec4 st = texture2D(uNoise, vO.xz * 3.1); totalEmissiveRadiance += vec3(.3, .9, 1.) * smoothstep(.70, .78, st.r) * step(.5, vT.x) * (.6 + .4 * sin(uTime + st.g * 20.));',
  },
  turtle: {
    make: turtleGeometry,
    beat: 1.5,
    lift: 0.5,
    top: '#6d6a34',
    belly: '#e2d3a0',
    // Hornplatten auf dem Panzer, helle Fugen auch auf Kopf und Flossen
    skin: 'vec2 q = vO.xz * vec2(4.6, 4.2); q.x += mod(floor(q.y), 2.) * .5; vec2 b = abs(fract(q) - .5); float seam = smoothstep(.36, .48, max(b.x, b.y)); vec3 plate = mix(vec3(.28, .13, .05), vec3(.62, .4, .13), texture2D(uNoise, vO.xz * 2.7).r); vec3 leather = mix(vec3(.12, .2, .12), vec3(.72, .72, .42), smoothstep(.4, .48, abs(fract(vO.x * 13.) - .5)) * .6 + smoothstep(.4, .48, abs(fract(vO.z * 13.) - .5)) * .6); float shell = step(length(vO.xz / vec2(.41, .51)), 1.) * step(.02, vO.y); if (vT.x > .5) col = mix(leather, mix(plate, vec3(.85, .75, .42), seam * .7), shell);',
  },
};

/**
 * Große, ruhige Schwimmer: `manta` oder `turtle`. Jeder folgt einer geschlossenen Bahn im Hintergrund.
 * `list`: { kind, path: [[x, y, z], ...], size, speed (Meter je Sekunde), start 0..1 }.
 */
export function createGliders({ list }, { shared }) {
  const group = new THREE.Group(),
    at = new THREE.Vector3(),
    next = new THREE.Vector3(),
    swimmers = list.map(({ kind, path, size = 3, speed = 1.4, start = 0 }) => {
      const k = KINDS[kind],
        curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), true), // prettier-ignore
        mesh = new THREE.Mesh(
          k.make(),
          surfaceMaterial(shared, {
            roughness: 0.6,
            key: kind,
            uniforms: { uTop: { value: new THREE.Color(k.top) }, uBelly: { value: new THREE.Color(k.belly) } },
            vertexPars: 'varying vec2 vT; varying vec3 vO;',
            vertex: `vT = uv; vO = position; { float w = uv.y; transformed.y += w * w * ${k.lift.toFixed(2)} * sin(uTime * ${k.beat.toFixed(2)} - w * 1.5) + w * .05; transformed.x *= 1. - .07 * w * abs(sin(uTime * ${k.beat.toFixed(2)})); }`,
            pars: 'varying vec2 vT; varying vec3 vO; uniform vec3 uTop, uBelly;',
            surface: `col = mix(uBelly, uTop, smoothstep(.4, .6, vT.x)); col *= .8 + .4 * texture2D(uNoise, vO.xz * 1.3).g; ${k.skin}`,
          }),
        );
      mesh.castShadow = true;
      mesh.scale.setScalar(size / (kind === 'manta' ? 2 : 1));
      mesh.rotation.order = 'YXZ';
      group.add(mesh);
      return { mesh, curve, rate: speed / curve.getLength(), u: start, yaw: null, roll: 0 };
    });
  return {
    object: group,
    update(dt) {
      for (const s of swimmers) {
        s.u = (s.u + s.rate * dt) % 1;
        s.curve.getPointAt(s.u, at);
        s.curve.getPointAt((s.u + 0.01) % 1, next).sub(at);
        const yaw = Math.atan2(-next.x, -next.z),
          turn = s.yaw === null ? 0 : Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw)) / Math.max(dt, 1e-3);
        s.yaw = yaw;
        // In der Kurve legt es sich zur Seite
        s.roll += (Math.max(-0.7, Math.min(0.7, turn * 2.2)) - s.roll) * Math.min(1, dt * 1.5);
        s.mesh.position.copy(at);
        s.mesh.rotation.set(Math.atan2(next.y, Math.hypot(next.x, next.z)), yaw, s.roll);
      }
    },
  };
}
