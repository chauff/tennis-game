import { stamp } from './stamps.js';
import { TIN_KINDS } from '../assets/tin.js';

const $ = (id) => document.getElementById(id);

/** Anzeigen während des Spiels. */
export const hud = {
  venue(location, round, level, title) {
    const { ink, svg } = stamp(location);
    document.body.style.setProperty('--stamp', ink);
    $('arrival').innerHTML = svg;
    const v = $('venue');
    v.innerHTML = `${svg}<div><strong>${title || location.name}</strong><small>${title ? location.name + ' · ' : ''}Runde ${round} · ${level}</small></div>`;
    v.hidden = false;
  },
  reset() {
    $('venue').hidden = true;
    $('score').hidden = $('game').hidden = true;
    for (const k of ['hint', 'call', 'sub', 'feedback']) $(k).textContent = '';
    $('callbox').className = '';
    $('tally').hidden = true;
    this.cue(null);
    this.power(null);
  },
  score(names, s) {
    $('score').hidden = false;
    const l = s.labels;
    $('score').innerHTML = names
      .map(
        (n, i) =>
          `<div class="${s.winner === null && s.server === i ? 'srv' : ''}"><span></span><b></b><u role="meter" aria-label="Energie"><s></s></u><i>${s.games[i]}</i><em${l[i] === 'Vorteil' ? ' class="word"' : ''}>${s.winner === null ? l[i] : ''}</em></div>`,
      )
      .join('');
    $('score')
      .querySelectorAll('b')
      .forEach((b, i) => {
        b.textContent = names[i];
      });
    this.levels = [];
  },
  /** Energie beider Spieler (0..1) als Balken unter den Namen. Gezeichnet wird nur, was sich sichtbar geändert hat. */
  energy(levels) {
    levels.forEach((v, i) => {
      const n = Math.round(v * 50);
      if (this.levels?.[i] === n) return;
      const m = $('score').querySelectorAll('u')[i];
      if (!m) return;
      (this.levels ??= [])[i] = n;
      m.firstElementChild.style.width = `${n * 2}%`;
      m.className = v < 0.35 ? 'low' : v < 0.7 ? 'mid' : '';
      m.setAttribute('aria-valuenow', n * 2);
    });
  },
  clock(time, total) {
    $('game').hidden = false;
    $('game').className = '';
    const label = time.toFixed(1).replace('.', ',');
    if ($('clock').textContent !== label) $('clock').textContent = label;
    $('bar').style.width = `${(time / total) * 100}%`;
    $('bar').className = time < 8 ? 'low' : '';
  },
  game({ time, total, done, goal, down }) {
    this.clock(time, total);
    $('cans').className = '';
    if ($('cans').querySelectorAll('span').length !== goal)
      $('cans').innerHTML = Array.from(
        { length: goal },
        (_, i) => `<span style="background-image:var(--tin-${i % TIN_KINDS})"></span>`,
      ).join('');
    [...$('cans').children].forEach((c, i) => {
      c.className = down[i] ? 'hit' : '';
    });
    $('cans').setAttribute('aria-label', `${done} von ${goal} Dosen getroffen`);
  },
  /** Uhr und Punktestand für Minispiele, in denen Punkte gesammelt werden: bis `goal` oder gegen `rival` ({ name, done }). */
  points({ time, total, done, goal, rival, label = `${done} von ${goal} Punkten` }) {
    this.clock(time, total);
    const c = $('cans');
    if (c.querySelectorAll('b').length !== (rival ? 2 : 1))
      c.innerHTML = rival ? '<i>Du</i><b></b><i>:</i><b></b><i></i>' : '<b></b><i></i>';
    c.className = rival ? 'duel' : '';
    const [mine, theirs] = c.querySelectorAll('b');
    this.count(mine, done);
    if (rival) this.count(theirs, rival.done);
    c.lastElementChild.textContent = rival ? rival.name : `/ ${goal}`;
    c.setAttribute('aria-label', label);
  },
  /** Zahl eintragen. Steigt sie, hüpft sie kurz. */
  count(b, done) {
    if (b.textContent !== String(done)) {
      const first = !b.textContent;
      b.textContent = done;
      b.className = '';
      void b.offsetWidth;
      if (!first) b.className = 'up';
    }
  },
  hint(t) {
    if ($('hint').textContent !== t) $('hint').textContent = t;
  },
  /** Schlagknopf: Bei 'now' leuchtet er auf, weil man jetzt drücken darf, bei 'aim' leuchten seine Pfeile, weil man jetzt zielt. */
  cue(step) {
    for (const k of ['now', 'aim']) document.body.classList.toggle(k, step === k);
  },
  /** Balken beim Aufschlag: `level` 0..1 oder `null` zum Ausblenden. `x`, `y`: Platz im Bild (0..1), `set`: der Schlag ist ausgelöst. */
  power(level, { x = 0, y = 0, set = false, ready = false } = {}) {
    const p = $('power'),
      on = level !== null;
    if (p.hidden === on) p.hidden = !on;
    // Beim ersten Antippen bleibt die Taste am selben Ort wie beim zweiten.
    document.body.classList.toggle('serving', ready || on);
    if (!on) return;
    p.style.left = `${x * 100}%`;
    p.style.top = `${y * 100}%`;
    p.firstElementChild.style.transform = `scaleY(${level.toFixed(3)})`;
    p.className = level >= 0.94 ? (set ? 'full set' : 'full') : set ? 'set' : '';
  },
  call(t, sub = '') {
    if ($('call').textContent === t && $('sub').textContent === sub) return;
    // Beim Herunterzählen bleibt der Satz darunter ruhig stehen, nur die Zahl springt
    const same = sub && $('sub').textContent === sub && $('callbox').className;
    $('call').textContent = t;
    $('sub').textContent = sub;
    $('tally').hidden = true;
    $('call').className = '';
    if (!same) $('callbox').className = '';
    if (t) {
      $('feedback').className = '';
      void $('callbox').offsetWidth;
      $('callbox').className = 'on';
      if (same) $('call').className = 'tick';
    }
  },
  /** Groß gemalter Stand nach einem Punkt. `side` hat ihn geholt (0 = Spieler), `title` sagt, was gezählt wird. */
  point(t, sub, { title, values, side }) {
    this.call('');
    this.call(t, sub);
    const [a, b] = $('tally').querySelectorAll('b');
    $('tally').querySelector('small').textContent = title;
    [a, b].forEach((e, i) => {
      e.textContent = values[i];
      e.className = (i === side ? 'won ' : '') + (values[i] === 'Vorteil' ? 'word' : '');
    });
    $('tally').hidden = false;
  },
  feedback(t) {
    const f = $('feedback');
    f.textContent = t;
    f.className = '';
    void f.offsetWidth;
    f.className = 'on';
  },
};
