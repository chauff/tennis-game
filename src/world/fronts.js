/** Die Vorhersage gilt auch in der freien Platzwahl. Ein gewählter Schneetag darf
 * beispielsweise nicht mitten im Pariser Sommerschauer beginnen. */
export function forecast(location, weather) {
  if (location.indoor || location.id === 'unterwasser') return null;
  const local = location.atmosphere ?? {};
  if (weather === 'regen')
    return [
      { last: 12, rain: 0.82, gust: 0.61, mist: 0.04 },
      { last: 8, rain: 1, gust: 0.98, gloom: 0.35, mist: 0.23 },
      { last: 16, rain: 0.2, gust: 0.28 },
      { last: 11, rain: 0.48, gust: 0.55, gloom: 0.11 },
    ];
  if (weather === 'nebel')
    return [
      { last: 16, mist: 0.06, gust: 0.09 },
      { last: 13, mist: 0.21, gust: 0.28, gloom: 0.12 },
      { last: 17, gust: 0.12 },
    ];
  if (weather === 'sturm')
    return [
      { last: 9, gust: 0.84, mist: 0.16 },
      { last: 11, gust: 1, gloom: 0.48, mist: 0.35 },
      { last: 8, gust: 0.52, gloom: 0.2 },
      { last: 14, gust: 0.97, mist: 0.1 },
    ];
  if (weather === 'klar' && local.changing) return local.changing;
  if (weather === 'schnee' || local.flurry) {
    const flakes = weather === 'schnee' ? 1 : local.flurry;
    return [
      { last: 13, snow: flakes * 0.68, gust: 0.28 },
      { last: 10, snow: Math.min(1, flakes * 1.6), gust: 0.94, mist: 0.055, gloom: 0.22 },
      { last: 18, snow: flakes * 0.16, gust: 0.11 },
      { last: 11, snow: flakes * 0.44, gust: 0.54 },
    ];
  }
  // Wolkenfelder: Der Aufwind auf dem Pass und die Brise im Tal laufen in anderem Takt.
  const wind = local.wind ?? 0.25,
    breeze = wind > 0.45;
  return [
    { last: breeze ? 8 : 15, gust: wind },
    { last: 7, gust: Math.min(1, wind + 0.45), gloom: breeze ? 0.28 : 0.14 },
    { last: 11, gust: wind * 0.66, mist: 0.035 },
    { last: 15, gust: wind * 0.4 },
  ];
}
