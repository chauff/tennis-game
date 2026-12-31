import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/noise.js';
import { V } from './animal.js';
import { createLimbs, createPerson, peopleFabric } from './people.js';
import { Batch } from './street/batch.js';

/** Weg in Metern, den ein Doppelschritt beim Rennen schafft. */
const STRIDE = 2.5,
  /** Trefferfläche: Zylinder um die Person. */
  BODY = { radius: 0.3, height: 1.78 },
  /** So lange taumelt, wer getroffen wurde (Sekunden). */
  STUMBLE = 1.1;

/** Leute, die der Regen überrascht hat. `over`: was sie über den Kopf halten, 'umbrella', 'paper' oder 'case'. */
const CAUGHT = [
  { coat: '#b89a6a', top: '#b89a6a', pants: '#2b2d36', shoes: '#2a201a', hair: '#3a281c', over: 'paper' },
  {
    coat: '#26364e',
    top: '#26364e',
    pants: '#1f2127',
    shoes: '#16161a',
    hair: '#8a5a34',
    long: true,
    over: 'umbrella',
  },
  {
    top: '#7c3b3a',
    pants: '#39506e',
    shoes: '#ddd8cc',
    hair: '#1f1713',
    skin: '#a8714e',
    sleeve: 'long',
    over: 'case',
  },
  {
    coat: '#4d6a58',
    top: '#4d6a58',
    skirt: '#2d2a33',
    shoes: '#231c1c',
    hair: '#c9a56c',
    long: true,
    over: 'umbrella',
  },
];

/** Im Winter rennen die Leute mit ihren Einkäufen zum Bus. */
const PRESENTS = [
  { coat: '#8c2f3a', top: '#8c2f3a', pants: '#26262e', shoes: '#3a2418', hair: '#6a3a1e', long: true, beanie: '#f1ece0', band: '#d9cbb0', scarf: '#f1ece0', gloves: '#f1ece0', over: 'gifts' }, // prettier-ignore
  { coat: '#2f4a6a', top: '#2f4a6a', pants: '#2a2622', shoes: '#241a14', hair: '#2a1c14', beard: true, beanie: '#c98a2c', band: '#a86f1e', scarf: '#c98a2c', gloves: '#2a2320', over: 'gifts' }, // prettier-ignore
  { coat: '#3f5a46', top: '#3f5a46', skirt: '#2b2a30', pants: '#1f1d22', shoes: '#4a2f1e', hair: '#c9a56c', long: true, scarf: '#b3322c', gloves: '#b3322c', over: 'gifts' }, // prettier-ignore
];
const CROWD = { regen: CAUGHT, winter: PRESENTS };

const cloth = (color, side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, side });

/** Aufgespannter Schirm, Griff im Ursprung. */
function umbrella(color) {
  const g = new THREE.Group(),
    ribs = 8,
    dome = new THREE.SphereGeometry(0.62, ribs * 3, 6, 0, Math.PI * 2, 0, 1.02),
    p = dome.attributes.position,
    metal = new THREE.MeshStandardMaterial({ color: '#4a4a4e', roughness: 0.35, metalness: 0.8 });
  // Zwischen den Speichen hängt der Stoff etwas durch
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i)),
      sag = 0.5 - 0.5 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * ribs);
    p.setY(i, p.getY(i) * 0.8 + 0.36);
    p.setX(i, p.getX(i) * (1 - 0.07 * sag * r));
    p.setZ(i, p.getZ(i) * (1 - 0.07 * sag * r));
    p.setY(i, p.getY(i) + 0.05 * sag * r * r);
  }
  dome.computeVertexNormals();
  g.add(
    new THREE.Mesh(dome, cloth(color, THREE.DoubleSide)),
    new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.98, 6).translate(0, 0.42, 0), metal),
    new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.13, 8), cloth('#5a3a22')),
  );
  return g;
}
/** Aufgeschlagene Zeitung, in der Mitte geknickt. */
export function newspaper() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = '#e4dfd2';
  x.fillRect(0, 0, 128, 96);
  x.fillStyle = '#2c2a28';
  x.fillRect(70, 6, 50, 9);
  x.fillRect(8, 8, 48, 5);
  x.fillStyle = '#8a857c';
  for (let col = 0; col < 4; col++)
    for (let l = 0; l < 17; l++) x.fillRect(7 + col * 30 + (col > 1 ? 3 : 0), 21 + l * 4, 22 + ((l * 7) % 5), 1.6);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(0.56, 0.4, 8, 1).rotateX(-Math.PI / 2),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, 0.03 - Math.abs(p.getX(i)) * 0.3);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide }));
}
/** Aktentasche, flach über den Kopf gehalten. */
function briefcase() {
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.075, 0.3), cloth('#5a3a24')),
    new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.02, 0.13).translate(0, 0.035, 0.08), cloth('#442a19')),
  );
  return g;
}
/** Stapel Geschenke, auf beiden Armen getragen. */
function gifts(i) {
  const b = new Batch(),
    paper = ['#b3262c', '#2f6a4a', '#e9dcc0', '#2f4f8c'];
  let y = 0;
  [
    [0.44, 0.17, 0.3, 0],
    [0.32, 0.15, 0.25, 0.25],
    [0.2, 0.13, 0.18, -0.3],
  ].forEach(([w, h, d, ry], k) => {
    const band = k === 1 ? '#b3262c' : '#e0b04a';
    b.box('m', w, h, d, 0, y + h / 2, 0, paper[(i + k * 2) % 4], { ry });
    b.box('m', w + 0.008, h + 0.008, 0.035, 0, y + h / 2, 0, band, { ry });
    b.box('m', 0.035, h + 0.008, d + 0.008, 0, y + h / 2, 0, band, { ry });
    y += h;
  });
  for (const q of [-1, 1]) b.add('m', new THREE.TorusGeometry(0.035, 0.011, 6, 14), q * 0.034, y + 0.02, 0, '#e0b04a', { rz: q * 0.6 }); // prettier-ignore
  return b.build({ m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }) });
}
const COVER = { gifts, umbrella: (i) => umbrella(['#a4262c', '#1f5f7a'][i % 2]), paper: newspaper, case: briefcase };

/**
 * Leute, die ab und zu quer über den Platz rennen, nie mehr als eine Person auf einmal.
 *   paths: Wege als Liste von Punkten [x, z], sie werden in beide Richtungen gelaufen und dürfen das Netz nicht kreuzen
 *   pause: Sekunden zwischen zwei Personen, speed: Meter pro Sekunde
 *   wear: 'regen' schützt sich vor dem Regen, 'winter' trägt Geschenke
 * Stellt `place.crossing` bereit: `touches(p)` ist der Ball an der Person?, `struck(v)` sie wurde vom Ball mit Tempo `v` getroffen.
 * `place.keepClear()` hält den Platz frei. Spielern (`place.players`) weichen sie aus.
 */
export function createDashers({ paths, pause = [7, 15], speed = [4, 4.8], wear = 'regen' }, { place, sound }) {
  const object = new THREE.Group(),
    crowd = CROWD[wear],
    limbs = createLimbs(crowd),
    fabric = peopleFabric(),
    hand = V(),
    pole = V(),
    want = V(),
    people = crowd.map((look, i) => {
      const p = createPerson(look, i, limbs, fabric),
        cover = COVER[look.over](i);
      cover.traverse((m) => (m.castShadow = !!m.isMesh));
      p.object.add(cover);
      object.add(p.object);
      return { ...p, cover, over: look.over };
    }),
    between = ([a, b]) => lerp(a, b, Math.random());
  object.add(limbs.object);

  let who = null,
    wait = 5 + Math.random() * 4,
    last = -1,
    off = false;
  people.forEach((p) => p.park());
  limbs.flush();

  function start() {
    last = (last + 1 + Math.floor(Math.random() * (people.length - 1))) % people.length;
    const p = people[last],
      way = paths[Math.floor(Math.random() * paths.length)],
      path = Math.random() < 0.5 ? way : [...way].reverse(),
      [x, z] = path[0];
    p.object.visible = true;
    who = { p, path, next: 1, x, z, v: between(speed), go: 1, phase: 0, yaw: null, side: 0, hit: 9 };
  }

  function step(dt) {
    const w = who,
      { p } = w,
      [tx, tz] = w.path[w.next];
    want.set(tx - w.x, 0, tz - w.z);
    const left = want.length();
    if (left < 0.5 && ++w.next >= w.path.length) {
      p.park();
      who = null;
      wait = between(pause);
      return;
    }
    want.normalize();
    // Wer im Weg steht, wird umlaufen
    let dodge = 0;
    for (const o of place.players ?? []) {
      const dx = o.x - w.x,
        dz = o.z - w.z,
        ahead = dx * want.x + dz * want.z,
        beside = dx * -want.z + dz * want.x;
      if (ahead > -0.4 && ahead < 3 && Math.abs(beside) < 1.2) dodge = (beside > 0 ? -1 : 1) * (1.2 - Math.abs(beside));
    }
    w.side = damp(w.side, dodge, 7, dt);
    const yaw = Math.atan2(-want.x, -want.z) + -w.side * 0.8;
    w.yaw =
      w.yaw === null ? yaw : w.yaw + Math.atan2(Math.sin(yaw - w.yaw), Math.cos(yaw - w.yaw)) * (1 - Math.exp(-6 * dt));
    w.hit += dt;
    const reel = 1 - smoothstep(0.25, STUMBLE, w.hit),
      v = w.v * (1 - 0.72 * reel) * (w.hit < 6 ? 1.12 : 1);
    w.x -= Math.sin(w.yaw) * v * dt;
    w.z -= Math.cos(w.yaw) * v * dt;
    const stride = Math.floor(w.phase * 2);
    w.phase += (v * dt) / lerp(STRIDE, 1.5, reel);
    if (Math.floor(w.phase * 2) !== stride)
      sound?.play(wear === 'winter' ? 'step-stone' : 'step-wet', 0.28 * clamp(1 - Math.abs(w.x) / 26, 0.2, 1));
    const run = clamp(1 - reel * 0.8) * 0.85;
    p.object.position.set(w.x, place.ground(w.x, w.z).kind === 'wall' ? 0 : place.ground(w.x, w.z).y, w.z);
    p.object.rotation.set(0, w.yaw + Math.sin(w.hit * 9) * 0.25 * reel, 0);
    const swing = p.walk(w.phase, 1, run);
    p.head.rotation.set(0.16 - 0.3 * reel, reel * 0.7 * Math.sign(w.from ?? 1), 0);
    // Rechts hält die Hand den Schutz über den Kopf, links schwingt der Arm mit. Getroffen reißt sie beide hoch
    const top = p.trunk.position.y + p.body.shoulder.y,
      bob = 0.015 * Math.sin(w.phase * Math.PI * 4);
    if (p.over === 'gifts') {
      // Beide Arme unter dem Stapel, getroffen fliegt er fast davon
      const y = top - 0.4 + bob * 1.5 + 0.12 * reel;
      p.cover.position.set(0.05 * Math.sin(w.hit * 14) * reel, y + 0.02, -0.36);
      p.cover.rotation.set(0.05, 0, 0.05 * Math.sin(w.phase * 6.28) + 0.4 * Math.sin(w.hit * 11) * reel);
      for (const s of [0, 1]) p.arm(s, hand.set(s ? 0.16 : -0.16, y, -0.3), pole.set(s ? 1 : -1, -0.8, 0.3));
      return;
    }
    if (p.over === 'umbrella') hand.set(0.17, top + 0.02 + bob, -0.27);
    else hand.set(0.13, top + 0.44 + bob, -0.12);
    hand.x += 0.16 * reel;
    hand.y += 0.1 * reel;
    p.arm(1, hand, pole.set(1, -0.5, -0.2));
    p.cover.position.copy(hand);
    if (p.over === 'umbrella') p.cover.rotation.set(-0.22 + 0.2 * reel, 0, 0.12 - 0.5 * reel);
    else {
      p.cover.position.x -= 0.1;
      p.cover.position.y += 0.05;
      p.cover.rotation.set(0.08, 0.1, 0.05 - 0.4 * reel);
    }
    p.hanging(0, swing[0], hand, 1, run);
    if (reel > 0.01) hand.lerp(want.set(-0.5, top + 0.25, -0.2), reel);
    p.arm(0, hand, pole.set(-0.3, -0.3, 1));
  }

  place.crossing = {
    /** Berührt ein Ball bei `p` die Person? */
    touches: (p) => !!who && who.hit > 2 && p.y < BODY.height && Math.hypot(p.x - who.x, p.z - who.z) < BODY.radius,
    struck(v) {
      who.hit = 0;
      who.from = -v.x || 1;
    },
    get at() {
      return who;
    },
    /** Ab jetzt rennt niemand mehr über den Platz. */
    stop() {
      off = true;
      if (who) vanish(who.p);
      who = null;
      limbs.flush();
    },
  };
  place.keepClear = place.crossing.stop;

  return {
    object,
    start,
    update(dt) {
      if (off) return;
      if (!who && (wait -= dt) < 0) start();
      if (!who) return;
      step(Math.min(dt, 0.1));
      limbs.flush();
    },
  };
}
