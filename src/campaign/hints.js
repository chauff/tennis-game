const KEY = 'tennis-rundreise-hinweise';

/** Merkt sich, welche Spielerklärungen nicht mehr erscheinen sollen. */
export class Hints {
  constructor(storage) {
    this.storage = storage;
    this.off = new Set();
    try {
      const list = JSON.parse(storage?.getItem(KEY));
      if (Array.isArray(list)) this.off = new Set(list);
    } catch {
      /* ohne Speicher gilt es bis zum Schließen */
    }
  }
  hidden(id) {
    return this.off.has(id);
  }
  hide(id, on = true) {
    if (on) this.off.add(id);
    else this.off.delete(id);
    try {
      this.storage?.setItem(KEY, JSON.stringify([...this.off]));
    } catch {
      /* ohne Speicher gilt es bis zum Schließen */
    }
  }
}
