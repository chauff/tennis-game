# Tennis-Rundreise

**Eine Tennisreise durch Europa, direkt im Browser.** 17 besondere Orte statt Stadien: Du spielst auf einem See in Schottland, auf den Dächern von Paris und in einer Stadt auf dem Meeresgrund.

![Ein Ballwechsel über den Dächern von Paris](screenshots/titel.jpg)

- **17 Orte**, jeder mit eigenem Platz, eigenem Wetter, eigenem Klang und eigenem Ballgefühl
- **17 Minispiele**, vom Dosenwerfen bis zur Burgenschlacht
- **Zwei Runden** an den ersten 16 Orten, danach das Finale in Baiae
- **Am Computer und auf dem Handy** spielbar
- **Alles aus Code:** Landschaft, Wetter, Musik und Geräusche entstehen beim Start im Browser

## Losspielen

```bash
git clone https://github.com/chauff/tennis-game.git
cd tennis-game
npm start
```

Dann [localhost:8080](http://localhost:8080) öffnen. Dafür braucht es nur [Node.js](https://nodejs.org). Wer lieber eine einzige Datei zum Doppelklicken will, baut sie mit `npm install` und `npm run build`. Mehr dazu steht unter [Installation](dev/installation.md).

## Steuerung

| Taste | Was sie tut |
|---|---|
| Pfeiltasten | Laufen, und nach dem Schlagen zielen |
| Leertaste oder A | Schlag |
| S | Lob |
| D | Stoppball |
| F | Slice |
| Esc oder P | Pause |

Auf dem Handy läuft und zielt der linke Daumen, der rechte schlägt.

- **Du läufst selbst.** Die Figur bewegt sich nie von allein zum Ball.
- **Du zielst selbst.** Je länger du nach dem Schlagen eine Richtung hältst, desto weiter außen landet der Ball. Zu lange heißt Aus.
- **Das Timing zählt.** Zu früh oder zu spät geht der Ball ins Netz.

## Spielstärke

Auf der Karte wählst du vor dem Start zwischen **Leicht**, **Mittel** und **Schwer**. Leicht behält das bisherige Matchtempo. Auf Mittel erreichst du mit einem kurzen Ball seltener einen direkten Punkt, weil dein Gegenüber schneller reagiert und läuft. Auf Schwer musst du außerdem mit schärferen Winkeln und Tempowechseln rechnen.

Die Spielstärke gilt auch für die Minispiele. In Edinburgh wandert die Scheibe schneller, in Rom bleibt weniger Zeit zum Ausweichen. Bei Aufgaben gegen die Uhr darf ein rechtzeitig geschlagener Ball noch landen. Bestzeiten werden pro Runde und Spielstärke getrennt gespeichert. Bisherige Bestzeiten zählen für Leicht. Was du freigespielt hast, bleibt beim Wechsel der Stufe offen.

## Die Rundreise

[Alle 17 Plätze im Bildvergleich ansehen](dev/platzvergleich.md)

![Die Karte ist ein Wandbild in einem Innenhof](screenshots/karte.jpg)

An jedem Ort wartet erst ein Match, dann ein Minispiel. Wer beides schafft, reist weiter. Sind alle Orte besucht, beginnt die zweite Runde mit anderem Wetter und neuem Leben rund um den Platz. Ganz am Ende öffnet sich Baiae auf dem Meeresgrund.

<table>
<tr>
<td width="33%" valign="top"><img src="screenshots/loch-ness.jpg" alt="Loch Ness: Ein schwimmender Ponton auf dem See. Bälle im Aus landen im Wasser."><br><b>Loch Ness</b>, Schottland<br>Ein schwimmender Ponton auf dem See. Bälle im Aus landen im Wasser.<br><i>Minispiel: Blechdosen</i></td>
<td width="33%" valign="top"><img src="screenshots/edinburgh.jpg" alt="Edinburgh: Mitten auf der Victoria Street, zwischen bunten Läden und Leuten mit Einkaufstüten."><br><b>Edinburgh</b>, Schottland<br>Mitten auf der Victoria Street, zwischen bunten Läden und Leuten mit Einkaufstüten.<br><i>Minispiel: Volltreffer</i></td>
<td width="33%" valign="top"><img src="screenshots/lappland.jpg" alt="Lappland: Lila Eis unter Nordlichtern, hinter dem Platz fressen Rentiere ihr Heu."><br><b>Lappland</b>, Finnland<br>Lila Eis unter Nordlichtern, hinter dem Platz fressen Rentiere ihr Heu.<br><i>Minispiel: Schneemann</i></td>
</tr>
<tr>
<td width="33%" valign="top"><img src="screenshots/saimaa.jpg" alt="Saimaa-See: Mittsommer auf einem alten Tanzboden, die Kapelle spielt Tango."><br><b>Saimaa-See</b>, Finnland<br>Mittsommer auf einem alten Tanzboden, die Kapelle spielt Tango.<br><i>Minispiel: Mölkky</i></td>
<td width="33%" valign="top"><img src="screenshots/skagen.jpg" alt="Skagen: Ein Feld im Sand, wo Nordsee und Ostsee zusammentreffen. Der Ball springt träge."><br><b>Skagen</b>, Dänemark<br>Ein Feld im Sand, wo Nordsee und Ostsee zusammentreffen. Der Ball springt träge.<br><i>Minispiel: Memory</i></td>
<td width="33%" valign="top"><img src="screenshots/gardasee.jpg" alt="Gardasee: Der Sandplatz einer Villa am Wasser. Der Ober bringt Getränke."><br><b>Gardasee</b>, Italien<br>Der Sandplatz einer Villa am Wasser. Der Ober bringt Getränke.<br><i>Minispiel: Multiball</i></td>
</tr>
<tr>
<td width="33%" valign="top"><img src="screenshots/rom.jpg" alt="Rom: Eine Terrasse vor dem Kolosseum in der tiefen Abendsonne."><br><b>Rom</b>, Italien<br>Eine Terrasse vor dem Kolosseum in der tiefen Abendsonne.<br><i>Minispiel: Der Boden ist Lava</i></td>
<td width="33%" valign="top"><img src="screenshots/athen.jpg" alt="Athen: Die Bühne eines Konzertsaals, auf der klassische Musik gespielt wird."><br><b>Athen</b>, Griechenland<br>Die Bühne eines Konzertsaals, auf der klassische Musik gespielt wird.<br><i>Minispiel: Burgenschlacht</i></td>
<td width="33%" valign="top"><img src="screenshots/meteora.jpg" alt="Meteora: Ein Platz an vier Heißluftballons, hoch über den Klosterfelsen."><br><b>Meteora</b>, Griechenland<br>Ein Platz an vier Heißluftballons, hoch über den Klosterfelsen.<br><i>Minispiel: Ballast abwerfen</i></td>
</tr>
<tr>
<td width="33%" valign="top"><img src="screenshots/orient-express.jpg" alt="Orient-Express: Ein offener Salonwagen, der durch die herbstlichen Karpaten fährt."><br><b>Orient-Express</b>, Rumänien<br>Ein offener Salonwagen, der durch die herbstlichen Karpaten fährt.<br><i>Minispiel: Champagner!</i></td>
<td width="33%" valign="top"><img src="screenshots/verzascatal.jpg" alt="Verzascatal: Eine Felsplatte im klaren Fluss, darüber ein blauer Mond."><br><b>Verzascatal</b>, Schweiz<br>Eine Felsplatte im klaren Fluss, darüber ein blauer Mond.<br><i>Minispiel: Gegen den Wind</i></td>
<td width="33%" valign="top"><img src="screenshots/hochkoenig.jpg" alt="Hochkönig: Ein freigeschaufelter Rasenplatz auf der verschneiten Alm."><br><b>Hochkönig</b>, Österreich<br>Ein freigeschaufelter Rasenplatz auf der verschneiten Alm.<br><i>Minispiel: Zugeschneit</i></td>
</tr>
<tr>
<td width="33%" valign="top"><img src="screenshots/heidelberg.jpg" alt="Heidelberg: Die Alte Brücke, mit einem Metallgitter statt eines Netzes."><br><b>Heidelberg</b>, Deutschland<br>Die Alte Brücke, mit einem Metallgitter statt eines Netzes.<br><i>Minispiel: Nebelspiel</i></td>
<td width="33%" valign="top"><img src="screenshots/hamburg.jpg" alt="Hamburg: Der Innenhof des Rathauses im Regen, alle tragen Regensachen."><br><b>Hamburg</b>, Deutschland<br>Der Innenhof des Rathauses im Regen, alle tragen Regensachen.<br><i>Minispiel: Korbjagd</i></td>
<td width="33%" valign="top"><img src="screenshots/paris.jpg" alt="Paris: Eine Dachterrasse mit Blick auf den Eiffelturm, dazu Aprilwetter."><br><b>Paris</b>, Frankreich<br>Eine Dachterrasse mit Blick auf den Eiffelturm, dazu Aprilwetter.<br><i>Minispiel: Malen nach Bällen</i></td>
</tr>
<tr>
<td width="33%" valign="top"><img src="screenshots/sevilla.jpg" alt="Sevilla: Ein Platz aus Glas über dem Kanal der Plaza de España."><br><b>Sevilla</b>, Spanien<br>Ein Platz aus Glas über dem Kanal der Plaza de España.<br><i>Minispiel: Farbfelder</i></td>
<td width="33%" valign="top"><img src="screenshots/baiae.jpg" alt="Baiae: Das Finale: Tennis in einer versunkenen römischen Stadt."><br><b>Baiae</b>, Italien<br>Das Finale: Tennis in einer versunkenen römischen Stadt.<br><i>Minispiel: Perlenfang</i></td>
</tr>
</table>

## Minispiele

In den Minispielen sind die Spielsachen gemalt wie die Karte, alles andere bleibt echt.

<table>
<tr>
<td width="50%"><img src="screenshots/minispiel-dosen.jpg" alt="Blechdosen am Loch Ness"><br><b>Blechdosen</b>, Loch Ness</td>
<td width="50%"><img src="screenshots/minispiel-moelkky.jpg" alt="Mölkky am Saimaa-See"><br><b>Mölkky</b>, Saimaa-See</td>
</tr>
<tr>
<td width="50%"><img src="screenshots/minispiel-multiball.jpg" alt="Multiball am Gardasee"><br><b>Multiball</b>, Gardasee</td>
<td width="50%"><img src="screenshots/minispiel-farbfelder.jpg" alt="Farbfelder in Sevilla"><br><b>Farbfelder</b>, Sevilla</td>
</tr>
</table>

## Runde zwei

<table>
<tr>
<td width="50%"><img src="screenshots/runde2-loch-ness.jpg" alt="Loch Ness bei Nacht"><br><b>Loch Ness</b>, stürmische Nacht</td>
<td width="50%"><img src="screenshots/runde2-saimaa.jpg" alt="Saimaa-See im Herbst"><br><b>Saimaa-See</b>, goldener Herbstmorgen</td>
</tr>
<tr>
<td width="50%"><img src="screenshots/runde2-rom.jpg" alt="Rom bei Nacht"><br><b>Rom</b>, Nacht nach dem Regen</td>
<td width="50%"><img src="screenshots/runde2-paris.jpg" alt="Paris im Schnee"><br><b>Paris</b>, Schneetreiben zur blauen Stunde</td>
</tr>
</table>

## Mitbauen

Die Technik dahinter ist Three.js mit einfachen JavaScript-Modulen. Was fällt und kippt, rechnet die Physik-Engine Rapier. Alles zum Entwickeln steht im Ordner [`dev`](dev/README.md):

- [Installation und Befehle](dev/installation.md)
- [Aufbau des Spiels](dev/aufbau.md)
- [Einen neuen Ort bauen](dev/neuer-ort.md)
- [Ein neues Minispiel bauen](dev/minispiele.md)
- [Bausteine zum Wiederverwenden](dev/bausteine.md)

## Fremde Teile

Three.js (MIT), Rapier (Apache-2.0), Spielerkörper aus MakeHuman (CC0) sowie die Schriften Knewave und Barlow Semi Condensed. Die Lizenzen liegen in `vendor/` und `src/assets/human/`.
