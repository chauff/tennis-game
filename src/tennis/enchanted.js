import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';
import { fbm } from '../core/noise.js';

/** Verzauberte Kleidung für die Stadt unter Wasser: Schuppenstoff, der schillert, ein schwebender Schleierrock und ein Kranz aus Korallen und Perlen. */

/** Schuppen in Reihen, jede mit hellem Rand. Vorn liegt in der Mitte der Textur. */
const scaleMap = (base, shine) =>
  canvasTexture(1024, 512, (c, r, w, h) => {
    const a = new THREE.Color(base),
      b = new THREE.Color(shine),
      k = new THREE.Color(),
      W = 32,
      H = 20;
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let row = Math.ceil(h / H) + 1; row >= -1; row--)
      for (let i = -1; i <= w / W; i++) {
        const x = (i + (row & 1 ? 0.5 : 0)) * W + W / 2,
          y = row * H,
          mix = Math.min(1, Math.max(0, 0.18 + 0.5 * (y / h) ** 2 + (r() - 0.5) * 0.5));
        c.beginPath();
        c.moveTo(x - W / 2, y - H * 0.6);
        c.quadraticCurveTo(x - W / 2, y + H * 0.7, x, y + H * 0.95);
        c.quadraticCurveTo(x + W / 2, y + H * 0.7, x + W / 2, y - H * 0.6);
        const g = c.createLinearGradient(0, y - H * 0.6, 0, y + H);
        k.copy(a).lerp(b, mix);
        g.addColorStop(0, `#${k.clone().multiplyScalar(0.35).getHexString()}`);
        g.addColorStop(0.75, `#${k.getHexString()}`);
        g.addColorStop(1, `#${k.lerp(b, 0.7).getHexString()}`);
        c.fillStyle = g;
        c.fill();
        c.strokeStyle = 'rgba(255,250,235,.4)';
        c.lineWidth = 1.2;
        c.stroke();
      }
  });

/** Stoff aus Schuppen: `base` Grundton, `shine` Farbe der hellen Ränder. Am Rand der Figur wandert der Glanz durch die Farben. */
export function scaleCloth({ base, shine }) {
  const m = new THREE.MeshStandardMaterial({ map: scaleMap(base, shine), roughness: 0.34, metalness: 0.25 });
  m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
  m.bumpMap = m.map;
  m.bumpScale = 1.5;
  m.onBeforeCompile = (s) => {
    s.uniforms.uShine = { value: new THREE.Color(shine) };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uShine;').replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
        { float e = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); totalEmissiveRadiance += diffuseColor.rgb * .22 + (.5 + .5 * cos(6.2831 * (vec3(0., .33, .67) + e * 1.3 + vMapUv.y * .6))) * uShine * e * e * .55; }`,
    );
  };
  m.customProgramCacheKey = () => 'scales';
  return m;
}

/** Zipfel wie die Flosse eines Schleierfischs: oben dicht, zum Saum durchsichtig, mit Adern. */
const finMap = (color, trim) =>
  canvasTexture(1024, 256, (c, r, w, h) => {
    const img = c.createImageData(w, h),
      a = new THREE.Color(color).convertLinearToSRGB(),
      b = new THREE.Color(trim).convertLinearToSRGB();
    for (let x = 0; x < w; x++) {
      const u = x / w,
        end = 0.66 + 0.26 * Math.abs(Math.sin(u * Math.PI * 9)) ** 0.8 + 0.05 * Math.sin(u * Math.PI * 34),
        vein = 0.5 + 0.5 * Math.cos(u * Math.PI * 2 * 46 + 3 * fbm(u * 9, 2, 2, 9));
      for (let y = 0; y < h; y++) {
        const v = y / h,
          i = (y * w + x) * 4,
          t = Math.min(1, Math.max(0, (v - 0.25) / 0.6)),
          rim = Math.max(0, 1 - Math.abs(v - end + 0.025) / 0.022),
          k = 0.8 + 0.35 * vein ** 5;
        for (const [j, n] of ['r', 'g', 'b'].entries())
          img.data[i + j] = 255 * Math.min(1, (a[n] * (1 - t) + b[n] * t) * k + rim * 0.35);
        img.data[i + 3] = v > end ? 0 : 255 * Math.min(1, 0.95 - 0.62 * t + 0.25 * vein ** 5 + rim * 0.5);
      }
    }
    c.putImageData(img, 0, 0);
  });

/** Schleierrock, der im Wasser schwebt. `time` weiterzählen lässt den Saum wallen. */
export function veilSkirt({ color, trim }) {
  const time = { value: 0 },
    geometry = new THREE.CylinderGeometry(0.14, 0.3, 0.5, 72, 12, true).scale(1.06, 1, 0.98),
    material = new THREE.MeshStandardMaterial({
      map: finMap(color, trim),
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      roughness: 0.5,
      emissive: color,
      emissiveIntensity: 0.22,
    });
  material.map.wrapS = THREE.RepeatWrapping;
  material.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
        { float d = 1. - uv.y, a = uv.x * 6.2832; vec2 o = normalize(position.xz + 1e-5); transformed.xz += o * d * d * (.03 * sin(a * 9. + uTime * 1.3) + .035 * sin(a * 3. - uTime * 1.9 + d * 4.)); transformed.y += d * d * .06 * (1. + sin(a * 2. + uTime * 1.6)); }`,
    );
  };
  material.customProgramCacheKey = () => 'veil';
  return { geometry, material, time };
}

/** Gürtel aus Perlen für den Schleierrock. */
export function pearlBelt(color = '#fff0dc') {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0125, 10, 8), new THREE.MeshStandardMaterial({ color, roughness: 0.18, emissive: color, emissiveIntensity: 0.25 }), 38), // prettier-ignore
    o = new THREE.Matrix4();
  for (let i = 0; i < 38; i++) {
    const a = (i / 38) * 6.2832;
    m.setMatrixAt(i, o.makeTranslation(Math.sin(a) * 0.155, 0, Math.cos(a) * 0.141));
  }
  return m;
}

/** Kranz aus Korallenzweigen mit Perlen, sitzt auf dem Kopf der Figur. */
export function createCoralCrown({ color = '#ff7a6b', pearl = '#fff4ea' } = {}) {
  const g = new THREE.Group(),
    coral = new THREE.MeshStandardMaterial({ color, roughness: 0.5, emissive: color, emissiveIntensity: 0.35 }),
    white = new THREE.MeshStandardMaterial({ color: pearl, roughness: 0.15, emissive: pearl, emissiveIntensity: 0.4 }),
    add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, rz, 'YXZ');
      o.castShadow = true;
      g.add(o);
    },
    twig = new THREE.CylinderGeometry(0.0022, 0.0045, 0.05, 5).translate(0, 0.025, 0),
    fork = new THREE.CylinderGeometry(0.0016, 0.0028, 0.024, 5).translate(0, 0.012, 0),
    bead = new THREE.SphereGeometry(0.0085, 12, 8);
  add(new THREE.TorusGeometry(0.099, 0.0042, 6, 40).rotateX(Math.PI / 2).scale(0.95, 1, 1.09), coral, 0, 0, 0);
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.23,
      x = -Math.sin(a) * 0.095,
      z = -Math.cos(a) * 0.108,
      tall = 1.15 - Math.abs(i) * 0.075;
    if (i % 2) add(bead, white, x, 0.006, z);
    else {
      add(twig.clone().scale(1, tall, 1), coral, x, 0, z, -0.25, a, 0);
      for (const s of [-1, 1]) add(fork, coral, x - Math.sin(a) * 0.006, 0.026 * tall, z - Math.cos(a) * 0.006, -0.25, a, s * 0.75); // prettier-ignore
    }
  }
  g.position.y = 0.075;
  g.rotation.x = 0.1;
  return g;
}
