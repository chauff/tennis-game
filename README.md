# Tennis-Rundreise

3D-Tennis im Browser mit einer Rundreise durch Europa. Zum Entwickeln kein Build-Schritt, keine Bild- oder Tondateien: alles außer den Schriften und den Spielerkörpern wird im Browser erzeugt (Three.js 0.180, liegt in `vendor/`).

Was fällt, kippt und sich stapelt, rechnet die Physik-Engine Rapier (`vendor/rapier`, Apache-2.0, erzeugt mit `npm run rapier`). Sie lädt einmal mit dem ersten Ort. `createBodies` in `src/core/physics.js` ist der gemeinsame Baustein, zu sehen bei Burgen, Dosen, Schneemann, Körben und den losen Bällen nach einem Sieg. Kann der Browser die Engine nicht laden, geht alles einfacher weiter. Der Flug des Tennisballs hat seine eigene Physik in `src/tennis/ball.js`, damit das Zielen genau bleibt.

    npm install   # nur für Tests und Karten-Werkzeug nötig
    npm start     # http://localhost:8080
    npm test
    npm run build     # dist/Tennis-Rundreise.html: das ganze Spiel in einer Datei, läuft per Doppelklick
    npm run format    # Code einheitlich umbrechen (Prettier)

## Ablauf

Jeder Ort hat vier Aufgaben: Match und Minispiel, beides in zwei Runden. Match gewonnen → Minispiel offen → Minispiel geschafft → nächster Ort offen. Haben alle Orte Runde 1 geschafft, öffnet sich überall Runde 2: Was dort anders ist, steht in `second` in der Datei des Orts, zusammengebaut wird es in `src/campaign/rounds.js`. Ist auch Runde 2 überall geschafft, öffnet sich die letzte Station (`final` in `src/campaign/route.js`), und Tageszeit und Wetter sind frei wählbar. Die Regeln stehen in `src/campaign/progress.js`. Der Haken „Zum Testen alles öffnen“ unter der Karte hebt alle Sperren auf und bleibt gespeichert.

Die Figur läuft nie von selbst zum Ball. Nach dem Drücken von „Schlag“ steuern die Richtungen das Ziel: Je länger gehalten, desto weiter wandert es, zu lange heißt Aus oder Netz. Wer spät drückt, hat wenig Zeit zum Halten, darum wandert es dann schneller (`pace` in `src/tennis/aim.js`). Zu früh oder zu spät gedrückt geht ins Netz. Vor dem Aufschlag kann man sich an der Grundlinie zwischen Mittelstrich und Seitenlinie hinstellen (`walkBaseline` in `src/tennis/match.js`). Beim Aufschlag wirft der erste Druck den Ball hoch und ein Balken füllt sich von selbst, der zweite schlägt: je voller, desto schneller und genauer (`src/tennis/serve.js`). Lange Ballwechsel kosten Kraft, dann laufen beide langsamer, der Balken unter dem Namen zeigt es (`src/tennis/stamina.js`). Die Minispiele spielen sich genauso, dort verschiebt das Halten das Fadenkreuz oder wählt die Dose.

## Einen neuen Ort bauen

1. `npm run new-place -- lissabon "Lissabon" "Portugal" -9.14 38.71` legt einen sofort spielbaren Ort an und trägt ihn in die Rundreise ein (Vorlage: `tools/place-template/`). `npm test` prüft danach die Angaben aller Orte auf Tippfehler.
2. In `index.js` stehen Name, Gegner, Schwierigkeit, Minispiel, Licht, Farben und Zustand des Platzes.
3. In `scene.js` entsteht die Umgebung. `build(kit)` muss `bounds`, `ground(x, z)` und bei Wasser `onWater(x, z)` zurückgeben. `ground` meldet `{ y, kind }`, dabei beendet `kind: 'water'` den Ballflug, `kind: 'wall'` lässt ihn abprallen, in `kind: 'snow'` bleibt er stecken, auf `kind: 'sand'` springt er träge, auf `'clay'` etwas langsamer, auf `'grass'` flacher (Werte in `src/tennis/ball.js`). Gibt `ground` zusätzlich `slope(x, z)` zurück, verspringt der Ball (`StoneField` in `src/assets/ruins/stones.js`, Stärke mit `rough`). `pace` macht das Laufen schwerer, `gusts` lässt den Wind schwanken, `atmosphere.wind` ist der Mindestwind. Brandung: `src/world/surf.js`. Mit `keepInside(position)` bleibt die freie Kamera im Ort. Ohne `minigame` ist ein Ort nach dem Match geschafft.
4. Den Ort in `src/campaign/route.js` an seine Stelle in der Reihenfolge schieben. Schmalerer Platz: `court: { halfWidth, postX }`. Innenräume: `indoor: true`. Feste Tageszeit: `time: 'nacht'`. Nordlichter: `atmosphere.aurora`, Dauerschnee: `atmosphere.snowCover`, gleißende tiefe Sonne: `atmosphere.glare`. Winterkleidung: `playerWear` und `look.parka`, Norwegerpullover: `look.knit`, barfuß: `look.barefoot`, feine Tenniskleidung: `look.vest`, `skirt`, `trousers`, `collar`, Sommerurlaub: `look.floral`, `striped`, `straw` und `shades`, Abendkleidung: `look.waistcoat`, Regensachen: `look.raincoat`. Immer dasselbe Wetter: `weather: 'regen'`. Liegen Orte auf der Karte zu eng, hilft `mapOffset`, und `mapSide` (`right`, `left`, `above`, `below`) sagt, auf welcher Seite der Name steht, `mapName: ['Orient-', 'Express']` setzt ihn auf zwei Zeilen. Der Test `map.test.mjs` meldet Überlappungen.

Bausteine für die Umgebung liegen in `src/world/`: Himmel, Wetter, Wasser, Gelände, Hochgebirge (`massif.js`), Wald, Nebel, Netz und Platzlinien (`LINES_GLSL`). `clouds.js` beschreibt den Wolkenzug einmal für alle: Der Himmel malt die Wolken, Boden und Wasser tragen ihre Schatten, und `world.clouds.light` sagt, wie viel Sonne gerade auf dem Platz ankommt. In `atmosphere` stellt ein Ort ein: `banks` (Haufenwolken am Horizont, 0..1), `pace` (Tempo), `shade` (Tiefe der Schatten, 0 = keine), `beams` (Lichtbahnen, wenn die Sonne im Bild steht). Soll sich das Wetter im Spiel ändern, nennt `atmosphere.changing` die Abschnitte der Reihe nach: `{ last: 20, rain, snow, gloom, gust, mist, bow }` (Sekunden, sonst 0..1). `changing.js` blendet Himmel, Wolken, Licht, Nebel, Nässe, Regen, Schnee, Regenbogen und Geräusche weich ineinander, der aktuelle Stand steht in `atmosphere.air`. Eine Sonne mit Strahlen macht `src/assets/sun-star.js`, funkelnde Körnchen im Boden `glint` in `surfaceMaterial`. `clouds.test.mjs` prüft, dass an jedem Ort regelmäßig Wolken vor die Sonne ziehen. `mirror.js` lässt glatte Böden spiegeln (Beispiele: Eis in Lappland, Bühne in Athen).

Die Spieler sind echte Menschenkörper mit Skelett. `src/tennis/figure.js` bewegt sie: Aus einer Haltung (`strokes.js`) werden Gelenke, `human/rig.js` legt daraus die Knochen bis in die Finger. `human/wardrobe.js` zieht sie nach dem Aussehen des Orts an, `human/accessories.js` setzt Mützen, Brillen und Röcke auf, `human/mesh.js` hat die Schneiderwerkzeuge (abschneiden, aufblasen, glätten, Bund und Saum). Ein neues Kleidungsstück ist ein Zweig in `wardrobe.js`, meist aus einem Grundteil (`tee`, `long`, `blouse`, `jeans`) geschnitten. Es gibt einen weiblichen (`f`, 1,71 m) und einen männlichen Körper (`m`, 1,80 m), gewählt mit `build` oder `long`, dazu sieben Frisuren (`style`: zopf, dutt, flechte, bob, kurz, zurueck, stoppel).

Körper, Haare und Schnitte stammen aus MakeHuman (CC0, `src/assets/human/LICENSE.txt`), geholt als npm-Paket `ara3d-data` 1.4.0. `ARA3D=<assets-Ordner> python3 tools/mensch/bauen.py` packt daraus `src/assets/human/data.js`; dort stehen auch Muskeln, Gewicht und Gesichtsausdruck der beiden.

Zuschauer und Passanten sind einfacher gebaut (`src/assets/people.js`, `src/tennis/body.js`, Köpfe in `src/tennis/head/`). `castOf` in `src/assets/wardrobe.js` zieht sie an, dort sieht jeder anders aus.

## Bausteine wiederverwenden: `src/assets/`

Alles, was an mehreren Orten vorkommen kann, liegt hier einmal und wird nur eingebunden, nie kopiert.

| Datei | Inhalt | Benutzen |
|---|---|---|
| `street/puddles.js`, `droplets.js` | Pfützen auf dem Platz, in denen der Ball kaum springt, mit Regenringen und Spritzern | `look.puddles` in Edinburgh, `scene.js` |
| `birdfeeder.js` | Futterhaus, an das ab und zu Singvögel aus `songbird.js` (`blaumeise`, `rotkehlchen`, `gimpel`) zum Picken kommen | Zeile in `life`: `at`, `trees`, `every`, `kinds` |
| `sky/` | Ballonflotte mit Brennern, Sandsäcke zum Abwerfen, gemalte Flamme | `balloon-fleet` als Zeile in `life`, Säcke im Minispiel `sandsaecke.js` |
| `../world/rolling.js`, `../world/ridges.js` | Landschaft, die an einem fahrenden Platz vorbeizieht: `createRolling(shared, { length, speed, curve })` liefert `land` und `train` als `shared` für die Materialien, dazu `at(z)` und `turn`; Bergketten am Horizont | in `scene.js` (Beispiel: Orient-Express) |
| `railway/` | Dampflok, Schlafwagen, offener Salonwagen, Dampf, Gleise, Telegrafenmasten, Tunnel, Schafherde, gemalte Champagnertürme; Gegenzug `passing-train` als Zeile in `life` | in `scene.js`, bauen in einen `Batch` |
| `carpathia/village.js` | Bauernhäuser, Heuschober, Zäune, Holzkirche und Burg | in `scene.js`, bauen in einen `Batch` |
| `lakeland/` | Finnischer See: Tanzboden mit Platz (`dance-floor.js`), Hütten mit Rauch und Steg (`cottage.js`), Tanzpaare mit Kapelle (`dance.js`), Mittsommerfeuer (`pyre.js`), Mölkky-Hölzer (`moelkky.js`) | `dance`, `pyre` als Zeile in `life`, der Rest im Ort |
| `rooftops/` | Über den Dächern von Paris: Häuser und Dächermeer in drei Feinheiten (`houses.js`), Eiffelturm mit Goldlicht und Funkeln (`eiffel.js`), Dachterrasse, Geländer, Sacré-Cœur und goldene Kuppel (`terrace.js`), Malen nach Feldern (`painting.js`), `painter` als Zeile in `life`; Treppenhaus (`stairhead.js`), Bäcker, Spaziergängerin mit Hund und Pfeifenraucher (`regulars.js`: `baker`, `dog-walker`, `pipe-smoker`) |
| `laundry.js` | Wäscheleinen, die mit den Böen flattern | `laundry` als Zeile in `life` |
| `bells.js` | Kirchenglocken, die ab und zu läuten, die Glocke im Turm schwingt mit | Zeile in `life`, der Ort liefert `bell` |
| `snowman-builders.js` | Zwei Kinder rollen Schneekugeln und bauen Stück für Stück einen Schneemann | Zeile in `life`: `at` |
| `winter/groomer.js` | Pistenraupe mit laufenden Ketten, Schild, Fräse und Rundumleuchte, die ihre Runde fährt und zu hören ist | Zeile in `life`, der Ort liefert `piste` als Kurve |
| `flight-path.js` | gemalte Punktlinie, die eine Wurfbahn vorhersagt | in Minispielen |
| `trees/`, `../world/forest.js` | Bäume, die im Code wachsen: `species.js` beschreibt die Arten (Form, Laub, Rinde), `grow.js` baut sie, `bake.js` macht Fernbilder daraus; `createForest` setzt sie | in `scene.js`: Liste aus `{ kind, x, y, z, h }` |
| `../core/erode.js`, `../world/massif.js` | Gebirge, das Regen im Rechner ausgewaschen hat, mit Dunst nach hinten | in `scene.js` |
| `../world/cliff.js` | Senkrechte Felswand mit Bänken, Rissen und Simsen; `ledges(n)` nennt Plätze für Büsche | in `scene.js` (Beispiel: Gardasee) |
| `street/facade.js`, `street/vitrines.js` | Hausfassaden (`casement`, `flue`, `gables`, `balconies`) und Schaufenster mit Büchern, Feinkost, Kleidern oder Bildern; nachts gehen Lichter an und aus | in `scene.js` |
| `falling.js`, `moths.js`, `motes.js` | fallendes Laub oder Blütenblätter, Nachtfalter an Lampen, Staub im Licht | Zeile in `life`; die Lampen liefert der Ort als `lights` |
| `leaf-gust.js` | Böen, die Laub vor der Kamera durchs Bild wehen (`createLeafGust`), und liegendes Laub (`createLeafLitter`) | Zeile in `life`; das liegende Laub baut der Ort |
| `lantern-parade.js` | Laternenumzug: Kinder mit Papierlaternen auf einem Rundweg | Zeile in `life` mit `path` |
| `embers.js` | Funken über Feuern | `createEmbers(spots)` neben `createFlames` aus `torches.js` |
| `bridge-jumpers.js` | Badende, die nacheinander von einer Brücke springen | Zeile in `life` |
| `beach/campfires.js` | Lagerfeuer mit Baumstämmen, Leute rösten Marshmallows und essen S’mores | Zeile in `life` mit `fires` |
| `market/crowd.js` | Gedränge auf einem Markt: viele Leute schlendern, weichen aus, bleiben an Buden stehen, in den Buden wird verkauft | Zeile in `life` mit `path`; der Ort liefert `stops` und `counters` |
| `light-net.js` | Tennisnetz aus Lichterketten | `createLightNet(shared)` statt `createNet` |
| `insects.js` | Bienen, Hummeln, Libellen, Heuschrecken, Mücken | Zeile in `life` mit `areas` |
| `alpine/flower-patch.js` | Blumenwiese, die Fleck für Fleck wächst | im Minispiel `zugeschneit.js`, der Ort liefert `flora` |
| `birds.js` | Vögel (`moewe`, `adler`, `kraehe`, `taube`), die durchs Bild fliegen | Zeile in `life` |
| `cat.js` | Katze (`rot`, `getigert`, `schwarz`), die vorbeiläuft und sich hinsetzt | Zeile in `life` mit `routes` |
| `rowboat.js`, `buoy.js` | Ruderboot, Boje | in `scene.js` einbauen |
| `ball-machine.js`, `tin.js` | Ballmaschine, gemalte Blechdosen | in Minispielen |
| `bullseye.js` | gemalte Zielscheibe auf Rollen, aufsteigende Punktzahlen | in Minispielen |
| `splash.js` | gemalte Kleckse auf dem Boden und die Rechnung, wie viel Fläche sie zudecken | in Minispielen |
| `fairy-lights.js` | Lichterketten zwischen Pfosten, am Baum oder frei gesetzt | in `scene.js` |
| `skiers.js` | Langläufer im Diagonalschritt und die gespurte Loipe | Zeile in `life`, der Ort liefert die Kurve als `trail` |
| `passers-by.js` | Passanten, die am Platz vorbeischlendern, stehen bleiben, dem Ball nachschauen und klatschen | Zeile in `life`: `lanes`, `z`, `gate` |
| `dashers.js` | Leute mit Schirm, Zeitung oder Aktentasche, die einzeln über den Platz rennen. Trifft der Ball sie, verliert der Schläger den Punkt | Zeile in `life`: `paths`, `pause` |
| `fish.js` | Forellen in klarem Wasser, die umherziehen und ab und zu springen | Zeile in `life`: `areas`, der Ort liefert `depth(x, z)` und `waterY` |
| `hoop.js` | gemalter Basketballkorb auf Rollen, `hoopHit` rechnet Ring und Brett (mit Tests) | in Minispielen |
| `color-tiles.js` | gemalte Farbfelder, die auf dem Boden aufleuchten und mit der Zeit schrumpfen | in Minispielen |
| `fountain.js`, `palace/` | Brunnen mit Bronzefiguren, Flügel eines Renaissance-Rathauses | in `scene.js`, bauen in einen `Batch` |
| `street/plaza.js`, `street/cafe.js` | nasse Steinplatten mit Pfützen, Kaffeehaustische, Schirme, Pflanzkübel | in `scene.js` |
| `anglers.js` | Angler mit Eimer und Laterne, die ab und zu einen Fisch fangen und die Schnur neu auswerfen | Zeile in `life`: `spots`, `every`, der Ort liefert `waterY` und bei Bedarf `footing(x, z)` |
| `gear.js` | Sportsachen beider Spieler neben dem Netz: Sitz, Tasche, Handtuch, Flasche, Ersatzschläger, Extras; Farben kommen aus der Kleidung | Zeile `gear` im Ort: `x`, `mine`, `theirs` mit `seat`, `bag`, `towel`, `bottle`, `extras` |
| `bridge/` | Brückentor mit zwei Türmen, Sandsteinbrüstung, Laternen, Eisenzaun, Standbild | in `scene.js`, bauen in einen `Batch` |
| `fog-bank.js` | Nebelbank quer über den Platz, hinter dem Netz undurchsichtig, um Lampen leuchtet sie warm | im Minispiel `nebel.js` |
| `memory-tiles.js` | Platten zum Aufdecken: `createTileSet().make(zeichen)` mit `flip`, `nudge`, `remove`; Zeichen in `MOTIFS`; Regeln in `src/minigames/memory-board.js` (mit Tests) | in Minispielen |
| `lawn.js` | Rasenplatz mit Mähstreifen und Reif | in `scene.js` |
| `snowman.js`, `crosshair.js` | gemalter Schneemann, der zerbröselt, Schneeball, Fadenkreuz | in Minispielen |
| `reindeer-feeding.js` | drei Rentiere an einer Heukrippe, ab und zu bringt ein Junge Möhren aus dem Haus (das Tier selbst baut `reindeer.js`) | Zeile in `life`: `at`, `every`, der Ort liefert `porch` (Weg aus dem Haus) und `footing(x, z)` |
| `animal.js` | Rumpf aus Ringen, Gelenke und Bodenschatten für Tiere | in anderen Bausteinen |
| `creature/` | Beine und Hälse aus einem Stück (`tube.js`), Fell (`fur.js`), Muskeln, Ohren und Haarsträhnen (`sculpt.js`) | in anderen Bausteinen |
| `quadruped.js` | Beine und Schritt für Huftiere | in anderen Bausteinen |
| `winter/` | Eisplatz, Schneewall mit Schneefeld, Kapelle, Almhütte, Schneelaternen, verschneite Fichten, modernes Glashaus, Rauch, Schneewölkchen | in `scene.js` |
| `seal.js` | Robben, die dösen, sich umsehen, kratzen und zur Banane biegen | Zeile in `life` mit `spots` |
| `beach/sand.js`, `beach/coast.js` | Sandstrand mit gezogenen Linien, wehender Sand, Abdrücke, die verwehen, Sandhang, Strandhafer, Flagge, Leuchtturm, Frachtschiff | in `scene.js` |
| `beach/drift.js` | Treibholz und Muscheln | in `scene.js` |
| `glow.js` | weicher Lichthof um Lampen | in `scene.js` |
| `rock.js`, `stone-bridge.js` | Geschichtete Felswand (`edge(u)` zum Bepflanzen), Felsblöcke, Felsplatte als Platz, Steinbrücke mit Lampen. Klares Wasser mit Steinen am Grund: `createBed` in `src/world/water.js` | in `scene.js` |
| `moon.js`, `fireflies.js` | großer Mond mit Lichthof, Glühwürmchen | `scene.js`, Zeile in `life` |
| `wind.js` | Fahnen und sichtbare Luftströme | in Minispielen |
| `clay.js` | gepflegter Sandplatz aus rotem Ziegelmehl | in `scene.js` |
| `garden/` | Balustrade, Blumenvasen, Steinplatten, Zypressen, Hecken, lockere Büsche (`shrub`), hängende Ranken (`hang`), Zitronenbäume, Liegen, Schirme, Schiedsrichterstuhl, Bistrotische und Stühle | in `scene.js` |
| `ruins/stones.js` | Boden aus großen Platten (`StoneField`, Größe mit `cell`, `sway` macht die Fugen gerade oder krumm), jede kann zu Lava werden, auf Wunsch verspringen Bälle; daraus eine glatte Terrasse oder eine alte Straße (`age`) mit aufgemaltem Platz | in `scene.js`, als `stones` zurückgeben |
| `ruins/walls.js`, `ruins/colosseum.js`, `ruins/forum.js` | Mauern aus Ziegel und Travertin mit Bögen; das Kolosseum von außen; Erde und Rasen davor, Randsteine, Seilzaun | in `scene.js` |
| `sun-star.js` | tief stehende Sonne mit Strahlenkranz | in `scene.js` |
| `torches.js` | Fackeln mit flackerndem Licht für Abend und Nacht | in `scene.js` |
| `hall/wood.js`, `hall/interior.js` | Konzertsaal: Holztafeln, Bühnenboden, gestaffelte Decke mit Strahlern, Sesselreihen, Orgel, Flügel, Notenpulte | in `scene.js` |
| `castle.js` | gemalte Burg aus Blöcken, die Treffer für Treffer zerfällt | in Minispielen |
| `tennis-ball.js` | Tennisball aus Filz mit Naht (`createTennisBall`), sein Muster in jeder Farbe (`ballTexture`), weicher Schweif (`createStreak`) | überall |
| `ball-marker.js` | macht den Ball auf dem Handy sichtbar: Mindestgröße, kräftige Farbe und dunkler Rand in Bildschirmpunkten (`BallMarker`, Maße in `MARKER`) | überall |
| `waiter.js`, `cafe-guests.js`, `drinks.js` | Ober mit Tablett, der Spieler und Gäste bedient; Gäste zu zweit an Bistrotischen, die reden, trinken, anstoßen und klatschen | Zeile in `life`: `from`, `lane`, `tables`, `cafe`, `every` |
| `pigeon-feeding.js`, `pigeon.js` | Touristen bleiben stehen und werfen Brot, Tauben kommen angeflogen, laufen hin, picken es auf und flattern weg, wenn jemand zu nah kommt | Zeile in `life`: `crumbs`, `spots`, `from`, `count` |
| `boats.js` | Mahagoni-Boot, Fähre, Segelboote (`sails` als Zeile in `life`) | in `scene.js` |
| `rowers.js` | Ruderboote mit zwei Leuten, die eine Runde über das Wasser fahren | Zeile in `life`: `path`, `count`, `speed` |
| `shoppers.js` | Viele Leute beim Einkaufen auf den Gehwegen: Schaufenster, Ladentüren (`street/door.js`), Tüten, Zuschauer am Bordstein. Sie verlassen den Gehweg nie | Zeile in `life`: `count`, `range`. Der Ort braucht `pavement` (Kante, Hauswand, Läden) |
| `glass-court.js` | Tennisplatz aus Glas über dem Wasser: Platten mit Messingfugen, Stahlgerüst, nachts ein Lichtband | in `scene.js` |
| `ring.js` | `Ring` teilt runde Bauten in Felder (außen oder mit `inward` innen), `panel` ist eine Wand mit Bögen | in Bauten |
| `plaza/` | andalusischer Palast im Halbrund mit Turm (`palace.js`), Kanal mit Kaimauern, Balustrade, Brücke und Pflaster (`canal.js`) | in `scene.js` |
| `sea/light.js` | Lichtnetze auf dem Meeresgrund, Wasserkuppel, Sonnenstrahlen | in `scene.js` |
| `sea/reef.js` | Korallen und Seegras als Liste `patches` (`geweih`, `faecher`, `hirn`, `roehren`, `tisch`, `anemone`, `gras`) | in `scene.js` |
| `sea/pearl-court.js`, `sea/villa.js`, `sea/shell.js` | Mosaikplatz mit Sechseckrand, römische Halle, Statuen, versunkene Stadt, Riesenmuschel mit Perle | in `scene.js` |
| `sea/jellyfish.js`, `sea/school.js`, `sea/gliders.js`, `sea/bubbles.js` | Quallen, Fischschwärme, Mantas und Schildkröte, Luftblasen | Zeile in `life`: `jellyfish`, `fish-schools`, `gliders`, `bubbles` |
| `sea/visitors.js` | bunte Fische, die nah vor der Kamera vorbeischwimmen: zwischen den Ballwechseln quer durchs Bild, sonst nur am Rand | Zeile in `life`: `species`, `every` |
| `sea/pearls.js`, `sea/ripple.js` | aufsteigende Perlen und Lichtwellen, die von einem Punkt aus über Mosaik und Korallen laufen | in `scene.js`, ausgelöst in `onBounce` |
| `clam.js` | gemalte Riesenmuschel, die sich öffnet, zittert und zuschnappt | in Minispielen |
| `trophy.js`, `confetti.js` | Pokal mit eingraviertem Namen, Papierschnipsel | Siegesshow |
| `sea/pearl-chart.js` | Rundreise als Sternbild aus Perlen, Fäden und Namen | Finale in Baiae |
| `burst.js` | Wölkchen aus Schnee oder Sand bei Einschlägen | in `scene.js` |
| `bunting.js` | Wimpelkette zwischen zwei Punkten | in `scene.js` und auf der Karte |
| `street/facade.js`, `street/materials.js` | Häuser mit Fenstern, Läden, Dächern als Liste von Maßen und Farben (Beispiel: `locations/edinburgh/houses.js`) | in `scene.js` |
| `street/paving.js` | Kopfsteinpflaster mit aufgemaltem Platz | in `scene.js` |
| `street/props.js` | Blumen, Laternen, Schilder, Schirme, Fahrrad, Kübel | in `scene.js` |
| `street/batch.js` | fasst viele Teile zu wenigen Netzen zusammen, damit es schnell bleibt | in `scene.js` |

Lebendige Extras stehen nur als Zeile in der `index.js` des Orts:

    life: [
      { asset: 'birds', kind: 'adler', count: [1, 1], every: [30, 60] },
    ],

Alle Bälle sind gelb oder golden, in Match und Minispiel (`YELLOW` und `GOLD` in `src/assets/ball-marker.js`), nur die Schneebälle sind weiß. Ohne Angabe ist der Ball gelb. Ein Ort kann mit `ball: { color: GOLD, edge: 1, shine, ring }` Gold wählen, den dunklen Rand für helle Böden verstärken (`edge`, 0 bis 1), den Ball stärker leuchten lassen und den Landering färben.

Jeder Ort hat dazu in jeder Runde genau eine kleine Verrücktheit: `quirk: { asset: …, … }` in seiner `index.js` und eine andere in `second`. Sie ist ein Baustein wie jeder andere. Der Code liegt in `src/assets/quirks/`. Sie bleibt im Hintergrund, ist auf dem Telefon noch zu erkennen und reagiert am besten auf das Spiel (`place.focus` ist der Ball, `onCheer(place, …)` aus `helpers.js` meldet Punkte).

Neuer Baustein: Funktion `(options, kit) => ({ object, update(dt, time, camera) })` schreiben und in `src/assets/index.js` eintragen. `helpers.js` hat den Zufallswecker und die Suche nach einer Stelle im Blickfeld.

## Ein neues Minispiel bauen

Ort und Figuren bleiben realistisch, Spielgegenstände wie die Dosen (`src/assets/tin.js`) und alle Punkte sind im gemalten Look der Karte.

Eine Klasse in `src/minigames/` anlegen und in `src/minigames/index.js` eintragen. `static goal` nennt das Ziel in einem kurzen Satz. Er steht einmal am Anfang im Bild, sonst wird im Minispiel nichts erklärt. Geht es wie bei `dosen.js` und `bullseye.js` mit der Ballmaschine gegen die Uhr, erbt sie von `Drill` in `drill.js` und beschreibt nur noch Ziele und Punkte. Laufen, Schlagen und Ballphysik kommen aus `src/tennis/rally.js`. Mit `static roam` fährt die Ballmaschine nach jedem Ball woanders hin (Beispiel: `schneemann.js`). Wann man schlägt, zeigen Schlagknopf und Ring unter der Figur von selbst, und die Uhr läuft erst, wenn der erste Ball über dem Netz ist. Hinter der Ballmaschine steht jemand, der sie bedient (`src/tennis/operator.js`). Seine Kleidung steht beim Ort unter `minigame.operator`, mit denselben Angaben wie bei einem Gegner, für Runde 2 unter `second.minigame.operator`. Bälle prallen von Maschine und Bediener ab (`src/tennis/obstacle.js`). Das Fadenkreuz zeichnet man an `this.sight`, dann bleibt es nach dem Schlag stehen, bis der Ball gelandet ist. Mehrere Bälle auf einmal zeigt `multiball.js`. Minispiele ohne Ballmaschine erben von `Minigame` in `minigame.js`; einen Ballwechsel mit Gegner (`src/tennis/opponent.js`) zeigen `lava.js` und `burgen.js`. Seitenwind mit Fahnen und Luftströmen (`src/assets/wind.js`) zeigt `wind.js`.

## Siegesshow und Finale

Jedes Match endet, sobald jemand 3 Spiele gewonnen hat (`GAMES_TO_WIN` in `src/tennis/score.js`). Nach jedem Sieg in Match oder Minispiel läuft die Show in `src/ceremony/victory.js`, nach dem letzten Schritt in Baiae `src/ceremony/finale.js`. Beide erben von `Ceremony`, danach kommt die Tafel aus `src/ui/result.js`.

- `dusk.js` macht es überall in zwei Sekunden dunkel, damit Lichter auch am hellen Tag leuchten.
- `acts.js` enthält die Überraschungen. Sie wechseln sich ab (`ACT_ORDER`, Nummer aus `progress.cheer()`). Eine neue braucht nur `seconds` und `play(t, dt)`.
- `src/assets/show/` hat die Bausteine: Lichterschwarm mit Bildern (`swarm.js`, `emblems.js`), Funken, Lichtwellen und Gleißen (`sparks.js`), Ballregen (`balls.js`), Luftballons (`balloons.js`).
- Ein neuer Ort braucht ein Bild unter seiner `id` in `emblems.js`. Mit `ceremony: { exposure, water, acts, creature }` kann er Helligkeit, Perlen statt Feuer, erlaubte Überraschungen und das Flugtier festlegen.
- Während der Show sorgt `pace.show(true)` für volle Auflösung, auch wenn das Spiel vorher heruntergeregelt hat.

Die Musik steht in `src/music/ceremony.js`. Die Spielzeit zählt `src/campaign/progress.js`; für alte Spielstände ohne Zeit nennt `playtime.js` das Datum, ab dem gezählt wurde.

## Karte und Anzeigen

Die Karte ist ein Wandbild in einem Innenhof im Abendlicht (`src/map/`): `mural.js` malt Europa, Route und Orte, `courtyard.js` baut den Hof, `ink.js` gibt den Figuren Tuschelinien, `paint.js` hält Farben und Pinsel. `src/ui/map.js` legt die Orte als Knöpfe darüber. Gesperrte Gebiete sind ausgeblichen, aufgedeckte frisch gestrichen.

## Grafikstufen

Töne: `src/audio/` erzeugt alles, was zu hören ist. Der Eintrag `sound` in der `index.js` eines Orts nennt Untergrund (`ground`), Nachhall (`space`), Dauergeräusche (`beds`) und das, was ab und zu ruft oder läutet (`calls`). Neue Klänge kommen in `beds.js`, `calls.js`, `effects.js` oder `spaces.js`; ein Test prüft, dass kein Ort klingt wie ein anderer.

`src/core/quality.js` erkennt beim Start die Grafikkarte, misst kurz ihre Leistung und wählt eine von vier Stufen (Niedrig, Mittel, Hoch, Maximal). `src/core/pace.js` nimmt Auflösung und Details zurück, wenn das Spiel trotzdem ruckelt. Bausteine lesen ihre Werte aus `quality`, zum Beispiel `thin(liste, quality.scatter)`. Auf der Karte lässt sich die Stufe von Hand wählen.

Damit nichts stockt, zeichnet `src/core/warm.js` vor dem Start alles einmal hinter der Ladetafel, auch was noch unsichtbar ist: Zeichnet eine Grafikkarte ein Material zum ersten Mal, hält sie dafür an (auf einem Mac mit M1 bis zu 0,25 Sekunden). Danach misst `pace.settle`, welche Auflösung passt. Darum gilt für neue Bausteine: Was erst im Spiel erscheint, schon beim Aufbau unsichtbar in die Szene legen (`visible = false`), nicht erst bei Bedarf Materialien anlegen, und Lampen nie ein- oder ausblenden, sondern ihre Stärke ändern. Spiegelungen melden sich mit `reflecting(mesh, draw)` aus `src/world/mirror.js` an, sie entstehen vor dem eigentlichen Bild.

## Kamera

In Match und Minispiel steht die Kamera fest (`src/tennis/camera.js`): ganzer Platz im Bild, keine Bewegung. Ein Ort kann mit `camera: { pitch, top }` den Winkel ändern, er gilt für Match und Minispiel. Liegt das Spielfeld eines Minispiels flach am Boden, hebt `createIncline` aus `src/assets/incline.js` es hinten an, damit man es aus dieser Kamera sieht (Beispiel: `memory.js`). Statt des Netzes gibt es auch ein Metallgitter (`createGridNet` in `src/world/court.js`).

## Maße

Meter. Netz bei z = 0, Spieler bei positivem z, Boden des Platzes bei y = 0.

### Wenn es stockt

`src/core/stalls.js` führt beim Spielen Buch über Aussetzer: wie lange das Bild stand, ob davor eine Taste gedrückt wurde und wie viel davon das Spiel selbst gerechnet hat. Der Text steht im Pausenmenü und klein auf der Karte. Braucht das Spiel fast nichts davon, bremst der Browser oder die App, in der es läuft.
