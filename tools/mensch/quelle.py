"""Liest die freien MakeHuman-Daten aus dem npm-Paket ara3d-data (CC0) und formt daraus Körper."""
import gzip, json, os, struct
import numpy as np

ASSETS = os.environ.get('ARA3D', '/root/mensch/roh/package/assets') + '/'
TYPES = {'Uint32Array': '<u4', 'Uint8Array': 'u1', 'Float32Array': '<f4', 'Uint16Array': '<u2'}


def load(name):
    raw = gzip.open(ASSETS + name).read()
    size = struct.unpack('<I', raw[4:8])[0]
    head, data = json.loads(raw[8:8 + size]), raw[8 + size:]
    return head['meta'], {a['name']: np.frombuffer(data, TYPES[a['type']], a['length'], a['offset']) for a in head['arrays']}


META, BASE = load('base.pack')
_targets, _T = load('targets.pack')
TARGETS = _targets['targets']
# Dahinter liegen Hilfspunkte für Kleidung und Gelenke
SKIN = 13380


def target(name):
    """Verschiebung einzelner Punkte: Nummern und Werte sind als Unterschiede gespeichert."""
    start, count, unit = TARGETS[name]
    cut = slice(start, start + count)
    low = lambda c: (_T[c + 'lo'][cut].astype(np.uint16) | (_T[c + 'hi'][cut].astype(np.uint16) << 8)).view(np.int16)
    move = np.stack([low(c) for c in 'xyz'], 1)
    return np.cumsum(_T['idx'][cut].astype(int)), np.cumsum(move.astype(np.int64), 0).astype(np.int16) * unit


def human(sex, muscle=0.5, weight=0.5, ideal=0.8, race=None, extra=None):
    """Alle Werte 0..1, 0.5 ist Durchschnitt. `race`: Anteile der Gesichtstypen, `extra`: weitere Verformungen mit Gewicht."""
    p = BASE['positions'].reshape(-1, 3).astype(float).copy()

    def add(name, w):
        i, d = target(name)
        np.add.at(p, i, d * w)

    three = lambda v: {k: w for k, w in {'min': max(0, 1 - 2 * v), 'average': 1 - abs(2 * v - 1), 'max': max(0, 2 * v - 1)}.items() if w > 0}
    for r, w in (race or {'caucasian': 1}).items():
        add(f'macrodetails/{r}-{sex}-young', w)
    for m, a in three(muscle).items():
        for w, b in three(weight).items():
            k = f'{sex}-young-{m}muscle-{w}weight'
            add(f'macrodetails/universal-{k}', a * b)
            add(f'macrodetails/proportions/{k}-idealproportions', a * b * (ideal * 2 - 1))
    for k, w in (extra or {}).items():
        add(k, w)
    return p


def joint(p, name):
    return p[META['joints'][name]].mean(0)


def longer_arms(p, k):
    """Streckt beide Arme von der Schulter bis zum Handgelenk um den Faktor `k`, die Hand behält ihre Größe."""
    for side in 'LR':
        top, end = (joint(p, f'{j}.{side}____head') for j in ('upperarm01', 'wrist'))
        length = np.linalg.norm(end - top)
        along = (end - top) / length
        t = (p - top) @ along
        far = np.linalg.norm(p - top - t[:, None] * along, axis=1) / length
        near = np.clip((0.4 - far) / 0.12, 0, 1) * (p[:, 0] * top[0] > 0)
        p += along * (np.clip(t, 0, length) * near * (k - 1))[:, None]


def worn(name, p):
    """Kleidung oder Haare auf den Körper `p` gelegt. Liefert Punkte, Netz und die Bezugspunkte für die Gewichte."""
    meta, a = load(f'proxies/{name}.pack')
    ref, w = a['refs'].reshape(-1, 3), a['weights'].reshape(-1, 3)
    size = np.array([abs(p[i][k] - p[j][k]) / d for k, (i, j, d) in enumerate(meta['scale'])]) if meta.get('scale') else np.ones(3)
    at = (p[ref] * w[:, :, None]).sum(1) + a['offsets'].reshape(-1, 3) * size
    return at, a, ref, w
