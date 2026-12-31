import * as THREE from 'three';
import { canvasTexture } from '../core/materials.js';
import { COURT, createNet, netHeight } from '../world/court.js';
import { createGlow } from './glow.js';

/** Tennisnetz aus Lichterketten: Lämpchen sitzen auf den Kreuzungen der Kabel, oben läuft eine dichte warme Reihe entlang. Es beult sich aus wie ein gewöhnliches Netz. */
export function createLightNet(
  shared,
  {
    post = '#2c4a40',
    colors = ['#ff2a1c', '#ffc46a', '#18c94a', '#ff8a1e', '#2f78ff', '#ffc46a'],
    gap = [0.17, 0.17],
    size = 0.025,
  } = {},
) {
  const g = createNet(shared, { wear: 0, post, cord: '#24452f', band: '#2c5238', cell: 0.17 }),
    bulbs = [],
    warm = new THREE.Color('#ffd79a'),
    tones = colors.map((c) => new THREE.Color(c)),
    X = COURT.postX - 0.08,
    n = Math.round((2 * X) / gap[0]);
  for (let i = 0; i <= n; i++) {
    const x = -X + (i / n) * 2 * X,
      top = netHeight(x) - 0.09,
      rows = Math.floor((top - 0.08) / gap[1]);
    // Jede zweite Kreuzung, reihum versetzt
    for (let k = i % 2; k <= rows; k += 2) bulbs.push([x, 0.1 + (k / rows) * (top - 0.13), 0, tones[(((i + k) / 2) * 5 + k) % tones.length], size]); // prettier-ignore
  }
  const edge = Math.round((2 * X) / 0.14);
  for (let i = 0; i <= edge; i++) {
    const x = -X + (i / edge) * 2 * X;
    bulbs.push([x, netHeight(x) + 0.004, 0, warm, size]);
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 13; i++)
      bulbs.push([s * COURT.postX + Math.cos(i * 1.9) * 0.062, 0.1 + i * 0.083, Math.sin(i * 1.9) * 0.062, warm, size]);

  // Alle Lämpchen in einem Netz, damit sie mit den Kabeln nachgeben
  const ball = new THREE.IcosahedronGeometry(1, 1),
    m = ball.attributes.position.count,
    at = new Float32Array(bulbs.length * m * 3),
    color = new Float32Array(at.length),
    beat = new Float32Array(bulbs.length * m);
  bulbs.forEach(([x, y, z, c, s], i) => {
    for (let k = 0; k < m; k++) {
      const j = i * m + k;
      at.set([x + ball.attributes.position.getX(k) * s, y + ball.attributes.position.getY(k) * s * 1.35, z + ball.attributes.position.getZ(k) * s], j * 3); // prettier-ignore
      color.set([c.r, c.g, c.b], j * 3);
      beat[j] = i * 2.4;
    }
  });
  const geo = new THREE.BufferGeometry(),
    time = { value: 0 },
    mat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geo.setAttribute('beat', new THREE.BufferAttribute(beat, 1));
  g.userData.soften(mat);
  const bend = mat.onBeforeCompile;
  mat.onBeforeCompile = (s) => {
    bend(s);
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float beat; uniform float uTime;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor *= 1.05 + .4 * sin(uTime * 1.7 + beat);');
  };
  mat.customProgramCacheKey = () => 'light-net';
  const mesh = new THREE.Mesh(geo, mat);
  g.add(mesh);
  for (const c of [...new Set(tones.map((t) => t.getStyle()))])
    g.add(createGlow(bulbs.filter((b) => b[3] !== warm && b[3].getStyle() === c), { color: c, size: 0.5, strength: 0.6 })); // prettier-ignore
  g.add(
    createGlow(
      bulbs.filter((b) => b[3] === warm),
      { color: '#ffc987', size: 0.36, strength: 0.32 },
    ),
  );
  // Schein auf dem Boden beiderseits. Punktlichter gäben hier harte Glanzflecken
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * COURT.postX + 1.6, 3.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(256, 64, (c) => {
        const img = c.createImageData(256, 64);
        for (let y = 0; y < 64; y++)
          for (let x = 0; x < 256; x++) {
            const u = Math.min(1, (128 - Math.abs(x - 127.5)) / 26),
              v = 1 - Math.abs(y - 31.5) / 32,
              k = u * u * (3 - 2 * u) * v * v;
            img.data.set([255 * k, 176 * k, 96 * k, 255], (y * 256 + x) * 4);
          }
        c.putImageData(img, 0, 0);
      }),
      color: new THREE.Color('#ffffff').multiplyScalar(0.42),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  pool.position.y = 0.012;
  g.add(pool);
  return {
    object: g,
    update(t) {
      time.value = t;
    },
  };
}
