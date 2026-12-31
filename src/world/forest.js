import * as THREE from 'three';
import { quality, thin } from '../core/quality.js';
import { surfaceMaterial } from '../core/materials.js';
import { GRID, INSET, VIEWS, bakeTree, treeParts } from '../assets/trees/bake.js';

/** So weit weg darf ein Baum noch aus echten Ästen und Büscheln bestehen, dahinter genügt sein Bild. */
const NEAR = 48,
  MOST = 26;

/** Durchscheinendes Laub: Von hinten beleuchtete Blätter leuchten gelbgrün. */
const THROUGH = /* glsl */ `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  { vec3 L = directionalLights[0].direction; float behind = pow(clamp(dot(normalize(vViewPosition), -L) * .5 + .5, 0., 1.), 3.), wrap = clamp(.35 - dot(normal, L), 0., 1.);
    reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(1.15, 1.2, .55) * leafy * lit * (.06 * wrap + .3 * behind * wrap); }
  #endif
  reflectedLight.directSpecular *= .35; reflectedLight.indirectSpecular *= .25 * lit;`;

const place = (t) => {
  const s = Math.sin(t.x * 12.9 + t.z * 7.7) * 0.5 + 0.5;
  return { s, wide: t.h * (0.88 + s * 0.26), turn: s * 40 };
};
const shadeOf = (t, s, tint) => new THREE.Color(0.86 + s * 0.3, 0.9 + s * 0.2, 0.86 + s * 0.1).multiply(tint);

/** Ferne Bäume: je eine Fläche, die sich zur Kamera dreht und die passende von acht Ansichten zeigt. */
function pictures(shared, renderer, kind, trees, tint, seed) {
  const atlas = bakeTree(renderer, kind, seed),
    geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    turns = new Float32Array(trees.length),
    mat = surfaceMaterial(shared, {
      alphaTest: 0.4,
      alphaToCoverage: quality.msaa,
      side: THREE.DoubleSide,
      roughness: 1,
      key: 'tree-picture',
      // Verschneite Fichten bringen ihren Schnee schon mit
      uniforms: {
        uTree: { value: atlas.color },
        uTreeN: { value: atlas.normal },
        uFresh: { value: kind === 'schneefichte' ? 0.2 : 0.9 },
      },
      vertexPars: /* glsl */ `attribute float turn; varying vec2 vTree; varying vec3 vRight; varying vec3 vFront;`,
      vertex: /* glsl */ `
        vec3 foot = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz, front = cameraPosition - foot; front.y = 0.; front = normalize(front);
        vec3 right = vec3(front.z, 0., -front.x); float view = mod(floor((atan(front.x, front.z) - turn) / 6.2831853 * ${VIEWS}. + .5), ${VIEWS}.);
        float sway = sin(uTime * 1.1 + foot.x * .13 + foot.z * .09) * .006 * position.y * position.y;
        transformed = right * (position.x + sway) * length(instanceMatrix[0].xyz) / length(instanceMatrix[1].xyz) + vec3(0., position.y, 0.);
        vTree = (vec2(mod(view, ${GRID[0]}.), floor(view / ${GRID[0]}.)) + ${INSET} + uv * ${1 - 2 * INSET}) / vec2(${GRID[0]}., ${GRID[1]}.); vRight = right; vFront = front;`,
      pars: /* glsl */ `uniform sampler2D uTree, uTreeN; uniform float uFresh; varying vec2 vTree; varying vec3 vRight, vFront; vec3 treeN; float lit, leafy;`,
      surface: /* glsl */ `
        vec2 at = vTree + vec2(sin(uTime * 2.3 + vWPos.y * 1.7 + vWPos.x), cos(uTime * 1.9 + vWPos.y * 2.1 + vWPos.z)) * .0004;
        vec4 T = texture2D(uTree, at), N = texture2D(uTreeN, at); vec2 px = fwidth(vTree) * vec2(textureSize(uTree, 0)); float far = max(0., log2(max(px.x, px.y)));
        diffuseColor.a = T.a * (1. + .22 * far); vec3 root = T.rgb / max(T.a, .08); col *= root * root; leafy = smoothstep(.0, .06, col.g - col.b);
        vec3 n = N.rgb / max(N.a > 0. ? T.a : 1., .08) * 2. - 1.; lit = clamp(N.a / max(T.a, .08), 0., 1.); treeN = normalize(vRight * n.x + vec3(0., n.y, 0.) + vFront * max(n.z, .05));
        col *= .25 + .75 * lit; col = mix(col, vec3(.8, .84, .9) * (.45 + .55 * lit), uSnow * uFresh * smoothstep(-.1, .55, treeN.y + (texture2D(uNoise, vWPos.xy * .31).r - .5) * .8));`,
    }),
    compile = mat.onBeforeCompile;
  mat.onBeforeCompile = (s) => {
    compile(s);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(treeN, 0.)).xyz);',
      ) // prettier-ignore
      .replace('#include <lights_fragment_end>', THROUGH);
  };
  const mesh = new THREE.InstancedMesh(geo, mat, trees.length),
    m = new THREE.Matrix4();
  trees.forEach((t, i) => {
    const { s, wide, turn } = place(t);
    turns[i] = turn;
    mesh.setMatrixAt(i, m.makeScale(wide, t.h, wide).setPosition(t.x, t.y - t.h * 0.02, t.z));
    mesh.setColorAt(i, shadeOf(t, s, tint));
  });
  geo.setAttribute('turn', new THREE.InstancedBufferAttribute(turns, 1));
  mesh.frustumCulled = false;
  mesh.addEventListener('dispose', atlas.dispose);
  return mesh;
}

/** Nahe Bäume: wirklich gewachsen, mit Ästen und Laubbüscheln, die im Wind zittern und Schatten werfen. */
function grown(shared, kind, trees, tint) {
  const group = new THREE.Group(),
    kinds = Math.min(2, trees.length);
  for (let k = 0; k < kinds; k++) {
    const list = trees.filter((_, i) => i % kinds === k);
    for (const { geometry, map, color, scars = 0, leafy, group: range } of treeParts(
      kind,
      5 + k * 6,
      0.4 + 0.6 * quality.scatter,
    )) {
      const mat = leafy
          ? surfaceMaterial(shared, {
              map,
              alphaTest: 0.4,
              alphaToCoverage: quality.msaa,
              side: THREE.DoubleSide,
              roughness: 0.9,
              key: 'tree-leaves',
              vertexPars: 'attribute float ao; varying float vAo;',
              vertex: /* glsl */ `vAo = ao; { vec3 q = (instanceMatrix * vec4(position, 1.)).xyz; float hang = uv.y * .007; transformed += vec3(sin(uTime * 1.9 + q.x * 1.7 + q.y), sin(uTime * 2.6 + q.z * 2.1), cos(uTime * 2.2 + q.z * 1.3 + q.y)) * hang + vec3(sin(uTime * 1.1 + q.x * .1), 0., 0.) * .008 * position.y * position.y; }`,
              pars: 'varying float vAo; float lit, leafy;',
              surface: /* glsl */ `vec2 px = fwidth(vMapUv) * 256.; col /= max(diffuseColor.a, .2); diffuseColor.a *= 1. + .3 * max(0., log2(max(px.x, px.y)));
                lit = vAo; leafy = 1.; col *= .25 + .75 * lit; col = mix(col, vec3(.8, .84, .9), uSnow * .85 * smoothstep(.0, .5, vWNor.y) * lit);`,
            })
          : surfaceMaterial(shared, {
              color,
              roughness: 0.95,
              key: `tree-bark${scars}`,
              vertexPars: 'attribute float ao; varying float vAo;',
              vertex: 'vAo = ao;',
              pars: 'varying float vAo;',
              surface: /* glsl */ `vec4 n = texture2D(uNoise, vec2(vWPos.x + vWPos.z, vWPos.y * .25) * 1.7), f = texture2D(uNoise, vec2(vWPos.x - vWPos.z, vWPos.y * .3) * 6.); col *= (.55 + .5 * n.r + .4 * f.g) * (.3 + .7 * vAo); col = mix(col, vec3(.13, .15, .07), smoothstep(.55, .75, n.b) * .35);${scars ? ' col *= 1. - .85 * smoothstep(.56, .6, texture2D(uNoise, vec2(vWPos.x + vWPos.z, vWPos.y * 5.5) * .75).g);' : ''} col = mix(col, vec3(.8, .84, .9), uSnow * .9 * smoothstep(.15, .6, vWNor.y)); col *= 1. - uWet * .3; bump = f.g * .012;`,
            }),
        compile = mat.onBeforeCompile;
      if (leafy)
        mat.onBeforeCompile = (s) => {
          compile(s);
          s.fragmentShader = s.fragmentShader
            .replace(
              '#include <normal_fragment_begin>',
              '#include <normal_fragment_begin>\nnormal = normalize(vNormal);',
            )
            .replace('#include <lights_fragment_end>', THROUGH);
        };
      const mesh = new THREE.InstancedMesh(geometry, range === undefined ? mat : [0, 1].map((g) => (g === range ? mat : new THREE.MeshBasicMaterial({ visible: false })),), list.length), // prettier-ignore
        o = new THREE.Object3D();
      list.forEach((t, i) => {
        const { s, wide, turn } = place(t);
        o.position.set(t.x, t.y - t.h * 0.02, t.z);
        o.rotation.y = turn;
        o.scale.set(wide, t.h, wide);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        mesh.setColorAt(i, leafy ? shadeOf(t, s, tint) : new THREE.Color(1, 1, 1));
      });
      mesh.castShadow = true;
      mesh.receiveShadow = !leafy;
      mesh.frustumCulled = false;
      mesh.userData.stands = list.map((t) => t.z);
      group.add(mesh);
    }
  }
  return group;
}

/**
 * Wald oder einzelne Bäume. `trees`: Liste aus { kind, x, y, z, h }, Arten in `assets/trees/species.js`.
 * `tint` färbt alle Kronen, `keep`: auch auf schwachen Geräten nie lichten. Nahe Bäume sind echt, ferne sind Bilder von ihnen,
 * `far` sagt, wie weit weg einer steht. `passing`: Der Wald fährt vorbei, dann werden Bäume erst in der Nähe echt, siehe `passForest`.
 */
export function createForest(
  shared,
  trees,
  { renderer, tint = '#ffffff', keep = false, far = (t) => Math.hypot(t.x, t.z), passing = false } = {},
) {
  // Nahe Bäume bleiben immer stehen, ferne werden auf schwächeren Geräten gelichtet
  if (quality.trees < 1 && !keep)
    trees = [...trees.filter((t) => far(t) < 90), ...thin(trees.filter((t) => far(t) >= 90), quality.trees)]; // prettier-ignore
  const group = new THREE.Group(),
    shade = new THREE.Color(tint),
    // Was niedriger als ein Mensch zweimal hoch ist, wächst als Busch
    kinds = Map.groupBy ? Map.groupBy(trees, kindOf) : trees.reduce((m, t) => m.set(kindOf(t), [...(m.get(kindOf(t)) ?? []), t]), new Map()); // prettier-ignore
  for (const [kind, list] of kinds) {
    const near = list
        .filter((t) => far(t) < NEAR)
        .sort((a, b) => far(a) - far(b))
        .slice(0, Math.round(MOST * quality.trees)),
      rest = passing ? list : list.filter((t) => !near.includes(t));
    if (near.length) group.add(grown(shared, kind, near, shade));
    // Große Wälder bekommen zwei verschiedene Bäume je Art
    const kinds = rest.length > 30 && quality.trees > 0.5 ? 2 : 1;
    for (let k = 0; k < kinds; k++) {
      const part = rest.filter((_, i) => i % kinds === k);
      if (!part.length) continue;
      const mesh = pictures(shared, renderer, kind, part, shade, 7 + k * 31);
      // Diese Bäume gibt es doppelt: als Bild und echt
      if (passing) mesh.userData.twins = part.flatMap((t, i) => (near.includes(t) ? [[i, t.z]] : []));
      group.add(mesh);
    }
  }
  return group;
}
/**
 * Zeichnet in einem vorbeifahrenden Wald (`passing`) nur die Bäume als echte, die gerade nah am Platz sind. Alle anderen sind Bilder, sonst
 * zeichnet die Grafikkarte Äste und Blätter von Bäumen, die Hunderte Meter weit weg oder hinter der Kamera stehen.
 * `root`: der Teil der Strecke, in dem der Wald steckt. Liefert eine Funktion, die jedes Bild mit der Lage dieses Teils aufgerufen wird.
 */
export function passForest(root, [from, to] = [-62, 46]) {
  const real = [],
    twins = [],
    none = new THREE.Matrix4().makeScale(0, 0, 0);
  root.traverse((o) => {
    if (!o.isInstancedMesh) return;
    const { stands, twins: t } = o.userData,
      all = () => ({ o, m: o.instanceMatrix.array.slice(), c: o.instanceColor.array.slice(), was: null });
    if (stands) real.push({ ...all(), stands });
    if (t?.length) twins.push({ ...all(), t });
  });
  const near = (z) => z > from && z < to;
  return (at) => {
    for (const r of real) {
      const on = r.stands.flatMap((z, i) => (near(at + z) ? [i] : [])),
        now = on.join();
      if (now === r.was) continue;
      r.was = now;
      on.forEach((i, k) => {
        r.o.instanceMatrix.array.set(r.m.subarray(i * 16, i * 16 + 16), k * 16);
        r.o.instanceColor.array.set(r.c.subarray(i * 3, i * 3 + 3), k * 3);
      });
      r.o.count = on.length;
      r.o.visible = on.length > 0;
      r.o.instanceMatrix.needsUpdate = r.o.instanceColor.needsUpdate = true;
    }
    for (const r of twins) {
      const now = r.t.map(([, z]) => +near(at + z)).join('');
      if (now === r.was) continue;
      r.was = now;
      r.t.forEach(([i, z]) => r.o.instanceMatrix.array.set(near(at + z) ? none.elements : r.m.subarray(i * 16, i * 16 + 16), i * 16)); // prettier-ignore
      r.o.instanceMatrix.needsUpdate = true;
    }
  };
}
const kindOf = (t) => (t.h < 3.6 && !t.kind.endsWith('fichte') && t.kind !== 'kahl' ? 'busch' : t.kind);
