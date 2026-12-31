const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;

/** Spielzeit in Worten: [„12 Stunden“, „34 Minuten“]. Unter einer Stunde nur Minuten, ganz am Anfang „weniger als eine Minute“. */
export function spell(seconds) {
  const minutes = Math.floor(seconds / 60),
    h = Math.floor(minutes / 60),
    m = minutes % 60;
  if (!minutes) return ['weniger als', 'eine Minute'];
  return [...(h ? [many(h, 'Stunde', 'Stunden')] : []), ...(m ? [many(m, 'Minute', 'Minuten')] : [])];
}

/** Hinweis für Spielstände, die es schon vor der Uhr gab. */
export const sinceNote = (date) =>
  date
    ? `Gezählt seit dem ${date.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}, was davor war, fehlt.`
    : '';
