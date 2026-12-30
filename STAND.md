# Stand: Kraftspiel (Ordner Fitness-App)

## Stand (30.12.2026)
Pakete 1 bis 8 sind fertig. Neu in 8: Training beenden und verwerfen, Nachfrage bei vergessenem Training, Seite „Ordnen“ zum Verschieben und Löschen mit „Rückgängig“. Online stehen nur Paket 2 und der Gerätetest, der Rest ist lokal committet.

Gerätetest (Halt 2) am Samsung bestanden. Pakete 4 bis 8 sind nur in Edge am Laptop geprüft, offen am Handy: Tippen bei offener Tastatur.

## Nächster Schritt
Der Nutzer wollte nach Paket 8 aufhören, nicht von selbst weiterbauen. Danach: Paket 9, Pausenuhr, Entwurf in `../Fitness-App-Vorarbeit/23`. Anschluss: `beiHaken` und `beiHakenZurueck` in `js/ansichten/training.js`. Wird ein Satz gelöscht, soll auch seine Pause stoppen.

Der Reiter „Verlauf“ zeigt bis Paket 10 nur die Zahl der Trainings. Entwürfe: Paket 10 in `24`, Paket 11 siehe `ZUSAMMENFASSUNG.md`. Nächster Halt nach Paket 12.

## Feste Regeln
Stehen in `CLAUDE.md` und im Plan. Selbst gefüllte Lücken:
- „W“ steht für Aufwärmsatz
- Der Vorschlag „Satz darüber“ gilt nur bei gleicher Satzart
- Wird ein Feld im abgehakten Satz geleert und gleich neu gefüllt, kommt der Haken zurück
- Eine halbe Sekunde nach einem Haken zählt kein zweiter, gerechnet ab dem Ende der Arbeit
- Ton schon beim Trainingsstart vorbereiten
- Lange Zahlen wie 102,25 werden kleiner, die Zeile bleibt gleich hoch
- Beim Beenden sind eingetippte Sätze zum Mitzählen vorgewählt
- „Fortsetzen“ wird nicht gespeichert, nach einem Neustart fragt die App wieder
- Speichern, Verwerfen und Starten zählen in der ersten halben Sekunde nicht (Doppeltipp)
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
Siehe `CLAUDE.md`. Ablauf in zwei Hälften gleichzeitig: `TEIL=training` und `TEIL=geruest`. Speicher in Edge: `../Heller/node/node.exe test/speicher.mjs`

## Braucht andere
Niemand.
