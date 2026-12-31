# Aufbau

| Ordner | Inhalt |
|---|---|
| `src/core/` | Motor, Eingabe, Grafikstufen, Materialien, Physik |
| `src/world/` | Himmel, Wetter, Wasser, Gelände, Wald, Netz und Linien |
| `src/tennis/` | Ball, Schläge, Figuren, Gegner, Match |
| `src/locations/` | Ein Ordner je Ort: `index.js` mit allen Angaben, `scene.js` mit der Umgebung |
| `src/assets/` | [Bausteine](bausteine.md), die mehrere Orte benutzen können |
| `src/minigames/` | [Minispiele](minispiele.md) |
| `src/campaign/` | Route, Runden, Spielstand |
| `src/map/`, `src/ui/` | [Karte und Anzeigen](karte.md) |
| `src/audio/`, `src/music/` | [Klang](klang.md) |
| `src/ceremony/` | [Siegesshow und Finale](siegesshow.md) |
| `tests/`, `tools/` | Tests und Werkzeuge |

Außer den Schriften und den Spielerkörpern wird alles im Browser erzeugt, es gibt keine Bild- oder Tondateien.

## Rundreise

Jeder Ort hat vier Aufgaben: Match und Minispiel, beides in zwei Runden. Match gewonnen → Minispiel offen → Minispiel geschafft → nächster Ort offen. Haben alle Orte Runde 1 geschafft, öffnet sich überall Runde 2: Was dort anders ist, steht in `second` in der Datei des Orts, zusammengebaut wird es in `src/campaign/rounds.js`. Ist auch Runde 2 überall geschafft, öffnet sich die letzte Station (`final` in `src/campaign/route.js`), und Tageszeit und Wetter sind frei wählbar. Die Regeln stehen in `src/campaign/progress.js`. Der Haken „Zum Testen alles öffnen“ unter der Karte hebt alle Sperren auf und bleibt gespeichert.

## Steuerung

Die Figur läuft nie von selbst zum Ball. Nach dem Drücken von „Schlag“ steuern die Richtungen das Ziel: Je länger gehalten, desto weiter wandert es, zu lange heißt Aus oder Netz. Wer spät drückt, hat wenig Zeit zum Halten, darum wandert es dann schneller (`pace` in `src/tennis/aim.js`). Zu früh oder zu spät gedrückt geht ins Netz. Vor dem Aufschlag kann man sich an der Grundlinie zwischen Mittelstrich und Seitenlinie hinstellen (`walkBaseline` in `src/tennis/match.js`). Beim Aufschlag wirft der erste Druck den Ball hoch und ein Balken füllt sich von selbst, der zweite schlägt: je voller, desto schneller und genauer (`src/tennis/serve.js`). Lange Ballwechsel kosten Kraft, dann laufen beide langsamer, der Balken unter dem Namen zeigt es (`src/tennis/stamina.js`). Die Minispiele spielen sich genauso, dort verschiebt das Halten das Fadenkreuz oder wählt die Dose.

## Kamera

In Match und Minispiel steht die Kamera fest (`src/tennis/camera.js`): ganzer Platz im Bild, keine Bewegung. Ein Ort kann mit `camera: { pitch, top }` den Winkel ändern, er gilt für Match und Minispiel. Liegt das Spielfeld eines Minispiels flach am Boden, hebt `createIncline` aus `src/assets/incline.js` es hinten an, damit man es aus dieser Kamera sieht (Beispiel: `memory.js`). Statt des Netzes gibt es auch ein Metallgitter (`createGridNet` in `src/world/court.js`).

## Maße

Meter. Netz bei z = 0, Spieler bei positivem z, Boden des Platzes bei y = 0.

## Physik

Was fällt, kippt und sich stapelt, rechnet die Physik-Engine Rapier (`vendor/rapier`, Apache-2.0, erzeugt mit `npm run rapier`). Sie lädt einmal mit dem ersten Ort. `createBodies` in `src/core/physics.js` ist der gemeinsame Baustein, zu sehen bei Burgen, Dosen, Schneemann, Körben und den losen Bällen nach einem Sieg. Kann der Browser die Engine nicht laden, geht alles einfacher weiter. Der Flug des Tennisballs hat seine eigene Physik in `src/tennis/ball.js`, damit das Zielen genau bleibt.
