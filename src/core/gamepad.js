/**
 * Gamepad nach Standardbelegung: linker Stick oder Steuerkreuz bewegt, A schlägt, X lobt, B spielt den Stopp, Y den Slice, Start öffnet das Menü.
 * In Menüs und auf der Karte wandert die Auswahl mit Stick oder Steuerkreuz, A bestätigt, B geht zurück.
 */
const ACTIONS = { 0: 'drive', 2: 'lob', 1: 'drop', 3: 'slice', 7: 'drive', 9: 'pause' },
  DEAD = 0.18;

/** Totzone abziehen und den Rest wieder auf den vollen Weg strecken. */
export function deadzone(x, y) {
  const l = Math.hypot(x, y);
  if (l < DEAD) return { x: 0, y: 0 };
  const k = Math.min(1, (l - DEAD) / (0.92 - DEAD)) / l;
  return { x: x * k, y: y * k };
}

/** Knöpfe, die man gerade sehen und drücken kann. */
const buttons = () => {
  const open = document.querySelector('[role="dialog"]:not([hidden])') ?? document;
  return [...open.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent && !b.closest('#touch'));
};

/** `playing()`: wahr, solange gespielt wird und kein Menü offen ist. `back()`: einen Schritt zurück. */
export function bindGamepad(input, playing, back) {
  let on = false,
    was = [],
    wait = 0;
  /** Nächster Knopf in der gedrückten Richtung. */
  const go = (x, y) => {
    const list = buttons(),
      from = list.includes(document.activeElement) ? document.activeElement : null;
    if (!from) return list[0]?.focus();
    const at = (b) => {
        const r = b.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      },
      [ax, ay] = at(from);
    let best = null,
      least = Infinity;
    for (const b of list) {
      if (b === from) continue;
      const [bx, by] = at(b),
        along = (bx - ax) * x + (by - ay) * y,
        off = Math.abs((bx - ax) * y - (by - ay) * x);
      if (along > 4 && along + off * 2 < least) ((least = along + off * 2), (best = b));
    }
    best?.focus();
  };
  const read = () => {
    const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected);
    if (!pad) {
      on = false;
      input.pad = { x: 0, y: 0 };
      return;
    }
    const down = pad.buttons.map((b) => b.pressed),
      fresh = (i) => down[i] && !was[i],
      stick = deadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0),
      x = stick.x + (down[15] ? 1 : 0) - (down[14] ? 1 : 0),
      y = stick.y + (down[13] ? 1 : 0) - (down[12] ? 1 : 0);
    if (playing()) {
      input.pad = { x, y };
      for (const [i, a] of Object.entries(ACTIONS)) if (fresh(i)) input.actions.push(a);
    } else {
      input.pad = { x: 0, y: 0 };
      if (Math.max(Math.abs(x), Math.abs(y)) < 0.5) wait = 0;
      else if (performance.now() > wait) {
        wait = performance.now() + 260;
        Math.abs(x) > Math.abs(y) ? go(Math.sign(x), 0) : go(0, Math.sign(y));
      }
      if (fresh(0)) (buttons().includes(document.activeElement) ? document.activeElement : buttons()[0])?.click();
      if (fresh(1) || fresh(9)) back();
    }
    was = down;
    requestAnimationFrame(read);
  };
  const begin = () => {
    if (on) return;
    on = true;
    requestAnimationFrame(read);
  };
  globalThis.addEventListener?.('gamepadconnected', begin);
}
