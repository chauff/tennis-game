import * as THREE from 'three';
import { part, picture } from '../../assets/human/parts.js';
import { BONES } from '../../assets/human/data.js';
import { canvasTexture } from '../../core/materials.js';
import { clamp, smoothstep as smooth } from '../../core/noise.js';
import { cloth } from '../body.js';
import { scaleCloth } from '../enchanted.js';
import { oilskin } from '../raincoat.js';
import { dot, sub } from './build.js';
import { band, clip, join, rebone, geometryOf, inflate, pattern, relax, rims, shape, subdivide } from './mesh.js';
import { breton, cableVest, evening, knitted, polo } from './patterns.js';

/** Zieht einen Körper nach einem Aussehen an: Haut, Haare, Kleidung und Schuhe als Netze, die dem Skelett folgen. */

const std = (color, roughness = 0.8, more) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
/** Zu welchem Körperteil ein Knochen gehört. */
const ZONE = BONES.map((b) =>
  /^(finger|hand)/.test(b)
    ? 'hand'
    : /^(upper|fore)/.test(b)
      ? 'arm'
      : /^(thigh|shank)/.test(b)
        ? 'leg'
        : /^(foot|toes)/.test(b)
          ? 'foot'
          : /^(head|tail|throat)/.test(b)
            ? 'head'
            : 'trunk',
);
const [HIPS, HEM] = ['hips', 'hem'].map((b) => BONES.indexOf(b));
const zoneOf = (mesh, i) => ZONE[mesh.bone[i * 4]];

/** Maße der Ruhehaltung: wo ein Punkt am Arm oder Bein liegt. */
export function ruler(build) {
  const [R, L] = build.rest.sides,
    sideOf = (p) => (p[0] > 0 ? R : L),
    dir = (r) => {
      const d = sub(r.elbow, r.shoulder),
        l = Math.hypot(...d);
      return d.map((v) => v / l);
    },
    dirs = new Map([R, L].map((r) => [r, dir(r)])),
    low = new Map(
      [R, L].map((r) => {
        const d = sub(r.wrist, r.elbow),
          l = Math.hypot(...d);
        return [r, d.map((v) => v / l)];
      }),
    );
  return {
    /** Weg vom Schultergelenk den Arm hinunter, in Metern. Über den Ellbogen hinaus geht es am Unterarm weiter. */
    arm(p) {
      const r = sideOf(p),
        u = dot(sub(p, r.shoulder), dirs.get(r)),
        w = dot(sub(p, r.elbow), low.get(r));
      return u < build.upper || w < 0 ? Math.min(u, build.upper + Math.max(0, w)) : build.upper + w;
    },
    /** Winkel rund um den Arm, 0..1. */
    round(p) {
      const r = sideOf(p),
        d = u3(p, r, build, dirs, low),
        [x, , z] = r.upperAxes;
      return (Math.atan2(dot(d, x) * r.s, dot(d, z)) / (Math.PI * 2) + 1) % 1;
    },
    /** Tiefe unter dem Hüftgelenk. */
    leg: (p) => -0.05 - p[1],
    /** Vor (negativ) oder hinter dem Armloch. */
    armhole: (p) => {
      const r = sideOf(p);
      const x = Math.abs(p[0]) - Math.abs(r.shoulder[0]),
        down = r.shoulder[1] - p[1];
      // Unter der Achsel trennt eine schräge Linie den Arm vom Rumpf
      return Math.min(x * 0.94 + down * 0.34 + 0.012, x + 0.04 - 0.6 * Math.max(0, down - 0.05));
    },
    front: (p) => p[2] < 0,
  };
}
/** Abstand eines Punkts von der Achse des Arms. */
function u3(p, r, build, dirs, low) {
  const a = sub(p, r.shoulder),
    d = dirs.get(r),
    u = dot(a, d);
  if (u < build.upper) return a.map((v, i) => v - d[i] * u);
  const b = sub(p, r.elbow),
    e = low.get(r),
    w = dot(b, e);
  return b.map((v, i) => v - e[i] * w);
}
/** Muster einmal um den Rumpf, vorn in der Mitte, `y0` Saum bis `y1` Schulter. */
const around =
  (y0, y1) =>
  ([x, y, z]) => [(Math.atan2(x, z + 0.02) / (Math.PI * 2) + 1) % 1, (y - y0) / (y1 - y0)];

/** Dreiecke behalten, deren Ecken alle `test(textur u, v, punkt)` erfüllen. */
const corners = (mesh, test) => {
  const tri = [];
  for (let i = 0; i < mesh.tri.length; i += 3) {
    const t = [mesh.tri[i], mesh.tri[i + 1], mesh.tri[i + 2]];
    if (t.every((c) => test(mesh.uv[c * 2], mesh.uv[c * 2 + 1], mesh.own[c]))) tri.push(...t);
  }
  return { ...mesh, tri };
};
/** Linear gemittelte Hautfarbe der beiden Bilder. */
const TONE = { f: '#e3b89c', m: '#e3b89c' };

/**
 * Liefert { meshes, fit }: `meshes` als [Geometrie, Material, Optionen], `fit` die Maße für feste Dinge. Die Schlüssel in `look` erklärt figure.js.
 */
export function dress(look, build) {
  const { sex, rest } = build,
    on = ruler(build),
    out = [],
    add = (mesh, material, options) => out.push([mesh.isBufferGeometry ? mesh : geometryOf(mesh), material, options]),
    get = (name) => part(name, sex),
    l = look,
    shoulderY = rest.sides[0].shoulder[1],
    wristAt = build.upper + build.wrist,
    long = l.warm || l.trousers || l.raincoat,
    skirted = l.kilt || l.skirt || l.veil;
  /** Was die Kleidung bedeckt: so weit reicht sie am Arm, am Bein, am Rumpf. */
  const cover = { sleeve: 0.12, leg: 0, neck: shoulderY + 0.02, sock: 0, hem: -0.05 };

  // ---- Oberteil ----
  const folds = (m, name, depth = 1) => {
      m.normalMap = picture(name, true);
      m.normalScale.setScalar(depth);
      return m;
    },
    /** Muster aus dem Code auf der zweiten Texturlage, damit die Falten der ersten bleiben. */
    printed = (m, map) => {
      map.channel = 1;
      m.map = map;
      m.color.set('#ffffff');
      return m;
    },
    fabric = (color) => {
      const m = std(color, 0.88, { side: THREE.DoubleSide });
      return m;
    },
    trunkOnly = (mesh) => clip(mesh, (p) => -on.armhole(p)),
    sleevesOnly = (mesh) => clip(mesh, (p) => on.armhole(p)),
    y0 = (mesh) => {
      let y = 1;
      for (let i = 1; i < mesh.points.length; i += 3) y = Math.min(y, mesh.points[i]);
      return y;
    },
    /** Muster auf Rumpf und Ärmeln getrennt. */
    printParts = (mesh, material, body, sleeve, to) => {
      const low = y0(mesh);
      add(pattern(trunkOnly(mesh), around(low, shoulderY + 0.09)), printed(material(), body));
      add(
        pattern(sleevesOnly(mesh), (p) => [on.round(p), 1 - clamp((on.arm(p) + 0.05) / (to + 0.05))]),
        printed(material(), sleeve),
      );
    },
    /** Loser Saum: gerade, etwas weiter, schwingt nach und geht mit den Beinen nur zum Teil mit (`grip`). */
    loose = (whole, more = 0.009, grip = 0.35) => {
      const mesh = clip(whole, (p) => (on.armhole(p) > 0 ? 1 : p[1] + 0.075)),
        wide = inflate(mesh, (p) => more * smooth(0.1, -0.02, p[1]) * (on.armhole(p) < 0));
      return rebone(wide, (p, w) => {
        if (on.armhole(p) > 0 || p[1] > 0.1) return;
        let legs = 0;
        for (const [b, v] of w)
          if (ZONE[b] === 'leg') {
            w.set(b, v * grip);
            legs += v * (1 - grip);
          }
        w.set(HIPS, (w.get(HIPS) ?? 0) + legs);
        const k = smooth(0.09, -0.08, p[1]) * 0.7;
        for (const [b, v] of w) w.set(b, v * (1 - k));
        w.set(HEM, k);
      });
    },
    /** Auf Taille geschnitten: Das weite Hemd liegt am Rumpf enger an. */
    slim = (mesh) =>
      inflate(
        mesh,
        (p) =>
          -(sex === 'f' ? 0.019 : 0.014) *
          smooth(0.36, 0.2, p[1]) *
          smooth(0.02, 0.13, p[1]) *
          smooth(0.03, -0.03, on.armhole(p)),
      ),
    /** Gehört der Punkt zum Ärmel? Am Bund liegt neben dem Rumpf nur, was weit außen ist. */
    sleeve = (p) => on.armhole(p) > 0 && (p[1] > 0.12 || Math.abs(p[0]) > 0.2),
    fit = fitting(get('body'), build),
    belt = fit.ring(0.055),
    /** In den Bund gesteckt: Unten hält der Bund den Stoff fest, darum geht er dort ganz mit dem Becken. */
    tucked = (mesh, from = 0.038) =>
      rebone(
        shape(
          inflate(
            clip(mesh, (p) => p[1] - from),
            (p) => -0.03 * smooth(0.13, 0.05, p[1]) * !sleeve(p),
          ),
          // Falten im Schnitt dürfen nicht durch den Bund stechen
          (p) => {
            const far = Math.hypot(p[0] / belt[0], (p[2] - belt[1]) / belt[2]);
            if (p[1] > 0.08 || sleeve(p) || far < 1) return p;
            return [p[0] / far, p[1], belt[1] + (p[2] - belt[1]) / far];
          },
        ),
        (p, w) => {
          const k = smooth(0.15, 0.07, p[1]);
          if (sleeve(p) || k <= 0) return;
          for (const [b, v] of w) w.set(b, v * (1 - k));
          w.set(HIPS, (w.get(HIPS) ?? 0) + k);
        },
      ),
    short = (mesh, to) =>
      clip(mesh, (p) => (Math.abs(p[0]) < Math.abs(rest.sides[0].shoulder[0]) - 0.02 ? 1 : to - on.arm(p))),
    trim = (mesh, color, pick, profile) => {
      for (const loop of rims(mesh)) {
        const c = loop.reduce((s, i) => [0, 1, 2].map((k) => s[k] + mesh.points[i * 3 + k] / loop.length), [0, 0, 0]);
        if (pick(c)) add(band(mesh, loop, profile), std(color, 0.9, { side: THREE.DoubleSide }));
      }
    },
    /** Zierstreifen am Rand: dort, wo `side` kleiner als `width` ist. */
    edge = (mesh, side, color, width = 0.013) =>
      add(
        inflate(
          clip(mesh, (p) => width - side(p)),
          0.0012,
        ),
        std(color, 0.85, { side: THREE.DoubleSide }),
      ),
    atSleeve = (c) => Math.abs(c[0]) > Math.abs(rest.sides[0].shoulder[0]) * 0.8,
    atNeck = (c) => Math.abs(c[0]) < 0.05 && c[1] > shoulderY - 0.05,
    roll = (r) =>
      Array.from({ length: 7 }, (_, i) => [Math.cos((i / 6) * 6.2832) * r, Math.sin((i / 6) * 6.2832) * r * 1.5]);

  const waist = l.waistcoat || l.vest,
    padded = (color) => Object.assign(cloth(color, 0.62, 1.4), { side: THREE.DoubleSide });
  if (l.parka) {
    const [thick, puff] = [0.03, 0.011],
      quilt = relax(subdivide(inflate(loose(get('long'), 0.004), thick)), 3),
      wall = (v) => Math.abs(Math.sin(v * Math.PI)) ** 0.55,
      jacket = shape(quilt, (p, n) => {
        const u = on.armhole(p) > 0 ? on.arm(p) / 0.085 : (p[1] + 0.02) / 0.09,
          k = puff * wall(u) + 0.004 * Math.sin(p[0] * 31 + p[1] * 17) * Math.sin(p[1] * 41 + p[2] * 29);
        return p.map((v, i) => v + n[i] * k);
      }),
      yoke = shoulderY - 0.09;
    const upper = (p) => Math.min(p[1] - yoke, -on.armhole(p));
    add(clip(jacket, upper), padded(l.yoke ?? l.parka));
    add(
      clip(jacket, (p) => -upper(p)),
      padded(l.parka),
    );
    cover.sleeve = wristAt;
  } else if (l.raincoat) {
    // Erst glätten, dann aufblasen, sonst klappen kleine Falten um
    const coat = shape(relax(inflate(relax(subdivide(loose(get('long'), 0.006, 0.9)), 7), 0.021), 3), (p, n) => {
      const k =
        0.004 * Math.sin(p[1] * 46 + Math.sin(p[0] * 19) * 2) * smooth(0.05, 0.2, Math.abs(p[0])) +
        0.003 * Math.sin(p[0] * 40 + p[1] * 9);
      return p.map((v, i) => v + n[i] * k);
    });
    add(coat, oilskin(l.raincoat.color));
    add(coattail(coat), oilskin(l.raincoat.color));
    // Kragen, Leiste und Druckknöpfe
    const snap = std(l.raincoat.trim ?? '#e9e4d6', 0.5);
    for (const loop of rims(coat))
      if (loop.every((i) => coat.points[i * 3 + 1] > shoulderY + 0.03))
        add(relax(band(coat, loop, [[-0.002, -0.01], [0.007, 0], [0.012, 0.03], [0.004, 0.036], [-0.004, 0.03], [-0.004, 0]]), 1), oilskin(l.raincoat.color)); // prettier-ignore
    add(
      inflate(
        clip(coat, (p) => Math.min(0.024 - Math.abs(p[0]), -0.03 - p[2])),
        0.004,
      ),
      oilskin(l.raincoat.color),
    );
    add(join([0.02, 0.11, 0.2, 0.29, 0.38].map((y) => stud(coat, y, 0.007))), snap);
    cover.sleeve = wristAt;
  } else if (l.jacket) {
    // Kurze Jacke aus Leder oder festem Tuch mit Kragen, Knopfleiste und Bündchen
    const { color, collar = color, button = '#c99a3f', rough = 0.42, plush = 0 } = l.jacket,
      hide = () => std(color, rough, { side: THREE.DoubleSide }),
      coat = shape(relax(inflate(relax(subdivide(loose(get('long'), 0.003, 0.7)), 5), 0.012), 2), (p, n) => {
        const arm = on.armhole(p) > 0 ? 1 : 0,
          k =
            0.0035 * Math.sin(p[1] * (arm ? 95 : 60) + Math.sin(p[0] * 23) * 2.4) * smooth(0.04, 0.2, Math.abs(p[0])) +
            0.002 * Math.sin(p[0] * 52 + p[1] * 13) -
            0.01 * smooth(0.02, -0.05, p[1]) * !arm;
        return p.map((v, i) => v + n[i] * k);
      });
    add(coat, folds(hide(), 'blouseFolds', 0.7));
    const high = plush ? 0.05 : 0.034,
      thick = plush ? 0.022 : 0.008;
    for (const loop of rims(coat)) {
      const y = loop.reduce((s, i) => s + coat.points[i * 3 + 1], 0) / loop.length;
      if (y > shoulderY - 0.02 && loop.every((i) => Math.abs(coat.points[i * 3]) < 0.16))
        add(relax(band(coat, loop, [[-0.002, -0.014], [thick, -0.004], [thick + 0.004, high * 0.6], [thick * 0.6, high], [-0.004, high * 0.8], [-0.005, 0]]), 1), std(collar, plush ? 1 : rough, { side: THREE.DoubleSide })); // prettier-ignore
    }
    add(
      inflate(
        clip(coat, (p) => Math.min(0.014 - Math.abs(p[0]), -0.03 - p[2])),
        0.003,
      ),
      hide(),
    );
    add(join([0.03, 0.1, 0.17, 0.24, 0.31, 0.38].map((y) => stud(coat, y, 0.0065))), std(button, 0.3, { metalness: 0.7 })); // prettier-ignore
    cover.sleeve = wristAt;
  } else if (l.knit) {
    const wool = relax(inflate(loose(get('long')), 0.007), 2);
    printParts(
      wool,
      () => std('#ffffff', 1, { side: THREE.DoubleSide }),
      knitted(l.knit, 'body'),
      knitted(l.knit, 'sleeve'),
      wristAt,
    );
    trim(wool, l.knit.base, atNeck, roll(0.009));
    trim(wool, l.knit.accent ?? l.knit.base, atSleeve, roll(0.0055));
    cover.sleeve = wristAt;
  } else if (l.polo || waist || l.collar || l.striped) {
    const blouse = relax(tucked(get('blouse')), 3),
      to = build.upper * 0.62,
      white = () => folds(fabric(l.shirt), 'blouseFolds', 1.1);
    // Das Hemd ist seitlich geschlitzt, darunter schließt der Stoff
    add(
      clip(trunkOnly(relax(tucked(inflate(get('tee'), -0.024)), 3)), (p) => 0.11 - p[1]),
      fabric(l.polo?.base ?? l.striped?.base ?? l.shirt),
    );
    if (waist) {
      add(blouse, white());
      const vest = inflate(
          clip(trunkOnly(blouse), (p) => p[1] + 0.03),
          0.0055,
        ),
        m = folds(fabric('#ffffff'), 'blouseFolds', 0.8);
      add(
        pattern(vest, around(-0.03, shoulderY + 0.09)),
        Object.assign(printed(m, l.vest ? cableVest(l.vest) : evening(l.waistcoat)), { alphaTest: 0.5 }),
      );
      cover.sleeve = wristAt;
    } else if (l.polo?.sleeveless) {
      const top = trunkOnly(blouse);
      add(
        pattern(top, around(y0(top), shoulderY + 0.09)),
        printed(folds(fabric('#ffffff'), 'blouseFolds'), polo(l.polo)),
      );
      edge(top, (p) => -on.armhole(p), l.polo.trim);
      cover.sleeve = -0.04;
    } else {
      const shirt = short(blouse, to);
      if (l.striped) {
        printParts(
          shirt,
          () => folds(fabric('#ffffff'), 'blouseFolds'),
          breton(l.striped, 11),
          breton(l.striped, 5),
          to,
        );
        edge(sleevesOnly(shirt), (p) => to - on.arm(p), l.striped.stripe, 0.008);
      } else if (l.polo) {
        printParts(shirt, () => folds(fabric('#ffffff'), 'blouseFolds'), polo(l.polo), plain(l.polo.base), to);
        edge(sleevesOnly(shirt), (p) => to - on.arm(p), l.polo.trim, 0.016);
      } else {
        add(shirt, folds(fabric(l.shirt), 'blouseFolds'));
        edge(sleevesOnly(shirt), (p) => to - on.arm(p), l.collar, 0.016);
      }
      cover.sleeve = to;
    }
  } else {
    const tee = l.kilt || l.veil ? tucked(get('tee'), 0.01) : l.scales ? loose(get('tee')) : tucked(slim(get('tee')));
    if (l.scales) {
      const top = trunkOnly(tee);
      add(pattern(top, around(y0(top), shoulderY + 0.09)), onSecond(scaleCloth(l.scales)));
      edge(top, (p) => -on.armhole(p), l.scales.shine, 0.01);
      cover.sleeve = -0.04;
    } else {
      add(tee, folds(fabric(l.shirt), 'teeFolds', 1.1));
      let far = 0;
      for (let i = 0; i < tee.points.length; i += 3)
        far = Math.max(far, on.arm([tee.points[i], tee.points[i + 1], tee.points[i + 2]]));
      cover.sleeve = Math.min(far, build.upper) * 0.6;
    }
  }

  // ---- Hose, Rock, Strümpfe, Schuhe ----
  const bottom = () =>
      folds(std(l.skirt?.color ?? l.bottom, 0.9, { side: THREE.DoubleSide }), 'teeFolds', long ? 1 : 0.8),
    jeans = get('jeans'),
    reach = skirted ? 0.1 : l.barefoot && l.knit ? 0.24 : sex === 'f' ? 0.17 : 0.25;
  /** Bund über dem eingesteckten Hemd. */
  const waistband = (mesh, color) => {
    const top = rims(mesh).find((r) => r.every((i) => mesh.points[i * 3 + 1] > -0.06));
    if (top) add((band(mesh, top, [[-0.001, -0.012], [0.004, -0.004], [0.0045, 0.03], [-0.004, 0.034]])), std(color, 0.85, { side: THREE.DoubleSide })); // prettier-ignore
  };
  let legs = jeans;
  if (long) {
    if (l.parka) legs = relax(inflate(jeans, 0.01), 2);
    else if (l.warm) legs = inflate(jeans, 0.003);
    const boot = l.parka || l.raincoat;
    if (waist) waistband(legs, l.vest?.trim ?? l.bottom);
    add(boot ? clip(legs, (p) => build.thigh + 0.18 - on.leg(p)) : legs, bottom());
    cover.leg = build.thigh + build.shank - 0.06;
  } else {
    // Kurze Hose: Die Beine werden zum Saum hin weiter
    const cut = clip(jeans, (p) => reach - on.leg(p)),
      shorts = shape(cut, (p, n) => {
        const t = skirted ? 0 : smooth(0.02, reach, on.leg(p));
        return p.map(
          (v, i) =>
            v +
            n[i] *
              (skirted
                ? -0.016
                : 0.003 +
                  0.016 * t * (0.8 + 0.35 * Math.sin(Math.atan2(p[0] - Math.sign(p[0]) * 0.1, p[2]) * 5 + p[0] * 9))),
        );
      });
    if (!l.scales && !l.knit && !skirted) waistband(shorts, l.bottom);
    add(shorts, l.scales ? onSecond(scaleCloth(l.scales)) : bottom());
    cover.leg = reach;
  }
  const body = get('body'),
    highest = (mesh) => {
      let y = -9;
      for (let i = 1; i < mesh.points.length; i += 3) y = Math.max(y, mesh.points[i]);
      return -0.05 - y;
    };
  if (!l.barefoot) {
    const shoe = get('shoe'),
      isSock = (u, v) => u > 0.74 && v < 0.2,
      boots = l.parka || l.raincoat;
    if (!boots && !l.trousers)
      add(
        l.kilt ? kneeSock(body, build, on) : corners(shoe, isSock),
        std(l.kilt ? '#c9c2ad' : (l.socks ?? '#f4f2ee'), 0.95, { side: THREE.DoubleSide }),
      );
    const upper = corners(shoe, (u, v) => !isSock(u, v)),
      leather = l.raincoat ? oilskin(l.shoes) : std(l.shoes, 0.62);
    if (!l.raincoat) leather.map = picture('shoe');
    add(boots ? inflate(upper, 0.007) : upper, leather);
    if (boots)
      add(
        shaft(legs, build, l.parka ? 0.014 : 0.006),
        l.raincoat ? oilskin(l.shoes) : std(l.shoes, 0.9, { side: THREE.DoubleSide }),
      );
    cover.sock = l.kilt ? build.thigh + 0.06 : highest(shoe);
  }

  // ---- Haut: nur, was nicht bedeckt ist ----
  const hidden = (i) => {
    const p = [body.points[i * 3], body.points[i * 3 + 1], body.points[i * 3 + 2]],
      zone = zoneOf(body, i);
    if (zone === 'hand') return (l.warm || l.gloves) && !l.raincoat;
    if (zone === 'foot') return !l.barefoot;
    if (zone === 'head') return false;
    // Rumpf unter der Achsel
    if (zone !== 'arm' && zone !== 'leg' && p[1] > -0.12 && p[1] < shoulderY - 0.125) return true;
    if (Math.abs(p[0]) > Math.abs(rest.sides[0].shoulder[0]) - 0.04 && p[1] > -0.3 && zone !== 'leg')
      return on.arm(p) < cover.sleeve - 0.035 && (cover.sleeve > 0 || on.armhole(p) < -0.012);
    if (zone === 'leg' || p[1] < -0.12)
      return on.leg(p) < cover.leg - 0.04 || (cover.sock > 0 && on.leg(p) > cover.sock + 0.07);
    return p[1] < shoulderY - (on.front(p) ? 0.09 : 0.005);
  };
  const skin = std(new THREE.Color(l.skin), 0.58, { map: picture(sex === 'f' ? 'skinF' : 'skinM') });
  tint(skin.color, TONE[sex]);
  add(
    // Unter der Kleidung sinkt die Haut ein wenig ein, damit sie nirgends durch den Stoff kommt
    inflate(
      corners(body, (u, v, i) => !hidden(i)),
      (p) =>
        -0.016 *
        smooth(0.03, -0.02, on.armhole(p)) *
        Math.max(smooth(shoulderY - 0.02, shoulderY - 0.08, p[1]), smooth(0.075, 0.1, Math.abs(p[0]))) *
        (p[1] > -0.1),
    ),
    skin,
    { skin: true },
  );
  if ((l.warm || l.gloves) && !l.raincoat) {
    const hands = corners(
      body,
      (u, v, i) =>
        zoneOf(body, i) === 'hand' ||
        (zoneOf(body, i) === 'arm' && on.arm([0, 1, 2].map((k) => body.points[i * 3 + k])) > wristAt - 0.05),
    );
    add(relax(inflate(hands, l.parka ? 0.008 : 0.0035), l.parka ? 3 : 1), std(l.gloves ?? '#2a2c33', 0.95));
  }

  if (l.beard) add(beard(body, build), whiskers(l.hair), { shadow: false });

  // ---- Augen, Brauen, Haare ----
  add(
    get('eyes'),
    new THREE.MeshPhysicalMaterial({ map: picture('eyes'), roughness: 0.12, clearcoat: 0.6, alphaTest: 0.3 }),
    { shadow: false },
  );
  const hairs = (name, color, more) =>
    new THREE.MeshStandardMaterial({
      map: picture(name),
      color,
      side: THREE.DoubleSide,
      roughness: 0.55,
      alphaTest: 0.42,
      ...more,
    });
  add(
    get('brows'),
    hairs('brows', new THREE.Color(l.hair).multiplyScalar(0.8), {
      transparent: true,
      alphaTest: 0.05,
      depthWrite: false,
    }),
    { shadow: false },
  );
  add(get('lashes'), hairs('lashes', '#120c0a', { transparent: true, alphaTest: 0.05, depthWrite: false }), {
    still: true,
  });
  const style = HAIR[l.style] ?? (sex === 'f' ? 'ponytail' : 'short'),
    covered = l.cap || l.beanie || l.straw || l.raincoat || l.flyer || l.beret || l.kepi || l.toque;
  let hair = get(style);
  if (covered) hair = clip(hair, (p) => rest.eye[1] + 0.055 + 0.25 * smooth(-0.02, -0.1, p[2]) * -0.05 - p[1]);
  // Unter der Kapuze schaut nur der Haaransatz heraus
  if (l.raincoat && !l.raincoat.hat) hair = clip(hair, (p) => 0.01 - p[2]);
  const lock = hairs(style, new THREE.Color(l.hair));
  brighten(lock.color);
  add(hair, lock);
  return { meshes: out, fit };
}

/** Maße für alles, was fest aufsitzt. `ring(y, more)`: [halbe Breite, Mitte in z, halbe Tiefe] des Rumpfs in Höhe `y`, `skull`: dasselbe für den Kopf über den Augen, `top`: Scheitel. */
function fitting(body, build) {
  const slice = (y, h, keep) => {
      let [w, a, b] = [0, 9, -9];
      for (let i = 0; i < body.points.length / 3; i++) {
        const [x, Y, z] = [body.points[i * 3], body.points[i * 3 + 1], body.points[i * 3 + 2]];
        if (Math.abs(Y - y) > h || !keep(i)) continue;
        w = Math.max(w, Math.abs(x));
        a = Math.min(a, z);
        b = Math.max(b, z);
      }
      return [w, (a + b) / 2, (b - a) / 2];
    },
    eye = build.rest.eye[1];
  let top = 0;
  for (let i = 1; i < body.points.length; i += 3) top = Math.max(top, body.points[i]);
  return {
    ring: (y) => slice(y, 0.012, (i) => !['arm', 'hand'].includes(zoneOf(body, i))),
    skull: slice(eye + 0.05, 0.008, () => true),
    top,
  };
}

/** Frisuren aus den Orten und welche Haare dazu gehören. */
const HAIR = {
  zopf: 'ponytail',
  dutt: 'bun',
  flechte: 'braid',
  bob: 'bob',
  kurz: 'short',
  zurueck: 'slick',
  stoppel: 'crop',
};

const plain = (color) =>
  canvasTexture(4, 4, (c, r, w, h) => {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
  });
const onSecond = (m) => {
  for (const k of ['map', 'bumpMap']) if (m[k]) m[k].channel = 1;
  m.side = THREE.DoubleSide;
  return m;
};
/** Färbt so, dass ein Bild mit dem Grundton `tone` in der Farbe `color` erscheint. */
function tint(color, tone) {
  const t = new THREE.Color(tone);
  color.setRGB(Math.min(1.5, color.r / t.r), Math.min(1.5, color.g / t.g), Math.min(1.5, color.b / t.b));
}
/** Die Haarbilder sind grau, darum etwas mehr Licht. */
const brighten = (c) => c.multiplyScalar(1.5).addScalar(0.012);

/** Kniestrumpf mit umgeschlagenem Rand. */
function kneeSock(body, build, on) {
  const top = build.thigh + 0.06,
    leg = clip(
      corners(body, (u, v, i) => ['leg', 'foot'].includes(zoneOf(body, i))),
      (p) => on.leg(p) - top,
    );
  return inflate(leg, (p) => 0.003 + 0.005 * smooth(top + 0.075, top + 0.065, on.leg(p)));
}
/** Knopf vorn in der Mitte auf Höhe `y`, folgt dem Stoff darunter. */
function stud(mesh, y, size) {
  let best = 0,
    far = 9;
  for (let i = 0; i < mesh.points.length / 3; i++) {
    const [a, b, c] = [0, 1, 2].map((k) => mesh.points[i * 3 + k]),
      d = c > 0 ? 9 : Math.hypot(a, b - y);
    if (d < far) [best, far] = [i, d];
  }
  const g = new THREE.SphereGeometry(1, 8, 6).scale(size, size, size * 0.6),
    p = g.attributes.position,
    points = new Float32Array(p.count * 3),
    copy = (list) => Array.from({ length: p.count * 4 }, (_, i) => list[best * 4 + (i % 4)]);
  for (let i = 0; i < p.count; i++)
    points.set([p.getX(i), p.getY(i) + y, p.getZ(i) + mesh.points[best * 3 + 2] - 0.005], i * 3);
  return { points, tri: [...g.index.array], own: points.filter((_, i) => i % 3 === 0).map((_, i) => i), uv: [...g.attributes.uv.array], bone: copy(mesh.bone), weight: copy(mesh.weight) }; // prettier-ignore
}

/** Schoß der Regenjacke: fällt vom Saum bis zur Mitte der Oberschenkel und geht unten mit den Beinen mit. */
function coattail(coat) {
  const loop = rims(coat).find((r) => r.every((i) => coat.points[i * 3 + 1] < 0)),
    top = -0.075,
    length = 0.3,
    rows = 9,
    thigh = ['thighR', 'thighL'].map((b) => BONES.indexOf(b)),
    cape = band(coat, loop, (p, t) =>
      Array.from({ length: rows }, (_, k) => {
        const d = k / (rows - 1);
        return [
          d * 0.07 +
            0.012 * smooth(0, 0.15, d) +
            d * 0.014 * Math.sin(t * 6.2832 * 7 + 1) +
            d * 0.008 * Math.sin(t * 6.2832 * 11),
          -d * length - (p[1] - top) * d,
        ];
      }),
    );
  return rebone(cape, (p, w) => {
    const d = clamp((top - p[1]) / length),
      share = 0.94 * smooth(-0.25, 0.4, d) * clamp(d * 9),
      right = smooth(-0.07, 0.07, p[0]);
    for (const [b, v] of w) w.set(b, v * (1 - share));
    w.set(thigh[0], (w.get(thigh[0]) ?? 0) + share * right);
    w.set(thigh[1], (w.get(thigh[1]) ?? 0) + share * (1 - right));
  });
}

/** Schaft eines Stiefels: liegt über der Hose und wird zum Knöchel hin schmal. */
function shaft(trousers, build, fat) {
  const on = (p) => -0.05 - p[1],
    top = build.thigh + 0.15,
    end = build.thigh + build.shank;
  return inflate(
    clip(trousers, (p) => Math.min(on(p) - top, end - 0.005 - on(p))),
    (p) => fat + 0.006 * smooth(top + 0.03, top + 0.02, on(p)) - 0.014 * smooth(top + 0.1, end, on(p)),
  );
}

/** Bart aus mehreren dünnen Schichten über dem Kinn. Nach außen bleiben immer weniger Haare stehen. */
function beard(body, build) {
  const [, eyeY, eyeZ] = build.rest.eye,
    ease = (a, b, v) => clamp((v - a) / (b - a)),
    /** Dichte 0..1 an einem Punkt der Haut. */
    grows = ([x, y, z]) => {
      const u = eyeY - y,
        w = Math.abs(x),
        top = w < 0.03 ? 0.058 : w < 0.05 ? 0.058 + (w - 0.03) * 0.75 : 0.073 - (w - 0.05) * 2.6,
        lips = Math.hypot(w / 0.03, (u - 0.08) / 0.0105);
      return (
        ease(0, 0.011, u - top) *
        ease(0.142, 0.122, u) *
        ease(0.08, 0.07, z - eyeZ) *
        (z < eyeZ + 0.02 ? ease(0.95, 1.25, lips) : 1)
      );
    },
    at = (i) => [body.points[i * 3], body.points[i * 3 + 1], body.points[i * 3 + 2]],
    // Ein Ring aus Dreiecken ohne Haare bleibt dabei, damit der Rand weich ausläuft
    wide = { ...body, tri: [] };
  for (let i = 0; i < body.tri.length; i += 3) {
    const t = [body.tri[i], body.tri[i + 1], body.tri[i + 2]],
      own = t.map((c) => body.own[c]);
    if (
      own.every((k) => ['head', 'trunk'].includes(zoneOf(body, k)) && at(k)[1] > 0.4) &&
      own.some((k) => grows(at(k)) > 0)
    )
      wide.tri.push(...t);
  }
  return join(
    [0.0008, 0.0022, 0.0036, 0.005, 0.0064, 0.0078].map((more, k) => {
      const layer = shape(wide, (p, n) => {
        const g = grows(p),
          long = more * (0.5 + 0.8 * ease(0.07, 0.115, eyeY - p[1]));
        return [p[0] + n[0] * long * g, p[1] + n[1] * long * g - long * 0.5 * g, p[2] + n[2] * long * g];
      });
      return {
        ...layer,
        uv1: [...layer.own].flatMap((i) => {
          const [x, y, z] = at(i);
          return [(Math.atan2(x, 0.03 - (z - eyeZ)) * 0.075) / 0.05, (y + more * 0.9) / 0.05];
        }),
        color: [...layer.own].flatMap((i) => {
          const shade = 0.55 + 0.09 * k;
          return [shade, shade, shade, 1.9 * grows(at(i)) - 0.17 * k];
        }),
      };
    }),
  );
}
/** Haare des Barts: kurze Striche unterschiedlicher Höhe. */
function whiskers(color) {
  const map = canvasTexture(256, 256, (c, r, w) => {
    c.fillStyle = 'rgba(255,255,255,.2)';
    c.fillRect(0, 0, w, w);
    for (let i = 0; i < 2600; i++) {
      const x = r() * w,
        y = r() * w,
        light = 195 + r() * 60;
      c.strokeStyle = `rgba(${light},${light},${light},${0.35 + r() * 0.65})`;
      c.lineWidth = 1.6 + r() * 1.6;
      for (const [a, b] of [
        [0, 0],
        [w, 0],
        [-w, 0],
        [0, w],
        [0, -w],
      ]) {
        // prettier-ignore
        c.beginPath();
        c.moveTo(x + a, y + b);
        c.lineTo(x + a + (r() - 0.5) * 5, y + b + 9 + r() * 9);
        c.stroke();
      }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.channel = 1;
  return new THREE.MeshStandardMaterial({
    map,
    color: new THREE.Color(color).multiplyScalar(1.5).addScalar(0.01),
    vertexColors: true,
    roughness: 0.85,
    alphaTest: 0.5,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
  });
}
