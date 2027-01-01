# Wetter und Himmel

## Wolken

`clouds.js` beschreibt den Wolkenzug einmal für alle: Der Himmel malt die Wolken, Boden und Wasser tragen ihre Schatten, und `world.clouds.light` sagt, wie viel Sonne gerade auf dem Platz ankommt. In `atmosphere` stellt ein Ort ein: `banks` (Haufenwolken am Horizont, 0..1), `pace` (Tempo), `shade` (Tiefe der Schatten, 0 = keine), `beams` (Lichtbahnen, wenn die Sonne im Bild steht).

## Wechselndes Wetter

`src/world/fronts.js` wählt den Wetterverlauf für den Ort und die eingestellte Wetterart. Im Konzertsaal und unter Wasser bleibt das Wetter draußen. Bei freier Wetterwahl haben Regen, Schnee, Sturm und Nebel Vorrang vor den für klare Tage hinterlegten Abläufen.

Mit `atmosphere.headwind` legt ein Ort die Beschleunigung entlang der Platzachse in m/s² fest. Die Stärke hängt beim Schlag von der aktuellen Böe ab und bleibt bis zum nächsten Schlag konstant. So kann die Vorschau dieselbe Flugbahn berechnen. Ein farbiges Band am Netzpfosten (`atmosphere.pennant`) folgt den Böen mit kleinen, festen Simulationsschritten. `ripples.js` zeichnet bei Nässe kurzlebige Ringe auf ebenem Boden. Pfützen behalten ihren eigenen Effekt.

Für einen eigenen Verlauf nennt `atmosphere.changing` die Abschnitte der Reihe nach: `{ last: 20, rain, snow, gloom, gust, mist, bow }` (Sekunden, sonst 0..1). `changing.js` blendet Himmel, Wolken, Licht, Nebel, Nässe, Regen, Schnee, Regenbogen und Geräusche weich ineinander, der aktuelle Stand steht in `atmosphere.air`.

Ein Beispiel aus Paris:

```js
changing: [
  { last: 26, gust: 0.35 },
  { last: 9, gust: 0.95, gloom: 0.75 },
  { last: 17, gust: 0.7, gloom: 1, rain: 1, mist: 0.5 },
  { last: 24, gust: 0.12, bow: 1, mist: 0.15 },
],
```

Ein Regenbogen steht immer gegenüber der Sonne. Damit man ihn sieht, muss die Sonne hinter der Kamera stehen (`azimuth` um 160).

## Nässe

Drei Werte in `shared` laufen verschieden schnell mit dem Regen mit:

| Wert | Was nass wird | Trocken nach |
|---|---|---|
| `uWet` | Böden, Dächer, Felsen | etwa 35 Sekunden |
| `uPool` | Füllstand der Pfützen (`createPuddles` mit `drying: true`) | etwa 60 Sekunden |
| `uSoak` | Kleidung und Sportsachen (`src/world/soak.js`) | etwa 65 Sekunden |

Spieler und Sportsachen werden von selbst nass, wo es in `changing` regnet. In einer Pfütze springt der Ball kaum, wenn `ground` dort `kind: 'puddle'` meldet.

## Licht und Spiegelungen

Eine Sonne mit Strahlen macht `src/assets/sun-star.js`, funkelnde Körnchen im Boden `glint` in `surfaceMaterial`. `clouds.test.mjs` prüft, dass an jedem Ort regelmäßig Wolken vor die Sonne ziehen. `mirror.js` lässt glatte Böden spiegeln (Beispiele: Eis in Lappland, Bühne in Athen).
