# Leistung

## Grafikstufen

`src/core/quality.js` erkennt beim Start die Grafikkarte, misst kurz ihre Leistung und wählt eine von vier Stufen (Niedrig, Mittel, Hoch, Maximal). `src/core/pace.js` nimmt Auflösung und Details zurück, wenn das Spiel trotzdem ruckelt. Bausteine lesen ihre Werte aus `quality`, zum Beispiel `thin(liste, quality.scatter)`. Auf der Karte lässt sich die Stufe von Hand wählen.

## Flüssig vom ersten Schlag an

Damit nichts stockt, zeichnet `src/core/warm.js` vor dem Start alles einmal hinter der Ladetafel, auch was noch unsichtbar ist: Zeichnet eine Grafikkarte ein Material zum ersten Mal, hält sie dafür an (auf einem Mac mit M1 bis zu 0,25 Sekunden). Danach misst `pace.settle`, welche Auflösung passt. Darum gilt für neue Bausteine: Was erst im Spiel erscheint, schon beim Aufbau unsichtbar in die Szene legen (`visible = false`), nicht erst bei Bedarf Materialien anlegen, und Lampen nie ein- oder ausblenden, sondern ihre Stärke ändern. Spiegelungen melden sich mit `reflecting(mesh, draw)` aus `src/world/mirror.js` an, sie entstehen vor dem eigentlichen Bild.

## Wenn es stockt

`src/core/stalls.js` führt beim Spielen Buch über Aussetzer: wie lange das Bild stand, ob davor eine Taste gedrückt wurde und wie viel davon das Spiel selbst gerechnet hat. Der Text steht im Pausenmenü und klein auf der Karte. Braucht das Spiel fast nichts davon, bremst der Browser oder die App, in der es läuft.
