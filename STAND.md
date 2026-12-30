# Stand: Kraftspiel (Ordner Fitness-App)

## Stand (30.12.2026)
Pakete 1 bis 11, 13, 14, 15 und 17 sind fertig. **Online sind erst 1 bis 8.** 9 (Pausenuhr), 10 (Verlauf), 11 (Sicherung), 13 (Übungsseite), 14 (Workouts), 15 (Fortschritt) und 17 (Im Studio: Übersicht, Tauschen, Notiz) liegen nur lokal in Git, Hochladen nur auf Ansage („Noch nicht“, 30.12.2026).

Gerätetest (Halt 2) am Samsung bestanden. Alles ab Paket 4 ist nur in Edge am Laptop geprüft. Am Handy offen: Tippen bei offener Tastatur, Ton und Vibration, Bildschirm bleibt an, Teilen-Menü der Sicherung.

## Nächster Schritt
Paket 12 (einmal echt trainieren, dafür erst hochladen, nur auf Ansage, danach Halt). Dann 18 (Ziel für den nächsten Satz), 16 (Fotos und Videos, erst drei als Probe). Einzelheiten im Plan, Abschnitt 9. Urteil zu Workouts, Paket 17 und Fortschritt steht aus.

## Feste Regeln
Stehen in `CLAUDE.md` und im Plan. Selbst gefüllte Lücken:
- „W“ steht für Aufwärmsatz
- Der Vorschlag „Satz darüber“ gilt nur bei gleicher Satzart
- Beim Beenden sind eingetippte Sätze zum Mitzählen vorgewählt
- „Fortsetzen“ wird nicht gespeichert, nach einem Neustart fragt die App wieder
- Speichern, Verwerfen und Starten zählen in der ersten halben Sekunde nicht (Doppeltipp)
- Workouts: Mitgelieferte stehen nur in `js/workouts.js`, geänderte und gelöschte in `plaene`. Satzzahl kommt vom letzten Mal, sonst drei. Sicherung ist Fassung 2, Fassung 1 bleibt einspielbar
- Notiz je Übung steht bei den Einstellungen (`jeUebung`), nicht im Training. Auf niedrigen Handys weicht „Danach“ der Notiz und beides einer Meldung
- Fortschritt: Regeln 19 bis 23 im Plan, gerechnet wird nur in `js/fortschritt.js`. Über 40 Punkte zeigt die Kurve je Monat den besten
- Texte in `js/anleitungen.js` und Figur in `koerper.js` sind selbst gemacht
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
- 29.12.2026: Bei GitHub Pages bleiben, auch mit dem Benutzernamen in der Adresse.
- 30.12.2026: Alle 18 Empfehlungen übernommen
- 30.12.2026: Reihenfolge nach der Kritik von Gemini und ChatGPT: 17, 15, 12, 18, 16
- 30.12.2026: Übungen auch mit Videos zeigen, nicht nur mit Fotos (Paket 16)

## Verworfen
- Richtung A „Fahrplan“ und C „Tastenfeld“

## Befehle
Siehe `CLAUDE.md`. Ablauf in Teilen gleichzeitig: `TEIL=training`, `workouts`, `geruest`, einzelne Schritte mit `NUR="Verlauf|Sicherung"`. Speicher in Edge: `../Heller/node/node.exe test/speicher.mjs`

## Braucht andere
Niemand.
