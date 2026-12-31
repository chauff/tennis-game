// Kartenausschnitt und Projektion (flächentreu, azimutal). tools/build-map.mjs benutzt dieselben Werte.
export const MAP = { width: 1000, height: 1180, lon: 10, lat: 53.4, scale: 1900 };

const rad = Math.PI / 180;

/** Längen-/Breitengrad → Punkt auf der Karte. */
export function project([lon, lat]) {
  const l = (lon - MAP.lon) * rad,
    p = lat * rad,
    p0 = MAP.lat * rad;
  const k = Math.sqrt(2 / (1 + Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l)));
  return [
    MAP.width / 2 + MAP.scale * k * Math.cos(p) * Math.sin(l),
    MAP.height / 2 - MAP.scale * k * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l)),
  ];
}
