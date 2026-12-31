/**
 * Grafikstufen. Beim Start wird die Grafikkarte erkannt und kurz gemessen, daraus folgt die Stufe.
 * Bausteine lesen ihre Werte aus `quality`, zum Beispiel `quality.trees` oder `quality.shadow`. Neue Stellschraube: hier in allen Stufen eintragen.
 *
 * pixels    höchstens so viele Bildpunkte (Millionen), egal wie groß der Bildschirm ist
 * msaa      Kantenglättung            shadow   Größe der Schattenkarte
 * shadowEvery  Schatten nur in jedem n-ten Bild neu
 * mirror    Größe der Wasserspiegelung, mirrorEvery: nur in jedem n-ten Bild neu
 * trees     Anteil der fernen Bäume    grid     Feinheit von Gelände und Felsen
 * scatter   Anteil von Halmen, Blättern, Steinchen, Tropfen
 * anisotropy  Schärfe schräger Flächen   glow   Lichthöfe um Lampen
 * clouds    Feinheit der Wolken: 1 = zwei Reihen am Horizont, kein wandernder Schatten, 2 = drei Reihen und Schatten über Land und Wasser
 * post      Nachbearbeitung (src/core/post.js), corners: dazu weiche Schatten in Ecken
 */
export const LEVELS = {
  niedrig: {
    label: 'Niedrig',
    pixels: 0.8,
    msaa: false,
    shadow: 1024,
    shadowEvery: 2,
    mirror: 256,
    mirrorEvery: 4,
    trees: 0.35,
    grid: 0.55,
    scatter: 0.4,
    anisotropy: 1,
    glow: false,
    clouds: 1,
    post: false,
    corners: false,
  },
  mittel: {
    label: 'Mittel',
    pixels: 1.7,
    msaa: true,
    shadow: 1536,
    shadowEvery: 2,
    mirror: 512,
    mirrorEvery: 3,
    trees: 0.65,
    grid: 0.75,
    scatter: 0.7,
    anisotropy: 4,
    glow: true,
    clouds: 2,
    post: true,
    corners: false,
  },
  hoch: {
    label: 'Hoch',
    pixels: 3.4,
    msaa: true,
    shadow: 2048,
    shadowEvery: 1,
    mirror: 1024,
    mirrorEvery: 2,
    trees: 1,
    grid: 1,
    scatter: 1,
    anisotropy: 8,
    glow: true,
    clouds: 2,
    post: true,
    corners: true,
  },
  maximal: {
    label: 'Maximal',
    pixels: 6.5,
    msaa: true,
    shadow: 4096,
    shadowEvery: 1,
    mirror: 1536,
    mirrorEvery: 1,
    trees: 1,
    grid: 1,
    scatter: 1,
    anisotropy: 16,
    glow: true,
    clouds: 2,
    post: true,
    corners: true,
  },
};
export const ORDER = Object.keys(LEVELS);
const KEY = 'tennis-rundreise-grafik';

/** Die gerade gültigen Werte. */
export const quality = { level: 'hoch', auto: true, gpu: '', ...LEVELS.hoch };

/** Nimmt von einer Liste einen gleichmäßig verteilten Anteil. */
export const thin = (list, share) => (share >= 1 ? list : list.filter((_, i) => (i * 0.618034) % 1 < share));

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/i;
/** Stufe nach dem Namen der Grafikkarte, `null` wenn der Name nichts verrät. */
export function levelByName(name) {
  if (!name) return null;
  if (SOFTWARE.test(name)) return 'niedrig';
  const apple = name.match(/apple m(\d+)\s*(pro|max|ultra)?/i);
  if (apple) return apple[2] && (+apple[1] > 1 || !/pro/i.test(apple[2])) ? 'maximal' : 'hoch';
  if (/rtx\s*(a?[2-9]\d{3}|pro)|radeon\s*rx\s*([6-9]\d{3})|gtx\s*(1080|1070)/i.test(name))
    return /laptop|mobile|max-q/i.test(name) ? 'hoch' : 'maximal';
  if (/gtx|radeon\s*(rx|pro)|quadro|\barc\b|iris\s*xe/i.test(name)) return /iris\s*xe/i.test(name) ? 'mittel' : 'hoch';
  if (/adreno.*\b(7[3-9]\d|8\d\d)|immortalis/i.test(name)) return 'mittel';
  if (/intel|uhd|hd graphics|iris|adreno|mali|powervr|videocore|geforce\s*(mx|[2-9]\d\dm)/i.test(name))
    return /iris/i.test(name) ? 'mittel' : 'niedrig';
  return null;
}
/** Stufe nach gemessener Rechenleistung (grob in GFLOPS). */
export const levelByScore = (score) =>
  score < 60 ? 'niedrig' : score < 320 ? 'mittel' : score < 2600 ? 'hoch' : 'maximal';

/** Lässt die Grafikkarte kurz rechnen, höchstens etwa 60 ms lang. */
function measure(gl) {
  const make = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    },
    p = gl.createProgram();
  gl.attachShader(
    p,
    make(
      gl.VERTEX_SHADER,
      '#version 300 es\nvoid main(){ gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }',
    ),
  );
  gl.attachShader(
    p,
    make(
      gl.FRAGMENT_SHADER,
      '#version 300 es\nprecision highp float; out vec4 o; void main(){ vec4 a = gl_FragCoord.xyxy * .001, b = a.wzyx; for (int i = 0; i < 64; i++) { a = a * b + .31; b = b * a - .27; a = fract(a); } o = a + b; }',
    ),
  );
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p);
  gl.viewport(0, 0, 256, 256);
  const px = new Uint8Array(4),
    done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  done();
  const start = performance.now();
  let best = 0;
  for (let n = 1; n <= 4096; n *= 4) {
    const t = performance.now();
    for (let i = 0; i < n; i++) gl.drawArrays(gl.TRIANGLES, 0, 3);
    done();
    const ms = performance.now() - t;
    if (ms > 0.3) best = Math.max(best, (n * 256 * 256 * 64 * 20) / ms / 1e6);
    if (ms > 12 || performance.now() - start > 40) break;
  }
  return best || null;
}

/** Erkennt die Grafikkarte auf einer eigenen kleinen Leinwand. `webgl: false`, wenn der Browser kein 3D kann. */
export function detectGPU() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const gl = c.getContext('webgl2', { powerPreference: 'high-performance' });
  if (!gl) return { webgl: false };
  let name = '';
  try {
    const e = gl.getExtension('WEBGL_debug_renderer_info');
    name = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  } catch {
    /* manche Browser verraten den Namen nicht */
  }
  let score = null;
  try {
    if (!SOFTWARE.test(name)) score = measure(gl);
  } catch {
    /* dann entscheidet der Name */
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return { webgl: true, name, score };
}
/** Der Name gibt die Richtung vor. Ist er unbekannt, zählt die Messung, und Telefone bekommen nie mehr als „Mittel“. */
export function chooseLevel({ name, score }, { phone = false } = {}) {
  let level = levelByName(name) ?? (score ? levelByScore(score) : 'mittel');
  if (level === 'maximal' && score && score < 300) level = 'hoch';
  if (level === 'niedrig' && score && score > 500) level = 'mittel';
  return phone && ORDER.indexOf(level) > 1 ? 'mittel' : level;
}

const apply = (level) => Object.assign(quality, LEVELS[level], { level });
const read = (storage) => {
  try {
    return JSON.parse(storage?.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
};
const write = (storage, v) => {
  try {
    storage?.setItem(KEY, JSON.stringify(v));
  } catch {
    /* dann wird beim nächsten Mal neu gemessen */
  }
};

/** Beim Start aufrufen. Gibt zurück, was erkannt wurde. */
export function setupQuality(storage) {
  const found = detectGPU(),
    saved = read(storage),
    phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
  quality.gpu = found.name ?? '';
  quality.storage = storage;
  if (!found.webgl) return found;
  quality.found = chooseLevel(found, { phone });
  quality.auto = !LEVELS[saved.fixed];
  // Kam dieselbe Grafikkarte beim letzten Mal nicht mit, geht es gleich eine Stufe tiefer los
  const learned =
    saved.gpu === found.name && LEVELS[saved.learned] && ORDER.indexOf(saved.learned) < ORDER.indexOf(quality.found)
      ? saved.learned
      : quality.found;
  quality.found = learned;
  quality.fixed = saved.fixed;
  apply(quality.auto ? learned : saved.fixed);
  return found;
}
/** Auswahl des Spielers: eine Stufe oder 'auto'. Gilt ab dem nächsten Aufbau. */
export function setLevel(level) {
  quality.auto = !LEVELS[level];
  quality.fixed = level;
  apply(quality.auto ? quality.found : level);
  write(quality.storage, quality.auto ? {} : { fixed: level });
}
/** Schonender Aufbau für einen Ort, der zuletzt hängen blieb: niedrigste Stufe, und was sich verformt, bleibt stehen (`quality.still`). */
export function careful(on) {
  quality.still = !!on;
  if (on) apply('niedrig');
  else if (quality.found) apply(quality.auto ? quality.found : (quality.fixed ?? quality.level));
}
/** Eine Stufe tiefer, wenn das Gerät trotz kleinerem Bild nicht mitkommt. `force`: auch gegen die Wahl des Spielers, weil die Grafikkarte aufgegeben hat. */
export function demote(force = false) {
  const i = ORDER.indexOf(quality.level);
  if (i <= 0 || (!quality.auto && !force)) return false;
  if (!quality.auto) {
    setLevel(ORDER[i - 1]);
    return true;
  }
  quality.found = ORDER[i - 1];
  apply(quality.found);
  write(quality.storage, { gpu: quality.gpu, learned: quality.found });
  return true;
}
