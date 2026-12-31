import * as THREE from 'three';
import { lerp } from '../core/noise.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const RIBS = 8,
  RADIUS = 0.56;

/** Schirmdach mit acht Bahnen, die zwischen den Speichen durchhängen, dazu Stock und Griff. Die Hand liegt im Ursprung. */
function geometry() {
  const seg = RIBS * 4,
    rows = 7,
    p = [],
    c = [],
    ix = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= seg; i++) {
      const t = j / rows,
        a = (i / seg) * Math.PI * 2,
        // Zwischen den Speichen liegt der Stoff weiter innen und am Rand etwas höher
        slack = Math.sin(((i % 4) / 4) * Math.PI),
        r = RADIUS * Math.sin(t * 1.25) * 1.054 * (1 - 0.06 * slack * t);
      p.push(Math.cos(a) * r, 0.62 + 0.3 * Math.cos(t * 1.25) - 0.09 + 0.035 * slack * t * t, Math.sin(a) * r);
      const shade = lerp(1, 0.82, 1 - Math.min(1, slack * 3));
      c.push(shade, shade, shade);
      if (j < rows && i < seg) {
        const q = j * (seg + 1) + i;
        ix.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1);
      }
    }
  const top = new THREE.BufferGeometry();
  top.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  top.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  top.setIndex(ix);
  top.computeVertexNormals();
  const dark = (g) => {
      const n = g.attributes.position.count;
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(0.12), 3));
      g.deleteAttribute('uv');
      return g;
    },
    pole = dark(new THREE.CylinderGeometry(0.008, 0.008, 0.95, 6).translate(0, 0.38, 0)),
    tip = dark(new THREE.CylinderGeometry(0.003, 0.008, 0.07, 6).translate(0, 0.865, 0)),
    grip = dark(new THREE.CapsuleGeometry(0.016, 0.1, 3, 8).translate(0, -0.03, 0));
  return mergeGeometries([top, pole, tip, grip]);
}

export const UMBRELLA_COLORS = ['#22262e', '#a3322c', '#26406a', '#d9a92f', '#2f5a4a', '#22262e', '#7a3a5c', '#c9c2b2'];

/** Aufgespannte Regenschirme als ein Netz: `set(i, matrix)` legt fest, wo die Hand ist, `hide(i)` klappt weg, danach `flush()`. */
export function createUmbrellas(count, colors = UMBRELLA_COLORS) {
  const mesh = new THREE.InstancedMesh(
      geometry(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide }),
      count,
    ),
    none = new THREE.Matrix4().makeScale(0, 0, 0),
    c = new THREE.Color();
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  for (let i = 0; i < count; i++) {
    mesh.setColorAt(i, c.set(colors[i % colors.length]));
    mesh.setMatrixAt(i, none);
  }
  return {
    object: mesh,
    set: (i, m) => mesh.setMatrixAt(i, m),
    hide: (i) => mesh.setMatrixAt(i, none),
    flush: () => (mesh.instanceMatrix.needsUpdate = true),
  };
}
