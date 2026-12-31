import { GAMES_TO_WIN } from '../tennis/score.js';

/** Wie man spielt, in wenigen Zeilen: links die Taste, rechts was sie tut. */

const key = (label, wide) => `<kbd${wide ? ' class="wide"' : ''}>${label}</kbd>`,
  arrows = `<span class="keys">${['▲', '◀', '▼', '▶'].map((k) => key(k)).join('')}</span>`,
  stick = '<span class="stick"><i></i></span>',
  hit = '<span class="hit">Schlag</span>',
  meter = '<span class="meter"><i></i></span>',
  energy = '<span class="energy"><i></i></span>',
  ring = '<span class="ring"></span>';

const ROWS = (touch) => [
  [touch ? stick : arrows, '<b>Laufen</b> Lauf selbst zum Ball, am besten hinter den gelben Ring.'],
  [
    touch ? hit : key('Leertaste', true),
    `<b>Schlagen</b> ${touch ? 'Kurz' : 'Leertaste oder A, kurz'} bevor der Ball da ist. Zu früh oder zu spät geht ins Netz.`,
  ],
  [
    ring,
    touch
      ? '<b>Zielen</b> Halte nach dem Schlag den linken Daumen in die Richtung, oder schieb den Daumen auf Schlag dorthin. Je länger, desto weiter. Wird der Ring rot, geht der Ball daneben.'
      : '<b>Zielen</b> Drücke Schlag und halte dann die Richtung. Je länger, desto weiter. Wird der Ring rot, geht der Ball daneben.',
  ],
  [
    meter,
    `<b>Aufschlagen</b> Links und rechts an der Grundlinie hinstellen. Einmal ${touch ? 'tippen' : 'drücken'}, dann füllt sich der Balken. Noch einmal, wenn er voll ist.`,
  ],
  [
    touch
      ? '<span class="hit small">Lob</span><span class="hit small">Stopp</span><span class="hit small">Slice</span>'
      : key('S') + key('D') + key('F'),
    touch
      ? '<b>Lob, Stopp, Slice</b> Hoch übers Netz, ganz kurz dahinter oder flach mit wenig Absprung.'
      : '<b>Lob, Stopp, Slice</b> S hoch übers Netz, D ganz kurz dahinter, F flach mit wenig Absprung.',
  ],
  [energy, '<b>Energie</b> Lange Ballwechsel machen müde und langsamer. Der Balken steht unter deinem Namen.'],
];

/** `game`: Ziel eines Minispiels. Dort gibt es keinen Aufschlag, keinen Lob, keinen Stopp und keinen Slice. */
export const howToPlay = (game = '') => {
  const rows = ROWS(matchMedia('(pointer: coarse)').matches);
  return `<p>${game || `Wer zuerst ${GAMES_TO_WIN} Spiele gewonnen hat, gewinnt das Match.`}</p><ul class="howto">${(game
    ? rows.slice(0, 3)
    : rows
  )
    .map(([icon, text]) => `<li><div aria-hidden="true">${icon}</div><p>${text}</p></li>`)
    .join('')}</ul>`;
};
