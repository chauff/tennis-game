# Siegesshow und Finale

Jedes Match endet, sobald jemand 3 Spiele gewonnen hat (`GAMES_TO_WIN` in `src/tennis/score.js`). Nach jedem Sieg in Match oder Minispiel läuft die Show in `src/ceremony/victory.js`, nach dem letzten Schritt in Baiae `src/ceremony/finale.js`. Beide erben von `Ceremony`, danach kommt die Tafel aus `src/ui/result.js`.

- `dusk.js` macht es überall in zwei Sekunden dunkel, damit Lichter auch am hellen Tag leuchten.
- `acts.js` enthält die Überraschungen. Sie wechseln sich ab (`ACT_ORDER`, Nummer aus `progress.cheer()`). Eine neue braucht nur `seconds` und `play(t, dt)`.
- `src/assets/show/` hat die Bausteine: Lichterschwarm mit Bildern (`swarm.js`, `emblems.js`), Funken, Lichtwellen und Gleißen (`sparks.js`), Ballregen (`balls.js`), Luftballons (`balloons.js`).
- Ein neuer Ort braucht ein Bild unter seiner `id` in `emblems.js`. Mit `ceremony: { exposure, water, acts, creature }` kann er Helligkeit, Perlen statt Feuer, erlaubte Überraschungen und das Flugtier festlegen.
- Während der Show sorgt `pace.show(true)` für volle Auflösung, auch wenn das Spiel vorher heruntergeregelt hat.

Die Musik steht in `src/music/ceremony.js`. Die Spielzeit zählt `src/campaign/progress.js`; für alte Spielstände ohne Zeit nennt `playtime.js` das Datum, ab dem gezählt wurde.
