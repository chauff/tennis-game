# Ein neues Minispiel bauen

Ort und Figuren bleiben realistisch, Spielgegenstände wie die Dosen (`src/assets/tin.js`) und alle Punkte sind im gemalten Look der Karte.

Eine Klasse in `src/minigames/` anlegen und in `src/minigames/index.js` eintragen. `static goal` nennt das Ziel in einem kurzen Satz. Er steht einmal am Anfang im Bild, nach mehreren Fehlversuchen kann die Ballmaschine einen Tipp geben. Geht es wie bei `dosen.js` und `bullseye.js` mit der Ballmaschine gegen die Uhr, erbt sie von `Drill` in `drill.js` und beschreibt nur noch Ziele und Punkte. Laufen, Schlagen und Ballphysik kommen aus `src/tennis/rally.js`. Mit `static roam` fährt die Ballmaschine nach jedem Ball woanders hin (Beispiel: `schneemann.js`). Wann man schlägt, zeigen Schlagknopf und Ring unter der Figur von selbst, und die Uhr läuft erst, wenn der erste Ball über dem Netz ist. Hinter der Ballmaschine steht jemand, der sie bedient (`src/tennis/operator.js`). Seine Kleidung steht beim Ort unter `minigame.operator`, mit denselben Angaben wie bei einem Gegner, für Runde 2 unter `second.minigame.operator`. Bälle prallen von Maschine und Bediener ab (`src/tennis/obstacle.js`). Das Fadenkreuz zeichnet man an `this.sight`, dann bleibt es nach dem Schlag stehen, bis der Ball gelandet ist. Mehrere Bälle auf einmal zeigt `multiball.js`. Minispiele ohne Ballmaschine erben von `Minigame` in `minigame.js`; einen Ballwechsel mit Gegner (`src/tennis/opponent.js`) zeigen `lava.js` und `burgen.js`. Seitenwind mit Fahnen und Luftströmen (`src/assets/wind.js`) zeigt `wind.js`.


## Spielstärke und Ende

Die Grundwerte stehen beim Ort. `inRound` setzt die Variante für Runde zwei ein. Erst danach wendet `atDifficulty` in `src/campaign/difficulty.js` die gewählte Spielstärke an. Auf Leicht bleiben die Grundwerte der Runde erhalten. Auf Mittel und Schwer sollten die Ziele auch mit der verfügbaren Zahl an Objekten und Zuspielen erreichbar sein.

Bei `Drill` erhält `landed(f, hit)` die Position des ersten gültigen Bodenkontakts. Die Position des Balls am Ende des Simulationsschritts kann schon jenseits der Linie liegen. Bei abgelaufener Uhr gibt es keine neuen Zuspiele. Die letzten Bälle und gegebenenfalls noch umfallende Hölzer (`settling`) werden weiter ausgewertet. Das Ergebnis meldet `Minigame.close` einmalig, unabhängig vom Punktestand.
