# Bausteine: `src/assets/`

Alles, was an mehreren Orten vorkommen kann, liegt hier einmal und wird nur eingebunden, nie kopiert.

| Datei | Inhalt | Benutzen |
|---|---|---|
| `street/puddles.js`, `droplets.js` | Pfützen auf dem Platz, in denen der Ball kaum springt, mit Regenringen und Spritzern; mit `drying` füllen sie sich im Schauer und trocknen wieder | `scene.js` in Edinburgh und Paris |
| `birdfeeder.js` | Futterhaus, an das ab und zu Singvögel aus `songbird.js` (`blaumeise`, `rotkehlchen`, `gimpel`) zum Picken kommen | Zeile in `life`: `at`, `trees`, `every`, `kinds` |
| `sky/` | Ballonflotte mit Brennern, Sandsäcke zum Abwerfen, gemalte Flamme | `balloon-fleet` als Zeile in `life`, Säcke im Minispiel `sandsaecke.js` |
| `../world/rolling.js`, `../world/ridges.js` | Landschaft, die an einem fahrenden Platz vorbeizieht: `createRolling(shared, { length, speed, curve })` liefert `land` und `train` als `shared` für die Materialien, dazu `at(z)` und `turn`; Bergketten am Horizont | in `scene.js` (Beispiel: Orient-Express) |
| `railway/` | Dampflok, Schlafwagen, offener Salonwagen, Dampf, Gleise, Telegrafenmasten, Tunnel, Schafherde, gemalte Champagnertürme; Gegenzug `passing-train` als Zeile in `life` | in `scene.js`, bauen in einen `Batch` |
| `carpathia/village.js` | Bauernhäuser, Heuschober, Zäune, Holzkirche und Burg | in `scene.js`, bauen in einen `Batch` |
| `lakeland/` | Finnischer See: Tanzboden mit Platz (`dance-floor.js`), Hütten mit Rauch und Steg (`cottage.js`), Tanzpaare mit Kapelle (`dance.js`), Mittsommerfeuer (`pyre.js`), Mölkky-Hölzer (`moelkky.js`) | `dance`, `pyre` als Zeile in `life`, der Rest im Ort |
| `rooftops/` | Über den Dächern von Paris: Häuser und Dächermeer in drei Feinheiten (`houses.js`), Eiffelturm mit Goldlicht und Funkeln (`eiffel.js`), Dachterrasse, Geländer, Sacré-Cœur und goldene Kuppel (`terrace.js`), Malen nach Feldern (`painting.js`), `painter` als Zeile in `life`; Treppenhaus (`stairhead.js`), Bäcker, Spaziergängerin mit Hund und Pfeifenraucher (`regulars.js`: `baker`, `dog-walker`, `pipe-smoker`), im Winter `mulled-wine` mit einem Tablett voll Glühwein |
| `laundry.js` | Wäscheleinen, die mit den Böen flattern | `laundry` als Zeile in `life` |
| `bells.js` | Kirchenglocken, die ab und zu läuten, die Glocke im Turm schwingt mit | Zeile in `life`, der Ort liefert `bell` |
| `snowman-builders.js` | Zwei Kinder rollen Schneekugeln und bauen Stück für Stück einen Schneemann | Zeile in `life`: `at` |
| `winter/groomer.js` | Pistenraupe mit laufenden Ketten, Schild, Fräse und Rundumleuchte, die ihre Runde fährt und zu hören ist | Zeile in `life`, der Ort liefert `piste` als Kurve |
| `flight-path.js` | gemalte Punktlinie, die eine Wurfbahn vorhersagt | in Minispielen |
| `trees/`, `../world/forest.js` | Bäume, die im Code wachsen: `species.js` beschreibt die Arten (Form, Laub, Rinde), `grow.js` baut sie, `bake.js` macht Fernbilder daraus; `createForest` setzt sie | in `scene.js`: Liste aus `{ kind, x, y, z, h }` |
| `../core/erode.js`, `../world/massif.js` | Gebirge, das Regen im Rechner ausgewaschen hat, mit Dunst nach hinten | in `scene.js` |
| `../world/cliff.js` | Senkrechte Felswand mit Bänken, Rissen und Simsen; `ledges(n)` nennt Plätze für Büsche | in `scene.js` (Beispiel: Gardasee) |
| `interiors.js` | 32 Innenräume mit Rückwand und Vordergrund in einer gemeinsamen Textur. Lichtwechsel und Bewegungen richten sich nach der Spielzeit. | `roomBox` für rechteckige Fenster oder `roomPane` für Bögen, dazu `roomMaterial(shared, style, night, share)`. `night` ist nachts 1, tagsüber 0. `share` gibt das Grundlicht vor, ohne Angabe wählt es jede Scheibe selbst. Die Kennung bleibt auch im fahrenden Zug gleich. |
| `street/facade.js`, `street/vitrines.js` | Hausfassaden (`casement`, `flue`, `gables`, `balconies`) und acht Auslagen passend zu den Ladenschildern in Edinburgh | in `scene.js` |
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
| `interiors.js` | 32 Innenräume mit Rückwand und Vordergrund in einer gemeinsamen Textur. Lichtwechsel und Bewegungen richten sich nach der Spielzeit. | `roomBox` für rechteckige Fenster oder `roomPane` für Bögen, dazu `roomMaterial(shared, style, night, share)`. `night` ist nachts 1, tagsüber 0. `share` gibt das Grundlicht vor, ohne Angabe wählt es jede Scheibe selbst. Die Kennung bleibt auch im fahrenden Zug gleich. |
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
