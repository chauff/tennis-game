"""
Baut src/assets/human/data.js: zwei sportliche Körper mit Skelett, Haare, Kleidung und Schuhe, klein gepackt.
Quelle: npm-Paket ara3d-data 1.4.0 (CC0, abgeleitet von MakeHuman). Aufruf: ARA3D=<entpackt>/assets python3 tools/mensch/bauen.py
"""
import base64, io, json, os, sys, zlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

sys.path.insert(0, os.path.dirname(__file__))
from quelle import ASSETS, BASE, META, SKIN, TARGETS, human, joint, load, longer_arms, worn

OUT = os.path.join(os.path.dirname(__file__), '../../src/assets/human/data.js')
HEIGHT = {'f': 1.71, 'm': 1.80}

# ---- Knochen: viele aus MakeHuman werden zu wenigen, die das Spiel bewegt ----
SIDE = ['clavicle', 'shoulder', 'upper', 'upperLow', 'fore', 'foreLow', 'hand'] + [f'finger{f}{k}' for f in range(1, 6) for k in range(1, 4)] + ['thigh', 'thighLow', 'shank', 'foot', 'toes']
BONES = ['hips', 'belly', 'waist', 'chest', 'neck', 'throat', 'head', 'tail', 'hem'] + [b + s for s in 'RL' for b in SIDE]
MAP = {'root': 'hips', 'spine05': 'belly', 'spine04': 'waist', 'spine03': 'chest', 'spine02': 'chest', 'spine01': 'chest', 'neck01': 'neck', 'neck02': 'throat', 'neck03': 'throat'}
PAIR = {'pelvis': 'hips', 'breast': 'chest', 'clavicle': 'clavicle', 'shoulder01': 'shoulder', 'upperarm01': 'upper', 'upperarm02': 'upperLow', 'lowerarm01': 'fore', 'lowerarm02': 'foreLow', 'wrist': 'hand',
        'upperleg01': 'thigh', 'upperleg02': 'thighLow', 'lowerleg01': 'shank', 'lowerleg02': 'shank', 'foot': 'foot'}


def bone(name):
    if name in MAP:
        return BONES.index(MAP[name])
    part, _, side = name.partition('.')
    if part in PAIR:
        k = PAIR[part]
        return BONES.index(k if k in BONES else k + side)
    if part.startswith('metacarpal'):
        return BONES.index('hand' + side)
    if part.startswith('finger'):
        return BONES.index(f'finger{part[6]}{part[8]}' + side)
    if part.startswith('toe'):
        return BONES.index('toes' + side)
    return BONES.index('head')


W = np.zeros((SKIN, len(BONES)))
for v in range(SKIN):
    for i in range(BASE['wOff'][v], BASE['wOff'][v + 1]):
        W[v, bone(META['bones'][BASE['wBone'][i]]['name'])] += BASE['wVal'][i]
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)


def weights(full):
    """Je Punkt vier Knochen und Gewichte in 255steln."""
    ids = np.argsort(-full, 1)[:, :4]
    w = np.take_along_axis(full, ids, 1)
    w = np.round(w / w.sum(1, keepdims=True) * 255).astype(int)
    w[:, 0] += 255 - w.sum(1)
    ids[w == 0] = 0
    return ids.astype('u1'), w.astype('u1')


# ---- Körper ----
# Freundlicher Blick: Mundwinkel ein wenig nach oben, Brauen entspannt
FACE = {f'expression/units/caucasian/{k}': w for k, w in {'mouth-corner-puller': 0.4, 'eyebrows-left-inner-up': 0.25, 'eyebrows-right-inner-up': 0.25, 'eyebrows-left-up': 0.15, 'eyebrows-right-up': 0.15}.items()}
# Tennisspieler: lange Beine, schmale Hüfte, kaum Fett
LEAN = {'armslegs/upperlegs-height-incr': 0.1, 'armslegs/lowerlegs-height-incr': 0.1, **{f'armslegs/{s}-upperleg-fat-decr': 0.5 for s in 'lr'}}
f = human('female', 0.62, 0.22, 1, extra={**FACE, **LEAN, 'hip/hip-scale-horiz-decr': 0.45, 'buttocks/buttocks-volume-decr': 0.3})
m = human('male', 0.72, 0.26, 1, extra={**FACE, **LEAN, 'torso/torso-vshape-incr': 0.35})
for p, k in ((f, 1.07), (m, 1.03)):
    longer_arms(p, k)
frame = {}


def place(p, sex, points):
    """In Meter, Blick nach -z, Ursprung im Drehpunkt des Rumpfs 5 cm über den Hüftgelenken."""
    if sex not in frame:
        y = p[:SKIN, 1]
        k = HEIGHT[sex] / (y.max() - y.min())
        hip = (joint(p, 'upperleg01.L____head') + joint(p, 'upperleg01.R____head')) / 2
        frame[sex] = k, hip + np.array([0, 0.05 / k, 0]), (hip[1] - y.min()) * k
    k, o, _ = frame[sex]
    return (points - o) * k * np.array([-1, 1, -1])


blob, toc = bytearray(), {}


def put(name, array, kind):
    """Hängt Zahlen an die Daten an. Benachbarte Werte ähneln sich, darum werden Unterschiede gespeichert."""
    a = np.asarray(array).astype(np.int64)
    flat = a.reshape(len(a), -1)
    diff = np.diff(flat, axis=0, prepend=np.zeros((1, flat.shape[1]), int))
    size = {'u1': 256, '<u2': 65536}[kind]
    raw = (diff % size).astype(kind)
    lanes = raw.T.reshape(-1)
    data = lanes.tobytes() if kind == 'u1' else (lanes & 255).astype('u1').tobytes() + (lanes >> 8).astype('u1').tobytes()
    toc[name] = [len(blob), int(flat.shape[0]), int(flat.shape[1]), 1 if kind == 'u1' else 2]
    blob.extend(data)


UNIT = 1 / 16000  # Meter je Schritt


def points(name, p):
    put(name, np.round(p / UNIT) + 32768, '<u2')


def faces(quads, uvs, uv):
    """Dreiecke mit eigenen Punkten an Texturnähten. Liefert Dreiecke, Punktnummern, Texturkoordinaten."""
    order = [0, 1, 2, 0, 2, 3]
    v, u = quads[:, order].reshape(-1, 3), uvs[:, order].reshape(-1, 3)
    ok = (v[:, 0] != v[:, 1]) & (v[:, 1] != v[:, 2]) & (v[:, 0] != v[:, 2])
    pair, index = np.unique(np.stack([v[ok].ravel(), u[ok].ravel()], 1), axis=0, return_inverse=True)
    return index.reshape(-1, 3), pair[:, 0], uv.reshape(-1, 2)[pair[:, 1]]


def mesh(name, at, quads, uvs, uv, full, sexes):
    """`at`: Punkte je Körper."""
    tri, own, tex = faces(quads, uvs, uv)
    put(name + '.tri', tri.reshape(-1, 1), '<u2')
    put(name + '.own', own.reshape(-1, 1), '<u2')
    put(name + '.uv', np.round(np.clip(tex, 0, 1) * 65535), '<u2')
    ids, w = weights(full)
    put(name + '.bone', ids, 'u1')
    put(name + '.weight', w, 'u1')
    for sex in sexes:
        points(f'{name}.{sex}', at[sex])


fv, fu = BASE['faceVerts'].reshape(-1, 4), BASE['faceUVs'].reshape(-1, 4)
keep = (fv < SKIN).all(1)
# Zunge, Zähne und Mundhöhle sieht niemand: alles, was zu Zunge oder Rachen gehört, fällt weg
body = {'f': place(f, 'f', f), 'm': place(m, 'm', m)}
used = np.zeros(SKIN, bool)
used[np.unique(fv[keep])] = True
number = np.cumsum(used) - 1
mesh('body', {s: body[s][:SKIN][used] for s in body}, number[fv[keep]], fu[keep], BASE['uvs'], W[used], 'fm')

# ---- Gelenke in Ruhehaltung ----
JOINTS = {'hip': 'upperleg01', 'knee': 'lowerleg01', 'ankle': 'foot', 'ball': 'toe1-1', 'collar': 'clavicle', 'shoulder': 'upperarm01', 'elbow': 'lowerarm01', 'wrist': 'wrist'}
JOINTS |= {f'finger{a}{b}': f'finger{a}-{b}' for a in range(1, 6) for b in range(1, 4)}
rest = {}
for sex, p in (('f', f), ('m', m)):
    at = lambda n, e='head': [round(float(v), 4) for v in place(p, sex, joint(p, f'{n}____{e}'))]
    rest[sex] = {'stand': round(float(frame[sex][2]), 4), 'neck': at('neck01'), 'throat': at('neck03'), 'head': at('head'), 'belly': at('spine05'), 'waist': at('spine04'), 'chest': at('spine03'),
                 'eye': at('eye.L'), 'sides': [{k: at(f'{n}.{s}') for k, n in JOINTS.items()} | {f'tip{a}': at(f'finger{a}-3.{s}', 'tail') for a in range(1, 6)} for s in 'RL']}

# ---- Was die Figuren tragen ----


def split(a):
    """Zerlegt ein Kleidungsstück in zusammenhängende Teile. Liefert je Fläche die Nummer des Teils."""
    q = a['faceVerts'].reshape(-1, 4)
    root = np.arange(q.max() + 1)

    def find(i):
        while root[i] != i:
            root[i] = root[root[i]]
            i = root[i]
        return i
    for face in q:
        for i in face[1:]:
            root[find(i)] = find(face[0])
    return np.array([find(face[0]) for face in q])


near = np.flatnonzero(used)
WEAR = W[near].copy()
for i, b in enumerate(BONES):
    if b.startswith('finger'):
        WEAR[:, BONES.index('hand' + b[-1])] += WEAR[:, i]
        WEAR[:, i] = 0


def follow(at, quads):
    """Stoff geht mit der Haut darunter: Gewichte der nächsten Körperpunkte, danach entlang des Stoffs geglättet."""
    skin, out = body['f'][near], np.zeros((len(at), len(BONES)))
    for i, p in enumerate(at):
        d = ((skin - p) ** 2).sum(1)
        n = np.argpartition(d, 8)[:8]
        w = 1 / (d[n] + 1e-5)
        out[i] = (WEAR[n] * w[:, None]).sum(0) / w.sum()
    edges = np.unique(np.sort(np.concatenate([quads[:, [k, (k + 1) % 4]] for k in range(4)]), axis=1), axis=0)
    edges = edges[edges[:, 0] != edges[:, 1]]
    count = np.maximum(np.bincount(edges.ravel(), minlength=len(at)), 1)[:, None]
    for _ in range(4):
        s = np.zeros_like(out)
        np.add.at(s, edges[:, 0], out[edges[:, 1]])
        np.add.at(s, edges[:, 1], out[edges[:, 0]])
        out = 0.5 * out + 0.5 * s / count
    return out


def wear(name, pack, sexes='fm', pick=None, tail=None):
    pts, a = {}, None
    for sex, p in (('f', f), ('m', m)):
        if sex in sexes:
            at, a, *_ = worn(pack, p)
            pts[sex] = place(p, sex, at)
    q, u = a['faceVerts'].reshape(-1, 4), a['faceUVs'].reshape(-1, 4)
    first = pts[sexes[0]]
    if pick is not None:
        part = split(a)
        ok = np.zeros(len(q), bool)
        for k in np.unique(part):
            sel = part == k
            if pick(first[np.unique(q[sel])]):
                ok |= sel
        q, u = q[ok], u[ok]
    use = np.zeros(len(first), bool)
    use[np.unique(q)] = True
    num = np.cumsum(use) - 1
    if tail:
        full = np.zeros((len(first), len(BONES)))
        # Haare folgen dem Kopf, das lange Ende schwingt nach
        loose = tail(first)[:, None]
        full[:, BONES.index('head')] = 1 - loose[:, 0]
        full[:, BONES.index('tail')] = loose[:, 0]
    else:
        full = follow(first, q)
    mesh(name, {s: pts[s][use] for s in pts}, num[q], u, a['uvs'], full[use], sexes)
    print(name, int(use.sum()), 'Punkte', len(q) * 2, 'Dreiecke')


top = lambda p: p[:, 1].max() > 0.3
low = lambda p: p[:, 1].max() <= 0.3
ramp = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1)
hy = {s: rest[s]['head'][1] for s in 'fm'}
wear('tee', 'outfit_male_casualsuit06', pick=top)
wear('jeans', 'outfit_male_casualsuit06', pick=low)
wear('long', 'outfit_male_casualsuit02', pick=top)
wear('blouse', 'outfit_male_casualsuit03', pick=top)
wear('jacket', 'outfit_male_casualsuit05', pick=top)
wear('shoe', 'shoes_shoes02')
stiff = lambda p: p[:, 1] * 0  # nur der Kopf
wear('eyes', 'eyes_low-poly', tail=stiff)
wear('brows', 'eyebrows_eyebrow001', tail=stiff)
wear('lashes', 'eyelashes_eyelashes01', tail=stiff)
wear('ponytail', 'hair_ponytail01', 'f', tail=lambda p: ramp(hy['f'] + 0.02, hy['f'] - 0.16, p[:, 1]) * ramp(0.06, 0.1, p[:, 2]))
wear('bun', 'hair_rehmanpolanski_hair_bun_brown', 'f', tail=stiff)
wear('braid', 'hair_braid01', 'f', tail=lambda p: ramp(hy['f'] - 0.06, hy['f'] - 0.2, p[:, 1]) * 0.7)
wear('bob', 'hair_bob02', 'f', tail=lambda p: ramp(hy['f'] + 0.04, hy['f'] - 0.08, p[:, 1]) * 0.35)
wear('short', 'hair_short02', 'm', tail=stiff)
wear('slick', 'hair_short04', 'm', tail=stiff)
wear('crop', 'hair_culturalibre_hair_02', 'm', tail=stiff)

# ---- Bilder ----
pictures = {}


def picture(name, image, size, quality):
    image = image.resize((size, size), Image.LANCZOS)
    buffer = io.BytesIO()
    image.save(buffer, 'WEBP', quality=quality, method=6, alpha_quality=70)
    pictures[name] = 'data:image/webp;base64,' + base64.b64encode(buffer.getvalue()).decode()
    print(name, size, len(buffer.getvalue()) // 1024, 'KB')


open_ = lambda n: Image.open(f'{ASSETS}textures/{n}')


def even(name, sex):
    """Rote Flecken an Knien, Ellbogen und Händen zurücknehmen, das Gesicht bleibt, wie es ist."""
    image = open_(name).convert('RGB').resize((1536, 1536), Image.LANCZOS)
    rgb = np.asarray(image).astype(float)
    mask = Image.new('L', image.size)
    pen = ImageDraw.Draw(mask)
    uv = BASE['uvs'].reshape(-1, 2) * [1, -1] + [0, 1]
    for v, u in zip(fv[keep], fu[keep]):
        if body[sex][v, 1].mean() < rest[sex]['neck'][1]:
            pen.polygon([tuple(c * 1536) for c in uv[u]], fill=255)
    mask = mask.filter(ImageFilter.MaxFilter(5))
    on = np.asarray(mask).astype(float)[..., None] / 255

    def soft(a, r=45):
        for axis in (0, 1, 0, 1):
            c = np.cumsum(np.pad(a, [(r + 1, r) if x == axis else (0, 0) for x in range(3)], mode='edge'), axis=axis)
            n = c.shape[axis]
            a = (np.take(c, range(2 * r + 1, n), axis) - np.take(c, range(0, n - 2 * r - 1), axis)) / (2 * r + 1)
        return a
    low = soft(rgb * on) / np.maximum(soft(on), 0.02)
    mean = (rgb * on).sum((0, 1)) / on.sum()
    print(name, 'Mittel', mean.round())
    k = 0.7 * np.asarray(mask.filter(ImageFilter.GaussianBlur(14))).astype(float)[..., None] / 255 * on
    return Image.fromarray(np.clip(rgb * (1 + k * (mean / np.maximum(low, 20) - 1)), 0, 255).astype('u1'))


picture('skinF', even('skin_young_caucasian_female.jpg', 'f'), 1536, 72)
picture('skinM', even('skin_young_caucasian_male.jpg', 'm'), 1536, 72)
for name, file, size in (('ponytail', 'hair_ponytail01_dye.png', 768), ('bun', 'hair_rehmanpolanski_hair_bun_brown_dye.png', 512), ('braid', 'hair_braid01_dye.png', 512), ('bob', 'hair_bob02_dye.png', 512),
                         ('short', 'hair_short02_dye.png', 512), ('slick', 'hair_short04_dye.png', 512), ('crop', 'hair_culturalibre_hair_02_dye.png', 512)):
    picture(name, open_(file).convert('RGBA'), size, 60)
picture('eyes', open_('eyes_brownlight.png').convert('RGBA'), 256, 80)
picture('brows', open_('eyebrows_eyebrow001.png').convert('RGBA'), 256, 70)
picture('lashes', open_('eyelashes_eyelashes01.png').convert('RGBA'), 128, 60)
picture('teeFolds', open_('outfit_male_casualsuit06_normal.jpg').convert('RGB'), 1024, 78)
picture('blouseFolds', open_('outfit_male_casualsuit03_normal.jpg').convert('RGB'), 768, 74)
picture('jacketFolds', open_('outfit_male_casualsuit05_normal.jpg').convert('RGB'), 768, 74)
# Der Schuh ohne Muster und Marke: nur Nähte, Schnürung und Licht bleiben, die Farbe kommt im Spiel dazu
shoe = open_('outfit_shoes02.jpg').convert('L').filter(ImageFilter.GaussianBlur(1.2))
shoe = ImageOps.autocontrast(shoe, 2).point(lambda v: int(255 * (0.5 + 0.5 * (v / 255) ** 0.55)))
picture('shoe', shoe.convert('RGB'), 512, 72)

data = zlib.compress(bytes(blob), 9)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w') as o:
    o.write('// Erzeugt von tools/mensch/bauen.py, nicht von Hand ändern. Quelle: MakeHuman über ara3d-data 1.4.0, CC0.\n')
    for k, v in {'BONES': BONES, 'REST': rest, 'TOC': toc, 'PICTURES': pictures}.items():
        o.write(f'export const {k} = {json.dumps(v, separators=(",", ":"))};\n')
    o.write(f'export const UNIT = {UNIT};\nexport const DATA = "{base64.b64encode(data).decode()}";\n')
print('Netze', len(blob) // 1024, 'KB, gepackt', len(data) // 1024, 'KB, Datei', os.path.getsize(OUT) // 1024, 'KB')
