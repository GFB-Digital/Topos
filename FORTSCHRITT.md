# ΤΟΠΟΣ (Topos, früher Locus und Leenli) – Fortschritt

Aktueller Stand, wichtiges Wissen für die Arbeit, Entscheidungen und nächste Schritte. Wird nach jeder Phase aktualisiert.
Den Auftrag beschreibt [PLAN.md](PLAN.md). Die ausführlichen Berichte aller erledigten Phasen (1 bis 15, A bis G, Nachlesen, Studienkurse) stehen in [FORTSCHRITT-ARCHIV.md](FORTSCHRITT-ARCHIV.md); die Datei wird nicht automatisch geladen, nur bei Bedarf nachlesen.

**Stand (07.12.2026):** Phasen H und I fertig, Phase J (Inhalte ausbauen) teilweise (siehe PLAN.md, Erweiterung 03.12.2026). **Phasen K (Fertigungstechnik V6 bis V8) und L (Konstruktion V9 bis V11) fertig**, M (ABWL) folgt (Erweiterung 07.12.2026). Tests: 210, `npm run build` fehlerfrei.
- **L fertig (08.12.2026):** Konstruktion jetzt 31 Kacheln, 157 Fragen: `ko-09` Anwendung Pumpenkolben (2), `ko-10` Gewinde, Schrauben, Zugfeder-Rechnung, Lager (4), `ko-11` Testen und FMEA (2), dazu 7 Pumpenkolben-Varianten an alten Fragen (Varianten lösen kein „Neu ergänzt“ aus). **Klausur Konstruktion laut Semesterplan am 17.12.2026.**
- **WebP (08.12.2026):** alle Studienkurs-Bilder WebP Qualität 70, `bild.py` speichert WebP. `public/studienkurse.bin` jetzt **8,3 MB** (mit K und L; ohne WebP wären es rund 11,3 MB).
- **K fertig (07.12.2026):** Fertigungstechnik jetzt 58 Kacheln, 255 Fragen: `ft-06` Schleifen/Honen/Läppen (7), `ft-07` Abtragen mit Übung 4 (6), `ft-08` Umformen (8), dazu `v5-6` Rechnen aus Übung 3 (eigenes SVG `ft-05-rechnen.svg`). `public/studienkurse.bin` ist jetzt **10,2 MB** (vorher 8,0). Hilfsskripte im Scratchpad: Folien mit Prozent-Raster (`raster.py`) und Kontaktbogen (`kontakt.py`); nicht im Repo.
- **Fortschrittsleiste (07.12.2026):** Schilder werden nie mehr gestaucht. Passen nicht alle hinein, wandert ein Ausschnitt mit dem aktuellen Schritt mit, die Ränder blenden aus ([progressbar.ts](src/lib/progressbar.ts)). Kein Zähler (Wunsch des Nutzers).
- **H fertig:** Lernzeit heute (Karte, Wissensbank, Ende der Sitzung; abgebrochene Kacheln zählen jetzt mit). Kompass dreht je Antippen 90° im Uhrzeigersinn (N = Norden). „Erneut lernen“ (Modus `relearn`, zählt wie Wiederholung) und „Nur lesen“ im Kursblatt; geschätzte Dauer je Kachel (`tileStats().minutes`, 180 Wörter/min + 25 s je Frage). Fragen ohne Gedächtnis-Stand in fertigen Kacheln kommen **nicht** mehr sofort in die Wiederholung: Kachel zeigt „Neu ergänzt“ (`addedQuestions` in model.ts), „Schlau lernen“ und Kursblatt schlagen sie vor neuen Kacheln vor.
- **I fertig:** Großansicht für Bilder ([ImageViewer.tsx](src/components/session/ImageViewer.tsx), Rechnung in [zoom.ts](src/lib/zoom.ts)): Zwei-Finger-Zoom, Doppeltippen, Mausrad, Escape. Im Firefox geprüft, Touch-Gesten noch nicht auf dem iPhone. `bauen.mjs` nimmt jpg, png, svg, webp. 8 zu knapp geschnittene Folienbilder neu geschnitten (`kurse/werkzeuge/neu_zuschneiden.py`).
- **J teilweise:** Regeln angepasst (Claude-Vorlage + README, LIESMICH, CLAUDE.md, Hinweis „lange Seite“ ab 220 Wörtern, `bauen.mjs` prüft 400 bis 800 Wörter je Kachel). Ausgebaut: **Konstruktion komplett** (23 Kacheln, 126 Fragen, 75 Bilder), **Fertigungstechnik komplett** (36 Kacheln, 170 Fragen, 99 Bilder; V3 bis V5 am 04.12.2026). Werkzeug: `node werkzeuge\ausbau.mjs <plan.json>` übernimmt alte Fragen per `{"alt": n}` unverändert (immer auf die unveränderte Teildatei anwenden, sonst vorher `git checkout teile\<datei>`), `node werkzeuge\uebersicht.mjs <teil.json> [kachel] [--text]` zeigt den Stand. Die Folien-PDFs liegen unter `Desktop\learn by doing\learn by doing\Studium\1 Semester 2026,27\<Fach>\Vorlesungen`.

## Was die App heute kann (Kurzüberblick)
- **Karte:** 3D-Welt aus Sechseck-Säulen (SVG mit eigener Projektion, [WorldMap.tsx](src/components/map/WorldMap.tsx), [map3d.ts](src/lib/map3d.ts), [maplayout.ts](src/lib/maplayout.ts)). Jeder Kurs eine organisch gewachsene Gruppe (fester Startwert aus der Kurs-ID). Säulenhöhe = Beherrschung ([mastery.ts](src/lib/mastery.ts)), fällige Kacheln verblassen. Drehen, Zoomen, Nachgleiten, Tastatur, Suche.
- **Kurse:** Kurs → Kacheln (`intro`, `steps`, `recap`), Fragetypen Auswahl, Entweder-oder, Stimmt-das, Lückentext, Karteikarte (`recall`), Reihenfolge (`order`). Jede Frage kann `variants` haben. Code im Text und als Block. Format und Prüfung in [importer.ts](src/lib/importer.ts), Vorlage für Claude in [claude-template.ts](src/content/claude-template.ts).
- **Lernen:** Sitzung in [SessionScreen.tsx](src/screens/SessionScreen.tsx) und [session.ts](src/lib/session.ts): falsche Antworten kommen wieder, Zurückblättern (Wischen/Pfeil, nur ansehen, nicht in Prüfungen), „Nachlesen“ nach dem Antworten. Speed-Reader in [orp.ts](src/lib/orp.ts) und [components/speed/](src/components/speed/).
- **Wiederholung:** [srs.ts](src/lib/srs.ts) (Vergessenskurve wie FSRS), „Wissen stärken“ und „Schlau lernen“ ([smart.ts](src/lib/smart.ts)), kursweise geordnet. Varianten reihum ([variants.ts](src/lib/variants.ts)), gefestigte Fragen ab und zu als Karteikarte. Prüfung mit Termin und Tagespensum.
- **Wissensbank und Lerntage:** [KnowledgeScreen.tsx](src/screens/KnowledgeScreen.tsx), [streak.ts](src/lib/streak.ts), schwierige Fragen, Fälligkeits-Vorschau.
- **Inhalte:** JSON-Import, Studienkurse freischalten, Sicherung als Datei ([backup.ts](src/lib/backup.ts), [files.ts](src/lib/files.ts)). **Einstellungen:** Lesemodus, Tempo, Schriftgröße, Darstellung.

## Wichtiges Wissen für die Arbeit
- **Kurse in der App:** Reihenfolge eingebaut → Studienkurse → importiert ([store.ts](src/lib/store.ts)). Ein importierter Kurs mit gleicher ID verdeckt einen Kurs der App.
- **Eingebaute Kurse:** „Lernen lernen“ ([sample-course.ts](src/content/sample-course.ts)), „Webdesign“ (`webdesign-ws2627`, HTML/CSS/Layout und Labore 2 bis 7) und „World Wide Web“ (`www-ws2627`, Web-Grundlagen und Labor 1), beide in [src/content/webdesign/](src/content/webdesign/), Reihenfolge in `WEBDESIGN_ORDER` bzw. `WWW_ORDER` ([index.ts](src/content/webdesign/index.ts)). Kachel-IDs `v<Vorlesung>-<n>`, `l<Labor>-<n>`. App und Repo sind öffentlich: eigene Worte statt Folientext, keine persönlichen Daten (Platzhalter „Max Muster“, ein Test prüft das). Fachlich bewusst abweichend von den Folien: `label for` verweist auf die `id`; URI = „Uniform“ Resource Identifier.
- **Umgezogene Kacheln:** Sechs Kacheln wanderten von Webdesign nach World Wide Web; ihr Lernstand zieht beim Start mit ([moves.ts](src/lib/moves.ts), Liste `MOVED_TILES`). Bei künftigen Umzügen dort eintragen.
- **Lernstand-Schlüssel:** hängt am Text der Hauptfrage (`cardKey` in [model.ts](src/lib/model.ts)). Kurs-/Kachel-IDs und Fragetexte nie ändern; Antworten, Erklärungen, Seiten und Varianten dürfen sich ändern.
- **Studienkurse:** Quelle im privaten Repo `kurse/` (`GFB-Digital/Topos-Kurse`, per `.gitignore` ausgeschlossen). Verschlüsselt als `public/studienkurse.bin` mit Fingerabdruck in [study.ts](src/content/study.ts) (beide erzeugt, nicht von Hand ändern). Verfahren in [vault.ts](src/lib/vault.ts): gzip, AES-256-GCM, PBKDF2-SHA-256 mit 600 000 Durchläufen. Ablauf: `node werkzeuge\bauen.mjs <fach>`, dann `node werkzeuge\verschluesseln.mjs` im Ordner `kurse`, dann hier testen und committen (Einzelheiten in `kurse/LIESMICH.md`). Das Passwort steht nur in `kurse/.passwort`. Der Service Worker speichert die `.bin` nicht vorab; entschlüsselt liegen die Kurse in IndexedDB (Schlüssel `study`).
- **Speicher:** IndexedDB `leenli`, Store `keyval`; Schlüssel u. a. `courses`, `learn`, `settings`, `study`. `localStorage` `leenli-appearance` spiegelt Darstellung und Schriftgröße (gegen Aufblitzen beim Start). Die Namen `leenli…` bleiben, sonst wäre der Lernstand weg.
- **Veröffentlichung:** Jeder Push auf `main` testet, baut und veröffentlicht nach <https://gfb-digital.github.io/Topos/> ([pages.yml](.github/workflows/pages.yml)). Die alten Adressen `…/Leenli-/` und `…/Locus/` geben 404.
- **Tests:** `node --test` (eingebauter Runner, Node 26 führt TypeScript direkt aus). Testdateien prüft `tsconfig.node.json`. Der Test mit dem echten Studienkurs-Passwort läuft nur lokal und wird auf GitHub übersprungen.
- **Browser-Prüfung:** nur Firefox installiert, Steuerung mit puppeteer-core (siehe Gedächtnisnotiz), App mit `npx vite preview` aus `dist/`.
- **Styles:** Grundlagen in [global.css](src/styles/global.css), Lernbereich in [learning.css](src/styles/learning.css), Schrift Google Sans lokal in [fonts.css](src/styles/fonts.css). Die dunklen Farben stehen in global.css zweimal (Media Query und `[data-theme='dark']`): beide gleich halten.
- **Icons:** `npm run icons` erzeugt sie aus [design/logo.png](design/logo.png).
- **README:** Die Claude-Vorlage steht darin; bei Änderungen an `claude-template.ts` das README per Skript mit aktualisieren.

## Entscheidungen und Abweichungen vom Plan
- **Säulenhöhe:** zeigt, wie fest das Wissen sitzt, sinkt nur nach Fehlern. Ohne Lernstand ist die Welt flach. Höhe `12 + 108 × m^0,7`.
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
- **Farben:** Rot nur für den Fokusbuchstaben; falsch = Orange (`--wrong`), richtig = Grün (`--correct`). Indigo-Akzent, Kursfarben, Dunkelmodus in Anthrazit. Eigenes Design, keine Kinnu-Elemente.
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

## Als Nächstes
- **Phase M (ABWL)** nach PLAN.md, Erweiterung 07.12.2026: Themenblock 4 Innovationsmanagement und 5 Organisation, schon ausgelesen in `kurse/extrakt/` (`abwl-4-…`, `abwl-5-…`). Danach die 27 alten ABWL-Kacheln (Phase J).
- **Phase J fortsetzen:** ABWL (27 Kacheln, nur 1 Bild!), danach die eingebauten Kurse Webdesign, World Wide Web, Lernen lernen (dort nur eigene SVG-Schaubilder oder frei lizenzierte Bilder). Vorgehen je Vorlesung: `uebersicht.mjs`, Folien als Übersicht ansehen, Bilder mit `bild.py` schneiden und im Kontaktbogen prüfen, Plan-JSON schreiben, `ausbau.mjs`, `bauen.mjs`, zuletzt `verschluesseln.mjs`.
- **Größe beobachten:** `public/studienkurse.bin` ist 8,3 MB (Bilder WebP Qualität 70). Nächster Hebel, falls nötig: 900 px Breite.
- **Auf dem iPhone testen:** Bild-Großansicht (zwei Finger, Doppeltippen, Wischen dahinter), Kompass, „Erneut lernen“, „Neu ergänzt“ bei Konstruktion.
- **Varianten beobachten:** Bei „Wissen stärken“ prüfen, ob die Varianten fachlich passen; unpassende melden.
- **Webdesign weiter ausbauen:** neue Vorlesungen und Labore als Kacheln (Regeln in [CLAUDE.md](CLAUDE.md)), JavaScript, sobald es drankommt.
- **Lernmodus ausprobieren** beim nächsten Labor (Ordner `C:\Users\PCUser\Webdesign`) und dessen `CLAUDE.md` nachschärfen.
- **Auf dem iPhone testen:** Drehen und Zoomen mit zwei Fingern, Wischen beim Zurückblättern und Nachlesen, Sicherung über das Teilen-Menü, Datumsfeld für den Prüfungstermin.
- **Studienkurse erweitern:** Karteikarten und Reihenfolge-Fragen ergänzen (IDs beibehalten), bei Bedarf ein `group`.
- Rückmeldungen zur Optik der Säulen und zu den Kursnamen in der Gesamtübersicht einarbeiten.
- Ideen für später: Säulen außerhalb des Bildes nicht zeichnen (nur falls das iPhone ruckelt), Korrektur-Editor für einzelne Fragen, Lückentext zum Eintippen, Startbildschirme für iOS.

## Offen und nicht geprüft
- Echtes iPhone: Tempo der Karte, Zwei-Finger-Gesten, Teilen-Menü, Dauer der Schlüsselberechnung beim Freischalten.
- Bekannt: In der Gesamtübersicht auf dem Handy ist der Name des kleinen Beispielkurses ausgeblendet, bis man hineinzoomt.
