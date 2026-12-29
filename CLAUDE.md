# Fitness-App

Offline-Web-App zum Mitschreiben von Krafttraining. Ohne Konto, ohne Server, ohne Framework, ohne Build.

## Zuerst lesen
1. `STAND.md` in diesem Ordner: Stand und nächster Schritt
2. `../../../Projekte/Fitness-App/Umsetzungsplan Fitness-App.md`: verbindlich für Technik, Daten, Regeln, Pakete, Tests
3. `../../../Projekte/Fitness-App/Prompt Fitness-App.md`: Arbeitsweise, die drei Halte, typische Fehler

## Befehle (in diesem Ordner)
- Server: `python -m http.server 8775 --bind 127.0.0.1` (im Hintergrund starten, am Ende beenden)
- Regeln: `../Heller/node/node.exe --test "test/*.test.mjs"`
- Ablauf: `../Heller/node/node.exe test/ablauf.mjs`
- Nach jeder Änderung an App-Dateien, vor den Tests: `../Heller/node/node.exe werkzeug/fassung.mjs`
- Nur nach Änderung am Symbol: `../Heller/node/node.exe werkzeug/symbole.mjs`

## Grenzen
- Nur in diesem Ordner ändern. Die Nachbarordner gehören zu anderen Projekten und werden nur gelesen.
- Dieses Verzeichnis wird öffentlich: kein echter Name, keine E-Mail, keine Trainingsdaten, nur relative Pfade.
- Git nur mit Name „Fitness-App“ und `fitness-app@localhost`. Vor jedem Commit mit `git rev-parse --show-toplevel` prüfen.
- Hochladen und Veröffentlichen nur, wenn der Nutzer es in diesem Moment ausdrücklich sagt.
- Nichts installieren ohne Rückfrage. Keine Unteragenten. Keine fremden Skripte oder Schriften von außen laden.
- Halt nach Paket 1, 3 und 12: Zug beenden und auf Antwort warten.
- Den Plan erst nach Zustimmung ändern, dann zuerst den Plan und danach den Code.
- Nichts aus Hevy übernehmen, weder Name, Texte, Bilder, Übungslisten noch das Aussehen.
- Tests nie ändern, nur damit sie bestehen. Bilder und Hilfsdateien gehören in einen temporären Ordner.

## Code
- Deutsche Namen. `js/rechnen.js` kennt weder Bildschirm noch Datenbank, nur `js/speicher.js` spricht mit der Datenbank.
- Mit dem Nutzer Deutsch schreiben, einfach und ohne Fachwörter.
