# Stand: Kraftspiel (Ordner Fitness-App)

## Stand (29.12.2026)
Paket 2 ist fertig: Gerüst mit den Reitern Training, Verlauf, Mehr im Aussehen von „Ein Satz“, Offline-Start, Meldung „Neue Fassung bereit“, Symbol, Gerätetest (`testseite.html`, erreichbar unter „Mehr“). Eintragen kann man noch nichts.

Geprüft in Edge am Laptop, in einem Unterordner: Start ohne Server nach Browser-Neustart, Wechsel der Fassung, 320 bis 430 px. Nicht geprüft: jedes echte Handy, Installation, Ton, Bildschirm an.

## Nächster Schritt
Paket 3 läuft: Die App ist auf GitHub Pages online, die Adresse steht im Git-Remote und nicht in Dateien, weil sie den Namen des Nutzers enthält. Es fehlt: am Handy installieren und Gerätetest durchgehen (Halt 2).

Entwürfe für Paket 4 bis 6 und 11: `../Fitness-App-Vorarbeit/ZUSAMMENFASSUNG.md`. Dort stehen auch offene Fragen zum Plan. Von den Rechenregeln nur die Variante „gleich“ übernehmen.

## Feste Regeln
Stehen in `CLAUDE.md` und im Plan. Selbst gefüllte Lücken:
- „W“ steht für Aufwärmsatz
- Der Vorschlag „Satz darüber“ gilt nur bei gleicher Satzart
- Wird ein Feld im abgehakten Satz geleert und gleich neu gefüllt, kommt der Haken zurück
- Eine halbe Sekunde nach einem Haken zählt kein zweiter, gerechnet ab dem Ende der Arbeit
- Den Ton schon beim Trainingsstart vorbereiten, beim ersten Haken kostet das bis zu 200 ms
- Lange Zahlen wie 102,25 werden kleiner, die Zeile bleibt gleich hoch
- `trainingLaeuft` in `js/app.js` liefert bis Paket 5 immer nein. Danach die Datenbank fragen, `auffrischen()` nach Beginn und Ende aufrufen und die Ersetzung in `test/ablauf.mjs` durch ein echtes Training ablösen
- Keine `id` ins Manifest, sie zeigte sonst auf die ganze Adresse

## Fehler aus Muster B, die nicht in die App dürfen
- Doppeltipp auf eine Satz-Kachel macht den Satz still zum Aufwärmsatz
- Plus und Minus rechnen mit ungültiger Eingabe weiter
- Haken-Taste liegt bei offener Tastatur außerhalb

Das Muster liegt in Git: `git show c641599:muster/b-ein-satz.html`

## Offen
Ganz geschlossen und neu geöffnet startet eine geladene neue Fassung ohne Tipp, auch im Training. Das widerspricht dem Plan, der Nutzer muss entscheiden.

## Urteile
- 29.12.2026: Richtung B „Ein Satz“
- 29.12.2026: Regel 5 in der Fassung „Gleich“
- 29.12.2026: Name „Kraftspiel“
- 29.12.2026: Bei GitHub Pages bleiben, auch mit dem Benutzernamen in der Adresse. Für Suchmaschinen gesperrt, gedacht nur für Leute mit der Adresse

## Verworfen
- Richtung A „Fahrplan“ und C „Tastenfeld“

## Befehle
Siehe `CLAUDE.md`.

## Braucht andere
- Nutzer: Gerätetest am Android-Handy (Samsung, in Chrome installieren)
