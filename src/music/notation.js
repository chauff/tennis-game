/**
 * Kurze Schreibweise für Noten: "F#5:1 E5 r:.5 C4+E4". Nach dem Doppelpunkt steht die Länge in Schlägen, sie gilt weiter, bis eine neue kommt.
 * `r` ist eine Pause, `+` verbindet Töne zum Akkord, `|` trennt nur fürs Auge.
 */
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Nummer der Klaviertaste nach MIDI, A4 = 69. */
export function pitch(name) {
  const [, n, sign, octave] = /^([A-G])([#b]?)(\d)$/.exec(name) ?? [];
  if (!n) throw new Error(`Unbekannte Note: ${name}`);
  return STEPS[n] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0) + (+octave + 1) * 12;
}
export const frequency = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Macht aus dem Text eine Stimme: `notes` mit Beginn `at`, Länge `len` (Schläge) und Ton `midi`, `beats` ist die ganze Länge. `loud` 0..1. */
export function voice(text, loud = 0.6) {
  const notes = [];
  let at = 0,
    len = 1;
  for (const token of text.split(/[\s|]+/)) {
    if (!token) continue;
    const [names, d] = token.split(':');
    if (d) len = +d;
    if (names !== 'r') for (const n of names.split('+')) notes.push({ at, len, midi: pitch(n), loud });
    at += len;
  }
  return { notes, beats: at };
}

/** Hängt Stimmen hintereinander. Eine Zahl steht für so viele Schläge Pause. */
export function chain(...parts) {
  const notes = [];
  let at = 0;
  for (const p of parts) {
    if (typeof p === 'number') at += p;
    else {
      for (const n of p.notes) notes.push({ ...n, at: at + n.at });
      at += p.beats;
    }
  }
  return { notes, beats: at };
}

/** Legt mehrere Stimmen übereinander, zum Beispiel für eine Hand mit zwei Melodien. */
export const stack = (...parts) => ({
  notes: parts.flatMap((p) => p.notes).sort((a, b) => a.at - b.at),
  beats: Math.max(...parts.map((p) => p.beats)),
});

/** Dieselbe Stimme `steps` Halbtöne höher. */
export const shift = ({ notes, beats }, steps) => ({
  notes: notes.map((n) => ({ ...n, midi: n.midi + steps })),
  beats,
});

/** Verbindet gleiche Töne, die direkt aufeinander folgen, zu einem langen. */
export function tie({ notes, beats }) {
  const out = [];
  for (const n of notes) {
    const last = out.at(-1);
    if (last && last.midi === n.midi && Math.abs(last.at + last.len - n.at) < 1e-6) last.len += n.len;
    else out.push({ ...n });
  }
  return { notes: out, beats };
}

/**
 * Setzt ein Stück in Sekunden um. `bpm`: Schläge je Minute, `calm`: So viele Schläge vor dem Ende wird es langsamer,
 * `pedal`: Klaviertöne klingen bis zum Ende dieser Gruppe von Schlägen weiter.
 */
export function perform({ bpm, calm = 4, pedal = 0, parts, ...rest }) {
  const beats = Math.max(...Object.values(parts).map((p) => p.beats)),
    beat = 60 / bpm,
    time = (b) => (b + (0.32 * Math.max(0, b - beats + calm) ** 2) / calm) * beat,
    out = {};
  for (const [name, p] of Object.entries(parts)) {
    const keys = name === 'left' || name === 'right';
    out[name] = p.notes.map((n) => {
      const t = time(n.at),
        end = n.at + n.len,
        ring = keys && pedal ? Math.max(end, (Math.floor(n.at / pedal + 1e-6) + 1) * pedal) : end;
      return { t, d: time(end) - t, ring: time(ring) - t, midi: n.midi, loud: n.loud };
    });
  }
  return { ...rest, parts: out, seconds: time(beats) };
}
