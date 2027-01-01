import { roomMaterial, VISITOR_GLSL } from '../interiors.js';
import * as THREE from 'three';
import { surfaceMaterial, canvasTexture } from '../../core/materials.js';
import { vitrines } from './vitrines.js';

/** `vM` sind Meter auf der Fläche (x entlang der Fassade, y nach oben). */
const M = { vertexColors: true, vertexPars: 'varying vec2 vM;', vertex: 'vM = uv;', pars: 'varying vec2 vM;' };

/** Schilder: Zeile i der Textur trägt den Text i. */
export const SIGN_ROWS = 16;
function signTexture(signs) {
  return canvasTexture(1024, SIGN_ROWS * 96, (g) => {
    signs.forEach(([text, bg, fg, font = 'Georgia, "Times New Roman", serif'], i) => {
      g.fillStyle = bg;
      g.fillRect(0, i * 96, 1024, 96);
      g.strokeStyle = fg;
      g.globalAlpha = 0.55;
      g.lineWidth = 3;
      g.strokeRect(12, i * 96 + 9, 1000, 78);
      g.globalAlpha = 1;
      g.fillStyle = fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 58px ${font}`;
      g.fillText(text, 512, i * 96 + 50, 940);
    });
  });
}

/** Materialien für Häuserzeilen. `lit` 0..1: wie stark Fenster und Laternen leuchten. */
export function streetMaterials(shared, { signs = [], lit = 0, style = 'home' } = {}) {
  const glow = (intensity) => ({ emissive: '#ffb765', emissiveIntensity: intensity }),
    show = signs.length ? vitrines() : null,
    names = signTexture(signs);
  const rails = canvasTexture(256, 128, (g, q, w, h) => {
    g.strokeStyle = g.fillStyle = '#1b1c1f';
    g.lineWidth = 6;
    for (let x = 16; x < w; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    g.fillRect(0, 0, w, 9);
    g.fillRect(0, h - 14, w, 7);
    g.lineWidth = 4;
    for (let x = 32; x < w; x += 64) {
      g.beginPath();
      g.arc(x, 30, 11, 0, 7);
      g.stroke();
    }
  });
  rails.wrapS = THREE.RepeatWrapping;
  return {
    // behauener Sandstein mit Fugen, Ruß und Regenspuren
    stone: surfaceMaterial(shared, {
      ...M,
      roughness: 0.92,
      key: 'street-stone',
      surface: /* glsl */ `
      float row = floor(vM.y / .34), sh = fract(row * .37 + .13 * sin(row * 3.)); vec2 b = vec2(vM.x / .78 + sh, vM.y / .34), bf = fract(b); float id = fract(sin(dot(floor(b), vec2(12.98, 78.2))) * 43758.5), id2 = fract(id * 57.3);
      vec2 w = fwidth(vM) + .002; vec2 e = vec2(min(bf.x, 1. - bf.x) * .78, min(bf.y, 1. - bf.y) * .34); float nearF = smoothstep(.09, .02, max(w.x, w.y)); float joint = max(1. - smoothstep(.006, .02 + w.x, e.x), 1. - smoothstep(.006, .02 + w.y, e.y)) * nearF;
      vec4 n = texture2D(uNoise, vM * .07 + vWPos.zx * .01), f = texture2D(uNoise, vM * .6), s = texture2D(uNoise, vec2(vM.x * .5, vM.y * .03));
      col *= .72 + .36 * id + .22 * (f.r - .5); col = mix(col, col * vec3(1.12, .92, .74), id2 * .45); col = mix(col, col * vec3(.36, .33, .32), smoothstep(.48, .78, n.r * .6 + s.g * .45) * .75);
      col *= 1. - joint * .45; col *= 1. - uWet * .3; col = mix(col, vec3(.8,.83,.88), uSnow * smoothstep(.5, .8, vWNor.y)); rough = .92 - uWet * .3; bump = (f.g * .012 + id * .008 - joint * .014) * nearF;`,
    }),
    // gestrichener Putz
    render: surfaceMaterial(shared, {
      ...M,
      roughness: 0.8,
      key: 'street-render',
      surface: /* glsl */ `
      vec4 n = texture2D(uNoise, vM * .09 + vWPos.zx * .013), f = texture2D(uNoise, vM * .8), s = texture2D(uNoise, vec2(vM.x * .8, vM.y * .05));
      col *= .8 + .26 * n.r + .16 * (f.b - .5); col *= 1. - .07 * smoothstep(.5, .7, texture2D(uNoise, vM * vec2(.3, .22) + 3.).g) * smoothstep(.12, .03, fwidth(vM.x)); col *= .93 + .07 * smoothstep(0., 2.5, vM.y); col = mix(col, col * vec3(.62, .58, .5), smoothstep(.5, .85, s.r * .75 + n.g * .27) * .5); col *= 1. - uWet * .22; col = mix(col, vec3(.8,.83,.88), uSnow * smoothstep(.5, .8, vWNor.y)); rough = .8 - uWet * .3; bump = f.b * .006 + texture2D(uNoise, vM * 2.6).r * .003;`,
    }),
    // lackiertes Holz an Läden und Fenstern
    wood: surfaceMaterial(shared, {
      ...M,
      roughness: 0.38,
      key: 'street-wood',
      surface:
        'vec4 n = texture2D(uNoise, vM * vec2(.9, .25)); col *= .84 + .28 * n.r; rough = .3 + .3 * n.g; bump = n.b * .001;',
    }),
    slate: surfaceMaterial(shared, {
      ...M,
      roughness: 0.6,
      key: 'street-slate',
      surface: /* glsl */ `
      float row = floor(vM.y / .24); vec2 b = vec2(vM.x / .3 + mod(row, 2.) * .5, vM.y / .24), bf = fract(b); float id = fract(sin(dot(floor(b), vec2(12.98, 78.2))) * 43758.5); col *= .6 + .7 * id * .6 + .3 * texture2D(uNoise, vM * .1).r; col *= .65 + .35 * smoothstep(0., .18, min(bf.y, min(bf.x, 1. - bf.x) * 1.4));
      col = mix(col, vec3(.8,.83,.88), uSnow * .85); rough = .55 - uWet * .3; bump = -bf.y * .012;`,
    }),
    flags: surfaceMaterial(shared, {
      ...M,
      roughness: 0.85,
      key: 'street-flags',
      surface: /* glsl */ `
      float row = floor(vM.y / .62); vec2 b = vec2(vM.x / .9 + fract(row * .41), vM.y / .62), bf = fract(b), w = fwidth(vM) + .002; float id = fract(sin(dot(floor(b), vec2(12.98, 78.2))) * 43758.5), nearF = smoothstep(.12, .03, max(w.x, w.y)); float j = 1. - smoothstep(.006, .018 + max(w.x, w.y), min(min(bf.x, 1. - bf.x) * .9, min(bf.y, 1. - bf.y) * .62));
      vec4 n = texture2D(uNoise, vM * .13), f = texture2D(uNoise, vM * .7); col *= .7 + .3 * id + .4 * (n.r - .3) + .1 * f.r; col *= 1. - j * .55 * nearF; col *= 1. - uWet * .4; col = mix(col, vec3(.8,.83,.88), uSnow * smoothstep(.36, .6, n.r) * .85); rough = mix(.85, .2, uWet * smoothstep(.45, .6, n.g)); bump = (f.b * .003 - j * .008) * nearF;`,
    }),
    iron: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.4 }),
    cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    // Scheiben und Sprossen bleiben im Batch. Die Räume benutzen dieselbe Textur.
    glass: roomMaterial(shared, style, lit, 0),
    glassLit: roomMaterial(shared, style, lit, 1),
    attic: roomMaterial(shared, style === 'office' ? 'office' : 'attic', lit),
    lamp: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, ...glow(lit * 5) }),
    vitrine: show && shopGlass(shared, show, lit),
    sign: new THREE.MeshStandardMaterial({ map: names, roughness: 0.5 }),
    rails: new THREE.MeshStandardMaterial({
      map: rails,
      transparent: true,
      alphaTest: 0.2,
      side: THREE.DoubleSide,
      roughness: 0.5,
    }),
  };
}

function shopGlass(shared, show, lit) {
  const m = surfaceMaterial(shared, {
    key: 'schaufenster',
    vertexColors: true,
    roughness: 0.27,
    envMapIntensity: 0.22,
    uniforms: { uShow: { value: show }, uNight: { value: lit } },
    vertexPars: 'varying vec2 vShelf;',
    vertex: 'vShelf=uv;',
    pars: VISITOR_GLSL + 'varying vec2 vShelf;uniform sampler2D uShow;uniform float uNight;',
    surface: `
   vec3 goods=texture2D(uShow,vShelf).rgb;
   float id=col.r;
   vec2 p=fract(vShelf*vec2(4.,2.));
   float shadow=col.g>.1?visitor(p,id,max(1.,col.g),.021):0.;
   float dim=.94+.06*smoothstep(-.4,.4,sin(uTime*.094+id*64.));
   vec3 view=normalize(cameraPosition-vWPos);
   float shine=pow(1.-min(1.,abs(dot(view,normalize(vWNor)))),3.);
   totalEmissiveRadiance+=goods*(.54+uNight*.85)*dim*(1.-shadow*.83);
   col=vec3(.031,.044,.056)+vec3(.11,.14,.17)*shine;`,
  });
  m.name = 'Edinburgh/Auslage';
  m.shopAtlas = show;
  return m;
}
