import * as THREE from 'three';
import { canvasTexture, surfaceMaterial } from '../core/materials.js';

// Änderung: Jeder Raum gehört zu einer Öffnung. Sprossen, Vorhänge und Licht teilen sich dieselbe Uhr.
export const rooms = {
  home: [0, 8],
  cabin: [8, 4],
  hotel: [12, 4],
  office: [16, 4],
  gallery: [20, 2],
  tower: [22, 2],
  coach: [24, 2],
  monastery: [26, 2],
  stair: [28, 1],
  sauna: [29, 1],
  chapel: [30, 1],
  attic: [31, 1],
};

// Die oberen vier Reihen zeigen die Rückwand, die unteren vier den Vordergrund mit freiem Durchblick.
function drawRoom(g, r, i, front) {
  const wood = ['#553932', '#463636', '#69432e', '#49312a'][i % 4];
  const accent = ['#377170', '#ad664e', '#47627b', '#63714d', '#875368', '#bc8b42'][i % 6];
  function rect(c, x, y, w, h, rad = 0) {
    g.fillStyle = c;
    if (!rad) g.fillRect(x, y, w, h);
    else {
      g.beginPath();
      g.roundRect(x, y, w, h, rad);
      g.fill();
    }
  }
  function oval(c, x, y, w, h, a = 0) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, w, h, a, 0, Math.PI * 2);
    g.fill();
  }
  function glow(x, y, radius) {
    const light = g.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, '#fff6cdef');
    light.addColorStop(0.38, '#ffe9b680');
    light.addColorStop(1, '#ffdea000');
    rect(light, 0, 0, 256, 320);
  }
  function picture(x, y, w, h) {
    rect('#271b1c50', x + 3, y + 6, w, h);
    rect(wood, x, y, w, h);
    rect('#e4bb77', x + 3, y + 3, w - 6, h - 6);
    rect('#efdebc', x + 5, y + 5, w - 10, h - 10);
    g.save();
    g.translate(x + 10, y + 10);
    g.scale((w - 20) / 100, (h - 20) / 80);
    rect('#98b5bc', 0, 0, 100, 80);
    oval('#f5ce92', 66, 25, 11, 11);
    for (const [k, c] of ['#81898b', '#435e66', '#304848'].entries()) {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, 80);
      for (let j = 0; j <= 5; j++) g.lineTo(j * 20, 24 + 16 * k + r() * 17);
      g.lineTo(100, 80);
      g.fill();
    }
    g.restore();
  }
  function plant(x, y, s) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    for (let j = 0; j < 12; j++) {
      const a = (r() - 0.5) * 2.5;
      oval(
        ['#2c4941', '#557652', '#859046'][j % 3],
        Math.sin(a) * 26,
        -19 - Math.cos(a) * (15 + r() * 18),
        5 + r() * 4,
        16 + r() * 14,
        a,
      );
    }
    rect('#af7355', -15, -22, 30, 22, 4);
    rect('#e3ab77', -17, -24, 34, 6, 2);
    rect('#70433665', -15, -18, 10, 18);
    g.restore();
  }
  function shelf(x, y, w, rows) {
    rect(wood, x, y, w, rows * 42 + 8);
    for (let j = 0; j < rows; j++) {
      const base = y + 42 * (j + 1);
      rect('#2f2424', x + 5, base - 36, w - 10, 36);
      for (let a = x + 6; a < x + w - 16;) {
        const h = 21 + r() * 14,
          d = 4 + r() * 6;
        rect([accent, '#c38b50', '#737754', '#d6ba92', '#733f37', '#475a67'][Math.floor(r() * 6)], a, base - h, d, h);
        rect('#f1cf9088', a, base - h + 5, d, 2);
        a += d + 1;
      }
      rect('#b58156', x + 2, base, w - 4, 2);
    }
  }
  function pendant(x, y) {
    rect(wood, x - 1, 0, 2, y);
    rect('#926539', x - 6, y - 6, 12, 10);
    oval('#ffe6ab', x, y + 11, 21, 15);
    rect('#fff7d9', x - 23, y + 8, 46, 9, 4);
  }
  function lamp(x, y) {
    oval(wood, x, y - 3, 17, 4);
    rect('#805637', x - 2, y - 58, 4, 54);
    oval(accent, x, y - 17, 11, 13);
    rect('#ffe7ad', x - 20, y - 66, 40, 26, 6);
    rect('#fff7db', x - 21, y - 44, 42, 5, 2);
  }
  const timber = (i >= 8 && i < 12) || i === 29 || i === 31,
    train = i === 24 || i === 25;
  if (!front) {
    const wall = g.createLinearGradient(0, 0, 0, 320);
    wall.addColorStop(0, '#584134');
    wall.addColorStop(0.3, timber ? '#bc8555' : ['#c1aa91', '#bea587', '#abc0ad', '#b4a290'][i % 4]);
    wall.addColorStop(1, '#826550');
    rect(wall, 0, 0, 256, 320);
    if (timber)
      for (let y = 0; y < 320; y += 23) {
        rect('#42261966', 0, y, 256, 2);
        rect('#ffefc422', 0, y + 2, 256, 2);
      }
    rect(wood, 0, 0, 256, 27);
    rect('#e2bd85', 0, 27, 256, 4);
    rect(wood, 0, 223, 256, 97);
    rect('#be935e', 0, 220, 256, 5);
    for (let x = 0; x < 256; x += 32) rect('#24181850', x, 228, 3, 92);
    if (i === 28) {
      for (let j = 0; j < 12; j++) {
        rect(wood, j * 22, 265 - j * 16, 22, 90);
        rect('#ae8963', j * 22, 263 - j * 16, 24, 4);
        rect(wood, j * 22, 185 - j * 16, 4, 80);
      }
      g.save();
      g.translate(0, 188);
      g.rotate(-0.63);
      rect(wood, 0, 0, 340, 9);
      g.restore();
    } else if (i === 29) {
      for (const y of [177, 245]) {
        rect('#4f392e', 0, y, 256, 50);
        rect('#d29c62', 0, y, 256, 12);
      }
    } else if (i === 30) {
      for (let k = 0; k < 6; k++)
        for (let j = 0; j < 8; j++) {
          const x = 28 + j * 29,
            y = 47 + k * 41;
          rect(['#44607e', '#cbac69', '#709490', '#884f4f'][(j + k) % 4], x - 13, y - 19, 25, 38);
          oval('#e3c78c', x, y, 6, 9);
        }
    } else if (i === 20 || i === 21) {
      picture(45, 76, 166, 121);
    } else if (train) {
      rect(wood, 0, 0, 256, 320);
      rect('#986844', 25, 38, 206, 173, 10);
      picture(71, 73, 114, 92);
      for (const x of [13, 239]) rect('#bf985e', x, 0, 3, 320);
    } else if (i === 26 || i === 27) {
      shelf(135, 135, 90, 2);
      rect(wood, 75, 81, 6, 67);
      rect(wood, 56, 100, 44, 6);
    } else if (i % 4 === 0 || i === 22 || i === 17) {
      shelf(18, 68, 108, 4);
      picture(144, 83, 84, 108);
    } else {
      picture(30, 69, 117, 95);
      if (i % 2) shelf(165, 103, 84, 3);
      else {
        rect(wood, 142, 201, 114, 66);
        plant(202, 201, 1.05);
      }
    }
    glow(66 + 32 * (i % 5), 95, 165);
    if (i % 2 === 0 && i !== 30) pendant(i === 20 ? 128 : 157, 55);
    const shade = g.createLinearGradient(0, 0, 256, 0);
    shade.addColorStop(0, '#211622aa');
    shade.addColorStop(0.35, '#22181900');
    shade.addColorStop(0.68, '#22181900');
    shade.addColorStop(1, '#21162288');
    rect(shade, 0, 0, 256, 320);
    return;
  }
  if (i === 30 || i === 28) return;
  if (i === 29) {
    rect('#d3c7b2', 50, 231, 80, 40, 4);
    rect('#688588', 50, 250, 80, 6);
    rect('#96643e', 170, 240, 40, 30, 5);
    rect('#503527', 170, 246, 40, 3);
    return;
  }
  if (i >= 12 && i < 16) {
    // Hotelzimmer mit gepolstertem Kopfteil, Leselampe, Kissen und Tagesdecke.
    rect(wood, 108, 172, 165, 113, 11);
    rect(accent, 115, 180, 158, 92, 9);
    for (let k = 0; k < 4; k++) oval('#30252a88', 132 + k * 34, 201, 3, 3);
    rect('#e6d9bb', 125, 215, 97, 46, 16);
    rect('#fff4d8', 104, 244, 166, 45, 7);
    rect(accent, 106, 261, 162, 28);
    rect('#ecba78', 106, 266, 162, 4);
    rect(wood, 25, 259, 84, 59);
    rect('#ab7951', 30, 265, 74, 28);
    oval('#eec988', 67, 279, 4, 3);
    lamp(69, 259);
  } else if (train || (i < 12 && i % 3 === 0)) {
    const c = train ? '#713440' : accent;
    rect(c, 22, 204, 205, 109, 20);
    rect('#25182045', 26, 252, 197, 38, 8);
    for (let j = 0; j < 6; j++) oval('#20172566', 46 + j * 31, 223, 3, 3);
    rect('#dfb477', 49, 225, 47, 38, 7);
    rect('#fbebc9', 147, 221, 48, 42, 6);
    rect(wood, 15, 267, 230, 10, 4);
    if (train) {
      rect('#efe3c9', 86, 267, 81, 42);
      rect('#eee2c3', 143, 249, 21, 18, 4);
      oval('#563f2e', 154, 250, 10, 2);
    } else plant(46, 267, 0.9);
  } else if (i === 20 || i === 21) {
    rect(wood, 0, 275, 256, 12);
    for (let x = 12; x < 256; x += 44) rect(wood, x, 285, 8, 35);
    plant(214, 275, 1.35);
  } else {
    rect(wood, 12, 253, 232, 13, 3);
    rect('#c09668', 12, 252, 232, 3);
    for (const x of [32, 212]) rect(wood, x, 265, 10, 55);
    if (i < 26) lamp(74, 253);
    if (i % 2 === 1) plant(197, 253, 0.85);
    else for (let j = 0; j < 3; j++) rect([accent, '#b67e47', '#eee1c5'][j], 151 + j * 4, 245 - j * 8, 54, 8);
    if (i >= 16 && i < 20) {
      rect('#302a29', 98, 269, 64, 51, 9);
      rect('#487064', 104, 275, 52, 40, 6);
    }
  }
  if (i < 16 || train || i === 31) {
    for (const s of [-1, 1]) {
      g.save();
      if (s === 1) {
        g.translate(256, 0);
        g.scale(-1, 1);
      }
      const edge = 32 + r() * 32;
      for (let x = 0; x < edge; x += 3) {
        const k = x / edge;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x, 86, 11 * k, 164, 18 * k, 203);
        g.quadraticCurveTo(32 * k, 262, 36 * k, 320);
        g.lineWidth = 4;
        g.strokeStyle = 'hsl(' + (train ? 350 : 34) + ',30%,' + ((train ? 32 : 59) + 13 * Math.cos(x * 0.43)) + '%)';
        g.stroke();
      }
      rect('#af8448', 0, 199, 21, 6, 2);
      g.restore();
    }
  }
}
const atlases = new WeakMap();
export function roomAtlas(shared) {
  let tex = atlases.get(shared.uTime);
  if (!tex) {
    tex = canvasTexture(
      1024,
      1280,
      (g, r) => {
        for (let k = 0; k < 64; k++) {
          g.save();
          g.scale(0.5, 0.5);
          g.translate((k % 8) * 256, Math.floor(k / 8) * 320);
          g.beginPath();
          g.rect(0, 0, 256, 320);
          g.clip();
          drawRoom(g, r, k % 32, k >= 32);
          g.restore();
        }
      },
      137,
    );
    tex.anisotropy = 1;
    atlases.set(shared.uTime, tex);
  }
  return tex;
}

// Boxen und Rundbögen erhalten eigene UVs. Die Farbe speichert Kennung und Seitenverhältnis
// pro Scheibe, unabhängig von Blickwinkel, Dreiecken oder der Bewegung eines Wagens.
export function roomPane(b, key, geo, x, y, z, turn, side = false) {
  geo.computeBoundingBox();
  const bounds = geo.boundingBox,
    size = bounds.getSize(new THREE.Vector3()),
    centre = bounds.getCenter(new THREE.Vector3());
  const w = side ? size.z : size.x,
    h = size.y;
  const { position: p, normal: n, uv } = geo.attributes;
  for (let j = 0; j < p.count; j++) {
    const face = side ? n.getX(j) : n.getZ(j);
    const a = side ? centre.z - p.getZ(j) : p.getX(j) - centre.x;
    uv.setXY(j, Math.abs(face) < 0.9 ? -1 : 0.5 + (a * Math.sign(face)) / w, (p.getY(j) - bounds.min.y) / h);
  }
  if (turn) centre.applyEuler(new THREE.Euler(turn.rx ?? 0, turn.ry ?? 0, turn.rz ?? 0));
  centre.add(new THREE.Vector3(x, y, z)).applyMatrix4(b.at);
  const seed = Math.sin(centre.x * 51.7 + centre.y * 63.1 + centre.z * 18.31) * 43758.54;
  b.add(key, geo, x, y, z, new THREE.Color(seed - Math.floor(seed), w / h, 0), turn);
}
export function roomBox(b, key, w, h, d, x, y, z, turn) {
  roomPane(b, key, new THREE.BoxGeometry(w, h, d), x, y, z, turn, d > w);
}

// Die Bewegung bleibt hinter der Scheibe. Große Entfernungen bekommen eine ruhige
// mittlere Farbe, damit benachbarte Kacheln nicht über die Mipmaps durchscheinen.
export const VISITOR_GLSL = /* glsl */ `float visitor(vec2 p,float seed,float aspect,float blur){
 float period=42.+57.*fract(seed*53.7);
 float t=mod(uTime+period*fract(seed*19.31),period);
 float margin=.23/aspect;
 float x=mix(-margin,1.+margin,t/(1.9+1.45*aspect));
 if(x>1.+margin)return 0.;
 if(fract(seed*9.34)>.5)x=1.-x;
 vec2 v=vec2((p.x-x)*aspect,p.y-.48-.11*fract(seed*73.)-.012*sin(t*10.));
 float head=length((v-vec2(.01,.056))*vec2(1.12,.87))-.082;
 float shoulders=length(vec2(v.x*.79,max(v.y+.125,0.)))-.124;
 float neck=max(abs(v.x)-.04,abs(v.y+.04)-.077);
 return (1.-smoothstep(-blur,blur,min(head,min(shoulders,neck))))*.87;
}
`;
export const ROOM_GLSL = /* glsl */ `
uniform sampler2D uRooms;
float roomLight(float seed,float share){
 float phase=fract(seed*37.27);
 float period=82.+66.*fract(seed*17.53);
 float t=mod(uTime+period*phase,period);
 float change=smoothstep(0.,1.4,t)*(1.-smoothstep(period*.37,period*.37+1.4,t));
 float moving=step(.73,fract(seed*29.17));
 return mix(share,1.-share,change*moving);
}
${VISITOR_GLSL}
vec3 interior(vec2 uv,float seed,float aspect,vec2 style,float share,float night,float px){
 float tile=style.x+floor(style.y*fract(seed*7.9));
 vec2 cell=vec2(mod(tile,8.),7.-floor(tile/8.));
 vec3 V=normalize(cameraPosition-vWPos), N=normalize(vWNor);
 float facing=abs(dot(V,N));
 vec2 shift=vec2(dot(V,vec3(N.z,0.,-N.x)),V.y)/max(.55,facing);
 vec2 p=uv;
 if(seed>.5){p.x=1.-p.x;shift.x=-shift.x;}
 float detail=1.-smoothstep(.07,.31,px);
 float lod=clamp(log2(max(1.,px*128.)),0.,3.);
 float light=tile==30.?share:roomLight(seed,share);
 float dusk=clamp(night,0.,1.);
 vec3 room=vec3(.46,.35,.23);
 if(detail>0.){
   vec2 back=clamp(.5+(p-.5)*.81-shift*.106,.035,.965);
   vec2 fore=clamp(.5+(p-.5)*.93-shift*.029,.035,.965);
   vec3 wall=textureLod(uRooms,(cell+back)/8.,lod).rgb;
   vec4 nearRoom=textureLod(uRooms,(cell+fore)/8.-vec2(0.,.5),lod);
   // Kein Personenverkehr hinter Oberlichtern, Saunaglas und im Treppenturm.
   if(tile<28. && tile!=22. && tile!=23. && aspect>.36 && fract(seed*31.31)<.62){
    float person=visitor(p-shift*.07,seed,aspect,max(.013,px*.62));
    wall=mix(wall,vec3(.041,.032,.029),person);
   }
   // Manchmal liest jemand am Tisch, der Kopf neigt sich beim Umblättern.
   if(((tile>=16. && tile<20.) || tile==1. || tile==10. || tile==22.) && fract(seed*31.31)>.62){
    float angle=smoothstep(.35,.91,sin(uTime*.71+seed*25.));
    vec2 q=vec2((p.x-.56)*aspect,p.y-.24)-shift*.041;
    float head=length((q-vec2(-.04-.018*angle,.132-.023*angle))*vec2(1.09,.93))-.071;
    float body=length((q-vec2(.01,-.015))*vec2(.96,.69))-.102;
    wall=mix(wall,vec3(.058,.041,.039),1.-smoothstep(-.012,.013+px*.4,min(head,body)));
   }
   vec3 furniture=mix(wall,nearRoom.rgb,nearRoom.a);
   room=mix(room,furniture,detail);
 }
 float edge=min(min(p.x,1.-p.x),min(p.y,1.-p.y));
 float occlusion=mix(1.,.51+.49*smoothstep(.0,.105,edge),detail);
 vec3 tint=mix(vec3(.91,.97,1.),vec3(1.,.73,.46),fract(seed*21.31));
 vec3 ambient=mix(vec3(.32,.355,.42),vec3(.023,.037,.065),dusk);
 vec3 inside=room*(ambient+tint*light*(.21+1.28*dusk)*(.49+.86*fract(seed*13.8)));
 vec3 R=reflect(-V,N);
 float sky=smoothstep(-.16,.5,R.y+.08*sin(R.x*16.+R.z*9.));
 vec3 reflection=mix(vec3(.035,.047,.063),vec3(.36,.49,.63),sky)*(1.-.91*dusk);
 // Laufende Tropfen nur auf nahen Scheiben bei Nässe.
 if(uWet>.02 && px<.09){
  vec2 flow=vec2(p.x*3.1+seed*30.,p.y*.26+uTime*.079);
  float drop=smoothstep(.61,.74,textureLod(uNoise,flow,1.).r);
  reflection+=vec3(.19,.235,.28)*uWet*drop*(1.-smoothstep(.028,.09,px));
 }
 float f=.105+.57*pow(1.-min(1.,facing),3.)+.045*uWet;
 return mix(inside*occlusion,reflection,f);
}`;

export function roomMaterial(shared, style, night, share = -1) {
  const atlas = roomAtlas(shared);
  const mat = surfaceMaterial(shared, {
    key: 'interior',
    vertexColors: true,
    roughness: 0.39,
    envMapIntensity: 0.12,
    uniforms: {
      uRooms: { value: atlas },
      uRoomStyle: { value: new THREE.Vector2(...rooms[style]) },
      uNight: { value: night },
      uShare: { value: share },
    },
    vertexPars: 'varying vec2 vPane;',
    vertex: 'vPane=uv;',
    pars: ROOM_GLSL + 'varying vec2 vPane; uniform vec2 uRoomStyle; uniform float uNight, uShare;',
    surface: /* glsl */ `
    vec2 footprint=fwidth(vPane);
    float px=max(footprint.x,footprint.y);
    float light=uShare<0.?step(.45,col.r):uShare;
    vec3 pane=interior(vPane,col.r,col.g,uRoomStyle,light,uNight,px);
    totalEmissiveRadiance+=vPane.x<0.?vec3(.011,.013,.017):pane;
    col=vec3(.009,.013,.018);`,
  });
  // disposeTree erfasst Texturen direkt am Material.
  mat.roomAtlas = atlas;
  mat.name = 'Zimmer/' + style;
  return mat;
}
