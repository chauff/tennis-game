import * as THREE from 'three';
import { unzlibSync } from 'three/addons/libs/fflate.module.js';
import { DATA, PICTURES, TOC, UNIT } from './data.js';

/**
 * Zwei echte Körper (f und m) mit Haaren, Kleidung und Schuhen. Die Daten stehen gepackt in data.js, erzeugt von tools/mensch/bauen.py aus freien MakeHuman-Daten (CC0, siehe LICENSE.txt).
 * Ein Teil hat Punkte je Körper und dazu Dreiecke, Texturkoordinaten, Knochen und Gewichte, die beide Körper teilen.
 */
let bytes;
const lists = new Map();
/** Liest eine Zahlenreihe. Gespeichert sind Unterschiede zum vorigen Wert, Spalte für Spalte, bei zwei Bytes erst alle unteren. */
function list(name) {
  if (lists.has(name)) return lists.get(name);
  bytes ??= unzlibSync(Uint8Array.from(atob(DATA), (c) => c.charCodeAt(0)));
  const [start, count, width, size] = TOC[name],
    n = count * width,
    out = size === 1 ? new Uint8Array(n) : new Uint16Array(n);
  for (let k = 0; k < width; k++) {
    let last = 0;
    for (let i = 0; i < count; i++) {
      const at = start + k * count + i;
      last += size === 1 ? bytes[at] : bytes[at] | (bytes[at + n] << 8);
      out[i * width + k] = last;
    }
  }
  lists.set(name, out);
  return out;
}

/** Ein Teil, z. B. 'body', 'tee' oder 'ponytail': { points, tri, own, uv, bone, weight }. `points` ist eine eigene Kopie in Metern, `own` ordnet jedem Texturpunkt seinen Körperpunkt zu. */
export function part(name, sex) {
  const raw = list(`${name}.${sex}`),
    points = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) points[i] = (raw[i] - 32768) * UNIT;
  const uv = list(`${name}.uv`);
  return {
    points,
    tri: list(`${name}.tri`),
    own: list(`${name}.own`),
    uv: Float32Array.from(uv, (v) => v / 65535),
    bone: list(`${name}.bone`),
    weight: list(`${name}.weight`),
  };
}

const textures = new Map();
/** Bild zu einem Teil, geteilt von allen Figuren. `plain`: Zahlen statt Farben, z. B. Falten. */
export function picture(name, plain = false) {
  if (!textures.has(name)) {
    const t = new THREE.Texture();
    t.colorSpace = plain ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.userData.shared = true;
    textures.set(name, t);
    const image = new Image();
    image.src = PICTURES[name];
    t.ready = image.decode().then(() => {
      t.image = image;
      t.needsUpdate = true;
    });
  }
  return textures.get(name);
}
const PLAIN = /Folds$/;
/** Lädt alle Bilder, bevor die erste Figur auftritt. */
export const preload = () => Promise.all(Object.keys(PICTURES).map((k) => picture(k, PLAIN.test(k)).ready));
