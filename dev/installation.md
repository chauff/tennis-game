# Installation

Zum Entwickeln gibt es keinen Build-Schritt. Der Browser lädt die Module aus `src/` direkt, Three.js 0.180 und Rapier liegen fertig in `vendor/`.

## Einrichten und starten

Nötig ist [Node.js](https://nodejs.org) ab Version 20.

```bash
git clone https://github.com/chauff/tennis-game.git
cd tennis-game
npm start            # http://localhost:8080
```

Ein Doppelklick auf `index.html` zeigt die Starthilfe. Chrome und Firefox blockieren die Moduldateien beim Öffnen über `file://`. Über [localhost:8080](http://localhost:8080) spielst du die Version aus dem gerade ausgewählten Git-Branch. Nach einem Wechsel genügt es, die Seite neu zu laden.

Die per Doppelklick spielbare Datei `dist/Tennis-Rundreise.html` enthält den Stand vom letzten Build. Nach einem Update mit `git pull` erzeugst du sie mit `npm run build` neu.

## Befehle

| Befehl | Was er tut |
|---|---|
| `npm install` | Holt die Werkzeuge. Nötig für Tests, Build, Formatieren und das Karten-Werkzeug |
| `npm start` | Startet einen kleinen Server auf Port 8080 |
| `npm test` | Prüft Regeln, Rechnungen und die Angaben aller Orte |
| `npm run build` | Baut `dist/Tennis-Rundreise.html`: das ganze Spiel in einer Datei, läuft per Doppelklick |
| `npm run format` | Bricht den Code einheitlich um (Prettier) |
| `npm run new-place` | Legt einen neuen Ort an, siehe [Neuer Ort](neuer-ort.md) |
| `npm run map` | Rechnet die Landkarte aus den Rohdaten neu aus |
| `npm run rapier` | Packt die Physik-Engine neu nach `vendor/rapier` |

## Zum Ausprobieren

Der Haken „Zum Testen alles öffnen“ unter der Karte hebt alle Sperren auf und bleibt gespeichert. „Ort in Ruhe ansehen“ öffnet eine freie Kamera.

## Fremde Teile

Körper, Haare und Schnitte stammen aus MakeHuman (CC0, `src/assets/human/LICENSE.txt`), geholt als npm-Paket `ara3d-data` 1.4.0. `ARA3D=<assets-Ordner> python3 tools/mensch/bauen.py` packt daraus `src/assets/human/data.js`; dort stehen auch Muskeln, Gewicht und Gesichtsausdruck der beiden.

Rapier (`vendor/rapier`) steht unter Apache-2.0, Three.js unter MIT.
