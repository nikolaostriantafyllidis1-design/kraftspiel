# Stand: Kraftspiel (Ordner Fitness-App)

## Stand (30.12.2026)
Pakete 1 bis 11 und 13 sind fertig. **Online sind erst 1 bis 8.** 9 (Pausenuhr), 10 (Verlauf), 11 (Sicherung) und 13 (Übungsseite, Liste nach Muskeln) liegen nur lokal in Git, Hochladen nur auf Ansage („Noch nicht“, 30.12.2026).

Gerätetest (Halt 2) am Samsung bestanden. Alles ab Paket 4 ist nur in Edge am Laptop geprüft. Am Handy offen: Tippen bei offener Tastatur, Ton und Vibration der Pause, Bildschirm bleibt an, Teilen-Menü der Sicherung.

## Nächster Schritt
Dem Nutzer die neue Übungsseite zeigen, dann Paket 14 (Workouts), 15 (Fortschritt), 16 (Fotos der Bewegung, erst drei als Probe). Aufbau im Plan, Abschnitt 9. Paket 12 (einmal echt trainieren) bleibt offen.

## Feste Regeln
Stehen in `CLAUDE.md` und im Plan. Selbst gefüllte Lücken:
- „W“ steht für Aufwärmsatz
- Der Vorschlag „Satz darüber“ gilt nur bei gleicher Satzart
- Eine halbe Sekunde nach einem Haken zählt kein zweiter, gerechnet ab dem Ende der Arbeit
- Lange Zahlen wie 102,25 werden kleiner, die Zeile bleibt gleich hoch
- Beim Beenden sind eingetippte Sätze zum Mitzählen vorgewählt
- „Fortsetzen“ wird nicht gespeichert, nach einem Neustart fragt die App wieder
- Speichern, Verwerfen und Starten zählen in der ersten halben Sekunde nicht (Doppeltipp)
- Texte in `js/anleitungen.js` und Figur in `koerper.js` sind selbst gemacht, nichts übernehmen
- Verlauf speichert beim Tippen. Der letzte Satz lässt sich nicht löschen, nur das ganze Training
- Einspielen: Steht ein Training auf dem Handy anders als in der Datei, gilt das Handy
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
Siehe `CLAUDE.md`. Ablauf in zwei Hälften gleichzeitig: `TEIL=training` und `TEIL=geruest`, einzelne Schritte mit `NUR="Verlauf|Sicherung"`. Speicher in Edge: `../Heller/node/node.exe test/speicher.mjs`

## Braucht andere
Niemand.
