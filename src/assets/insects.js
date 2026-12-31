import * as THREE from 'three';
import { clamp, damp, rng } from '../core/noise.js';
import { quality } from '../core/quality.js';
import { pixelsHigh } from '../core/screen.js';
import { V } from './animal.js';
import { atEdge, onScreen } from './helpers.js';
import { Batch } from './street/batch.js';

const ball = (rx, ry, rz) => new THREE.SphereGeometry(1, 9, 7).scale(rx, ry, rz);
/** Flügel als schmales Blatt vom Ursprung nach +x, `l`: Länge, `w`: Breite. */
function wing(l, w) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(l * 0.4, w * 0.9, l * 0.95, w * 0.8, l, w * 0.1);
  s.bezierCurveTo(l * 0.95, -w * 0.4, l * 0.4, -w * 0.3, 0, 0);
  return new THREE.ShapeGeometry(s, 5).rotateX(-Math.PI / 2);
}
/** Alle Körper zeigen nach -z, Maße in Metern. `size` gleicht aus, dass man echte Insekten vom Platz aus nicht sähe. */
const KINDS = {
  biene: {
    size: 3.3,
    body(b) {
      b.add('m', ball(0.0045, 0.0045, 0.005), 0, 0, -0.011, '#2a1d10');
      b.add('m', ball(0.0062, 0.0058, 0.0062), 0, 0.0005, -0.003, '#a8702a');
      for (let i = 0; i < 5; i++) b.add('m', ball(0.006 - i * 0.0007, 0.0056 - i * 0.0007, 0.0028), 0, -0.0005 * i, 0.0045 + i * 0.0032, i % 2 ? '#d99a2a' : '#2a1a0c'); // prettier-ignore
    },
    wings: [[0.014, 0.0055, 0, 0.5], [0.01, 0.0045, 0.002, 0.2]], // prettier-ignore
  },
  hummel: {
    size: 3,
    body(b) {
      b.add('m', ball(0.006, 0.006, 0.006), 0, 0, -0.015, '#17120e');
      b.add('m', ball(0.0105, 0.0105, 0.009), 0, 0.001, -0.005, '#17120e');
      b.add('m', ball(0.0108, 0.0104, 0.0035), 0, 0.0015, -0.009, '#e0a91e');
      b.add('m', ball(0.0112, 0.011, 0.011), 0, 0, 0.0075, '#1c1510');
      b.add('m', ball(0.0114, 0.0112, 0.0035), 0, 0, 0.006, '#e0a91e');
      b.add('m', ball(0.0075, 0.0075, 0.006), 0, -0.001, 0.0155, '#f2eee2');
    },
    wings: [[0.017, 0.007, -0.002, 0.45], [0.012, 0.006, 0.001, 0.15]], // prettier-ignore
  },
  libelle: {
    size: 3,
    colors: ['#2f7fd8', '#2f9a6a', '#c8402a', '#3aa0c8'],
    body(b) {
      b.add('m', ball(0.005, 0.0042, 0.0038), 0, 0, -0.021, '#c8d4c0');
      b.add('m', ball(0.0048, 0.0056, 0.0095), 0, 0, -0.01, '#d8e0e8');
      for (let i = 0; i < 8; i++) b.add('m', ball(0.0024, 0.0022, 0.0036), 0, -0.0004 * i, 0.001 + i * 0.0058, i % 2 ? '#8a98a8' : '#f2f6fa'); // prettier-ignore
    },
    wings: [[0.037, 0.0085, -0.013, 0.12], [0.034, 0.0105, -0.006, -0.14]], // prettier-ignore
  },
  heuschrecke: {
    size: 2.8,
    colors: ['#6f9a34', '#8aa04a', '#5f8a2c', '#a08a4a'],
    body(b) {
      b.add('m', ball(0.0042, 0.006, 0.006), 0, 0.001, -0.016, '#e8f0d0');
      b.add('m', ball(0.0045, 0.0052, 0.016), 0, 0, 0, '#ffffff');
      b.add('m', ball(0.0036, 0.0024, 0.017), 0, 0.0045, 0.006, '#d0d8b0');
      for (const s of [-1, 1]) {
        b.box('m', 0.002, 0.0028, 0.021, s * 0.006, 0.0055, 0.004, '#dfe8c0', { rx: 0.55 });
        b.box('m', 0.0014, 0.0014, 0.02, s * 0.0068, 0.0005, 0.011, '#c8c08a', { rx: -0.75 });
        b.box('m', 0.0005, 0.0005, 0.02, s * 0.002, 0.008, -0.028, '#c8c08a', { rx: 0.4 });
      }
    },
  },
};

/** Höhe, in der die Mücken tanzen, und wie groß eine Wolke ist (Meter). */
const SWARM = [1.7, 0.75];

/**
 * Insekten über einer Wiese: Bienen und Hummeln schwirren von Blüte zu Blüte, Libellen stehen in der Luft und schießen davon, Heuschrecken springen, in der Sonne tanzen Mücken.
 *   areas: [x0, x1, z0, z1], darin leben sie, bees, bumblebees, dragonflies, hoppers: Anzahl, midges: [x, z] der Mückenwolken
 *   close: dieser Anteil der fliegenden schwirrt dicht vor der Kamera am Bildrand herum
 * Wächst irgendwo etwas Neues (`place.blooming`: [x, z, Radius]), fliegen sie auch dorthin.
 */
export function createInsects(
  { areas, bees = 40, bumblebees = 14, dragonflies = 9, hoppers = 14, midges = [], close = 0.12 },
  { place, sound },
) {
  const object = new THREE.Group(),
    share = 0.5 + 0.5 * quality.scatter,
    r = rng(23),
    o = new THREE.Object3D(),
    w = new THREE.Object3D(),
    m = new THREE.Matrix4(),
    tone = new THREE.Color(),
    any = (a, b) => a + Math.random() * (b - a),
    goal = V();
  let eye = null;
  /** Nächstes Ziel für jemanden, der vor der Kamera lebt. */
  const ahead = (p, near) => {
    if (near) p.uv = [clamp(p.uv[0] + any(-0.15, 0.15), -1, 1), clamp(p.uv[1] + any(-0.2, 0.2), -0.95, 0.7), p.uv[2]];
    else p.uv = [...atEdge(), any(4, 8)];
    onScreen(eye, ...p.uv, goal);
    p.to = [goal.x, goal.y, goal.z];
  };
  /** Ein Platz in der Wiese, oft einer der frisch erblühten Flecken. */
  const spot = (fresh = 0) => {
    const list = place.blooming;
    if (list?.length && Math.random() < fresh) {
      const [x, z, R] = list[(Math.random() * list.length) | 0],
        a = Math.random() * 6.3,
        d = Math.sqrt(Math.random()) * R * 0.8;
      return [x + Math.cos(a) * d, z + Math.sin(a) * d];
    }
    const a = areas[(Math.random() * areas.length) | 0];
    return [any(a[0], a[1]), any(a[2], a[3])];
  };
  const make = (kind, count) => {
    const { size, body, wings = [], colors } = KINDS[kind],
      n = Math.round(count * share),
      b = new Batch();
    body(b);
    const bodies = new THREE.InstancedMesh(
        b.build({ m: new THREE.MeshBasicMaterial() }).children[0].geometry,
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: '#ffffff', emissiveIntensity: 0.02 }), // prettier-ignore
        n,
      ),
      flaps = wings.map(
        ([l, wide]) =>
          new THREE.InstancedMesh(
            wing(l, wide),
            new THREE.MeshStandardMaterial({
              color: '#eef4fa',
              transparent: true,
              opacity: 0.42,
              roughness: 0.15,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
            n * 2,
          ),
      );
    for (const q of [bodies, ...flaps]) {
      q.frustumCulled = false;
      object.add(q);
    }
    const all = Array.from({ length: n }, (_, i) => {
      const [x, z] = spot();
      if (colors) bodies.setColorAt(i, tone.set(colors[i % colors.length]));
      return { x, y: 0.5, z, vx: 0, vy: 0, vz: 0, to: [x, 0.5, z], wait: r() * 3, yaw: r() * 6, t: r() * 50, s: size * (0.85 + r() * 0.35) * (wings.length && i < n * close ? 0.55 : 1), air: wings.length > 0 && i < n * close, uv: null, hop: null }; // prettier-ignore
    });
    return {
      all,
      write(p, i, pitch, beat) {
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(pitch, p.yaw, 0, 'YXZ');
        o.scale.setScalar(p.s);
        o.updateMatrix();
        bodies.setMatrixAt(i, o.matrix);
        flaps.forEach((f, k) => {
          const [, , z, sweep] = wings[k];
          for (const e of [0, 1]) {
            w.position.set(0, 0.004, z);
            w.rotation.set(0, sweep, 0.25 + 0.7 * Math.sin(beat + k * 1.4));
            w.scale.set(1, 1, 1);
            w.updateMatrix();
            // Der linke Flügel ist das Spiegelbild des rechten
            m.copy(w.matrix);
            if (e) m.premultiply(MIRROR);
            f.setMatrixAt(i * 2 + e, m.premultiply(o.matrix));
          }
        });
      },
      done() {
        for (const q of [bodies, ...flaps]) q.instanceMatrix.needsUpdate = true;
      },
    };
  };
  const swarm = [make('biene', bees), make('hummel', bumblebees)],
    dragons = make('libelle', dragonflies),
    jumpers = make('heuschrecke', hoppers);

  /** Fliegt weich zum Ziel, `fast`: Höchsttempo. Liefert den Abstand. */
  function fly(p, fast, dt, sharp) {
    const dx = p.to[0] - p.x,
      dy = p.to[1] - p.y,
      dz = p.to[2] - p.z,
      l = Math.hypot(dx, dy, dz) || 1,
      v = Math.min(fast, l * 3.2);
    p.vx = damp(p.vx, (dx / l) * v, sharp, dt);
    p.vy = damp(p.vy, (dy / l) * v, sharp, dt);
    p.vz = damp(p.vz, (dz / l) * v, sharp, dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    return l;
  }
  function face(p, dt, rate = 7) {
    if (Math.hypot(p.vx, p.vz) < 0.25) return;
    const q = Math.atan2(-p.vx, -p.vz) - p.yaw;
    p.yaw += Math.atan2(Math.sin(q), Math.cos(q)) * clamp(dt * rate);
  }

  // Mücken: Punkte, die in der Sonne aufblitzen
  const dots = Math.round(46 * share),
    cloud = [];
  for (const [x, z] of midges) for (let i = 0; i < dots; i++) cloud.push(x, place.ground(x, z).y + SWARM[0], z);
  const uniforms = { uTime: { value: 0 }, uPixels: { value: 800 } };
  if (cloud.length) {
    const g = new THREE.BufferGeometry(),
      seed = new Float32Array((cloud.length / 3) * 4).map(() => r());
    g.setAttribute('position', new THREE.Float32BufferAttribute(cloud, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    const points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `attribute vec4 seed; uniform float uTime, uPixels; varying float vLit;
            void main(){ float t = uTime * (1.1 + seed.w); vec3 p = position + ${SWARM[1].toFixed(2)} * vec3(sin(t * 1.9 + seed.x * 6.3) * (.3 + seed.y) + .25 * sin(t * 5.3 + seed.z * 9.), (seed.z - .5) * 1.7 + .4 * sin(t * 3.1 + seed.y * 6.3), cos(t * 1.6 + seed.z * 6.3) * (.3 + seed.w) + .2 * cos(t * 4.7 + seed.x * 9.));
              vLit = .45 + .55 * sin(uTime * 17. * (.6 + seed.x) + seed.y * 40.); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.6, .042 * uPixels * projectionMatrix[1][1] * .5 / -mv.z); }`,
        fragmentShader: /* glsl */ `varying float vLit; void main(){ float a = smoothstep(.5, .2, length(gl_PointCoord - .5)); gl_FragColor = vec4(mix(vec3(.12, .1, .06), vec3(2.4, 2.2, 1.5), vLit), a * (.35 + .5 * vLit));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    points.frustumCulled = false;
    points.onBeforeRender = (renderer) => (uniforms.uPixels.value = pixelsHigh(renderer));
    object.add(points);
  }

  let hum = 4;
  return {
    object,
    update(dt, time, camera) {
      eye = camera;
      uniforms.uTime.value = time;
      if ((hum -= dt) < 0) {
        hum = any(5, 12);
        sound?.call('buzz', { level: 0.16, far: 0.1, side: Math.random() * 1.6 - 0.8 });
      }
      swarm.forEach((k, slow) => {
        k.all.forEach((p, i) => {
          p.t += dt;
          if (p.air && eye && !p.uv) ahead(p);
          const far = fly(p, slow ? 1.7 : 2.6, dt, 5);
          // An der Blüte: kurz stehen, wippen, weiter
          if (far < 0.12 && (p.wait -= dt) < 0 && p.air) {
            ahead(p, Math.random() < 0.75);
            p.wait = any(0.1, 1);
          } else if (far < 0.12 && p.wait < 0) {
            const near = Math.random() < 0.7,
              [x, z] = near ? [p.x + any(-1.2, 1.2), p.z + any(-1.2, 1.2)] : spot(0.6);
            p.to = [x, place.ground(x, z).y + any(0.42, 0.75), z];
            p.wait = any(0.5, 2.4);
          }
          face(p, dt);
          const y = p.y;
          p.y += 0.02 * Math.sin(p.t * 7 + i);
          k.write(p, i, -0.15, p.t * 60 + i);
          p.y = y;
        });
        k.done();
      });
      dragons.all.forEach((p, i) => {
        p.t += dt;
        if (p.air && eye && !p.uv) ahead(p);
        const far = fly(p, 6.5, dt, 6);
        if (far < 0.3 && (p.wait -= dt) < 0 && p.air) {
          ahead(p, Math.random() < 0.5);
          p.wait = any(0.4, 2);
        } else if (far < 0.3 && p.wait < 0) {
          const [x, z] = Math.random() < 0.5 ? [p.x + any(-4, 4), p.z + any(-3, 3)] : spot(0.4);
          p.to = [clamp(x, -30, 30), place.ground(x, z).y + any(0.8, 2.3), clamp(z, -40, 17)];
          p.wait = any(0.4, 2);
        }
        face(p, dt, 9);
        dragons.write(p, i, 0.05, p.t * 47 + i);
      });
      dragons.done();
      jumpers.all.forEach((p, i) => {
        p.t += dt;
        let pitch = 0.12;
        if (p.hop) {
          p.hop.t += dt / p.hop.long;
          const t = Math.min(1, p.hop.t),
            { from, to } = p.hop;
          p.x = from[0] + (to[0] - from[0]) * t;
          p.z = from[1] + (to[1] - from[1]) * t;
          p.y = p.hop.y0 + (p.hop.y1 - p.hop.y0) * t + p.hop.high * 4 * t * (1 - t);
          pitch = 0.8 * (1 - 2 * t);
          if (t >= 1) p.hop = null;
        } else {
          p.y = place.ground(p.x, p.z).y + 0.03;
          if ((p.wait -= dt) < 0) {
            p.wait = any(0.8, 5);
            // Meist in der Wiese, ab und zu ein Stück auf den Rasen und zurück
            const home = spot(),
              away = Math.hypot(home[0] - p.x, home[1] - p.z) || 1,
              step = any(0.7, 2.1),
              a = Math.random() < 0.6 ? Math.random() * 6.3 : Math.atan2(home[1] - p.z, home[0] - p.x),
              to = [p.x + Math.cos(a) * Math.min(step, away), p.z + Math.sin(a) * Math.min(step, away)];
            p.hop = { t: 0, long: 0.28 + step * 0.13, from: [p.x, p.z], to, high: 0.3 + step * 0.22, y0: p.y, y1: place.ground(...to).y + 0.03 }; // prettier-ignore
            p.yaw = Math.atan2(-(to[0] - p.x), -(to[1] - p.z));
          }
        }
        jumpers.write(p, i, pitch, 0);
      });
      jumpers.done();
    },
  };
}
const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);
