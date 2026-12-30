# Stand: Kraftspiel (Ordner Fitness-App)

## Stand (30.12.2026)
Pakete 1, 2, 4, 5 und 6 sind fertig: Rechenregeln (4), Speicher mit einem laufenden Training und einem schreibenden Fenster (5), 84 Übungen mit Suche und eigenen Übungen unter „Mehr“ (6). Online steht nur Paket 2, der Rest ist lokal committet. Sätze eintragen kann man noch nicht.

Geprüft nur in Edge am Laptop. Nicht geprüft: echtes Handy, Installation, Ton, Bildschirm an.

## Nächster Schritt
Halt 2: Gerätetest durch den Nutzer am Handy, Anleitung in `../Fitness-App-Vorarbeit/27/geraetetest.md`. Die Adresse steht im Git-Remote und nicht in Dateien, weil sie seinen Namen enthält. Paket 7 wartet laut Plan auf das Ergebnis.

Alle 18 Entscheidungen aus `../Fitness-App-Vorarbeit/26/entscheidungen.md` sind gefallen (Empfehlungen übernommen) und stehen im Plan. Was davon die Pakete 4 bis 6 betrifft (5A, 14A, 15A, 16A), ist seit 30.12. gebaut, dazu das Ausblenden eigener Übungen. Der Rest kommt mit den Paketen 7 bis 11.

Entwürfe: Paket 7 bis 10 in `21` bis `24`, Paket 11 siehe `ZUSAMMENFASSUNG.md`.

## Feste Regeln
Stehen in `CLAUDE.md` und im Plan. Selbst gefüllte Lücken:
- „W“ steht für Aufwärmsatz
- Der Vorschlag „Satz darüber“ gilt nur bei gleicher Satzart
- Wird ein Feld im abgehakten Satz geleert und gleich neu gefüllt, kommt der Haken zurück
- Eine halbe Sekunde nach einem Haken zählt kein zweiter, gerechnet ab dem Ende der Arbeit
- Den Ton schon beim Trainingsstart vorbereiten, beim ersten Haken kostet das bis zu 200 ms
- Lange Zahlen wie 102,25 werden kleiner, die Zeile bleibt gleich hoch
- Keine `id` ins Manifest, sie zeigte sonst auf die ganze Adresse

## Fehler aus Muster B, die nicht in die App dürfen
- Doppeltipp auf eine Satz-Kachel macht den Satz still zum Aufwärmsatz
- Plus und Minus rechnen mit ungültiger Eingabe weiter
- Haken-Taste liegt bei offener Tastatur außerhalb

Das Muster liegt in Git: `git show c641599:muster/b-ein-satz.html`

## Für später
- Neue Datenbankfassung: Schritte mit Anfragen in `js/speicher.js` müssen ein Versprechen zurückgeben, sonst läuft der nächste zu früh
- Der Test „Laufendes Training aus Fassung 1“ in `test/speicher.html` ist eingefroren und wird nie angepasst

## Urteile
- 29.12.2026: Richtung B „Ein Satz“
- 29.12.2026: Regel 5 in der Fassung „Gleich“
- 29.12.2026: Name „Kraftspiel“
- 29.12.2026: Bei GitHub Pages bleiben, auch mit dem Benutzernamen in der Adresse. Für Suchmaschinen gesperrt, gedacht nur für Leute mit der Adresse
- 30.12.2026: Alle 18 Empfehlungen übernommen: 1A 2A 3A 4A 5A 6A 7A 8A 9B 10A 11A 12A 13A 14A 15A 16A 17A 18B

## Verworfen
- Richtung A „Fahrplan“ und C „Tastenfeld“

## Befehle
Siehe `CLAUDE.md`. Speicher in Edge: `../Heller/node/node.exe test/speicher.mjs`

## Braucht andere
- Nutzer: Gerätetest am Samsung-Handy
