# Stand: Kraftspiel (Ordner Fitness-App)

## Stand (30.12.2026)
Pakete 1 bis 7 sind fertig. Neu in 7: Training starten, Übungen hinzufügen, Sätze eintragen und abhaken, letztes Mal, Aufwärmsatz, „Ohne Zusatzgewicht“. Online stehen nur Paket 2 und der Gerätetest, der Rest ist lokal committet.

Gerätetest (Halt 2) am Samsung bestanden, alle neun Punkte. Pakete 4 bis 7 sind nur in Edge am Laptop geprüft, offen am Handy: Tippen bei offener Tastatur.

## Nächster Schritt
Paket 8: Training beenden, Entwurf in `../Fitness-App-Vorarbeit/22`. Vorher nicht hochladen, ein Training lässt sich noch nicht beenden. Danach das neue Beenden mit `training.lade()`, `uebungen.lade()` und `meldung.auffrischen()` verbinden.

Nächster Halt nach Paket 12. Entscheidungen stehen im Plan. Entwürfe: Paket 8 bis 10 in `22` bis `24`, Paket 11 siehe `ZUSAMMENFASSUNG.md`. Anschluss für die Pausenuhr: `beiHaken` und `beiHakenZurueck` in `js/ansichten/training.js`.

## Feste Regeln
Stehen in `CLAUDE.md` und im Plan. Selbst gefüllte Lücken:
- „W“ steht für Aufwärmsatz
- „+ Satz“ ergänzt einen Satz, stand nicht im Plan
- Der Vorschlag „Satz darüber“ gilt nur bei gleicher Satzart
- Wird ein Feld im abgehakten Satz geleert und gleich neu gefüllt, kommt der Haken zurück
- Eine halbe Sekunde nach einem Haken zählt kein zweiter, gerechnet ab dem Ende der Arbeit
- Den Ton schon beim Trainingsstart vorbereiten, beim ersten Haken kostet das bis zu 200 ms
- Lange Zahlen wie 102,25 werden kleiner, die Zeile bleibt gleich hoch
- Keine `id` ins Manifest, sie zeigte sonst auf die ganze Adresse

## Fehler aus Muster B, die nicht in die App dürfen
Vermieden und geprüft: stiller Aufwärmsatz durch Doppeltipp, Rechnen mit ungültiger Eingabe. Am Handy zu prüfen: Haken-Taste bei offener Tastatur.

Das Muster liegt in Git: `git show c641599:muster/b-ein-satz.html`

## Für später
- Neue Datenbankfassung: Regeln stehen über `UMWANDLUNGEN` in `js/speicher.js`
- Test „Laufendes Training aus Fassung 1“ ist eingefroren, nie anpassen

## Urteile
- 29.12.2026: Richtung B „Ein Satz“
- 29.12.2026: Regel 5 in der Fassung „Gleich“
- 29.12.2026: Name „Kraftspiel“
- 29.12.2026: Bei GitHub Pages bleiben, auch mit dem Benutzernamen in der Adresse. Für Suchmaschinen gesperrt, gedacht nur für Leute mit der Adresse
- 30.12.2026: Alle 18 Empfehlungen übernommen

## Verworfen
- Richtung A „Fahrplan“ und C „Tastenfeld“

## Befehle
Siehe `CLAUDE.md`. Speicher in Edge: `../Heller/node/node.exe test/speicher.mjs`

## Braucht andere
Niemand.
