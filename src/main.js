import { PLAYER, playerLook } from './tennis/player.js';
import { preload } from './assets/human/parts.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LEVELS, careful, quality, setLevel, setupQuality } from './core/quality.js';
import { Watch } from './core/watch.js';
import { Engine } from './core/engine.js';
import { bindGamepad } from './core/gamepad.js';
import { Input } from './core/input.js';
import { Sound } from './audio/sound.js';
import { createWorld } from './world/world.js';
import { TIMES, WEATHERS } from './world/conditions.js';
import { ROUTE } from './campaign/route.js';
import { DIFFICULTY, atDifficulty } from './campaign/difficulty.js';
import { inRound } from './campaign/rounds.js';
import { Hints } from './campaign/hints.js';
import { Progress } from './campaign/progress.js';
import { sinceNote, spell } from './campaign/playtime.js';
import { Finale } from './ceremony/finale.js';
import { Victory } from './ceremony/victory.js';
import { loadPhysics } from './core/physics.js';
import { MINIGAMES } from './minigames/index.js';
import { Match } from './tennis/match.js';
import { stamp } from './ui/stamps.js';
import { MapView, doneOf } from './ui/map.js';
import { installTinIcons } from './assets/tin.js';
import { hud } from './ui/hud.js';
import { result } from './ui/result.js';
import { howToPlay } from './ui/howto.js';
import { stopName } from './map/labels.js';
import { installPaintStyle } from './map/paint.js';

const $ = (id) => document.getElementById(id);
let storage = null;
try {
  storage = globalThis.localStorage;
} catch {
  /* in manchen Rahmen gesperrt */
}

/** Haut, Haare und Stoffe der Figuren. */
const dressed = preload();
const gpu = setupQuality(storage);
if (!gpu.webgl) {
  $('loading').hidden = false;
  $('loadtext').textContent =
    'Dieser Browser kann gerade kein 3D zeigen. Schalte in den Einstellungen die Grafikbeschleunigung (Hardwarebeschleunigung) ein und lade die Seite neu.';
  throw new Error('WebGL 2 fehlt');
}
const progress = new Progress(ROUTE, storage),
  engine = new Engine($('view')),
  input = new Input(),
  sound = new Sound(),
  watch = new Watch(storage),
  hints = new Hints(storage);
input.onKey = (name, now) => engine.stalls.key(name, now);
engine.deck = () => $('touch').offsetHeight;
engine.onFrame = (seconds) => {
  watch.beat(engine.view?.phase);
  // Gespielt wird nur, solange ein Match oder Minispiel läuft, nicht in der Pause, auf der Karte oder beim Umsehen
  if (engine.view && engine.view === app.run && app.mode !== 'look') progress.play(Math.min(seconds, 1));
};
addEventListener('pagehide', () => {
  watch.leave();
  progress.save();
});
document.addEventListener('visibilitychange', () => watch.hide(document.hidden));
const app = {
  engine,
  progress,
  selected: 0,
  round: 1,
  conditions: { time: 'tag', weather: 'klar' },
  mode: 'map',
  run: null,
  world: null,
  quality,
};
globalThis.rundreise = app;
/** Der gewählte Ort in der gewählten Runde. */
const here = (round = app.round) => atDifficulty(inRound(ROUTE[app.selected].location, round), progress.difficulty);

installPaintStyle();
installTinIcons();
const mapView = new MapView($('map'), engine, [PLAYER, ROUTE[0].location.match.opponent.look]);

/* ---------- Karte ---------- */
/** Abend im Innenhof: Grillen, von weitem die Stadt. */
const YARD = { space: 'platz', wind: 0.12, beds: { crickets: 0.3, city: 0.22 } };
const evening = () => sound.enter(YARD, { time: 'abend', wind: 0.2 });
document.addEventListener('click', (e) => {
  if (!e.target.closest('button, select, label')) return;
  const first = !sound.ctx;
  sound.start();
  sound.play('tap', 0.7);
  if (first && app.mode === 'map') evening();
});

function showMap() {
  $('loading').hidden = true;
  const stay = app.mode === 'map';
  leave(stay);
  if (!stay) evening();
  app.mode = 'map';
  document.body.dataset.mode = 'map';
  engine.resize();
  if (!progress.bonus) app.conditions = { time: 'tag', weather: 'klar' };
  showPanel();
  showDifficulty();
  engine.renderer.toneMappingExposure = 0.92;
  // Wie flüssig es zuletzt lief, damit man die Grafikstufe danach wählen kann
  $('ran').hidden = !engine.stalls.text;
  $('ran').textContent = engine.stalls.text;
  mapView
    .show({
      route: ROUTE,
      progress,
      selected: app.selected,
      onSelect: (i) => {
        app.selected = i;
        showMap();
        $('board').scrollTop = 0;
      },
    })
    .then(() => dressed)
    .then(() => {
      if (app.mode === 'map') engine.view = mapView;
    });
}

const options = (list, value) =>
  Object.entries(list)
    .map(([k, v]) => `<option value="${k}"${k === value ? ' selected' : ''}>${v.label}</option>`)
    .join('');

/** So viele Stationen hat die Rundreise ohne die letzte im Meer. */
const TOUR = ROUTE.filter((s) => !s.final).length,
  where = (i) => (ROUTE[i].final ? 'Letzte Station' : `Station ${i + 1}`);

function showDifficulty() {
  const field = $('difficulty');
  for (const radio of field.querySelectorAll('input')) radio.checked = radio.value === progress.difficulty;
  $('difficulty-note').textContent = DIFFICULTY[progress.difficulty].note;
}
$('difficulty').onchange = (e) => {
  progress.difficulty = e.target.value;
  showDifficulty();
  showPanel();
};

function showPanel() {
  const i = app.selected,
    s = ROUTE[i],
    L = s.location,
    open = progress.isOpen(i),
    panel = $('panel');
  if (!progress.canPlay(i)) {
    const tasks = ROUTE.flatMap((t, k) => (t.final || !t.location ? [] : progress.tasks(k)));
    let title = 'Freigeschaltet',
      text = 'Du hast diesen Teil der Karte aufgedeckt.';
    if (s.final) title = stopName(s, i, !open);
    if (s.final && !open)
      text = `Schaffe beide Runden an allen ${TOUR} Orten, um das Fragezeichen aufzudecken. Du hast ${tasks.filter((t) => t.done).length} von ${tasks.length} Aufgaben geschafft.`;
    else if (!open) {
      title = 'Noch gesperrt';
      text = `Schaffe zuerst ${progress.hasGame(i - 1) ? 'das Match und das Minispiel' : 'das Match'} an Station ${i}.`;
    }
    panel.innerHTML = `<p class="where">${s.final && !open ? 'Noch gesperrt' : where(i)}</p><h2>${title}</h2><p>${text}${L ? '' : ' Der Ort wird noch gebaut.'}</p>`;
    return;
  }
  const b = progress.bonus,
    stuck = watch.where(L.id);
  panel.innerHTML = `<p class="where">${where(i)} · ${L.country} · <b>${doneOf(progress, i)}</b></p><h2>${L.name}</h2>${stuck ? `<p class="stuck">Hier ist das Spiel zuletzt ${stuck} stehengeblieben. Es startet jetzt mit weniger Details. <button id="unstick" class="link">Wieder volle Details</button></p>` : ''}
    ${progress
      .rounds(i)
      .map((r) => roundPanel(i, r))
      .join('')}
    <p class="about">${L.intro}</p>
    ${
      b
        ? `<fieldset><legend>Runde 1 mit anderem Licht und Wetter</legend>
      <label>Tageszeit<select id="time"${L.time ? ' disabled' : ''}>${options(TIMES, L.time ?? app.conditions.time)}</select></label><label>Wetter<select id="weather"${L.indoor || L.weather ? ' disabled' : ''}>${options(WEATHERS, L.indoor ? 'klar' : (L.weather ?? app.conditions.weather))}</select></label></fieldset>`
        : ''
    }
    <button id="go-look" class="link">Ort in Ruhe ansehen</button>
    ${s.final && progress.has(i, 'game') ? '<button id="go-finale" class="link">Finale ansehen</button>' : ''}`;
  if (stuck)
    $('unstick').onclick = () => {
      watch.forget(L.id);
      showPanel();
    };
  for (const go of panel.querySelectorAll('[data-go]'))
    go.onclick = () => start(go.dataset.go, Number(go.dataset.round));
  $('go-look').onclick = () => start('look', 1);
  if ($('go-finale')) $('go-finale').onclick = () => start('finale', 1);
  if (!b) return;
  $('time').onchange = (e) => {
    app.conditions.time = e.target.value;
  };
  $('weather').onchange = (e) => {
    app.conditions.weather = e.target.value;
  };
}

/** Match und Minispiel einer Runde nebeneinander, mit Häkchen und mit dem Grund, falls etwas noch zu ist. */
function roundPanel(i, round) {
  const L = here(round),
    M = L.minigame && MINIGAMES[L.minigame.id],
    open = progress.canPlay(i, round),
    can = progress.canPlayGame(i, round),
    best = progress.best(i, round),
    button = (what, title, text, on) =>
      `<button class="main${progress.has(i, what, round) ? ' done' : ''}" data-go="${what}" data-round="${round}"${on ? '' : ' disabled'}><span>${title}</span><small>${text}</small></button>`,
    ready = ROUTE.filter((s, k) => !s.final && progress.isDone(k)).length;
  const seal = progress.isDone(i, round)
    ? `<span class="postmark" style="color:${stamp(L).ink}" aria-label="Runde geschafft">${stamp(L).svg}</span>`
    : '';
  const head = `<h3>${seal}Runde ${round}${round === 2 ? `: ${ROUTE[i].location.second.label}` : ''}</h3>`;
  if (!open)
    return `<section class="round">${head}<p>Öffnet sich, wenn alle ${TOUR} Orte geschafft sind. Bisher sind es ${ready}.</p></section>`;
  const game = can ? `${M?.titleFor(L.minigame)}${best ? `, Bestzeit ${clock(best)}` : ''}` : 'Gewinn zuerst das Match';
  return `<section class="round">${head}${button('match', 'Match', `gegen ${L.match.opponent.name}`, open)}${M ? button('game', 'Minispiel', game, can) : ''}</section>`;
}

/* ---------- Spiel ---------- */
const frame = () =>
  new Promise((r) => {
    const t = setTimeout(r, 120);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        clearTimeout(t);
        r();
      }),
    );
  });

/** Zieht die Ladetafel wie einen Vorhang nach oben weg. */
function curtain() {
  const l = $('loading'),
    mine = visit;
  l.classList.add('away');
  setTimeout(() => {
    if (visit !== mine || !l.classList.contains('away')) return;
    l.hidden = true;
    l.classList.remove('away');
  }, 520);
}

let visit = 0;
/** `quiet`: Geräusche nicht anfassen, sie laufen weiter. */
function leave(quiet = false) {
  visit++;
  watch.leave();
  engine.view = null;
  app.controls?.dispose();
  app.controls = null;
  app.world?.dispose();
  app.world = null;
  app.run?.dispose?.();
  app.run = null;
  app.party?.dispose();
  app.party = null;
  engine.pace.show(false);
  if (progress.unsaved) progress.save();
  if (!quiet) sound.leave();
  hud.reset();
  result.hide();
  $('dialog').hidden = true;
  input.take();
}

async function start(mode, round = app.round) {
  sound.start();
  app.round = round;
  const M = mode === 'game' && MINIGAMES[here().minigame.id],
    L = M?.air?.(here()) ?? here();
  leave();
  // Blieb der Ort beim letzten Mal stehen, geht es dort mit wenig Details weiter
  careful(!!watch.where(L.id));
  watch.enter(L.id, 'bau');
  app.mode = mode;
  document.body.dataset.mode = mode;
  engine.resize();
  $('loading').classList.remove('away');
  $('loading').hidden = false;
  hud.venue(L, round, DIFFICULTY[progress.difficulty].label, M && M.titleFor(L.minigame));
  $('loadtext').textContent = `${L.name} wird aufgebaut …`;
  const mine = visit;
  try {
    await Promise.all([frame(), dressed, loadPhysics()]);
    if (mine !== visit) return;
    await enter(mode, round, L, M, mine);
  } catch (e) {
    if (mine !== visit || engine.renderer.getContext().isContextLost()) return;
    console.error(e);
    leave();
    $('loading').hidden = true;
    dialog(
      'Ort konnte nicht geladen werden',
      'Versuch es noch einmal oder wähle auf der Karte eine niedrigere Grafikstufe.',
      [
        ['Zur Karte', showMap],
        ['Nochmal versuchen', () => start(mode, round)],
      ],
    );
    back = showMap;
  }
}

async function enter(mode, round, L, M, mine) {
  app.world = createWorld(L, round === 1 ? app.conditions : {}, engine.renderer, sound);
  engine.post.grade(app.world.atmosphere.grade, app.world.beams);
  if (mode === 'finale') {
    sound.enter(L.sound, app.world.atmosphere);
    await showFinale([['Zur Karte', showMap], ['Nochmal ansehen', () => start('finale')]]); // prettier-ignore
    if (mine === visit) curtain();
    return;
  }
  const c = {
    world: app.world,
    camera: engine.camera,
    input,
    sound,
    location: L,
    playerLook: playerLook(L),
    ui: { ...hud, pause, end: (won, text) => finish(mode, won, text) },
  };
  if (mode === 'match') app.run = new Match(c);
  if (mode === 'game') app.run = new M({ ...c, options: L.minigame });
  if (mode === 'look') app.run = lookAround();
  sound.enter(L.sound, app.world.atmosphere);
  app.run.update(0.001);
  watch.enter(L.id, 'grafik');
  await engine.prepare(app.world.scene);
  if (mine !== visit) return;
  await engine.warm(app.run);
  if (mine !== visit) return;
  engine.tune(app.run);
  watch.enter(L.id, 'spiel');
  curtain();
  // Das Match wird einmal erklärt, Minispiele zeigen ihr Ziel selbst im Bild
  if (mode !== 'match' || app.taught || hints.hidden('match')) return void (engine.view = app.run);
  app.taught = true;
  explain();
}

/** Zeigt, wie man spielt. Fürs Match mit Häkchen zum Abschalten. */
function explain() {
  const L = here(),
    game = app.mode === 'game' && MINIGAMES[L.minigame.id];
  dialog(
    game ? game.titleFor(L.minigame) : `Match gegen ${L.match.opponent.name}${app.round === 2 ? ', Runde 2' : ''}`,
    howToPlay(game && game.goal(L.minigame)),
    [
      ['Los', resume],
      ['Zur Karte', showMap],
    ],
    game ? null : 'match',
  );
  back = resume;
}

function lookAround() {
  const cam = engine.camera,
    o = new OrbitControls(cam, $('view')),
    { from = [-13, 5.5, 21], to = [3, 1, -8], far = 90 } = here().lookAround ?? {};
  cam.position.set(...from);
  o.target.set(...to);
  o.enableDamping = true;
  o.maxPolarAngle = 1.56;
  o.minDistance = 2;
  o.maxDistance = far;
  app.controls = o;
  {
    const L = here();
    $('time2').innerHTML = options(TIMES, L.time ?? app.conditions.time);
    $('time2').disabled = !!L.time;
    $('weather2').innerHTML = options(WEATHERS, L.indoor ? 'klar' : (L.weather ?? app.conditions.weather));
    $('weather2').disabled = !!(L.indoor || L.weather);
  }
  $('lookbonus').hidden = !progress.bonus;
  return {
    scene: app.world.scene,
    update: (dt) => {
      input.take();
      o.update();
      if (cam.position.y < 0.25) cam.position.y = 0.25;
      app.world.place.keepInside?.(cam.position);
      app.world.update(dt, cam);
    },
  };
}
$('time2').onchange = (e) => {
  app.conditions.time = e.target.value;
  start('look');
};
$('weather2').onchange = (e) => {
  app.conditions.weather = e.target.value;
  start('look');
};

const resume = () => {
  $('dialog').hidden = true;
  input.take();
  engine.view = app.run;
  document.activeElement?.blur();
};
function pause() {
  engine.view = null;
  dialog(
    'Pause',
    `<p>${here().name} · Runde ${app.round} · ${DIFFICULTY[progress.difficulty].label}</p>${engine.stalls.text ? `<p><small>${engine.stalls.text}</small></p>` : ''}`,
    [
      ['Weiter', resume],
      ['Neu starten', () => start(app.mode)],
      ['Erklärung', explain],
      ...(document.fullscreenEnabled ? [[document.fullscreenElement ? 'Vollbild aus' : 'Vollbild', fullscreen]] : []),
      ['Zur Karte', showMap],
    ],
  );
  back = resume;
}
/** Schaltet das Vollbild um und schreibt den Knopf im Pausenmenü neu. */
async function fullscreen() {
  await (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); // prettier-ignore
  if (back === resume && !$('dialog').hidden) pause();
}
/** Was Escape oder B am Gamepad in einem offenen Menü tut. */
let back = null;

/** `skip`: Name der Erklärung, die man mit dem Häkchen abschalten kann. */
function dialog(title, text, buttons, skip) {
  back = null;
  const box = $('dskip').querySelector('input');
  $('dskip').hidden = !skip;
  box.checked = !!skip && hints.hidden(skip);
  box.onchange = () => hints.hide(skip, box.checked);
  $('dtitle').textContent = title;
  $('dtext').innerHTML = text; // nur eigene Texte, siehe howto.js und finish
  $('dbuttons').replaceChildren(
    ...buttons.map(([label, fn], i) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.className = i ? 'quiet' : 'main';
      b.onclick = fn;
      return b;
    }),
  );
  $('dialog').hidden = false;
  $('dbuttons').firstChild.focus({ preventScroll: true });
}

const NEWS = {
  minispiel: 'Das Minispiel ist jetzt offen.',
  ort: 'Der nächste Ort auf der Karte ist jetzt offen.',
  runde2:
    'Du hast alle Orte geschafft. Jetzt ist überall Runde 2 offen, mit anderem Licht und Wetter und etwas schwerer.',
  bonus:
    'Beide Runden sind geschafft! Auf der Karte hat sich das Fragezeichen verwandelt. Du kannst jetzt auch Licht und Wetter wählen.',
};
const clock = (s) => `${s.toFixed(1).replace('.', ',')} Sekunden`;
/** Was die Spielzeit angeht: wie lange insgesamt, und ab wann gezählt wurde. */
const playedTime = (label) => ({ label, value: spell(progress.played), note: sinceNote(progress.since) });

function finish(mode, won, text) {
  engine.view = null;
  progress.save();
  // Minispiele, bei denen es auf Tempo ankommt, melden ihre Zeit in `record`
  const record = won && app.run?.record;
  if (record) {
    const { best, fresh, first } = progress.time(app.selected, record, app.round);
    text = `${text}. Deine Zeit: ${clock(record)}${first ? '' : fresh ? ', neue Bestzeit' : `, Bestzeit ${clock(best)}`}`;
  }
  const again = ['Nochmal', () => start(mode)];
  if (!won) return dialog('Diesmal nicht', `${text}.`, [again, ['Zur Karte', showMap]]);
  const news = progress.win(app.selected, mode, app.round),
    // Beim letzten Sieg der Tour kann jeder beliebige Ort ausgewählt sein.
    reveal = news.includes('bonus') ? ROUTE.findIndex((s) => s.final) : -1,
    map = [
      reveal >= 0 ? 'Auf der Karte entdecken' : 'Zur Karte',
      () => {
        // Auf der Karte liegt der neue Ort gleich bereit
        if (reveal >= 0) app.selected = reveal;
        else if (news.includes('ort')) app.selected++;
        showMap();
        if (reveal >= 0) $('board').scrollTop = 0;
      },
    ],
    next = mode === 'match' && progress.hasGame(app.selected);
  if (ROUTE[app.selected].final && mode === 'game') return cut(async () => showFinale([['Zur Karte', showMap], ['Nochmal ansehen', () => start('finale')], again])); // prettier-ignore
  celebrate(mode, text, news, next ? [['Zum Minispiel', () => start('game')], again, map] : [map, again]);
}

/** Kurze Abblende, dahinter wird umgebaut. */
async function cut(build) {
  const c = $('cut'),
    mine = visit;
  c.classList.add('on');
  await new Promise((r) => setTimeout(r, 260));
  if (mine === visit) await build();
  c.classList.remove('on');
}

/** Räumt Anzeigen weg und stellt das Fenster für eine Szene ohne Bedienung ein. */
function party() {
  hud.reset();
  app.mode = document.body.dataset.mode = 'party';
  engine.pace.show(true);
  engine.resize();
}

/** Ende der Reise in Baiae. Eine Perle leuchtet nur, wenn an ihrem Ort alles geschafft ist, sonst bleibt sie blass. */
async function showFinale(buttons) {
  const L = here(),
    mine = visit,
    tasks = ROUTE.flatMap((s, i) => (s.location ? progress.tasks(i) : [])),
    open = tasks.filter((t) => !t.done).length;
  party();
  result.show({
    look: 'magic',
    title: open ? 'Die letzte Perle ist dein!' : 'Die Rundreise ist geschafft!',
    line: open
      ? `Baiae ist geschafft. Zur ganzen Rundreise fehlen noch ${open} von ${tasks.length} Siegen, blasse Perlen sind noch offen.`
      : `${ROUTE.length} Orte, ${tasks.length} Siege. Ganz Europa leuchtet für dich.`,
    time: playedTime('Du hast insgesamt gespielt'),
    buttons,
    skip: () => app.party?.skip(),
  });
  app.party = new Finale({
    world: app.world,
    camera: engine.camera,
    sound,
    free: result.free,
    player: playerLook(L),
    friend: L.match.opponent.look,
    stops: ROUTE.map((s, i) => ({
      name: s.location?.name ?? s.name,
      at: s.at,
      side: s.location?.mapSide,
      nudge: s.location?.mapNudge,
      last: s.final,
      lit: !!s.final || progress.tasks(i).every((t) => t.done),
    })),
    onEnd: () => result.reveal(),
  });
  await engine.prepare(app.world.scene);
  if (mine === visit) await engine.warm(app.party);
  if (mine === visit) engine.view = app.party;
}

/** Siegesshow auf dem Platz, danach die Tafel mit Ergebnis, Neuigkeiten und dem Weg weiter. */
function celebrate(mode, text, news, buttons) {
  const L = here(),
    { run } = app,
    mine = visit,
    match = mode === 'match',
    { aces, serve, rally } = run.stats ?? {};
  cut(async () => {
    party();
    result.show({
      title: match ? 'Gewonnen!' : 'Geschafft!',
      souvenir: { ...stamp(L), name: L.name, detail: `Runde ${app.round} · ${DIFFICULTY[progress.difficulty].label}` },
      line: match ? `Spiel, Satz und Sieg gegen ${L.match.opponent.name}` : `${text}.`,
      score: match && { names: run.names, values: run.score.games },
      news: news.map((n) => NEWS[n]),
      stats: match ? [['Asse', aces], ['Schnellster Aufschlag', serve && `${serve} km/h`], ['Längster Ballwechsel', rally && `${rally} Schläge`]].filter(([, v]) => v) : [], // prettier-ignore
      time: playedTime('Spielzeit insgesamt'),
      buttons,
      skip: () => app.party?.skip(),
    });
    app.party = new Victory({
      world: app.world,
      camera: engine.camera,
      renderer: engine.renderer,
      post: quality.post && engine.post,
      sound,
      free: result.free,
      onEnd: () => result.reveal(),
      location: L,
      score: match && run.score.games,
      act: progress.cheer(),
      player: playerLook(L),
      rival: match && L.match.opponent.look,
      name: L.name,
      year: `Runde ${app.round}`,
    });
    await engine.prepare(app.world.scene);
    if (mine === visit) await engine.warm(app.party);
    if (mine === visit) engine.view = app.party;
  });
}

/* ---------- Leiste ---------- */
$('pause').onclick = () => {
  if (app.mode === 'look') showMap();
  else if (engine.view) pause();
};
$('mute').onclick = () => {
  sound.setMuted(!sound.muted);
  $('mute').title = $('mute').firstElementChild.textContent = sound.muted ? 'Ton an' : 'Ton aus';
  $('mute').classList.toggle('off', sound.muted);
};
$('workshop').checked = progress.workshop;
$('reset').hidden = !progress.workshop;
$('workshop').onchange = (e) => {
  progress.workshop = e.target.checked;
  $('reset').hidden = !progress.workshop;
  showMap();
};
const showLevels = () => {
  $('graphics').innerHTML =
    `<option value="auto">Automatisch (${LEVELS[quality.found].label})</option>${options(LEVELS)}`;
  $('graphics').value = quality.auto ? 'auto' : quality.level;
};
showLevels();
$('graphics').onfocus = showLevels;
$('graphics').onchange = (e) => {
  setLevel(e.target.value);
  engine.pace.scale = 1;
  engine.pace.relief = 0;
  engine.resize();
  showLevels();
};
// Nimmt der Browser dem Spiel die Grafikkarte weg, geht es danach eine Stufe tiefer weiter
engine.onLost = () => {
  engine.view = null;
  $('loadtext').textContent = 'Die Grafikkarte startet neu …';
  $('loading').hidden = false;
};
engine.onRestored = () => {
  showLevels();
  app.mode === 'map' || app.party ? showMap() : start(app.mode);
};
$('reset').onclick = () => {
  progress.reset();
  showMap();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && engine.view && engine.view === app.run && app.mode !== 'look') pause();
});
input.bindTouch($('pad'), $('knob'), document.querySelectorAll('#touch button'));
engine.camera.position.set(0, 5, 20);
const step = () => $('dialog').hidden === false && back?.();
input.playing = () => engine.view && engine.view === app.run && app.mode !== 'look' && !app.party;
bindGamepad(input, input.playing, () => (app.mode === 'look' ? showMap() : step())); // prettier-ignore
addEventListener('keydown', (e) => {
  if (e.repeat || e.target.closest?.('select, input')) return;
  if (e.code === 'Escape') return app.mode === 'look' ? showMap() : step();
  if (!$('dialog').hidden) return;
  // Auf der Karte blättern die Pfeile durch die Stationen
  const way = { ArrowRight: 1, ArrowLeft: -1 }[e.code];
  if (!way || app.mode !== 'map') return;
  app.selected = (app.selected + way + ROUTE.length) % ROUTE.length;
  showMap();
  $('board').scrollTop = 0;
});
app.start = start;
app.showMap = showMap;
app.THREE = THREE;
showMap();
