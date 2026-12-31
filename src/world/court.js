import * as THREE from 'three';
import { surfaceMaterial, canvasTexture } from '../core/materials.js';

/** Maße in Metern. Das Netz steht bei z = 0, der Spieler bei positivem z. */
export const COURT = {
  halfLength: 11.885,
  halfWidth: 4.115,
  service: 6.4,
  netCenter: 0.914,
  netPost: 1.07,
  postX: 5.03,
  k: 1,
};
/** Setzt Platzbreite und Netzhöhe in der Mitte für den aktuellen Ort. `k` ist das Verhältnis zur normalen Breite: Ziele, Aufschläge und Kamera richten sich danach. */
export function useCourt({ halfWidth = 4.115, postX = halfWidth + 0.915, netCenter = 0.914 } = {}) {
  Object.assign(COURT, { halfWidth, postX, netCenter, k: halfWidth / 4.115 });
}
export const netHeight = (x) =>
  COURT.netCenter + (COURT.netPost - COURT.netCenter) * Math.min(1, Math.abs(x) / COURT.postX) ** 1.6;

/** GLSL-Funktion `courtLines(p, w)`: Deckung der Linien an Punkt p (x, z). Für jeden Belag benutzbar. `courtLinesWide` macht sie um `e` Meter je Seite breiter. */
export const linesGLSL = (halfWidth = 4.115) => /* glsl */ `
  float courtLinesWide(vec2 p, vec2 w, float e){
    vec2 a = abs(p); float L = 11.885, S = ${halfWidth.toFixed(3)}, V = 6.4, t = .03;
    float m = cov(a.y - L + .02, .05 + e, w.y) * cov(p.x, S + t, w.x);
    m = max(m, cov(a.x - S, t + e, w.x) * cov(p.y, L + t, w.y));
    m = max(m, cov(a.y - V, t + e, w.y) * cov(p.x, S, w.x));
    m = max(m, cov(p.x, t + e, w.x) * cov(p.y, V, w.y));
    m = max(m, cov(p.x, t + e, w.x) * cov(a.y - L + .1, .1, w.y));
    return m;
  }
  float courtLines(vec2 p, vec2 w){ return courtLinesWide(p, w, 0.); }`;
export const LINES_GLSL = linesGLSL();

/** Lässt Netz und Band nachgeben: `object.userData.struck(x, y, dir)` beult sie an dieser Stelle aus, danach schwingen sie aus. */
function flexible(net, band, object) {
  const push = { value: new THREE.Vector3() };
  let since = 9,
    last = 0,
    dir = 1;
  const soften = (m) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uPush = push;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uPush;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvec2 away = (position.xy - uPush.xy) * vec2(1.5, 1.1); transformed.z += uPush.z * exp(-dot(away, away)) * smoothstep(0., .25, position.y);',
        );
    };
  };
  soften(net.material);
  soften(band);
  // Damit weitere Teile am Netz genauso nachgeben, ihre Punkte müssen im selben Raum liegen
  object.userData.soften = soften;
  net.onBeforeRender = () => {
    if (since > 2) return;
    const now = performance.now() / 1000;
    since += Math.min(0.05, now - last);
    last = now;
    push.value.z = since > 2 ? 0 : dir * 0.24 * Math.sin(Math.min(since * 14, 1.57) + Math.max(0, since - 0.112) * 11) * Math.exp(-since * 2.6); // prettier-ignore
  };
  object.userData.struck = (x, y, way) => {
    push.value.set(x, y, 0);
    [since, last, dir] = [0, performance.now() / 1000, way];
  };
}

/** Wie die Maschen geknüpft sind. `c`: Zeichenfläche, `s`: Maschenweite in Pixeln quer und hoch, `r`: Zufall, `wear`: Abnutzung. */
const MESHES = {
  square(c, w, h, [sx, sy], r, wear) {
    for (let x = 0; x <= w; x += sx) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + (r() - 0.5) * wear * 3, h);
      c.stroke();
    }
    for (let y = 0; y <= h; y += sy) {
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) c.lineTo(x, y + (r() - 0.5) * wear * 2.5);
      c.stroke();
    }
  },
  /** Fischernetz: auf der Spitze stehende Maschen mit Knoten, jede hängt ein wenig anders. */
  diamond(c, w, h, [sx, sy], r) {
    const nx = Math.round(w / sx),
      ny = Math.ceil(h / sy) * 2,
      at = [];
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++)
        (at[j] ??= [])[i] = [
          ((i + (j % 2) / 2) * w) / nx + (r() - 0.5) * sx * 0.16,
          (j * sy) / 2 + (r() - 0.5) * sy * 0.14 + Math.sin(i * 0.7) * sy * 0.08,
        ];
    for (let j = 0; j < ny; j++)
      for (let i = 0; i <= nx; i++)
        for (const k of j % 2 ? [i, i + 1] : [i - 1, i]) {
          const a = at[j][i],
            b = at[j + 1][k];
          if (!b) continue;
          c.beginPath();
          c.moveTo(...a);
          // Die Schnur hängt leicht durch
          c.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sy * 0.07, ...b);
          c.stroke();
        }
    for (const row of at)
      for (const [x, y] of row) {
        c.beginPath();
        c.arc(x, y, c.lineWidth * 0.95, 0, 7);
        c.fill();
      }
  },
  /** Saiten wie bei einer Harfe: dicht nebeneinander, dazwischen nur wenige Querstege. */
  strings(c, w, h, [sx]) {
    for (let x = 0, i = 0; x <= w; x += sx, i++) {
      c.globalAlpha = i % 7 ? 0.8 : 1;
      c.fillRect(x, 0, c.lineWidth * (i % 7 ? 0.8 : 1.7), h);
    }
    c.globalAlpha = 1;
    for (const y of [0.34, 0.68]) c.fillRect(0, h * y, w, c.lineWidth * 1.3);
  },
  /** Spitze: Bögen, Blüten und feine Stege wie bei einer Mantilla. */
  lace(c, w, h, [sx, sy]) {
    const flower = (x, y, k) => {
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.ellipse(x + Math.cos(i * 1.047) * k, y + Math.sin(i * 1.047) * k, k * 0.62, k * 0.34, i * 1.047, 0, 7);
        c.stroke();
      }
      c.beginPath();
      c.arc(x, y, k * 0.3, 0, 7);
      c.fill();
    };
    for (let y = sy / 2, j = 0; y < h + sy; y += sy, j++)
      for (let x = j % 2 ? 0 : sx / 2; x <= w + sx; x += sx) {
        flower(x, y, sx * 0.2);
        c.beginPath();
        c.arc(x, y, sx * 0.44, 0, 7);
        c.stroke();
        c.beginPath();
        c.moveTo(x - sx / 2, y - sy / 2);
        c.lineTo(x + sx / 2, y + sy / 2);
        c.moveTo(x + sx / 2, y - sy / 2);
        c.lineTo(x - sx / 2, y + sy / 2);
        c.globalAlpha = 0.55;
        c.stroke();
        c.globalAlpha = 1;
      }
  },
};

/**
 * Netz mit Durchhang. `wear` 0..1 macht es löchrig und schmutzig, `cord` und `band`: Farbe der Schnüre und des Bands oben,
 * `cell`: Weite der Maschen in Metern, `mesh`: wie sie geknüpft sind (`MESHES`), `thick`: Dicke der Schnur in Pixeln.
 * `ribbon`: malt das Band, (c, w, h) für ein Stück, das viermal so lang ist wie hoch, `bandHeight`: seine Höhe, 0 = kein Band, `glow`: so hell leuchtet es im Dunkeln nach.
 * `post: null` lässt die Pfosten weg. Fertige Netze für einzelne Orte stehen in src/assets/nets.js.
 */
export function createNet(
  shared,
  {
    wear = 0.5,
    post = '#5b4a3c',
    postRadius = 0.05,
    cord = '#161818',
    cell = 0.105,
    band = wear ? '#d8d3c4' : '#fbf9f3',
    mesh = 'square',
    thick = 2.2,
    ribbon = null,
    bandHeight = 0.065,
    glow = 0,
  } = {},
) {
  const g = new THREE.Group(),
    seg = 40,
    X = COURT.postX;
  const fine = mesh === 'square' ? 1 : 2;
  const tex = canvasTexture(1024 * fine, 128 * fine, (c, r, w, h) => {
    c.strokeStyle = c.fillStyle = cord;
    c.lineWidth = thick;
    MESHES[mesh](
      c,
      w,
      h,
      [(cell * w) / (2 * X), mesh === 'square' ? (cell * w) / (2 * X) : (cell * h) / 0.94],
      r,
      wear,
    );
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < (wear - 0.4) * 8; i++) {
      c.beginPath();
      c.ellipse(r() * w, h * (0.35 + r() * 0.6), 6 + r() * 14, 5 + r() * 9, r() * 3, 0, 7);
      c.fill();
    }
  });
  const rows = 6;
  const strip = (y0, y1, z = 0) => {
    const p = [],
      uv = [],
      ix = [];
    for (let i = 0; i <= seg; i++) {
      const t = i / seg,
        x = -X + 2 * X * t,
        h = netHeight(x);
      for (let k = 0; k <= rows; k++) {
        p.push(x, y0(h) + ((y1(h) - y0(h)) * k) / rows, z);
        uv.push(t, k / rows);
        if (i === seg || k === rows) continue;
        const a = i * (rows + 1) + k,
          b = a + rows + 1;
        ix.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(ix);
    geo.computeVertexNormals();
    return geo;
  };
  const net = new THREE.Mesh(
    strip(
      () => 0.03,
      (h) => h - 0.03,
    ),
    new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide,
      roughness: 1,
      depthWrite: false,
    }),
  );
  let map = null;
  if (ribbon) {
    map = canvasTexture(256, 64, (c, r, w, h) => ribbon(c, w, h, r));
    map.wrapS = THREE.RepeatWrapping;
    map.repeat.x = Math.round((2 * X) / (4 * bandHeight));
  }
  const bandMat = new THREE.MeshStandardMaterial({
    color: map ? '#ffffff' : band,
    map,
    emissive: '#ffffff',
    emissiveMap: map,
    emissiveIntensity: map ? glow : 0,
    side: THREE.DoubleSide,
    roughness: 0.9,
  });
  flexible(net, bandMat, g);
  for (const z of bandHeight ? [0.012, -0.012] : []) {
    const b = new THREE.Mesh(
      strip(
        (h) => h - bandHeight,
        (h) => h,
        z,
      ),
      bandMat,
    );
    b.castShadow = true;
    g.add(b);
  }
  const strapMat = map
    ? new THREE.MeshStandardMaterial({ color: band, side: THREE.DoubleSide, roughness: 0.9 })
    : bandMat;
  if (map) g.userData.soften(strapMat);
  const strap = new THREE.Mesh(new THREE.PlaneGeometry(0.05, COURT.netCenter), strapMat);
  strap.position.set(0, COURT.netCenter / 2, 0.016);
  g.add(net);
  if (bandHeight) g.add(strap);
  // Mit wear 0 ist alles neu: lackierte Pfosten ohne Rost
  const pm = !wear
    ? new THREE.MeshStandardMaterial({ color: post ?? '#fff', roughness: 0.35 })
    : surfaceMaterial(shared, {
        color: post ?? '#fff',
        roughness: 0.75,
        key: 'post',
        surface:
          'vec4 n = texture2D(uNoise, vWPos.xy * .8 + vWPos.z); col = mix(col, vec3(.23,.09,.035), smoothstep(.45,.6,n.r)); bump = n.b * .004;',
      });
  for (const s of post ? [-1, 1] : []) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(postRadius, postRadius * 1.1, 1.16, 14), pm);
    m.position.set(s * X, 0.58, 0);
    m.castShadow = true;
    g.add(m);
  }
  g.traverse((o) => {
    o.receiveShadow = true;
  });
  return g;
}

/**
 * „Netz“ aus verzinktem Metallgitter: Rahmen aus Rohr, dazwischen Stäbe, alle `span` Meter ein Pfosten auf einer Fußplatte.
 * Es hängt nicht durch, der Ort setzt deshalb `court.netCenter` auf 1.07.
 */
const FOOT = 0.17;
export function createGridNet({ color = '#b9c0c6', post = '#7d868d', span = 1.9 } = {}) {
  const g = new THREE.Group(),
    body = new THREE.Group(),
    X = COURT.postX,
    H = COURT.netPost,
    metal = (c, roughness = 0.38) => new THREE.MeshStandardMaterial({ color: c, roughness, metalness: 0.55 }),
    add = (geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      body.add(m);
    },
    n = Math.round((2 * X) / span),
    w = (2 * X) / n,
    frame = metal(color),
    dark = metal(post);
  // Gitterstäbe als Textur: Aus der Ferne bleiben sie ruhig, statt zu flimmern
  const CELL = [0.075, 0.15],
    bars = canvasTexture(128, 256, (c, r, W, L) => {
      const across = c.createLinearGradient(0, 0, W, 0);
      for (const [t, l] of [
        [0, 0.96],
        [0.1, 0.55],
        [0.9, 0.42],
        [1, 0.9],
      ])
        across.addColorStop(t, `rgb(${[l, l, l].map((k) => Math.round(k * 255)).join()})`);
      c.fillStyle = across;
      c.fillRect(0, 0, 12, L);
      c.fillRect(W - 12, 0, 12, L);
      c.fillStyle = '#e4e8ea';
      c.fillRect(0, 0, W, 12);
      c.fillStyle = '#8b9196';
      c.fillRect(0, L - 12, W, 12);
    });
  bars.wrapS = bars.wrapT = THREE.RepeatWrapping;
  bars.repeat.set((2 * X) / CELL[0], (H - 0.12) / CELL[1]);
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * X, H - 0.12),
    new THREE.MeshStandardMaterial({
      map: bars,
      color,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      roughness: 0.4,
      metalness: 0.4,
    }),
  );
  sheet.position.y = H / 2 + 0.03;
  body.add(sheet);
  const pipe = (r, l) => new THREE.CylinderGeometry(r, r, l, 12).rotateZ(Math.PI / 2);
  add(pipe(0.024, 2 * X), frame, 0, H - 0.024);
  add(pipe(0.016, 2 * X), frame, 0, H * 0.52);
  add(pipe(0.02, 2 * X), frame, 0, 0.09);
  for (let i = 0; i <= n; i++) {
    const x = -X + i * w;
    add(new THREE.CylinderGeometry(0.026, 0.026, H, 12), dark, x, H / 2);
    add(new THREE.BoxGeometry(0.16, 0.02, 0.34), dark, x, 0.01);
  }
  g.add(body);
  g.userData.tilt = (angle, way) => {
    // Es kippt über die vordere Kante seiner Füße
    body.position.set(0, FOOT * Math.sin(angle), way * FOOT * (1 - Math.cos(angle)));
    body.rotation.x = way * angle;
  };
  /** Wo die obere Stange bei dieser Neigung liegt: [Höhe, Abstand von der Netzlinie]. */
  g.userData.rail = (angle) => [
    H * Math.cos(angle) + FOOT * Math.sin(angle),
    H * Math.sin(angle) + FOOT * (1 - Math.cos(angle)),
  ];
  return g;
}
