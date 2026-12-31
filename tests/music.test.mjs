import test from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAM } from '../src/music/pieces.js';
import { ORGAN } from '../src/music/organ.js';
import { SONGS } from '../src/music/street.js';
import { FLAMENCO } from '../src/music/flamenco.js';
import { PRACTICE } from '../src/music/practice.js';
import { Concert } from '../src/music/concert.js';
import { FANFARE, ODE, fanfare, ode } from '../src/music/ceremony.js';
import { chain, pitch, tie, voice } from '../src/music/notation.js';

test('Notenschrift: Tonhöhen, Längen, Pausen und Akkorde', () => {
  assert.equal(pitch('A4'), 69);
  assert.equal(pitch('Bb3'), 58);
  const v = voice('C4:.5 r D4+F4:2 | E4');
  assert.deepEqual(
    v.notes.map((n) => [n.at, n.len, n.midi]),
    [
      [0, 0.5, 60],
      [1, 2, 62],
      [1, 2, 65],
      [3, 2, 64],
    ],
  );
  assert.equal(v.beats, 5);
  assert.equal(tie(chain(voice('C4:1'), voice('C4:2'))).notes[0].len, 3);
  assert.throws(() => pitch('H4'));
});

test('Alle Stücke: Stimmen enden gemeinsam und bleiben im Umfang ihrer Instrumente', () => {
  assert.equal(PROGRAM.length, 4);
  for (const make of PROGRAM) {
    const p = make(),
      ends = Object.values(p.parts).map((v) => Math.max(...v.map((n) => n.t + n.d)));
    for (const e of ends) assert.ok(Math.abs(e - p.seconds) < 0.05, `${p.title}: Stimme endet bei ${e}`);
    assert.ok(p.seconds > 50 && p.seconds < 130, p.title);
    for (const [name, v] of Object.entries(p.parts))
      for (const [i, n] of v.entries()) {
        const violin = name.startsWith('violin');
        assert.ok(n.midi >= (violin ? 55 : 21) && n.midi <= (violin ? 96 : 108), `${p.title} ${name} ${n.midi}`);
        // Eine Geige spielt nur einen Ton auf einmal
        if (violin && i) assert.ok(n.t > v[i - 1].t + v[i - 1].d - 1e-6, `${p.title} ${name} bei ${n.t}`);
      }
  }
});

test('Geigen spielen in jedem Stück von Anfang an und nie lange nicht mit', () => {
  for (const make of PROGRAM) {
    const { parts, title, seconds } = make(),
      notes = ['violin1', 'violin2', 'violin3'].flatMap((v) => parts[v]).sort((a, b) => a.t - b.t);
    for (const v of ['violin1', 'violin2', 'violin3'])
      assert.ok(parts[v][0].t < 5, `${title}: ${v} ab ${parts[v][0].t}`);
    let heard = 0;
    for (const n of notes) {
      assert.ok(n.t - heard < 4, `${title}: Lücke bei ${heard}`);
      heard = Math.max(heard, n.t + n.d);
    }
    assert.ok(seconds - heard < 0.1);
  }
});

test('Nach jedem Stück sind 2 Minuten Pause, nach dem vierten beginnt es von vorn', () => {
  const c = new Concert({}, { pause: 120, first: 4 }),
    starts = [];
  let last = null,
    end = 0,
    t = 0;
  for (; starts.length < 6; t += 0.05) {
    c.update(0.05);
    if (c.t >= 0 && c.piece !== last) {
      last = c.piece;
      if (end) assert.ok(Math.abs(t - end - 120) < 0.3, `Pause ${t - end}`);
      starts.push(last.title);
      end = t + last.seconds;
    }
  }
  assert.equal(new Set(starts.slice(0, 4)).size, 4);
  assert.deepEqual(starts.slice(4), starts.slice(0, 2));
});

test('Dudelsack: nur seine neun Töne, die Brummer laufen in jedem Abschnitt durch', () => {
  const allowed = ['G4', 'A4', 'B4', 'C#5', 'D5', 'E5', 'F#5', 'G5', 'A5'].map((n) => pitch(n) + 1);
  for (const make of PRACTICE) {
    const { parts, seconds, title } = make();
    assert.ok(seconds > 30 && seconds < 110, `${title}: ${seconds}`);
    for (const n of parts.chanter) {
      assert.ok(allowed.includes(n.midi), `${title}: ${n.midi}`);
      assert.ok(
        parts.drones.some((d) => d.t < n.t && d.t + d.d > n.t + n.d),
        `${title}: bei ${n.t} fehlt der Brummer`,
      );
    }
  }
});

test('Straßenmusik und Flamenco: alle Stimmen haben Töne, die in ihr Instrument passen', () => {
  const range = { violin1: [55, 93], guitar: [40, 88], palmas: [1, 3], heels: [1, 3] };
  for (const make of [...Object.values(SONGS).flat(), ...FLAMENCO]) {
    const p = make();
    assert.ok(p.seconds > 15 && p.seconds < 110, `${p.title}: ${p.seconds}`);
    for (const [name, notes] of Object.entries(p.parts)) {
      assert.ok(notes.length > 10, `${p.title}/${name}`);
      for (const n of notes) {
        assert.ok(n.d > 0 && n.midi >= range[name][0] && n.midi <= range[name][1], `${p.title}/${name}: ${n.midi}`);
        assert.ok(n.t <= p.seconds);
      }
      assert.deepEqual(notes.map((n) => n.t), notes.map((n) => n.t).sort((a, b) => a - b)); // prettier-ignore
    }
  }
});

test('Siegerehrung: Alle Stimmen sind gleich lang, und die Ode gibt den ersten Orten je einen Schlag', () => {
  const o = ode(),
    beat = 60 / ODE.bpm,
    ends = (p) => Object.entries(p.parts).map(([name, notes]) => [name, Math.max(...notes.map((n) => n.t + n.d))]);
  o.parts.celesta
    .slice(0, 12)
    .forEach((n, i) => assert.ok(Math.abs(n.t - (ODE.intro + i) * beat) < 1e-6, `Ton ${i + 1} liegt auf dem Schlag`));
  for (const p of [o, fanfare()])
    // Schlagzeug darf früher aufhören
    for (const [name, end] of ends(p).filter(([n]) => n !== 'timpani' && n !== 'cymbal'))
      assert.ok(end > p.seconds - 1.2 && end <= p.seconds + 0.01, `${p.title}, ${name}: ${end} von ${p.seconds}`);
  const top = fanfare().parts.trumpet1.find((n) => n.d > 1);
  assert.ok(Math.abs(top.t - (FANFARE.peak * 60) / FANFARE.bpm) < 0.01, `Höhepunkt bei ${top.t}`);
});

test('Orgelstücke: Hände und Pedal enden gemeinsam und passen in die Pause des Ensembles', () => {
  for (const make of ORGAN) {
    const p = make();
    for (const v of Object.values(p.parts))
      assert.ok(Math.abs(Math.max(...v.map((n) => n.t + n.d)) - p.seconds) < 0.05, p.title);
    assert.ok(p.seconds > 30 && p.seconds < 60, p.title);
    for (const n of p.parts.pedal) assert.ok(n.midi >= 36 && n.midi <= 65, `${p.title} Pedal ${n.midi}`);
  }
});

test('Ein abgebrochenes Stück bleibt still, bis es weitergeht', () => {
  const c = new Concert({}, { pause: 10, first: 0 });
  c.update(0.5);
  c.halt();
  c.update(5);
  assert.equal(c.playing, false);
  c.resume(1);
  assert.ok(c.playing);
});
