# Figuren

## Spieler

Die Spieler sind echte Menschenkörper mit Skelett. `src/tennis/figure.js` bewegt sie: Aus einer Haltung (`strokes.js`) werden Gelenke, `human/rig.js` legt daraus die Knochen bis in die Finger. `human/wardrobe.js` zieht sie nach dem Aussehen des Orts an, `human/accessories.js` setzt Mützen, Brillen und Röcke auf, `human/mesh.js` hat die Schneiderwerkzeuge (abschneiden, aufblasen, glätten, Bund und Saum). Ein neues Kleidungsstück ist ein Zweig in `wardrobe.js`, meist aus einem Grundteil (`tee`, `long`, `blouse`, `jeans`) geschnitten. Es gibt einen weiblichen (`f`, 1,71 m) und einen männlichen Körper (`m`, 1,80 m), gewählt mit `build` oder `long`, dazu sieben Frisuren (`style`: zopf, dutt, flechte, bob, kurz, zurueck, stoppel).

## Zuschauer

Zuschauer und Passanten sind einfacher gebaut (`src/assets/people.js`, `src/tennis/body.js`, Köpfe in `src/tennis/head/`). `castOf` in `src/assets/wardrobe.js` zieht sie an, dort sieht jeder anders aus.
