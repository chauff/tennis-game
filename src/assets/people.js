import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smoothstep } from '../core/noise.js';
import {
  BUILDS,
  buildOf,
  createBeanie,
  createCap,
  createStrawHat,
  folds,
  loft,
  shoeGeometries,
  slice,
  torsoGeometry,
} from '../tennis/body.js';
import { createHead } from '../tennis/head/index.js';
import { V, softShadow } from './animal.js';
import { beltGeometry, kiltGeometry, tartanCloth } from './kilt.js';
import { Batch } from './street/batch.js';

/** Bausteine für alle Leute, die nicht mitspielen: Rumpf mit Kleidung, dazu Arme, Beine und Schuhe als gemeinsame Netze. */

/** Stoff mit Falten, die Farbe kommt aus den Punkten des Netzes. */
export const peopleFabric = () =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, bumpMap: folds(), bumpScale: 2 });

const SKIN = '#dba883';

/** Glocke aus Stoff mit leichten Falten, von `top` nach unten bis `low` (Höhen über dem Hüftgelenk). */
function flare(r0, r1, top, low, open = 0, seg = 40) {
  const g = new THREE.CylinderGeometry(1, 1, 1, seg, 7, true, open, Math.PI * 2 - open * 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = 0.5 - p.getY(i),
      a = Math.atan2(p.getX(i), p.getZ(i)),
      r = lerp(r0, r1, t ** 1.05) * (1 + 0.035 * t * Math.sin(a * 9)),
      // unten eckiger als eine Ellipse, damit die Knie beim Gehen darunter bleiben
      e = lerp(0.92, 0.7, t),
      round = (v) => Math.sign(v) * Math.abs(v) ** e;
    p.setXYZ(i, -round(Math.sin(a)) * r, lerp(top, low, t), -round(Math.cos(a)) * r * lerp(0.77, 1.26, t ** 0.7));
  }
  g.computeVertexNormals();
  return g;
}

/** Färbt den Ausschnitt vorn als Hemd: ein Keil, der bis zum Hals breiter wird. */
function shirtFront(geometry, color, top) {
  const p = geometry.attributes.position,
    c = geometry.attributes.color,
    q = new THREE.Color(color);
  for (let i = 0; i < p.count; i++) {
    const up = p.getY(i) - 0.16;
    if (p.getZ(i) < -0.05 && up > 0 && p.getY(i) < top && Math.abs(p.getX(i)) < 0.02 + up * 0.17)
      c.setXYZ(i, q.r, q.g, q.b);
  }
}

/**
 * Rumpf mit Kleidung als ein Netz mit Farben je Punkt, dazu der Kopf. Kleidung: siehe `STROLLERS` in passers-by.js, dazu
 * arms: Farbe der Ärmel, wenn sie anders sind als das Oberteil (nackte Arme), suit: Farbe des Badeanzugs an der Hüfte, gown: bodenlanges Kleid, vest: Weste über dem Hemd `top`, apron: lange Schürze,
 * straw ({ color, band }): Strohhut, gloves: Handschuhe, fine: Feinheit, 1 = nah zu sehen, 0.5 für viele Leute, beanie und band: Wollmütze und ihr Rand, kilt: Grundfarbe des Karos, socks: Kniestrümpfe, front ({ shirt, bow }): Hemdbrust und Fliege im Ausschnitt.
 */
export function createTrunk(o, mat) {
  const body = buildOf({ long: o.long }),
    b = new Batch(),
    g = new THREE.Group(),
    skin = o.skin ?? SKIN,
    outer = o.coat ?? o.vest ?? o.top,
    fine = o.fine ?? 1,
    round = Math.round(40 * fine),
    bare = !o.coat && outer === skin,
    // Hemd oder Pullover fällt lose über den Bund
    loose = !bare && !o.coat && !o.skirt && !o.gown && !o.kilt && !o.suit && !o.apron,
    below = o.suit ?? o.gown ?? o.skirt ?? o.shorts ?? o.pants ?? '#22262e';
  b.add(
    'body',
    torsoGeometry(body, {
      more: o.coat ? 0.026 : bare || o.suit ? 0.002 : 0.012,
      from: loose ? 0 : bare ? 0.02 : -0.05,
      rows: Math.round(34 * fine),
      around: round,
    }),
    0,
    0.02,
    0,
    outer,
  );
  b.add('body', loft(body.form.neck, { rows: 6, around: 16 }), 0, 0.02, 0, skin);
  b.add('body', new THREE.SphereGeometry(1, 16, 10).scale(...body.pelvis), 0, 0, 0, below);
  const [hw, hf, hb] = body.form.torso[0].slice(1),
    around = Math.max(14, Math.round(30 * fine));
  if (loose)
    b.add('body', loft([[-0.078, hw + 0.031, hf + 0.027, hb + 0.029], [-0.03, hw + 0.024, hf + 0.021, hb + 0.022], [0.025, hw + 0.0125, hf + 0.0125, hb + 0.0125]], { rows: 4, around, box: 0.86 }), 0, 0.02, 0, outer); // prettier-ignore
  if (bare)
    b.add('body', loft([[-0.04, hw + 0.02, hf + 0.017, hb + 0.019], [0.03, hw + 0.007, hf + 0.008, hb + 0.007]], { rows: 3, around, box: 0.86 }), 0, 0.02, 0, below); // prettier-ignore
  // Schultern: Kappen, die flach zum Hals hinüberreichen
  for (const s of [-1, 1])
    b.add(
      'body',
      new THREE.SphereGeometry(body.cap + (o.coat ? 0.013 : 0.004), Math.round(16 * fine) + 2, Math.round(10 * fine) + 2).scale(1.5, 1, 1.05), // prettier-ignore
      s * (body.shoulder.x - 0.043),
      body.shoulder.y + 0.016,
      0.004,
      o.arms ?? outer,
      { rz: -s * 0.24 },
    );
  // Rand am Hals
  if (!bare && !o.suit && !o.gown && !o.front) {
    const [w, f, k] = body.form.torso.at(-1).slice(1);
    b.add(
      'body',
      new THREE.TorusGeometry(w + 0.012, o.coat ? 0.017 : 0.009, 6, Math.round(20 * fine) + 4)
        .rotateX(Math.PI / 2)
        .scale(1, o.coat ? 1.7 : 1.3, (f + k + 0.024) / 2 / (w + 0.012)),
      0,
      body.form.torso.at(-1)[0] + (o.coat ? 0.02 : 0.01),
      (k - f) / 2,
      outer,
    );
  }
  if (o.coat) {
    b.add('body', flare(0.175, 0.262, 0.1, -0.46, 0, round), 0, 0, 0, o.coat);
    // Knopfleiste: dunkle Kante und Knöpfe
    const dark = '#' + new THREE.Color(o.coat).multiplyScalar(0.45).getHexString();
    for (let i = 0; i < 5 && fine > 0.3; i++) {
      const y = 0.36 - i * 0.12,
        t = clamp((0.1 - y) / 0.56),
        z =
          y > 0.1
            ? -body.form.torso[3][2] - 0.034
            : -lerp(0.175, 0.262, t ** 1.05) * lerp(0.77, 1.26, t ** 0.7) - 0.003;
      b.add('body', new THREE.SphereGeometry(0.011, 6, 4), 0.03, y + 0.02, z, dark);
    }
  }
  if (o.skirt && !o.coat) b.add('body', flare(0.152, 0.262, 0.09, -0.5, 0, round), 0, 0, 0, o.skirt);
  if (o.kilt) b.add('body', beltGeometry(), 0, 0.05, 0, '#231a14');
  if (o.apron) b.add('body', flare(0.18, 0.265, 0.1, -0.6, 0.7).rotateY(Math.PI), 0, 0, 0, o.apron);
  if (o.gown) b.add('body', flare(0.15, 0.29, 0.09, -0.88), 0, 0, 0, o.gown);
  if (o.front)
    for (const s of [-1, 1])
      b.add('body', new THREE.ConeGeometry(0.022, 0.05, 8), s * 0.026, body.shoulder.y + 0.085, -0.088, o.front.bow, {
        rz: s * 1.57,
      });
  if (o.scarf) {
    b.add(
      'body',
      new THREE.TorusGeometry(0.074, 0.034, 10, 24).rotateX(1.45).scale(1.05, 1.1, 1.1),
      0,
      body.shoulder.y + 0.115,
      -0.012,
      o.scarf,
    );
    b.add(
      'body',
      new THREE.CapsuleGeometry(0.036, 0.26, 4, 10).scale(1, 1, 0.5),
      0.05,
      body.shoulder.y - 0.06,
      -0.135,
      o.scarf,
      { rz: 0.1, rx: 0.12 },
    );
  }
  if (o.pack) {
    b.add('body', new THREE.CapsuleGeometry(0.13, 0.2, 6, 16).scale(1, 1, 0.62), 0, 0.29, 0.185, o.pack);
    for (const s of [-1, 1])
      b.add(
        'body',
        new THREE.TorusGeometry(0.148, 0.013, 6, 16, 3.3).rotateY(Math.PI / 2).rotateX(-0.25),
        s * 0.115,
        0.34,
        0.0,
        o.pack,
      );
  }
  if (o.bag) {
    b.box('body', 0.07, 0.24, 0.3, body.pelvis[0] + 0.07, -0.02, 0.03, o.bag);
    b.box('body', 0.022, 0.62, 0.02, 0.06, 0.27, -0.13, o.bag, { rz: 0.62 });
  }
  const trunk = b.build({ body: mat }).children[0];
  if (o.front) shirtFront(trunk.geometry, o.front.shirt, body.shoulder.y + 0.09);
  const head = createHead({
    skin,
    f: body === BUILDS.f,
    style: o.style,
    seed: o.seed,
    child: o.child,
    hair: o.hair,
    long: o.long,
    beard: o.beard,
    covered: !!(o.cap || o.beanie || o.straw),
    fine,
    tufts: 0.4,
  });
  head.position.y = body.head.y + 0.02;
  head.scale.set(...body.head.scale);
  if (o.cap) head.add(createCap(o.cap, { seams: fine === 1 }));
  if (o.straw) head.add(createStrawHat(o.straw));
  if (o.beanie) head.add(createBeanie(o.beanie, o.band));
  trunk.add(head);
  if (o.kilt) {
    const kilt = new THREE.Mesh(kiltGeometry(), tartanCloth(o.kilt));
    kilt.position.set(0, -0.15, -0.02);
    kilt.castShadow = kilt.receiveShadow = true;
    trunk.add(kilt);
  }
  g.add(trunk, softShadow(0.62, 0.62));
  return { object: g, trunk, head, body };
}

const DOWN = V(0, -1, 0),
  FLIP = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI),
  way = V();
/** Spannt ein Glied von a nach b. Vorn (-z) bleibt vorn, wenn das Glied nach unten hängt. */
function stretch(m, a, b) {
  const l = way.subVectors(b, a).length();
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(DOWN, way.divideScalar(l)).multiply(FLIP);
  m.scale.set(1, l, 1);
}

/** Lockere Hand: Handfläche, leicht gekrümmte Finger, Daumen vorn. Mitte der Handfläche im Ursprung, Finger nach +y. `side`: 1 rechts, -1 links. */
function handGeometry(side, fine) {
  const n = Math.round(6 * fine) + 3,
    parts = [new THREE.SphereGeometry(1, n + 2, n).scale(0.0155, 0.05, 0.039)],
    count = fine < 0.6 ? 1 : 4;
  for (let i = 0; i < count; i++) {
    const wide = count === 1 ? 3.6 : 1,
      z = count === 1 ? 0 : (i - 1.5) * 0.0178,
      long = count === 1 ? 0.045 : 0.05 - 0.006 * Math.abs(i - 1.2);
    for (const [y, turn, x] of [
      [0.052, 0.3, 0.004],
      [0.052 + long * 0.8, 0.75, 0.019],
    ])
      parts.push(
        new THREE.CapsuleGeometry(0.0088, long * 0.62, 2, n).scale(1, 1, wide).rotateZ(-turn).translate(x, y, z),
      );
  }
  parts.push(new THREE.CapsuleGeometry(0.0098, 0.04, 2, n).rotateX(-0.55).translate(0.008, 0.012, -0.043));
  const g = mergeGeometries(parts);
  if (side < 0) {
    // spiegeln und die Dreiecke wieder nach außen drehen
    g.scale(-1, 1, 1);
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  }
  return g;
}

/**
 * Arme, Beine, Hände und Schuhe aller Leute aus `looks`, je ein Instanz-Netz, damit viele Figuren wenig kosten.
 * `id` ist die Nummer der Person mal 2, plus 1 für die rechte Seite, `root` die Lage der Person.
 *   put(teil, id, root): setzt ein Teil dorthin, wo `local` gerade steht, limb(teil, id, root, a, b): spannt es von a nach b
 * `fine` unter 1: gröbere Glieder und Schuhe für viele Leute im Hintergrund.
 *   flush(): nach dem Bewegen einmal je Bild aufrufen
 */
export function createLimbs(looks, { fine = 1 } = {}) {
  const object = new THREE.Group(),
    plain = new THREE.MeshStandardMaterial({ roughness: 0.85 }),
    form = BUILDS.m.form,
    /** Glied der Länge 1 nach dem Körperbau, `more`: Zugabe für Stoff. */
    limb = (keys, len, more) =>
      loft(
        slice(keys, 0, 1, more).map(([t, ...q]) => [t * len, ...q]),
        { rows: Math.round(8 * fine) + 2, around: Math.round(12 * fine) + 3, cap: fine < 0.6 ? 2 : 4 },
      ).scale(1, 1 / len, 1),
    geo = {
      thigh: limb(form.thigh, 0.43, 0.007),
      shank: limb(form.shank, 0.43, 0.009),
      upper: limb(form.upper, 0.29, 0.007),
      fore: limb(form.fore, 0.26, 0.008),
      hand: handGeometry(1, fine),
      handL: handGeometry(-1, fine),
      shoe: mergeGeometries(
        shoeGeometries(fine)
          .slice(0, 2)
          .map((g) => (g.index ? g.toNonIndexed() : g)),
      ),
    },
    part = {},
    color = new THREE.Color();
  for (const k in geo) {
    const m = new THREE.InstancedMesh(geo[k], plain, looks.length * (k.startsWith('hand') ? 1 : 2));
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    part[k] = m;
    object.add(m);
  }
  looks.forEach((o, i) => {
    const skin = o.skin ?? SKIN,
      arm = o.arms ?? o.coat ?? o.top;
    for (const s of [0, 1]) {
      const tint = (k, c) => part[k].setColorAt(i * 2 + s, color.set(c)),
        hand = s ? part.hand : part.handL;
      tint('thigh', o.shorts ?? o.pants ?? skin);
      tint('shank', o.socks ? o.socks : o.shorts ? skin : (o.pants ?? skin));
      tint('upper', arm);
      tint('fore', o.sleeve === 'short' ? skin : arm);
      hand.setColorAt(i, color.set(o.gloves ?? skin));
      tint('shoe', o.shoes);
    }
  });
  /** Frauen und Kinder haben schmalere Glieder. */
  const slim = looks.map((o) => (buildOf({ long: o.long }) === BUILDS.f ? 0.87 : 1)),
    local = new THREE.Object3D(),
    m = new THREE.Matrix4(),
    put = (k, id, root) => {
      local.updateMatrix();
      m.multiplyMatrices(root, local.matrix);
      if (k === 'hand') part[id % 2 ? 'hand' : 'handL'].setMatrixAt(id >> 1, m);
      else part[k].setMatrixAt(id, m);
    };
  return {
    object,
    local,
    put,
    limb(k, id, root, a, b) {
      stretch(local, a, b);
      local.scale.x = local.scale.z = slim[id >> 1];
      put(k, id, root);
    },
    flush() {
      for (const k in part) part[k].instanceMatrix.needsUpdate = true;
    },
  };
}

const along = V(),
  side = V();
/** Gelenk zwischen a und b mit den Längen l0 und l1, geknickt in Richtung `pole`. Ist b zu weit weg, wird b herangeholt. */
export function bend(a, b, l0, l1, pole, out = V()) {
  along.subVectors(b, a);
  const D = Math.min(along.length(), (l0 + l1) * 0.998),
    k = (l0 * l0 - l1 * l1 + D * D) / (2 * D),
    h = Math.sqrt(Math.max(0, l0 * l0 - k * k));
  along.normalize();
  b.copy(a).addScaledVector(along, D);
  side.copy(pole).addScaledVector(along, -pole.dot(along)).normalize();
  return out.copy(a).addScaledVector(along, k).addScaledVector(side, h);
}

const shoulder = V(),
  joint = V(),
  tip = V(),
  push = V();
/**
 * Eine Person: Rumpf aus `createTrunk`, Arme und Beine aus `createLimbs`. Blickrichtung ist -z. `s` ist 0 für links, 1 für rechts.
 * Beim Gehen genügen `walk` und `arm`. Sonst nach dem Setzen von `trunk` und `object` erst `ready()` aufrufen, dann `arm` und `leg`.
 * `scale`: Größe, 1 = erwachsen. `look.tall` und `look.bulk` machen einzelne Leute größer und kräftiger. Kinder haben einen im Verhältnis größeren Kopf.
 */
export function createPerson(look, id, limbs, fabric, scale = 1) {
  const p = createTrunk(scale < 0.85 ? { ...look, child: true, beard: false } : look, fabric),
    { body } = p,
    root = p.object.matrix;
  const tall = scale * (look.tall ?? 1),
    bulk = look.bulk ?? 1;
  p.object.scale.set(tall * bulk, tall, tall * bulk);
  p.head.scale.x /= bulk;
  p.head.scale.z /= bulk;
  if (scale < 0.85) p.head.scale.multiplyScalar(1.24);
  const feet = [V(), V()],
    toes = [0, 0],
    rest = V(),
    forward = V(0, 0, -1);
  return {
    ...p,
    ready() {
      p.object.updateMatrix();
      p.trunk.updateMatrix();
    },
    /** Punkt am Rumpf, gerechnet im Raum der Person. */
    fromTrunk: (v) => v.applyMatrix4(p.trunk.matrix),
    /**
     * Stellt Beine und Rumpf beim Gehen: `phase` zählt Doppelschritte, `go` 0 = steht, 1 = geht, `run` 0..1: rennt.
     * Liefert je Seite, wie weit der Fuß vorn (1) oder hinten (-1) ist, damit die Arme gegengleich schwingen können.
     */
    walk(phase, go = 1, run = 0) {
      const w = phase * Math.PI * 2,
        leg = (body.thigh + body.shank) * 0.992,
        // Mantel und Rock lassen nur kleinere Schritte zu
        step = look.coat || look.skirt || look.gown ? 0.76 : 1,
        swing = [0, 1].map((s) => {
          const a = w + (s ? 0 : Math.PI),
            c = Math.cos(a);
          // Knöchel: am Boden nach hinten, in der Luft nach vorn
          toes[s] = go * ((0.5 + 0.5 * run) * smoothstep(0.3, 1, -c) - 0.28 * smoothstep(0.5, 1, c) * (1 - run * 0.6));
          feet[s].set(
            (s ? 1 : -1) * lerp(0.095, 0.07, run),
            0.088 + step * lerp(0.1, 0.32, run) * Math.max(0, -Math.sin(a)) * go + Math.max(0, toes[s]) * 0.14,
            -step * lerp(0.33, 0.44, run) * c * go + (s ? 0.02 : -0.03),
          );
          return c;
        });
      p.trunk.position.y =
        0.02 + Math.min(...feet.map((f) => f.y + Math.sqrt(Math.max(0.1, leg * leg - f.z * f.z)))) - 0.04 * run;
      p.trunk.rotation.set(-(0.05 + 0.17 * run) * go, (0.07 + 0.12 * run) * go * Math.cos(w), 0);
      this.ready();
      for (const s of [0, 1]) this.leg(s, feet[s], forward, { toe: toes[s] });
      return swing;
    },
    /** Wo die Hand beim Gehen hängt: `swing` aus `walk`, beim Rennen sind die Arme gebeugt. */
    hanging(s, swing, out, go = 1, run = 0) {
      const q = s ? 1 : -1,
        reach = -swing * go;
      out.set(q * body.shoulder.x, body.shoulder.y + 0.02, 0).applyMatrix4(p.trunk.matrix);
      out.x = q * (body.shoulder.x + lerp(0.05, 0.02, run));
      out.y += lerp(-0.54 + 0.05 * Math.abs(reach), -0.3 + 0.12 * reach, run);
      out.z += lerp(-0.05 - reach * 0.27, -0.14 - reach * 0.3, run);
      return out;
    },
    /** Wo die Hand beim Klatschen ist, `beat` zählt im Bogenmaß. */
    clapping(s, beat, out) {
      return out.set(
        (s ? 1 : -1) * (0.03 + 0.09 * Math.abs(Math.sin(beat))),
        p.trunk.position.y + body.shoulder.y - 0.18,
        -0.33,
      );
    },
    /** Nimmt die Person ganz aus dem Bild. Arme und Beine liegen in einem gemeinsamen Netz und müssen darum mit unter den Boden. */
    park() {
      p.object.visible = false;
      p.object.position.y = -50;
      this.walk(0, 0);
      for (const s of [0, 1]) this.arm(s, this.hanging(s, 0, rest), forward);
    },
    /** Führt eine Hand nach `hand` (Raum der Person), der Ellbogen zeigt nach `pole`. */
    arm(s, hand, pole) {
      const n = id * 2 + s;
      shoulder.set((s ? 1 : -1) * (body.shoulder.x - 0.007), body.shoulder.y + 0.006, 0).applyMatrix4(p.trunk.matrix);
      bend(shoulder, tip.copy(hand), body.upper, body.fore - 0.06, pole, joint);
      limbs.limb('upper', n, root, shoulder, joint);
      limbs.limb('fore', n, root, joint, tip);
      limbs.local.position.copy(tip).addScaledVector(push.subVectors(tip, joint).normalize(), 0.035);
      limbs.local.scale.setScalar(1);
      limbs.put('hand', n, root);
    },
    /** Stellt einen Fuß auf `foot` (Knöchel), das Knie zeigt nach `pole`. `toe`: Schuh kippt, `turn`: Schuh dreht nach außen. */
    leg(s, foot, pole, { toe = 0, turn = 0.12 } = {}) {
      const n = id * 2 + s,
        q = s ? 1 : -1;
      limbs.local.position.set(foot.x, foot.y - 0.078, foot.z);
      limbs.local.rotation.set(-toe, -q * turn, 0);
      limbs.local.scale.setScalar(body.foot);
      limbs.put('shoe', n, root);
      limbs.local.rotation.set(0, 0, 0);
      shoulder.set(q * body.hip.x, p.trunk.position.y - 0.02, p.trunk.position.z);
      bend(shoulder, tip.copy(foot), body.thigh, body.shank, pole, joint);
      limbs.limb('thigh', n, root, shoulder, joint);
      limbs.limb('shank', n, root, joint, tip);
    },
  };
}
/** Hüfthöhe, bei der die Beine im Stand fast gestreckt sind. */
export const standing = (body) => 0.088 + (body.thigh + body.shank) * 0.992;
