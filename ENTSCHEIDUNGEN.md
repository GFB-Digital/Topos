# ΤΟΠΟΣ – Entscheidungen und Überblick

Wird nicht automatisch geladen. Vor Änderungen an Lernlogik, Wiederholung, Import, Design oder Speed-Reader lesen. Neue Entscheidungen hier ergänzen. Den aktuellen Stand beschreibt [FORTSCHRITT.md](FORTSCHRITT.md), den Auftrag [PLAN.md](PLAN.md).

## Was die App heute kann (Kurzüberblick)
- **Karte:** 3D-Welt aus Sechseck-Säulen (SVG mit eigener Projektion, [WorldMap.tsx](src/components/map/WorldMap.tsx), [map3d.ts](src/lib/map3d.ts), [maplayout.ts](src/lib/maplayout.ts)). Jeder Kurs eine organisch gewachsene Gruppe (fester Startwert aus der Kurs-ID). Säulenhöhe = Beherrschung ([mastery.ts](src/lib/mastery.ts)), fällige Kacheln verblassen. Drehen, Zoomen, Nachgleiten, Tastatur, Suche.
- **Kurse:** Kurs → Kacheln (`intro`, `steps`, `recap`), Fragetypen Auswahl, Entweder-oder, Stimmt-das, Lückentext, Karteikarte (`recall`), Reihenfolge (`order`, auch als Pyramide), Zuordnen (`sort`). Jede Frage kann `variants` haben. Code im Text und als Block. Format und Prüfung in [importer.ts](src/lib/importer.ts), Vorlage für Claude in [claude-template.ts](src/content/claude-template.ts).
- **Lernen:** Sitzung in [SessionScreen.tsx](src/screens/SessionScreen.tsx) und [session.ts](src/lib/session.ts): falsche Antworten kommen wieder, Zurückblättern (Wischen/Pfeil, nur ansehen, nicht in Prüfungen), „Nachlesen“ nach dem Antworten. Speed-Reader in [orp.ts](src/lib/orp.ts) und [components/speed/](src/components/speed/).
- **Wiederholung:** [srs.ts](src/lib/srs.ts) (Vergessenskurve wie FSRS), „Wissen stärken“ und „Schlau lernen“ ([smart.ts](src/lib/smart.ts)), kursweise geordnet. Varianten reihum ([variants.ts](src/lib/variants.ts)), gefestigte Fragen ab und zu als Karteikarte. Prüfung mit Termin und Tagespensum.
- **Wissensbank und Lerntage:** [KnowledgeScreen.tsx](src/screens/KnowledgeScreen.tsx), [streak.ts](src/lib/streak.ts), schwierige Fragen, Fälligkeits-Vorschau.
- **Inhalte:** JSON-Import, Studienkurse freischalten, Sicherung als Datei ([backup.ts](src/lib/backup.ts), [files.ts](src/lib/files.ts)). **Einstellungen:** Lesemodus, Tempo, Schriftgröße, Darstellung.

## Entscheidungen und Abweichungen vom Plan
- **Säulenhöhe:** zeigt, wie fest das Wissen sitzt, sinkt nur nach Fehlern. Ohne Lernstand ist die Welt flach. Höhe `12 + 108 × m^0,7`.
- **Schwierigkeit wächst mit dem Können** (Wunsch des Nutzers, 25.12.2026, ersetzt die Leiste „Grundlagen | Anwenden | Experte“, die erst nach dem ganzen Kurs kam): je Kachel nach ihrer Beherrschung ( in mastery.ts). Anwenden ab „Gefestigt“ (0,3), Experte ab 0,5 (). 0,7 („Sitzt langfristig“) wäre für Experte zu spät, das erreicht man erst nach Monaten. „Wissen stärken“ mischt neue freigeschaltete Fragen ein (etwa ein Drittel, nie in fälligen Runden), die einfachen bleiben. Beantwortete schwere Fragen bleiben in der Wiederholung (), auch wenn die Kachel nach Fehlern schwächer wird; dann kommen dort nur keine neuen dazu. Die alte Stufenwahl  wird beim Laden verworfen.
- **Kurs pausieren** (Wunsch des Nutzers, 23.12.2026, z. B. Konstruktion nach der Klausur): `learn.paused` (Kurs-IDs, mit Sicherung). Pausierte Kurse sind auf der Karte und im Kursblatt grau (`PAUSED_COLOR`) und fehlen in „Schlau lernen“, im allgemeinen „Wissen stärken“ und in allen Fällig-Zählern (`activeCourses` in model.ts, wirkt über `learnedCards` ohne `courseId`). Im eigenen Kursblatt bleibt alles möglich, weil man den Kurs dann bewusst wählt. Der Lernstand läuft weiter; nach dem Fortsetzen steht an, was inzwischen fällig wurde. „Fortschritt zurücksetzen“ hebt die Pause nicht auf.
- **Sicherung ersetzt, sie mischt nicht:** Einspielen überschreibt Kurse, Lernstand und Einstellungen des Geräts. Zusammenführen zweier Geräte wäre Synchronisierung und ist nicht gewollt. Studienkurse und Passwort sind nicht in der Sicherung. Automatische Sicherung (Erinnerung oder GitHub) besprochen, vom Nutzer am 29.11.2026 vorerst abgelehnt.
- **Studienkurse verschlüsselt in der öffentlichen App** (Lösung A, 27.11.2026): Freischalten per Passwort unter Inhalte; dabei werden importierte Fassungen entfernt, der Lernstand bleibt. Groß/Klein, Leerzeichen und Bindestriche im Passwort zählen nicht.
- **Nachlesen erst nach dem Antworten**, sonst wäre es kein Abrufen aus dem Gedächtnis. Nie in Prüfungen.
- **Zurückblättern** heißt nur ansehen, nicht neu antworten; in Prüfungen gar nicht.
- **Alte Gedächtnis-Stände bleiben liegen,** wenn sich ein Fragetext ändert (unsichtbar, winzig). Bewusst nicht gelöscht, damit ein versehentlicher Teil-Import keinen Lernstand vernichtet.
- **Karteikarten:** Selbstbewertung ist Vertrauenssache, dafür keine Ratekorrektur.
- **Wiederholung:** Start-Abstand 3 Tage (auf Anhieb richtig) bzw. 1 Tag. Falsch → Stabilität × 0,3, mindestens ½ Tag. „Gefährdet“ = Erinnerung unter 90 %. Gewertet wird nur der erste Versuch einer Frage.
- **Lerntage:** Stempel nur für abgeschlossene Kacheln und Wiederholungsrunden. „Fortschritt zurücksetzen“ behält Lerntage und Lernzeit.
- **Karte bleibt SVG**, keine 3D-Bibliothek. Reicht für rund 90 Säulen mit 60 Bildern/s am PC. Falls das iPhone ruckelt: zuerst Säulen außerhalb des Bildes weglassen, dann Canvas.
- **Updates:** Hinweis „Neue Version verfügbar → Aktualisieren“ statt automatisch, damit eine laufende Sitzung nicht verloren geht. Beim Zurückholen aus dem Hintergrund wird nach Updates gesucht ([pwa.ts](src/lib/pwa.ts)).
- **Relative Pfade** (`base: './'`): läuft in jedem Unterordner und unverändert in Capacitor.
- **Farben:** Rot nur für den Fokusbuchstaben; falsch = Orange (`--wrong`), richtig = Grün (`--correct`). Indigo-Akzent, Kursfarben, Dunkelmodus in Anthrazit. Eigenes Design, keine Kinnu-Elemente. Fragekarten sind seit 09.12.2026 nicht mehr ganz in Kursfarbe (Nutzer fand sie zu nah an Kinnu).
- **Kurs-IDs:** Gleiche ID = derselbe Kurs. Beim Import fragt die App „Ersetzen“ oder „Als neuen Kurs hinzufügen“. Die Claude-Vorlage schreibt das Datum in die ID (`thema-JJJJMMTT`). Fehlende IDs werden aus dem Titel erzeugt.
- **Import:** tolerant beim Drumherum (Begleittext, ```json-Rahmen, `{ "courses": [...] }`), streng beim Inhalt; Fehler mit Ort (Kurs › Kachel › Schritt). Hinweise (lange Seiten, Kacheln ohne Frage) blockieren nicht.
- **Silbentrennung aus** (`hyphens: none`), auf Wunsch des Nutzers.
- **Stimmt-das-Fragen** haben die Knöpfe „Stimmt“ und „Stimmt nicht“, damit sie nicht mit „Richtig!“ verwechselt werden. Bei falscher Antwort wird immer auch die richtige Lösung genannt.
- **Lesemodus:** Wer in einer Kachel auf „Speed“ umschaltet, behält das für die restlichen Seiten. Seiten mit Codeblock gibt es nur im normalen Modus.
- **Schriftgröße** (0,9 / 1 / 1,12 / 1,25) wirkt auf Lesetext, Fragen, Antworten und Speed-Reader.
- **Speed-Reader im Detail:** Grapheme zählen (`Intl.Segmenter`), Ziffern zählen als Buchstaben. Fokusbuchstabe bei 38 % von links statt in der Mitte (Wunsch des Nutzers). Abkürzungen, Initialen und Ordnungszahlen sind kein Satzende. „Satz zurück“ zweimal innerhalb 1,5 s = vorheriger Satz. Bindestrich-Wörter werden getrennt gezeigt (Teile unter 3 Buchstaben bleiben verbunden). Pausiert, wenn die App in den Hintergrund geht.
- **Schrift:** Google Sans für Lesetext und Fragen, lokal in der App gespeichert (Abweichung von PLAN.md, der nur Systemschriften vorsah). Lizenz OFL.
- **npm audit:** Die 6 Warnungen betreffen nur workbox-build. **Nicht** `npm audit fix --force` ausführen, das würde vite-plugin-pwa auf eine Version ohne Vite-8-Unterstützung zurückstufen.
- **Zeilenenden:** `.gitattributes` erzwingt LF; `*.bin` ist binär.
