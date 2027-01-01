/** Tastatur und Touch in einer Form: Richtung `x`/`y` (-1..1) und einmalige Aktionen. */
/** Rechte Hand läuft und zielt mit den Pfeilen, linke Hand schlägt mit A, S, D und F nebeneinander oder der Leertaste. */
export const KEYS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  Space: 'drive',
  KeyA: 'drive',
  KeyS: 'lob',
  KeyD: 'drop',
  KeyF: 'slice',
  Escape: 'pause',
  KeyP: 'pause',
};

/** Diese Tasten laufen und zielen, solange sie gedrückt sind. Alle anderen lösen einmal etwas aus. */
const WAYS = new Set(['left', 'right', 'up', 'down']);

/** So weit muss der Daumen für volles Tempo rutschen (Pixel). */
const STICK = 40,
  /** Erst ab hier zählt ein Rutschen auf dem Schlagknopf als Zielen (Pixel). Beim Antippen rollt ein Daumen leicht 10 Pixel weit. */
  SLIP = 14;

/** Kurzes Vibrieren auf Handys, die das können (Millisekunden). */
export const buzz = (ms) => {
  try {
    if (matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(ms);
  } catch {
    /* in manchen Rahmen gesperrt */
  }
};

export class Input {
  constructor() {
    this.held = new Set();
    this.actions = [];
    this.stick = { x: 0, y: 0 };
    this.pad = { x: 0, y: 0 };
    // slide: Der Daumen auf dem Schlagknopf schiebt in eine Richtung und zielt damit, ohne dass die Laufhand etwas ändert
    this.slide = null;
    /** Wahr, solange gespielt wird: Dann gehören die Spieltasten ganz dem Spiel, und nichts anderes auf der Seite reagiert auf sie. */
    this.playing = () => false;
    const mine = (e) => e.code in KEYS && this.playing() && (e.preventDefault(), e.stopImmediatePropagation());
    addEventListener('keypress', mine, true);
    addEventListener(
      'keydown',
      (e) => {
        const a = KEYS[e.code];
        mine(e);
        if (!a || e.target.closest?.('input,select,textarea')) return;
        if (e.code === 'Space' && !this.playing() && e.target.closest?.('button')) return;
        if (a !== 'pause') e.preventDefault();
        if (!e.repeat) {
          this.held.add(a);
          // Eine Richtung ist kein Schlag. Als Aktion gemeldet, holte die Figur sonst mit jedem Schritt aus
          if (!WAYS.has(a)) this.actions.push(a);
          this.onKey?.(a, performance.now() / 1000);
        }
      },
      true,
    );
    addEventListener(
      'keyup',
      (e) => {
        this.held.delete(KEYS[e.code]);
        mine(e);
      },
      true,
    );
    addEventListener('blur', () => {
      this.held.clear();
      this.actions.length = 0;
      this.stick = { x: 0, y: 0 };
      this.slide = null;
    });
  }
  get x() {
    return Math.max(-1, Math.min(1, this.held.has('right') - this.held.has('left') + this.stick.x + this.pad.x));
  }
  /** Positiv = vom Netz weg. */
  get y() {
    return Math.max(-1, Math.min(1, this.held.has('down') - this.held.has('up') + this.stick.y + this.pad.y));
  }
  take() {
    const a = this.actions;
    this.actions = [];
    return a;
  }

  bindTouch(pad, knob, buttons) {
    let id = null,
      ox = 0,
      oy = 0;
    const end = (e) => {
      if (e.pointerId === id) {
        id = null;
        this.stick = { x: 0, y: 0 };
        knob.style.transform = '';
      }
    };
    pad.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      id = e.pointerId;
      ox = e.clientX;
      oy = e.clientY;
      try {
        pad.setPointerCapture(id);
      } catch {
        end(e);
      }
    });
    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      let x = (e.clientX - ox) / STICK,
        y = (e.clientY - oy) / STICK;
      const l = Math.max(1, Math.hypot(x, y));
      x /= l;
      y /= l;
      // Rutscht der Daumen weiter hinaus, zieht er den Mittelpunkt mit. So reicht zum Umkehren immer ein kurzer Weg
      ox = e.clientX - x * STICK;
      oy = e.clientY - y * STICK;
      this.stick = { x, y };
      knob.style.transform = `translate(${x * 34}px,${y * 34}px)`;
    });
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);
    pad.addEventListener('lostpointercapture', end);
    addEventListener('blur', () => end({ pointerId: id }));
    for (const b of buttons) this.bindHit(b);
  }

  /** Schlagknopf: Antippen schlägt. Bleibt der Daumen liegen und schiebt in eine Richtung, zielt er (`slide`), je weiter geschoben, desto schneller. */
  bindHit(b) {
    let id = null,
      ox = 0,
      oy = 0;
    const show = (x, y) => {
        b.style.setProperty('--x', x);
        b.style.setProperty('--y', y);
      },
      end = (e) => {
        if (e.pointerId !== id) return;
        id = this.slide = null;
        show(0, 0);
      };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (id !== null) return;
      id = e.pointerId;
      ox = e.clientX;
      oy = e.clientY;
      this.slide = null;
      try {
        b.setPointerCapture(id);
      } catch {
        end(e);
      }
      this.actions.push(b.dataset.action);
    });
    b.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - ox,
        dy = e.clientY - oy,
        l = Math.hypot(dx, dy);
      if (!this.slide && l < SLIP) return;
      const k = Math.min(1, l / STICK) / (l || 1);
      this.slide = { x: dx * k, y: dy * k };
      if (l > STICK) {
        ox = e.clientX - this.slide.x * STICK;
        oy = e.clientY - this.slide.y * STICK;
      }
      show(this.slide.x, this.slide.y);
    });
    b.addEventListener('pointerup', end);
    b.addEventListener('pointercancel', end);
    b.addEventListener('lostpointercapture', end);
    addEventListener('blur', () => end({ pointerId: id }));
  }
}
