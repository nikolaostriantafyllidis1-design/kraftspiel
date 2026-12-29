# Stand: Fitness-App

## Stand (29.12.2026)
Paket 1 ist gebaut und wartet auf das Urteil. Drei Muster in `muster/`, Übersicht `muster/index.html`, laufen auch per Doppelklick ohne Server:
- A Fahrplan: hell, alle Übungen als Liste, aktueller Satz groß und gelb
- B Ein Satz: dunkel, nur ein Satz, plus und minus, Hintergrund sinkt mit der Pause (Empfehlung von Claude)
- C Tastenfeld: grau, Sätze als Kacheln, eigene Zahlentasten

Geprüft in Edge bei 320, 375, 390 und 430 px. Nicht geprüft: echte Handytastatur, Ton, Bedienung mit dem Daumen.

## Nächster Schritt
Halt 1: Antwort auf drei Fragen abwarten.
1. Richtung A, B oder C
2. Name: Wuchte, Stemmbuch, Hantelbuch, Nochmal, Eisenheft oder ein eigener
3. Regel 5 ändern? Vorschlag: Weicht das Gewicht heute im Satz darüber vom letzten Mal ab, schlägt der nächste Satz das heutige Gewicht vor

Danach Urteil eintragen, bei Ja zuerst den Plan ändern, `muster/` entfernen, Paket 2 beginnen.

## Feste Regeln
Stehen in `CLAUDE.md` und im Plan. Selbst gefüllte Lücken:
- „W“ steht für Aufwärmsatz
- Der Vorschlag „Satz darüber“ gilt nur bei gleicher Satzart
- Wird ein Feld im abgehakten Satz geleert und gleich neu gefüllt, kommt der Haken zurück
- Eine halbe Sekunde nach einem Haken zählt kein zweiter, gerechnet ab dem Ende der Arbeit
- Den Ton schon beim Trainingsstart vorbereiten, beim ersten Haken kostet das bis zu 200 ms
- Lange Zahlen wie 102,25 werden kleiner, die Zeile bleibt gleich hoch

## Urteile
Noch keine.

## Verworfen
Noch nichts.

## Befehle
Siehe `CLAUDE.md`. Python-Server verträgt keine sieben Browser gleichzeitig, für parallele Prüfungen Dateien direkt laden.

## Braucht andere
- Nutzer: Richtung, Name, Regel 5. Vor Paket 3: iPhone oder Android, GitHub-Konto
