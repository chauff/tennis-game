const $ = (id) => document.getElementById(id),
  el = (tag, text = '', name = '') => {
    const e = document.createElement(tag);
    e.textContent = text;
    if (name) e.className = name;
    return e;
  };

/**
 * Tafel nach einem Sieg. Sie liegt neben der Szene, auf dem Handy darunter, und verdeckt die Figuren nicht.
 *   title: groß über dem Bild, line: ein Satz dazu, score: { names, values, title } wie im Spiel, stats: [[Name, Wert]],
 *   news: was neu offen ist, time: { label, value: [Teile], note }, buttons: [[Text, Funktion]],
 *   look: 'win' oder 'magic' (Finale)
 * Die Tafel kommt erst mit `reveal`. Wer vorher tippt oder eine Taste drückt, löst `skip` aus.
 */
export const result = {
  show({ look = 'win', title, line = '', souvenir, score, stats = [], news = [], time, buttons, skip }) {
    const r = $('result'),
      board = $('rboard'),
      heading = $('rtitle');
    r.className = look;
    heading.textContent = title;
    // Im Finale gehört die Überschrift zur Tafel, sonst steht sie groß über dem Bild
    const magic = look === 'magic';
    board.replaceChildren();
    if (magic) board.append(heading);
    else r.prepend(heading);
    this.skip = skip;
    const add = (e) => (board.append(e), e);
    if (souvenir) {
      const seal = add(el('div', '', 'souvenir'));
      seal.style.color = souvenir.ink;
      seal.innerHTML = souvenir.svg;
      const name = el('b', souvenir.name);
      name.append(el('small', souvenir.detail));
      seal.append(name);
    }
    if (score) {
      const t = add(el('div', '', 'rscore'));
      score.values.forEach((v, i) => {
        const side = el('div');
        side.append(el('small', score.names[i]), el('b', v));
        t.append(side);
      });
      t.setAttribute('aria-label', `${score.names[0]} ${score.values[0]}, ${score.names[1]} ${score.values[1]}`);
    }
    if (line) add(el('p', line, 'rline'));
    if (time && magic) {
      const t = add(el('div', '', 'rtime'));
      t.append(el('small', time.label));
      const b = el('b');
      time.value.forEach((v) => b.append(el('span', v), ' '));
      t.append(b);
      if (time.note) t.append(el('small', time.note));
    }
    for (const n of news) add(el('p', n, 'rnews'));
    const rows = [...stats, ...(time && !magic ? [[time.label, time.value.join(' ')]] : [])];
    if (rows.length) {
      const dl = add(el('dl'));
      for (const [k, v] of rows) {
        const row = el('div');
        row.append(el('dt', k), el('dd', v));
        dl.append(row);
      }
    }
    const bar = add(el('div', '', 'rbuttons'));
    buttons.forEach(([label, fn], i) => {
      const b = el('button', label, i ? 'quiet' : 'main');
      b.onclick = fn;
      bar.append(b);
    });
    r.hidden = false;
    board.scrollTop = 0;
  },
  /** Zeigt Überschrift und Tafel. */
  reveal() {
    if ($('result').classList.contains('on')) return;
    $('result').classList.add('on');
    $('rboard').querySelector('button').focus({ preventScroll: true });
  },
  hide() {
    $('result').hidden = true;
    $('result').className = '';
    this.skip = null;
  },
  /** Der Teil des Fensters neben oder über der Tafel und unter der Überschrift, in Bildpunkten. */
  free() {
    const b = $('rboard'),
      t = $('rtitle'),
      y = t.parentElement === b ? 0 : t.offsetTop + t.offsetHeight * 0.9,
      wide = b.offsetWidth > innerWidth * 0.8;
    return wide
      ? { x: 0, y, w: innerWidth, h: Math.max(80, innerHeight - b.offsetHeight - y) }
      : { x: 0, y, w: innerWidth - b.offsetWidth, h: innerHeight - y };
  },
};

/** Vor der Tafel: Antippen oder eine Taste springt ans Ende. */
const skip = (e) => {
  if (!result.skip || $('result').classList.contains('on')) return;
  e.preventDefault();
  result.skip();
};
$('result').addEventListener('click', skip);
addEventListener('keydown', (e) => [' ', 'Enter', 'Escape'].includes(e.key) && skip(e));
