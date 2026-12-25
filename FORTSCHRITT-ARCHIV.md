# ΤΟΠΟΣ – Archiv: erledigte Phasen im Detail

Ausführliche Berichte aller erledigten Phasen bis 27.11.2026, unverändert aus FORTSCHRITT.md übernommen.
Diese Datei wird nicht bei jedem Sitzungsstart geladen. Nachschlagen, wenn Einzelheiten zu einem älteren Teil gebraucht werden.
Den aktuellen Stand beschreibt [FORTSCHRITT.md](FORTSCHRITT.md), den Auftrag [PLAN.md](PLAN.md).

### Phase 1 – Projektgerüst, PWA, Icons (Commit `4cc048e`)
- Vite 8, React 19, TypeScript 7, vite-plugin-pwa 2
- Icons werden per Skript erzeugt: `npm run icons` ([scripts/generate-icons.mjs](scripts/generate-icons.mjs)), Motiv: rotes „L“ als Fokusbuchstabe zwischen Führungslinien
- Service Worker nur im Build aktiv, nicht in `npm run dev` und nicht in der späteren Capacitor-App
- Grundstil mit CSS-Variablen und automatischem Dunkelmodus ([src/styles/global.css](src/styles/global.css))

### Phase 2 – Datenmodell, Speicher, Beispielkurs, Start- und Kursbildschirm (Commit `e162247`)
- Datenmodell: [src/lib/types.ts](src/lib/types.ts)
- Speicher: eigener kleiner IndexedDB-Wrapper [src/lib/db.ts](src/lib/db.ts); bei Fehlern Rückfall auf Arbeitsspeicher mit Hinweis
- App-Zustand: [src/lib/store.ts](src/lib/store.ts) (`useAppState`, `saveLessonResult`, `updateSettings`)
- Navigation ohne Router: [src/lib/navigation.ts](src/lib/navigation.ts), nutzt den Browser-Verlauf, damit die Zurück-Taste funktioniert
- Beispielkurs „Lernen lernen“: [src/content/sample-course.ts](src/content/sample-course.ts)
- Bildschirme in [src/screens/](src/screens/): Start und Kurs fertig; Lektion, Inhalte und Einstellungen sind Platzhalter

### Phase 3 – Lektion mit normalem Lesemodus und Fragen
- [src/screens/LessonScreen.tsx](src/screens/LessonScreen.tsx) steuert den Ablauf (Schritt, Antworten, Ende); Test-Button entfernt
- Je Schritttyp eine Komponente in [src/components/lesson/](src/components/lesson/): `TextStepView`, `QuestionStepView`, `LessonSummary`, `LessonFooter`
- Allgemeine Bausteine: `SegmentedControl` (Normal | Speed), `ConfirmDialog` (natives `<dialog>`, auch für Phase 5 nutzbar)
- Tastatur am PC ([src/lib/useKeydown.ts](src/lib/useKeydown.ts)): Enter = Weiter, Ziffern 1–9 wählen eine Antwort
- Ergebnis wird beim Erreichen der Zusammenfassung gespeichert, nicht erst beim Klick auf „Zurück zum Kurs“

### Phase 4 – Speed-Reader
- Logik als reine Funktionen in [src/lib/orp.ts](src/lib/orp.ts): `tokenize`, `splitWord`, `pauseAfter`, `wordDuration`, `remainingMs`, `sentenceBackTarget`, `clampWpm`
- 28 Tests in [src/lib/orp.test.ts](src/lib/orp.test.ts), Aufruf mit `npm test`
- Oberfläche in [src/components/speed/](src/components/speed/): `RsvpWord` (Wortanzeige mit Auto-Verkleinerung per ResizeObserver) und `SpeedReader` (Taktgeber, Bedienung, Tastatur, ganzer Text)
- Im Browser gemessen (Firefox, 360 px und 1280 px): Der Fokusbuchstabe lag bei allen 96 Wörtern eines Abschnitts höchstens 0,01 px neben der Mitte, nichts wurde abgeschnitten

### Überarbeitung Speed-Reader (Wunsch vom 12.11.2026, Vorbild: Video „How Fast Can You Read?“ von Neurobuff)
- **Fokusbuchstabe bei 38 % von links** statt in der Mitte (`FOCUS_X` in [RsvpWord.tsx](src/components/speed/RsvpWord.tsx)). Der Buchstabe ist dort festgemacht, die Wortteile hängen links und rechts daran → pixelgenau, lange Wörter müssen seltener verkleinert werden.
- **Optik:** zwei dezente Linien über die ganze Breite, lange senkrechte Markierungen genau über und unter dem Fokus, kein Kasten, Serifenschrift.
- **Rot:** weicheres Karminrot (`--focus-letter`: hell `#cc3b4e`, dunkel `#ef5d6c`), ebenso im App-Icon.
- **Bindestrich-Wörter** werden getrennt angezeigt: „Wiederlese-Gruppe“ → „Wiederlese-“, „Gruppe“ (`splitCompound` in orp.ts). Teile mit weniger als 3 Buchstaben bleiben verbunden („E-Mail“).

### Phase 5 – Import und Einstellungen
- Import-Logik als reine Funktionen in [src/lib/importer.ts](src/lib/importer.ts), 22 Tests in [importer.test.ts](src/lib/importer.test.ts) (insgesamt jetzt 54 Tests)
- Vorlage für Claude: [src/content/claude-template.ts](src/content/claude-template.ts) – ein Test prüft, dass ihr Beispiel-JSON fehlerfrei importierbar ist
- [ContentScreen](src/screens/ContentScreen.tsx): JSON einfügen oder Datei wählen, Ergebnis-/Fehleranzeige, Rückfrage bei gleicher ID, Vorlage kopieren/ansehen, Kurse löschen
- [SettingsScreen](src/screens/SettingsScreen.tsx): Standard-Lesemodus, Speed-Tempo, Schriftgröße mit Vorschau, Darstellung, Fortschritt zurücksetzen, App-Status
- Darstellung und Schriftgröße: [src/lib/appearance.ts](src/lib/appearance.ts) setzt `data-theme` und `--font-scale` an `<html>`
- Neue Bausteine: `TempoControl`, `ConfirmDialog` mit optionaler dritter Möglichkeit, `copyText` ([clipboard.ts](src/lib/clipboard.ts))

### Phase 6 – Feinschliff
- **Veröffentlichung:** [.github/workflows/pages.yml](.github/workflows/pages.yml) testet, baut und veröffentlicht bei jedem Push auf `main` nach <https://gfb-digital.github.io/Topos/> (Node 26, `npm ci` → `npm test` → `npm run build`)
- **Kein Aufblitzen der Farben beim Start:** Darstellung und Schriftgröße werden zusätzlich in `localStorage` (`leenli-appearance`) gespiegelt; ein kleines Skript in [index.html](index.html) setzt sie vor dem ersten Zeichnen
- **Handy im Querformat:** Wortgröße richtet sich auch nach der Höhe (`min(10vw, 9vh)`); bei niedriger Höhe scrollt die untere Leiste mit, statt Inhalt zu verdecken
- **iOS:** kein Kopiermenü bei langem Druck auf das Wort (`-webkit-touch-callout: none`)
- **Geprüft:** 360 px (hell/dunkel), 390 px, iPad 820 px, PC 1280 px, Querformat 844×390 – kein seitliches Scrollen, Fokus überall auf ≤ 0,02 px genau
- **README** komplett: Installation auf dem Handy, Claude-Workflow, Kursformat, Speed-Reader-Regeln, Entwicklung, GitHub Pages, Projektaufbau, Capacitor. Die Vorlage wurde per Skript aus `claude-template.ts` eingesetzt (bei Änderungen der Vorlage README mit aktualisieren).
- `@types/node` auf ^26 angehoben; `npm audit`: App-Code 0 Warnungen, die 6 Warnungen in workbox-build bestehen weiter (keine korrigierte Version verfügbar)

### Phasen 7–12 – Wissenskarte, Kacheln, Wiederholung (12.11.2026, Vorbild: Screenshots von Kinnu)
Der Nutzer hat gebeten, diese Phasen ohne Pause nacheinander umzusetzen. Übernommen wurde die Lern-Mechanik, nicht Kinnus Erscheinungsbild.

- **Phase 7 – Kursformat:** Kurs → Kacheln (`tiles`) mit `intro`, `steps`, `recap`; neue Fragetypen `binary` und `cloze`; Bilder (`image`), Kursfarben (`color`, siehe [colors.ts](src/lib/colors.ts)), **fett** im Text. Alte Kurse (`lessons`) und alter Fortschritt (`progress`) werden beim Start automatisch umgewandelt ([store.ts](src/lib/store.ts)). Beispielkurs und Claude-Vorlage neu.
- **Phase 8 – Kachel-Ablauf:** [SessionScreen.tsx](src/screens/SessionScreen.tsx) + [components/session/](src/components/session/). Falsche Antworten und „Weiß ich nicht“ werden hinten angehängt, bis sie sitzen ([session.ts](src/lib/session.ts)).
- **Phase 9 – Karte:** [HexMap.tsx](src/components/map/HexMap.tsx) (SVG, Ziehen, Zwei-Finger-/Mausrad-Zoom, Doppeltippen, Detailstufen) und [CourseSheet.tsx](src/components/map/CourseSheet.tsx). Geometrie in [hexmap.ts](src/lib/hexmap.ts).
- **Phase 10 – Wiederholung:** [srs.ts](src/lib/srs.ts) (Vergessenskurve wie bei FSRS, Stabilität wächst mit richtigen Antworten zur rechten Zeit). „Wissen stärken“ beliebig oft ([smart.ts](src/lib/smart.ts)). Kachel zurücksetzen.
- **Phase 11 – Wissensbank und Lerntage:** [KnowledgeScreen.tsx](src/screens/KnowledgeScreen.tsx), [streak.ts](src/lib/streak.ts).
- **Phase 12 – „Schlau lernen“** (`planSmartSession`), Feinschliff, README.
- Entfernt: HomeScreen, CourseScreen, LessonScreen und die alten Lektions-Komponenten.
- Tests: 92 (orp, importer, srs, learning, hexmap). Im Browser geprüft: kompletter Kachel-Ablauf, Übernahme alter Daten, 360 px hell/dunkel, 1280 px.

### Überarbeitung nach dem ersten iPhone-Test (12.11.2026)
- **Achtecke statt Sechsecke** überall (Wunsch des Nutzers, „etwas Eigenes“): Karte, Fortschrittsleiste, Abzeichen, Symbole (`oct`/`octFilled`), CSS-Form `--oct`.
- **Karte neu** ([WorldMap.tsx](src/components/map/WorldMap.tsx), Geometrie [maplayout.ts](src/lib/maplayout.ts) + Tests): Kacheln zeilenweise im Raster, Umrandung in Kursfarbe (ausgewählt: hell), Fläche mit zarten Achteck-Umrissen, Kursname als Reiter oben. Keine Emojis und keine Titel mehr in Kacheln.
- **Detailstufen:** weit weg nur Flächen; mittel: gelernte Kacheln in Kursfarbe mit mittigem Häkchen; nah: **eine Punktreihe je Leseseite, ein Punkt je Frage** (gelernte Kacheln hell, nächste Kachel umrandet, neue dunkel).
- **Untere Leiste symmetrisch:** zwei gleich große runde Knöpfe (Wissensbank mit Ebenen-Symbol, Lerntage mit Kalender und Zähler), „Schlau lernen“ genau in der Mitte.
- **Kopf wie im Vorbild:** großer fetter Schriftzug, runde graue Knöpfe untereinander.
- **Kursblatt** in der Kursfarbe mit weißer Schrift und weißem Hauptknopf; Kachelliste mit Nummern statt Emojis.
- **Leseseite** als Karte mit zentrierter Kopfzeile (Kurs, Kachel, „Seite x / y“); **Fragekarte** mit „Weiß ich nicht“ und „Weiter“ in der Karte und einer Fußzeile (Fragetyp, Kachel).
- Die Screenshots des Nutzers liegen nur in der temporären Sitzung; im öffentlichen Repo sollen keine Kinnu-Screenshots landen.

### Zweite Überarbeitung nach dem iPhone-Test (12.11.2026)
- **Achtecke greifen wie Waben ineinander** statt im Quadratraster: Zeilen um eine halbe Zelle versetzt und so eng, dass die schrägen Kanten aufeinanderliegen (Zeilenabstand = Breite × (√2 − ½)). Jede Zelle hat sechs Nachbarn, gerechnet wird mit axialen Koordinaten wie bei Sechseck-Karten ([maplayout.ts](src/lib/maplayout.ts)).
- **Kachelgruppen rundlich** (z. B. 7 Kacheln = 2-3-2), gefüllt zeilenweise in Lernreihenfolge. Kurse werden so platziert, dass zwischen den Gebieten immer eine Zelle frei bleibt.
- **Keine Rechtecke mehr:** Gebiet, dunkler Rand und Umrandungslinie bestehen aus vergrößerten Achtecken (je Ebene ein SVG-Pfad), der Rand folgt also der Form der Kacheln. Zarte Umrisse nur noch auf einem Teil des Gebiets.
- **In den Kacheln** (nah): Kreis = Leseseite, Schild = Frage, nebeneinander in einer Reihe; bei vielen Zeichen mehrere Reihen und kleiner (`markRows`). Fragen auch in der Leiste beim Lernen, im Wiederholungs-Zähler und in der Fragekarte als Schild.
- **Untere Leiste kleiner und flacher:** runde Knöpfe und „Schlau lernen“ gleich hoch (52 px, `--bar-h`), Pille mit ganz runden Enden, dezenter Schatten statt Leuchten.
- **Wissensbank-Symbol:** eigener Kopf im Profil, der sich hinten oben in Punkte auflöst (im Stil des Vorbilds, nicht kopiert).
- **Heller Modus:** gelernte Kacheln kräftiger (`--map-done`), damit sie sich von neuen abheben.
- Tests: 100 (maplayout neu: Nachbarn berühren sich, Gruppen zusammenhängend und rundlich, Abstand zwischen Kursen, Zeichenreihen).

### Dritte Überarbeitung: Sechsecke ohne Umrandung (12.11.2026)
- **Wunsch des Nutzers:** zurück zu Sechsecken, genau aneinanderliegend, und die doppelte Umrandung (Linie in Kursfarbe + dunkler Rand) weg.
- **Sechsecke mit Spitze oben**, Zeilenabstand = Breite × √3/2 → lückenlos. Die Logik (axiale Koordinaten, rundliche Gruppen, Platzierung, Gebiet) blieb gleich, nur die Form wechselte ([maplayout.ts](src/lib/maplayout.ts): `hexagonPoints`, `hexagonsPath`, `CELL_HEIGHT`).
- **Kacheln in voller Größe**, getrennt nur durch eine feine Fuge (`--seam`). Neue Kacheln sind dunkler als das Gebiet (`--tile-new`), damit man sie ohne Umrandung erkennt. Die nächste Kachel bekommt einen Ring in Kursfarbe, der über den Nachbarn liegt.
- **Zarte Umrisse** im Gebiet nur noch abseits der Kacheln, damit sie nicht wie Kacheln wirken. Kursname sitzt knapp über der obersten Reihe.
- **Auch sonst Sechsecke** statt Achtecke: Lerntage-Stempel, Kachel-Nummern im Kursblatt, Abzeichen in Zusammenfassung und Wissensbank (Icons `hex`/`hexFilled`, CSS-Form `--hex`).

### Schrift Google Sans (12.11.2026)
- **Wunsch des Nutzers:** Lesetext und Fragen in Google Sans. Gilt für Leseseiten (Text und Überschrift), Fragen, Antworten, Rückmeldung, „Du lernst …“/Rückblick und das Wort im Speed-Reader. Überschriften, Karte und Bedienelemente behalten ihre Schriften.
- **In der App gespeichert** statt von Google geladen: [src/assets/fonts/](src/assets/fonts/) (nur Latein und Latein-Erweiterung, normal und kursiv, variable Strichstärke 400–700, zusammen rund 118 KB), eingebunden in [fonts.css](src/styles/fonts.css), Variable `--font-text` in global.css. Der Service Worker speichert die Dateien vorab (`woff2` in `globPatterns`), also auch offline und später in Capacitor.
- **Lizenz:** SIL Open Font License 1.1, Lizenztext liegt daneben ([OFL.txt](src/assets/fonts/OFL.txt)). Quelle: npm-Paket `@fontsource-variable/google-sans` 5.3.2 (nur die Dateien kopiert, keine neue Abhängigkeit).
- **Speed-Reader** misst die Wortbreite nach dem Laden der Schrift einmal neu (`document.fonts.ready` in [RsvpWord.tsx](src/components/speed/RsvpWord.tsx)). Gemessen: Fokus bei allen 90 Wörtern auf 0,01 px genau, nichts abgeschnitten (hell/dunkel, 390 px).

### Umbenennung in Locus (13.11.2026)
- **Sichtbarer Name** jetzt „Locus“: Startseite, Fenstertitel, Name auf dem Home-Bildschirm (Manifest, `apple-mobile-web-app-title`), Claude-Vorlage, Beispielkurs, README.
- **Startseite:** Untertitel „Dein Ort des Wissens“ statt „Deine Wissenskarte“; Schriftzug kleiner in der Ecke oben links (2 rem statt 3,2 rem, Untertitel 0,9 rem).
- **Bewusst nicht umbenannt:** Datenbank `leenli`, `localStorage`-Schlüssel `leenli-appearance`, Bilder-Cache `leenli-bilder`, die Kennung im Browser-Verlauf und `package.json`. Sonst wären gespeicherte Kurse, Fortschritt und Einstellungen weg. Der Ordner heißt weiter `Leenli-`. Das GitHub-Repo heißt seit 13.11.2026 `GFB-Digital/Locus`, die App liegt jetzt unter <https://gfb-digital.github.io/Locus/> (alte Adresse `…/Leenli-/` gibt 404). Im Browser bleiben gespeicherte Daten erhalten (gleiche Domain); eine auf dem Home-Bildschirm installierte App muss von der neuen Adresse neu hinzugefügt werden.
- Das App-Icon (rotes „L“) passt weiter.

### 3D-Karte als Testmodus (13.11.2026, Vorbild: Basaltsäulen, 3D-Mindmaps)
- **Ziel:** sich optisch von Kinnu absetzen. Kacheln als **Sechseck-Säulen**, Höhe = Anzahl Seiten + Fragen der Kachel (`columnHeight`: 4 + 9 je Schritt, höchstens 130).
- **Einschalten:** Einstellungen → Darstellung → „3D-Karte (Test)“ (`settings.map3d`, Standard aus). Die flache Karte bleibt unverändert.
- **Feste Neigung 35°, dafür drehbar** (Wunsch des Nutzers): zwei Finger drehen (erst ab 12° Drehung, damit Zoomen nicht mitdreht), am PC Umschalt + Mausrad. Ein Kompass-Knopf unter den Kopf-Knöpfen zeigt nach Norden und dreht zurück.
- **Technik:** kein echtes 3D und keine Bibliothek, sondern eine Projektion im bestehenden SVG ([map3d.ts](src/lib/map3d.ts), Tests in [map3d.test.ts](src/lib/map3d.test.ts)). Boden und Deckel werden per SVG-Transform gedreht und gestaucht, sichtbare Seiten (2–3 je Säule) berechnet, Säulen von hinten nach vorne gezeichnet. Licht von links: linke Seiten hell, rechte dunkel, weicher Schatten nach rechts.
- **Geprüft** in Firefox (390 × 844, hell und dunkel, mit den drei Studienkursen, gedreht): Verdeckung, Zeichen auf den Deckeln, Kursnamen, Kompass. Tests: 108.
- **Offen:** Im Dunkelmodus sind die Seiten sehr dunkel und schwer zu unterscheiden. Tempo beim Drehen auf dem iPhone noch nicht gemessen (beim Drehen wird jede Säule neu berechnet). Schatten fallen am Gebietsrand auch auf den Hintergrund.

### Umbenennung in ΤΟΠΟΣ und neues Logo (13.11.2026)
- **Name:** sichtbar überall **ΤΟΠΟΣ** in griechischen Großbuchstaben (Fenstertitel, Name unter dem Icon im Manifest und `apple-mobile-web-app-title`, Startseite, Claude-Vorlage, Beispielkurs, README). „Topos“ in lateinischen Buchstaben nur in `package.json`, Kommentaren und Konsolen-Meldungen. Interne Schlüssel bleiben `leenli…`.
- **Schriftzug auf der Startseite** wie im Logo: dünn (400) und weit gesperrt (0,16 em) statt fett.
- **Logo:** Original mit Schriftzug liegt in [design/logo.png](design/logo.png) (1024 × 1024) und steht oben im README.
- **App-Icons** erzeugt [scripts/generate-icons.mjs](scripts/generate-icons.mjs) jetzt aus dem Logo (eigener kleiner PNG-Decoder, keine Bibliothek): Schriftzug entfernt (Verlauf darüber und darunter überblendet), Tempel mittig auf 84 % der Breite, Rand des grauen Verlaufs fortgesetzt. Maskable-Icon mit 68 %, damit der Tempel in der runden Android-Maske bleibt. Favicon 32 px mit 96 %.
- **Entfernt:** `public/favicon.svg` (altes rotes „L“); das Browser-Tab nutzt `icons/favicon-32.png`.
- **Größe:** Die Icons sind zusammen rund 270 KB (vorher wenige KB), weil das Logo ein fein verrauschtes Bild ist. PNG-Zeilenfilter brachten nur ~5 % und wurden deshalb nicht eingebaut.
- **Repo umbenannt:** `GFB-Digital/Locus` → `GFB-Digital/Topos` (per `gh repo rename`), Remote auf `https://github.com/GFB-Digital/Topos.git` umgestellt. Die App liegt jetzt unter <https://gfb-digital.github.io/Topos/>, `…/Locus/` gibt 404. Auf den Geräten muss die App von der neuen Adresse neu installiert werden. Der Ordner heißt seit 13.11.2026 `C:\Users\PCUser\Topos` (vorher `Locus`, davor `Leenli-`).
- **Geprüft:** `npm run build` und `npm test` (108 Tests) fehlerfrei; gebautes Manifest heißt ΤΟΠΟΣ (echte griechische Buchstaben, keine lateinischen T/O).

### Phasen 13–15 – 3D-Welt, Lernsystem, Ausbau (13.11.2026)
Auftrag des Nutzers: erst Analyse und Plan (siehe PLAN.md, „Erweiterung 13.11.2026“), nach Freigabe alle Phasen ohne Pause. Seine drei Entscheidungen: Höhe zeigt, wie fest etwas sitzt (sinkt nicht von selbst); flacher Start ist in Ordnung; Sicherung direkt nach Phase 1.

**Phase 13 – 3D-Welt**
- **Nur noch 3D:** flache Karte, Umschalter und `settings.map3d` entfernt. [WorldMap.tsx](src/components/map/WorldMap.tsx) hat nur noch die Säulen-Ebene. Die doppelte CSS-Klasse `.map-side` ist aufgelöst (Säulenseiten heißen `.map-col-side`).
- **Blaues Gebiet entfernt** (`territory`, `decor`, `hexagonsPath`). Den Abstand regelt jetzt `COURSE_GAP` = 3 freie Zellen zwischen zwei Kursen. Schatten sind kürzer und heller.
- **Organische Anordnung:** `growCells(seed, n)` in [maplayout.ts](src/lib/maplayout.ts) lässt jede Kursgruppe Zelle für Zelle wachsen – zufällig, aber mit festem Startwert aus der Kurs-ID. Gleicher Kurs = gleiche Form; neue Kacheln hängen sich an, ohne alte zu verschieben; fast eingeschlossene Zellen werden zuerst gefüllt (keine Löcher). Die Karte sieht dadurch **einmalig anders** aus als vorher.
- **Säulenhöhe = Beherrschung:** neue Datei [mastery.ts](src/lib/mastery.ts). Wert einer Frage = ihre Stelle auf der Skala der Gedächtnis-Prognose direkt nach der letzten Wiederholung (also aus der Stabilität, kein zweites System). Kachel = Mittel ihrer Fragen, ungelernt = 0. Höhe: `12 + 108 × m^0,7` (`HEIGHT` in [map3d.ts](src/lib/map3d.ts)) → 0 % = 12, 10 % = 34, 25 % = 53, 50 % = 78, 75 % = 100, 90 % = 112, 100 % = 120. Frisch gelernt ≈ 16 % ≈ Höhe 41.
- **Fällig = verblasst:** Kacheln mit fälligen Fragen behalten ihre Höhe, die Säule wird blasser (`.map-tile--due`), das Häkchen verschwindet.
- **Säulen wachsen sichtbar:** Nach einer Sitzung fahren geänderte Säulen in 0,8 s auf die neue Höhe (`useGrowingHeights`; die zuletzt gezeigten Höhen merkt sich ein Modul-Speicher, weil die Karte während einer Sitzung nicht existiert).
- **Stufenlose Zeichen:** keine drei harten Detailstufen mehr. Die Karte setzt zwei CSS-Variablen (`--marks`, `--check`) aus der Zellgröße; Häkchen, heller Deckel und Zeichen blenden damit weich ein und aus. Eingehängt werden die Zeichen schon etwas früher, als sie sichtbar werden.
- **Kamera:** Nachgleiten nach dem Loslassen, die Karte bleibt immer mindestens 90 px im Bild (`keepInView`), herauszoomen höchstens auf die halbe eingepasste Größe, Drehen am PC mit rechter Maustaste/Umschalt + Ziehen, Tasten (Pfeile, + / −, Q / E, N).
- **Kursnamen:** über der Gruppe, sonst darunter; Vorfahrt haben der gewählte Kurs und die größeren Kurse; wer keinen Platz hat, blendet aus (`placeLabels`). Weit herausgezoomt sind die Namen kleiner. **Bekannt:** In der Gesamtübersicht auf dem Handy ist der Name des kleinen Beispielkurses deshalb ausgeblendet, bis man hineinzoomt.
- **Gemessen** (Firefox am PC, 89 Säulen, gebaute App): Drehen und Zoomen je 16,5–17 ms pro Bild, also 60 Bilder/s. Im Entwicklungsmodus ist Drehen langsamer (23 ms), das liegt an React im Dev-Modus.

**Phase 14 – Lernsystem**
- **Sicherung als Datei:** [backup.ts](src/lib/backup.ts) (Format `topos-sicherung`, Version 1: importierte Kurse, Lernstand, Einstellungen), [files.ts](src/lib/files.ts) (Handy: Teilen-Menü, PC: Download). Oberfläche in „Inhalte“; Einspielen zeigt vorher, was drinsteckt, und ersetzt alles. Hinweis, wenn die letzte Sicherung älter als 14 Tage ist. Eine Sicherung im Kurs-Importfeld wird erkannt.
- **Abgebrochene Runden zählen:** Beim Verlassen einer Wiederholungsrunde oder Prüfung werden die schon gegebenen Antworten gespeichert (ohne Lerntag-Stempel). Nebenbei behoben: Eine leere Runde gab früher einen Stempel.
- **Karteikarte** (`recall`): Frage, selbst überlegen, aufdecken, „Gewusst / Nicht gewusst“. Erster Fragetyp mit freiem Abrufen.
- **Ratekorrektur:** `reviewCard(…, guess)` – bei richtig beantworteten Fragen mit Ratechance wächst der Abstand langsamer (2 Antworten: −25 % Zuwachs, 4 Antworten: −12,5 %, Karteikarte/Reihenfolge: keine Kürzung).
- **Schwierige Fragen:** Wissensbank zeigt Fragen mit mindestens 2 Fehlern (`hardCards`), antippen = Kachel nochmal lesen, dazu „Schwierige Fragen üben“.
- **Fragen ohne Gedächtnis-Stand** in gelernten Kacheln (neu dazugekommen oder Text geändert) gelten jetzt als sofort fällig, statt nie mehr dranzukommen (`learnedCards`).

**Phase 15 – Ausbau**
- **Prüfung:** 20 gemischte Fragen aus allen Kacheln eines Kurses (`pickForExam`), keine Rückmeldung zwischendurch, am Ende Ergebnis je Kachel. Antworten zählen für die Wiederholung, aber nur bei gelernten Kacheln. Das letzte Ergebnis steht im Kursblatt.
- **Prüfungstermin je Kurs** (`learn.examDates`): Tagespensum mit 3 Tagen Reserve; „Schlau lernen“ nimmt den Kurs mit der nächsten Prüfung zuerst; in den 7 Tagen davor ist jede Frage einmal fällig (`dueCards`).
- **Reihenfolge-Frage** (`order`): Einträge in der richtigen Reihenfolge antippen. Im Kurs stehen sie richtig, die App mischt.
- **Fälligkeits-Vorschau** in der Wissensbank (heute, morgen, 7 Tage).
- **Themengebiete:** Kursfeld `group`; Kurse mit gleichem Gebiet suchen ihren Platz rund um den ersten Kurs des Gebiets.
- **Suche:** [search.ts](src/lib/search.ts), [SearchScreen.tsx](src/screens/SearchScreen.tsx), Lupe oben rechts auf der Karte.
- **Import-Hinweise** (blockieren nicht): Seiten über 160 Wörter, Kacheln ohne Frage.
- **Beispielkurs** hat in Kachel 2 je eine Reihenfolge-Frage und eine Karteikarte. **Claude-Vorlage** und README kennen die neuen Typen und `group`. Das README wurde per Skript aus `claude-template.ts` aktualisiert.
- **Geprüft:** `npm test` 147 Tests, `npm run build` fehlerfrei. Im Browser (Firefox, 390 px hell/dunkel, 360 px, 1280 px, mit den drei Studienkursen und erfundenem Lernstand): Karte in allen Zoomstufen und gedreht; eine Kachel komplett gelernt (Reihenfolge erst falsch, dann richtig; Karteikarte), Säule wuchs von 7 auf 20 Bildschirm-px; Prüfung mit Termin; Wissensbank; Abbruch einer Runde (2 Antworten gespeichert); Suche; Sicherung gespeichert, alles gelöscht, eingespielt – Lernstand identisch. Keine Fehler in der Konsole, kein seitliches Scrollen.
- **Nicht geprüft:** echtes iPhone (Tempo beim Drehen, Teilen-Menü der Sicherung, Datumsfeld im Kursblatt), Zwei-Finger-Gesten (im Test nur Maus und Mausrad).

### Code in Kursen – Phase A des Webdesign-Plans (16.11.2026)
Ziel des Nutzers: die Webdesign-Labore (HTML, CSS, später JavaScript) nicht nur per KI erledigen, sondern verstehen. Plan in drei Phasen: **A** Code in Topos darstellen, **B** Kurs „Webdesign“ aus den Vorlesungen und den eigenen Laborabgaben (Obsidian-Ordner „learn by doing“, privates Kurs-Repo), **C** Lernmodus-Regeln für Claude beim Bearbeiten der Labore.

- **Schreibweise:** `` `Code` `` im Satz und Codeblöcke mit ```` ```html ```` … ```` ``` ```` (eigene Zeilen), erlaubt in Seiten, Fragen, Antworten, Erklärungen, Karteikarten, Reihenfolge-Einträgen, „Du lernst …“ und Rückblick. Nicht im Lückentext (Importfehler).
- **Zerlegen** in [model.ts](src/lib/model.ts): `textBlocks`, `pageBlocks`, `hasCodeBlock`, `unclosedFence`; `inlineSegments` liefert jetzt `kind: 'plain' | 'bold' | 'code'`; `stripMarkup(text, keepCode)` ersetzt Codeblöcke durch „(Codebeispiel)“ bzw. behält sie für die Suche.
- **Anzeige:** neue Komponente [RichText.tsx](src/components/RichText.tsx) (`InlineText`, `RichText`), genutzt in Leseseite, Fragekarte, Aufdeck-Karte. In Fragen und Antworten ist ein Block ein `<code>` mit `display: block` (in Überschriften und Buttons erlaubt), in Leseseiten ein `<pre>`. Systemschrift mit fester Breite, Einrückung bleibt, breite Zeilen scrollen im Block. Code wird nur als Text gezeigt, nie ausgeführt.
- **Reihenfolge-Aufgaben mit Code-Zeilen** (Parsons-Aufgaben): Einrückung innerhalb der Backticks bleibt sichtbar; die richtige Reihenfolge erscheint nach einem Fehler als nummerierte Liste statt als Pfeilkette.
- **Speed-Reader:** Seiten mit Codeblock nur im normalen Modus („Seite mit Code · nur Normal“), der gewählte Modus gilt für die nächsten Seiten weiter. `Code` im Satz liest der Speed-Reader ohne Backticks.
- **Import:** nicht geschlossener Codeblock → Fehler mit Ort; Codeblöcke zählen nicht zur Wortzahl einer Seite. Lernstand-Schlüssel unverändert.
- **Claude-Vorlage** und README um einen Abschnitt „Code“ ergänzt (README per Skript aktualisiert).
- **Geprüft:** `npm test` 159 Tests (12 neu in [markup.test.ts](src/lib/markup.test.ts)), `npm run build` fehlerfrei. Im Browser (Firefox, 360 px hell, 1280 px dunkel) mit einem Testkurs: Leseseite mit breitem Block (scrollt im Block, nicht die Seite), Auswahlfrage mit Codeblock, Reihenfolge mit eingerückten Code-Zeilen, Karteikarte mit Code in der Antwort; keine Konsolenfehler.

### Eingebauter Kurs „Webdesign“ – Phase B (16.11.2026)
- **Wunsch des Nutzers:** Der Webdesign-Kurs soll nicht wie ABWL & Co. als Datei importiert werden, sondern über GitHub immer aktuell auf Handy und PC sein. Deshalb ist er **fest in die App eingebaut** (wie „Lernen lernen“): [src/content/webdesign/](src/content/webdesign/), eingetragen in `BUILTIN_COURSES` ([store.ts](src/lib/store.ts)). Jeder Push veröffentlicht eine neue App-Version, der Kurs kommt mit dem Update mit.
- **Inhalt:** 30 Kacheln, 90 Seiten, 120 Fragen (~7100 Wörter, 102 KB). Grundlagen aus den Vorlesungen 1–8 **in eigenen Worten** (Web/URI/DNS/HTTP, HTML-Gerüst und Semantik, Formulare, CSS-Selektoren, Kaskade, Box-Modell, Grid, Flexbox, Responsive) und „Dein Labor“ 1–7 mit dem Code der eigenen Abgaben – inklusive der echten Fehler (Inhalte im head, footer nach body, Links ohne li, falscher Dateiname im Link, `align-content: right`, Layout per margin). Jedes Labor steht direkt hinter seinem Thema (`ORDER` in [index.ts](src/content/webdesign/index.ts)).
- **Öffentlich:** Das Repo und die App sind öffentlich. Deshalb keine Folien-Texte oder -Bilder, und die persönlichen Angaben aus den Abgaben (Name, Adresse, E-Mail, Matrikelnummer) sind durch „Max Muster“ ersetzt. Ein Test ([builtin.test.ts](src/lib/builtin.test.ts)) schlägt fehl, falls solche Angaben doch hineingeraten.
- **Fachliche Korrekturen gegenüber den Folien** (im Kurs erwähnt): `label for` verweist auf die `id` (Folie: name); URI = „Uniform“ Resource Identifier (Folie: „Unified“). Nicht übernommen: „PATCH ist idempotent“.
- **Erweitern:** Neue Kacheln in die passende Datei und in `ORDER` eintragen. Kurs-ID `webdesign-ws2627`, Kachel-IDs (`v<Vorlesung>-<n>`, `l<Labor>-<n>`) und **Fragetexte nie ändern**, sonst geht der Lernstand dieser Fragen verloren. Antworten, Erklärungen und Seiten dürfen geändert werden.
- **Oberfläche:** „Inhalte“ spricht jetzt von „eingebauten Kursen“ statt vom Beispielkurs.
- **Geprüft:** `npm test` 164 Tests (5 neu für den Kurs: Import-Prüfung ohne Hinweise, eindeutige IDs und Fragen, Aufbau jeder Kachel, Seitenlänge und Codeblöcke ≤ 12 Zeilen, keine persönlichen Angaben), `npm run build` fehlerfrei. Im Browser (Firefox, 390 px): Karte mit beiden eingebauten Kursen, Kursblatt, Labor-Kachel 2 mit Code-Seite, Auswahl- und Reihenfolge-Frage; keine Konsolenfehler, kein seitliches Scrollen.

### Aufteilung in „Webdesign“ und „World Wide Web“ (16.11.2026)
- **Wunsch des Nutzers:** nicht erst alle Wissens-Kacheln über das Web durcharbeiten müssen, bevor das Programmieren beginnt. Deshalb zwei eingebaute Kurse (beide `group: 'Web'`, stehen auf der Karte beieinander):
  - **Webdesign** (`webdesign-ws2627`, 24 Kacheln): beginnt direkt mit HTML (`v3-1`), dann CSS, Layout und die Labore 2–7. JavaScript folgt später hier.
  - **World Wide Web** (`www-ws2627`, 7 Kacheln): Internet und Web, URI, DNS, HTTP, Methoden/Cookies, Labor 1 und die neue Kachel **„Vom Code zur Seite“** (`w-browser`: statisch/dynamisch, DOM, Layout und Paint, Aufgaben von HTML, CSS und JavaScript).
- **Lernstand zieht mit:** Die sechs umgezogenen Kacheln (`v2-1` … `v2-5`, `l1-1`) waren schon veröffentlicht. [moves.ts](src/lib/moves.ts) (`applyTileMoves`) verschiebt ihren Kachel-Status und ihre Gedächtnis-Stände beim Start einmalig in den neuen Kurs – auch beim Einspielen einer älteren Sicherung; neuere Stände im Zielkurs werden nie überschrieben. Die Liste steht als `MOVED_TILES` in [index.ts](src/content/webdesign/index.ts).
- **Geprüft:** `npm test` 170 Tests (neu: [moves.test.ts](src/lib/moves.test.ts), [builtin.test.ts](src/lib/builtin.test.ts) für beide Kurse), `npm run build` fehlerfrei. Im Browser: alter Lernstand von „Internet und Web“ unter Webdesign → nach dem Neuladen unter World Wide Web (Häkchen auf der Karte), angefangene HTML-Kachel bleibt in Webdesign; keine Konsolenfehler.

### Phase C – Lernmodus fürs Vibe-Coding (16.11.2026)
- Neuer Arbeitsordner **`C:\Users\PCUser\Webdesign`** (außerhalb dieses Repos, kein Git) mit `CLAUDE.md` und `LIESMICH.md`. Claude arbeitet dort nach einer festen Routine: Aufgabe zusammenfassen und nachfragen → Plan mit Begründung → Gerüst mit 1–3 `TODO(du)`-Stellen zum Selbstschreiben → vor dem Neuladen vorhersagen lassen → bei Fehlern erst Hinweise → am Ende zurückerklären lassen (Übung fürs Testat) → `topos-notizen.md` mit Fragen für neue Kacheln. Notfall-Wort „Zeitdruck“: Claude schreibt mehr selbst, erklärt aber trotzdem und stellt 3 Kontrollfragen.
- Die Pfade zu Aufgabenblättern und Folien (Obsidian-Ordner „learn by doing“) stehen in der `CLAUDE.md`, damit Claude die PDFs direkt lesen kann.
- Hier in `CLAUDE.md` steht, wie aus den Notizen neue Kacheln im eingebauten Kurs werden.
- **Nicht geprüft:** Die Routine selbst lässt sich erst beim nächsten echten Labor ausprobieren.

### Phase D – Zurückblättern und Wiederholung nach Kursen (18.11.2026)
Wünsche des Nutzers: in einer Sitzung zurück zum Text oder zur vorherigen Frage; „Wissen stärken“ kursweise statt gemischt; Schilder in der Leiste in der Kursfarbe.
- **Zurückblättern:** Finger von links nach rechts wischen (wie „Zurück“ am iPhone) oder Pfeil oben neben dem ✕. Nach dem Zurückblättern führt Wischen nach links wieder vor, bis zum weitesten Schritt. Logik in [session.ts](src/lib/session.ts) (`furthest`, `back`, `canGoBack`, `canGoForward`, `isRevisit`), Geste in [useSwipe.ts](src/lib/useSwipe.ts) (eigene kleine Funktion, keine Bibliothek).
- **Nur ansehen (entschieden vom Nutzer):** Beantwortete Fragen erscheinen beim Zurückblättern genauso wieder (gleiche Antwort-Reihenfolge, Auswahl, Erklärung, `QuestionSnapshot` in [QuestionCard.tsx](src/components/session/QuestionCard.tsx)), lassen sich aber nicht neu beantworten. „Du lernst …“ und Rückblick sind dann gleich aufgedeckt.
- **Nicht in Prüfungen** (entschieden vom Nutzer): dort weder Pfeil noch Wischen.
- **Geste:** nur Finger/Stift (am PC der Pfeil), nicht in den äußersten 24 px am Rand (dort blättert Safari selbst zurück), nicht auf Codeblöcken und Reglern; senkrecht scrollt die Seite wie bisher (`touch-action: pan-y pinch-zoom`). Ab 22 % der Breite oder schnellem Wischen wird umgeblättert, sonst springt die Karte zurück.
- **Wiederholung kursweise:** `groupByCourse` in [smart.ts](src/lib/smart.ts) – Reihenfolge der Kurse wie auf der Karte (eingebaute zuerst), innerhalb eines Kurses gemischt. Gilt für „Wissen stärken“, fällige Wiederholungen und „Schwierige Fragen üben“. Falsch beantwortete Fragen kommen weiter ganz am Ende noch einmal.
- **Schilder in Kursfarbe:** In Wiederholungsrunden hat jedes Schild oben die Farbe seines Kurses (kräftig = kommt noch, blass = erledigt) auf neutraler Leiste ([SessionProgress.tsx](src/components/session/SessionProgress.tsx)).
- **Geprüft:** `npm test` 173 Tests (neu: Zurück/Vor, offene Wiederholungen nach dem Zurückblättern, kursweise Ordnung), `npm run build` fehlerfrei. Im Browser (Firefox, 390 px hell, 360 px dunkel): Kachel mit Einleitung → Seite → Frage, zurück per Pfeil und per Wischen, wieder vor (gleiche Antwort sichtbar), zu kurzer Wisch bleibt, bis zur Einleitung zurück (Pfeil dann aus); Wiederholung mit zwei Kursen am Stück in zwei Farben; Prüfung ohne Pfeil; keine Konsolenfehler.
- **Nicht geprüft:** echtes Wischen auf dem iPhone (im Test mit nachgestellten Touch-Ereignissen).

### Phase E – Fragen-Varianten und freies Abrufen (18.11.2026)
Wunsch des Nutzers: Die Wiederholungsfragen sollen sich ändern (andere Beispiele, andere Fragen), damit man nicht den Wortlaut auswendig lernt.
- **Kursformat:** Jede Frage kann `variants` haben – 1 bis 5 Fragen beliebigen Typs (keine Seiten, keine verschachtelten Varianten), die dasselbe Wissen anders abfragen ([types.ts](src/lib/types.ts), `QuestionBase`). Der Lernstand gehört zur Hauptfrage: Der Schlüssel entsteht weiter nur aus deren Text, Varianten lassen sich also jederzeit ergänzen, ohne Fortschritt zu verlieren.
- **Reihum:** Beim ersten Lernen der Kachel kommt die Hauptfrage, bei jeder Wiederholung die nächste Variante (Hauptfrage → 1 → 2 → Hauptfrage …). Die zuletzt gezeigte steht als `v` im Gedächtnis-Stand (`CardState.v`). Logik in [variants.ts](src/lib/variants.ts), festgelegt einmal pro Runde (`withPresentation` in [SessionScreen.tsx](src/screens/SessionScreen.tsx)); falsch beantwortete Fragen kommen am Ende in derselben Variante wieder. Gilt für Wiederholungen und Prüfungen.
- **Freies Abrufen (ohne neue Inhalte, wirkt in allen Kursen):** Ab 7 Tagen Stabilität kommt eine Frage jede zweite Wiederholung (ungerade `reps`) als Karteikarte – ohne Antworten zum Wiedererkennen, mit Selbstbewertung und ohne Ratekorrektur. Nur, wo das Sinn ergibt (`recallForm`): Lückentext immer; Auswahl nur bei kurzer Antwort (≤ 6 Wörter, kein Code) und wenn die Frage nicht auf die Antworten verweist („Welche Aussage …“, „folgende“, Verneinungen). Entweder-oder, Stimmt-das und Reihenfolge nie. In Prüfungen nie.
- **Import** prüft Varianten wie Fragen und meldet Fehler mit Ort („Schritt 2 (Frage) › Variante 1: …“), auch offene Codeblöcke. **Claude-Vorlage** bittet um 1–2 Varianten je Frage; README per Skript aktualisiert (Vorlage, Zurückblättern, Abwechslung, Kursformat). Die Suche findet weiter nur die Hauptfrage.
- **Geprüft:** `npm test` 182 Tests (9 neu in [variants.test.ts](src/lib/variants.test.ts)), `npm run build` fehlerfrei. Im Browser (Firefox, 390 px) mit einem Testkurs: vier Runden nacheinander zeigten Hauptfrage → Stimmt-das-Variante → Auswahl-Variante → Hauptfrage, `v` wurde jeweils gespeichert; gefestigte Frage erschien als Karteikarte; keine Konsolenfehler.
- **Noch ohne Varianten:** die eingebauten Kurse und die Studienkurse (Phasen F und G).

### Phase F, Teil 1 – Varianten für „Webdesign“ (18.11.2026)
- **Alle 96 Fragen** des Kurses „Webdesign“ haben eine Variante (HTML, CSS, Layout, Labore 2–7), dazu die 4 Fragen von Labor 1 (Kurs „World Wide Web“, steht in derselben Datei). Varianten fragen dasselbe Wissen an einem anderen Beispiel (andere Selektoren, Breiten, Rechenwerte, Code-Ausschnitte), aus der Gegenrichtung (z. B. „Was gehört **nicht** in den head?“) oder als anderer Fragetyp.
- **Fragetexte, IDs und Seiten unverändert:** Vorher und nachher wurden die Schlüssel aller 139 Fragen der eingebauten Kurse verglichen – alle gleich, der Lernstand bleibt.
- **Test** ([builtin.test.ts](src/lib/builtin.test.ts)): Jede Webdesign-Frage braucht eine Variante, die anders fragt; Codeblöcke in Fragen und Varianten höchstens 12 Zeilen.
- **Geprüft:** `npm test` 183 Tests, `npm run build` fehlerfrei. Im Browser (Firefox, 390 px): Wiederholungsrunde über zwei Kacheln zeigte acht Varianten, auch mit Codeblöcken in Frage und Antworten; kein seitliches Scrollen, keine Konsolenfehler.

### Phase F, Teil 2 – Varianten für „World Wide Web“ und „Lernen lernen“ (18.11.2026)
- **Alle 139 Fragen der eingebauten Kurse** haben jetzt eine Variante: „World Wide Web“ 29 (davon Labor 1 schon in Teil 1), „Lernen lernen“ 14. Inhaltlich nur, was auf den Seiten des Kurses steht (keine neuen Behauptungen).
- **Schlüssel** aller 139 Fragen vorher/nachher verglichen – unverändert. „Lernen lernen“ besteht die Import-Prüfung ohne Hinweise.
- **Test** gilt jetzt für alle eingebauten Kurse: Jede Frage braucht eine Variante, die anders fragt.
- **Geprüft:** `npm test` 183 Tests, `npm run build` fehlerfrei. Im Browser nicht eigens angesehen (gleiche Darstellung wie in Teil 1).

### Phase G – Varianten für die Studienkurse (18.11.2026, privates Repo `kurse/`)
- **Alle 288 Fragen** der Studienkurse haben eine Variante: Konstruktion 75, Fertigungstechnik 133, ABWL 80. Inhaltlich nur Fakten, die in der jeweiligen Kachel stehen (Fragen, Erklärungen, Rückblick); Rechenaufgaben mit neuen Zahlen und Rechenweg in der Erklärung.
- **Technik:** Ein Hilfsskript hat die Varianten direkt in die Zeile der jeweiligen Frage in `kurse/teile/*.json` geschrieben und dabei geprüft, dass sich sonst nichts ändert und jede Kachel genau so viele Varianten wie Fragen bekommt. `kurse/werkzeuge/bauen.mjs` warnt jetzt bei Fragen ohne Variante; die Regel steht in `kurse/LIESMICH.md`.
- **Lernstand:** `bauen.mjs` meldete für alle drei Kurse keine FORTSCHRITT-Warnung – alle Fragetexte und IDs sind gleich. Die neuen `kurse/fertig/*.json` müssen in der App importiert und mit „Ersetzen“ übernommen werden (auf jedem Gerät).
- **Nicht geprüft:** Import der neuen Dateien in der App auf PC und iPhone (macht der Nutzer).

### Sprache überarbeitet: keine Gedankenstriche, keine Verweise, keine Silbentrennung (18.11.2026)
Wunsch des Nutzers: Die vielen Gedankenstriche und Verweise wie „laut Vorlesung“ stören den Lesefluss. Ausdrücklich keine App-Erweiterung, um den Lernstand geänderter Fragen umzuziehen.
- **Silbentrennung aus:** `hyphens: none` im Lesetext ([global.css](src/styles/global.css)). Wörter springen ganz in die nächste Zeile; nur ein einzelnes Wort, das breiter als die Zeile ist, bricht notfalls ohne Strich um.
- **Alle Kurse überarbeitet** (eingebaute und Studienkurse): jeder Satz mit Gedankenstrich oder Verweis einzeln neu formuliert (eingebaut 165, Konstruktion 164, Fertigungstechnik 236, ABWL 148), Zahlenbereiche mit „bis“ (40). Verweise auf Vorlesung, Übung, Folien, Übersichtstabellen und Probeklausur sind raus. Echte Quellen (Normen, Studien, Zeitungen) und die zwei fachlich wichtigen Hinweise, wo die Folie vom Standard abweicht (`label for` und „Uniform“ Resource Identifier), bleiben. Bildnachweise der Studienkurse nur noch mit der eigentlichen Quelle.
- **Fragekarten:** auch die App-Texte auf den Karten ohne Gedankenstrich („Entweder oder“, „Kein Problem, jetzt weißt du es.“).
- **Lernstand:** Bei 24 Hauptfragen änderte sich der Wortlaut (eingebaut 2, Konstruktion 6, Fertigungstechnik 13, ABWL 3). Deren Lernstand beginnt neu; in gelernten Kacheln sind sie sofort fällig. Alle anderen Fragen behalten ihren Stand.
- **Für die Zukunft:** Regeln in der Claude-Vorlage (README per Skript aktualisiert), in [CLAUDE.md](CLAUDE.md) und in `kurse/LIESMICH.md`; [builtin.test.ts](src/lib/builtin.test.ts) prüft die eingebauten Kurse auf Gedankenstriche und Verweise.
- **Geprüft:** `npm test` 184 Tests, `npm run build` fehlerfrei, alle drei Studienkurse mit `bauen.mjs` ohne Fehler gebaut; ein Suchskript über alle sichtbaren Kurstexte findet nur noch die zwei erlaubten Hinweise. Im Browser nicht eigens angesehen.

### Nachlesen aus einer Frage (27.11.2026)
Wunsch des Nutzers: Nach einer Frage in „Wissen stärken“ direkt die Seite lesen können, auf der der Inhalt steht.
- **Knopf „Nachlesen“** mit Buch-Symbol links neben „Weiter“. Er ersetzt nach dem Antworten das dann ausgegraute „Weiß ich nicht“. Gilt in Wiederholungsrunden und beim Lernen einer Kachel, auch beim Zurückblättern, aber nie in Prüfungen.
- **Erst nach dem Antworten** (Empfehlung, vom Nutzer übernommen): Wer vorher nachliest, ruft nicht mehr aus dem Gedächtnis ab, und die Frage würde als gewusst zählen.
- **Welche Seite:** Fragen stehen hinter der Seite, die ihren Inhalt erklärt. Geöffnet wird also die letzte Seite vor der Frage (`sourcePage`, `tilePages` in [model.ts](src/lib/model.ts)). Ein Test prüft, dass jede Frage der eingebauten Kurse eine Seite davor hat. Bei Varianten gilt dieselbe Seite.
- **Ansicht:** [RereadView.tsx](src/components/session/RereadView.tsx) zeigt die Seite innerhalb der laufenden Runde (kein neuer Bildschirm, die Runde bleibt erhalten), immer im normalen Lesemodus. Pfeile neben „Seite x / y“, Wischen und ←/→ blättern durch die Seiten der Kachel. „Zurück zur Frage“, der Pfeil oben, Esc und Enter führen zurück. Die beantwortete Frage erscheint genauso wieder (gespeicherter `QuestionSnapshot`). Die Seitendarstellung ist als `PageArticle` aus [PageView.tsx](src/components/session/PageView.tsx) herausgezogen und wird von beiden genutzt.
- **Geprüft:** `npm test` 189 Tests (5 neu in [reread.test.ts](src/lib/reread.test.ts)), `npm run build` fehlerfrei. Im Browser (Firefox, gebaute App, 390 px hell und 360 px dunkel): eine Kachel komplett gelernt, nach jeder Frage nachgelesen (Seite 1, 2, 3 passend), zurück zur Frage mit erhaltener Antwort; danach eine Wiederholungsrunde mit Nachlesen und Rückweg über den Pfeil oben. Vor dem Antworten gibt es keinen Knopf. Kein seitliches Scrollen, keine Konsolenfehler.
- **Nicht geprüft:** echtes iPhone (Wischen beim Nachlesen).

### Studienkurse verschlüsselt in der App (27.11.2026)
Wunsch des Nutzers: Konstruktion, Fertigungstechnik und ABWL nicht mehr auf jedem Gerät importieren, sondern wie die eingebauten Kurse mit jedem Update bekommen. Weil Repo und App öffentlich sind und die Inhalte nur für den Eigenbedarf gedacht sind, liegen sie **verschlüsselt** in der App (Lösung A, vom Nutzer gewählt; Passwort von Claude erzeugt).
- **Verfahren** ([vault.ts](src/lib/vault.ts)): JSON → gzip → AES-256-GCM, Schlüssel per PBKDF2-SHA-256 mit 600 000 Durchläufen und Zufalls-Salz. Nur eingebaute Web-Crypto (`crypto.subtle`, `CompressionStream`), keine Bibliothek; derselbe Code läuft im Browser und im Werkzeug unter Node. GCM erkennt falsches Passwort und veränderte Dateien. Groß/Klein, Leerzeichen und Bindestriche im Passwort zählen nicht (`normalizePassword`), damit es sich auf dem Handy leicht tippen lässt.
- **Dateien:** `public/studienkurse.bin` (1,7 MB, öffentlich, ohne Passwort unlesbar) und [study.ts](src/content/study.ts) mit dem Fingerabdruck. Beide erzeugt `kurse/werkzeuge/verschluesseln.mjs` aus `kurse/fertig/*.json` und dem Passwort in `kurse/.passwort` (privat, per `.gitignore` ausgeschlossen). Unveränderte Kurse → keine neue Datei. `.gitattributes`: `*.bin binary`.
- **Nicht vorab gespeichert:** Der Service Worker lädt die Datei nicht für alle vorab (wer kein Passwort hat, lädt nichts). Nach dem Freischalten liegen die entschlüsselten Kurse in IndexedDB (Schlüssel `study`: Version, Passwort, Kurse) und sind offline da.
- **Updates:** Bringt ein App-Update einen neuen Fingerabdruck mit, holt die App beim Start im Hintergrund die neue Datei (`?v=<Fingerabdruck>`, also nie eine alte aus dem Browser-Speicher) und entschlüsselt sie mit dem gespeicherten Passwort. Offline: beim nächsten Start.
- **Reihenfolge und Vorrang** ([store.ts](src/lib/store.ts)): eingebaute Kurse, dann Studienkurse, dann importierte. Ein importierter Kurs mit gleicher ID verdeckt weiter einen Kurs der App (wie bisher bei eingebauten). Beim Freischalten und beim Einspielen einer Sicherung werden importierte Fassungen der Studienkurse entfernt; der Lernstand hängt an den IDs und bleibt.
- **Oberfläche:** Inhalte → „Studienkurse“: Passwortfeld und „Freischalten“, danach Liste der Kurse und „Auf diesem Gerät sperren“ (Kurse weg, Lernstand bleibt). In „Deine Kurse“ heißen sie „Studienkurs“. Die Sicherung enthält weder Studienkurse noch Passwort.
- **Geprüft:** `npm test` (neu: [vault.test.ts](src/lib/vault.test.ts), u. a. falsches Passwort, veränderte Datei, Fingerabdruck passt zur Datei; lokal zusätzlich Öffnen mit dem echten Passwort, auf GitHub übersprungen), `npm run build` fehlerfrei, Datei landet in `dist/`, aber nicht im Vorab-Speicher. Im Browser (Firefox, gebaute App, 390 px): ABWL importiert mit gelernter Kachel → falsches Passwort abgelehnt → Passwort in Großbuchstaben mit Leerzeichen freigeschaltet (0,4 s) → drei Studienkurse auf Karte und in der Liste, Import-Kopie entfernt, Lernstand erhalten → Neustart ohne erneutes Laden → veraltete Version wird im Hintergrund ersetzt → Sperren, Lernstand bleibt. Keine Konsolenfehler, kein seitliches Scrollen.
- **Nicht geprüft:** echtes iPhone (Dauer der Schlüsselberechnung, Passwortfeld), GitHub Pages im echten Betrieb.

### Fortschrittsleiste mit vielen Fragen (07.12.2026)
Rückmeldung des Nutzers vom iPhone: Bei „Wissen stärken“ mit vielen Fragen waren die Schilder oben verzogen. Ursache: Alle Zeichen standen gleichzeitig in der Leiste und durften schmaler werden (`flex: 0 1 12px`, mindestens 4 px), die Höhe blieb aber 13 px.
- **Lösung:** Die Zeichen behalten immer 12 px Breite. Passen nicht alle hinein, zeigt die Leiste einen Ausschnitt, der mit dem aktuellen Schritt mitwandert (aktueller Schritt bei etwa 35 % von links, weiches Gleiten). Wo Zeichen ausgeblendet sind, läuft der Rand weich aus (`mask-image`). Passt alles hinein, sieht die Leiste aus wie vorher. Gilt für Kacheln, Wiederholungen und Prüfungen.
- **Kein Zähler** („7 / 20“): vom Nutzer abgelehnt.
- **Dateien:** Rechnung in [progressbar.ts](src/lib/progressbar.ts) (reine Funktion `trackWindow`, Breite und Abstand müssen zu `.marker` in learning.css passen), Leiste in [SessionProgress.tsx](src/components/session/SessionProgress.tsx) misst die Breite per `ResizeObserver`.
- **Geprüft:** `npm test` 210 Tests (6 neu in [progressbar.test.ts](src/lib/progressbar.test.ts)), `npm run build` fehlerfrei. Im Browser (Firefox, gebaute App, 360 px) eine Kachel mit 2 Seiten und 24 Fragen: Anfang, Mitte und Ende zeigen den aktuellen Schritt, alle Zeichen 12 px breit, Ränder blenden passend aus.
- **Nicht geprüft:** echtes iPhone, Wiederholung über mehrere Kurse (gleiches CSS, nur andere Farben).

### Phase K: Fertigungstechnik V6 bis V8 (07.12.2026)
Neue Unterlagen im Studium-Ordner: V6 Spanen mit geometrisch unbestimmter Schneide, V7 Abtragen, V8 Umformen sowie die Musterlösungen zu Übung 3 (Spanen) und Übung 4 (Abtragen). Plan vom Nutzer freigegeben („okay go“), ohne Antwort auf die Zusatzfragen; genommen wurden die Vorschläge: Reihenfolge Fertigungstechnik, Konstruktion, ABWL, und bei ABWL zuerst nur das Neue.
- **Neu:** `ft-06-schleifen-honen-laeppen.json` (v6-1 bis v6-7: Grundlagen, Scheibe Korn/Bindung, Härte/Bezeichnung/Abrichten, Stellgrößen mit Kontaktlänge und Q'w, Flachschleifen, Rundschleifen und spitzenlos, Honen und Läppen), `ft-07-abtragen.json` (v7-1 bis v7-6: Einordnung, EDM-Prinzip und Randzone, Senk-/Draht-/Planetärerosion, Elektroden und Dielektrikum mit Rechenbeispiel Senkzeit/Pinolenweg, ECM, EC-Entgraten und TEM mit Vergleich), `ft-08-umformen.json` (v8-1 bis v8-8: Einordnung, Versetzungen und Kaltverfestigung, Umformgrad, Rekristallisation und Temperaturbereiche, Kaltumformung/Fließpressen, Warmumformung/Gesenkschmieden, Tiefziehen, Biegen/Streckziehen/IHU).
- **Überarbeitet (Übung 3):** neue Kachel v5-6 „Rechnen: Drehzahl, Hauptzeit, Zeitspanvolumen“ mit eigenem SVG; v5-5 Seite zur Räumnadel um das Nachschleifen ergänzt; v5-3 Seite Gleich-/Gegenlauf um den Vorteil des Gegenlaufs bei Zunder ergänzt, dazu eine zweite Variante. Keine Fragetexte oder IDs geändert.
- **Fachlich bewusst nicht übernommen:** Ü3 A10a ordnet „Nuten am Umfang“ dem Schaftfräsen zu, das Folienbild (MTU) zeigt die Schaufelnuten geräumt; die Kachel folgt der Folie. Die Formel für das Einstechen (Ü3 A3c) ist unklar hergeleitet und wurde weggelassen. Folie V8 nennt Zunder als „Fe3O2“; im Text steht nur „Oxidschicht“.
- **Über die Folien hinaus (Lehrbuchwissen):** Schleifbrand, Faustregel „harter Werkstoff, weiche Scheibe“, Ablauf einer Funkenentladung, Rekristallisationstemperatur mit Beispielen in Kelvin (Stahl, Aluminium, Blei), Faserverlauf, Zipfelbildung durch Anisotropie.
- **Bilder:** 53 neue Folienausschnitte (`ft-06-*`, `ft-07-*`, `ft-08-*`), je Kachel mindestens eines; ungenutzte Ausschnitte gelöscht.
- **Geprüft:** `bauen.mjs` ohne Fehler (Hinweis: Kursdatei 10,6 MB statt Ziel 8 MB), keine Gedankenstriche, `verschluesseln.mjs`, `npm test` 210 bestanden (auch der lokale Test mit echtem Passwort), `npm run build` fehlerfrei. Im Browser (Firefox, gebaute App, 390 px) die Kacheln v6-1 und v5-6 als Import geöffnet: Bilder und SVG werden angezeigt, kein seitliches Scrollen, keine Fehler.
- **Nicht geprüft:** alle übrigen neuen Kacheln einzeln in der App, echtes iPhone.

### WebP für alle Studienkurs-Bilder (08.12.2026)
Vom Nutzer freigegeben. Vergleich an einem Bild mit kleiner Schrift: JPEG 60, WebP 60 und WebP 70 ohne sichtbaren Unterschied; gewählt Qualität 70 als sichere Wahl für Fotos und Gefügebilder. Einmaliges Skript (Scratchpad) wandelte 227 JPEGs um (11,7 auf 8,0 MB), passte 224 Verweise in `kurse/teile/*.json` an, prüfte, dass jeder Verweis eine Datei findet, und löschte erst dann die JPEGs (bleiben in der Git-Geschichte des privaten Repos). `bild.py` und `neu_zuschneiden.py` speichern jetzt WebP über Pillow. Die App nimmt jedes `data:image/…` an. `studienkurse.bin` von 10,2 auf 7,8 MB. Im Firefox angezeigt; iPhone braucht iOS 14 oder neuer.

### Phase L: Konstruktion V9 bis V11 (08.12.2026)
- **Neu:** `ko-09-pumpenkolben.json` (v9-1 Schnitt und Bemaßung mit dem Maßfehler in 12,5 mm Höhe, v9-2 Passung Ø35 H7/g6, Rz am Nutgrund, Design for Disassembly und Over-Engineering), `ko-10-maschinenelemente.json` (v10-1 Gewinde als schiefe Ebene und Funktionen, v10-2 Schraubenformen, M4, Festigkeitsklassen, v10-3 Schraube als Zugfeder mit der Espresso-Rechnung 1130 N, 282,5 N, 1000 N, 2112 N und 5632 N, v10-4 Lager), `ko-11-qualitaetssicherung.json` (v11-1 Validierung/Verifizierung und die drei Testsäulen, v11-2 FMEA mit RPZ).
- **Varianten statt neuer Fragen** in alten Kacheln: 7 Pumpenkolben-Varianten an V4 (Reparatur), V5 (Schraffur), V7 (Überbemaßung), V8 (Rz, so glatt wie nötig, Höchstmaß, Mindestspiel). So bleibt der Lernstand, und fertige Kacheln werden nicht „Neu ergänzt“.
- **Über die Folien hinaus:** Perzentil-Erklärung, Wöhlerlinie, hydrodynamisch/hydrostatisch erklärt, Zugfestigkeit 10.9, Feingewinde, Hinweis auf Torsion beim Anziehen. Die FMEA-Beispielzahlen (B 8, A 4, E 5, danach A 2, E 3) sind selbst gewählt.
- **Geprüft:** `bauen.mjs` ohne Fehler und Hinweise, keine Gedankenstriche, keine Verweise auf Vorlesung oder Übung, `verschluesseln.mjs` (8,3 MB), `npm test` 210 bestanden (mit echtem Passwort), `npm run build` fehlerfrei. Im Browser (Firefox, 390 px) v9-1 und v11-2 geöffnet: Bilder da, kein seitliches Scrollen, keine Fehler.
- **Nicht geprüft:** übrige neue Kacheln einzeln, iPhone.

### Phase M: ABWL Themenblock 4 und 5 (08.12.2026)
- **Neu:** `bwl-04-innovationsmanagement.json` (v4-1 Kondratieff, Fehlprognosen, Ziele und F&E-Intensität; v4-2 Phasen von der Theorie zur Innovation, Schrittmacher-, Schlüssel-, Basistechnologien, Produkt- und Prozessinnovation; v4-3 S-Kurve, Innovationstiming mit Porter-Bezug am Beispiel Aspirin und Generikum, Technologiebeschaffung; v4-4 VW-Passat-Fall, Lasten- und Pflichtenheft, Projektstruktur, Simultaneous Engineering; v4-5 Ideengewinnung, Ingmar Hoerr, Eisbergmodell, Merkmale der Innovationskultur) und `bwl-05-organisation.json` (v5-1 Definition, Substitutionsgesetz, Leitungsspanne und -tiefe; v5-2 Formen, funktional, divisional; v5-3 Matrix, Tensor, Holding, Schaeffler; v5-4 Ablauforganisation, Kern- und Unterstützungsprozesse, Order-to-Cash, IKS-Prinzipien; v5-5 Prozessziele, sechs Gestaltungsmöglichkeiten, UND/ODER/XOR).
- **Über die Folien hinaus:** Erklärungen aus Vahs/Schäfer-Kunz 2025 (Kap. 14 und 7), dazu die vier IKS-Prinzipien (Transparenz, Vier-Augen, Funktionstrennung, Mindestinformation), XOR, Post-it-Beispiel bei 3M, BioNTech als Beispiel für parallele Entwicklung. Folienfragen ohne Lösung (Leitungsspanne bei KPMG, Siemens-Gliederung) wurden allgemein beantwortet, nicht mit erfundenen Zahlen.
- **Bilder:** 22 Folienausschnitte (`bwl-04-*`, `bwl-05-*`), rote Fragestempel weiß übermalt.
- **Geprüft:** `bauen.mjs` ohne Hinweise zu den neuen Kacheln, keine Gedankenstriche oder Verweise, `verschluesseln.mjs` (9,0 MB), `npm test` 210 bestanden, `npm run build` fehlerfrei, v4-3 und v5-5 im Firefox (390 px) ohne Fehler.
- **Nicht geprüft:** übrige Kacheln einzeln, iPhone.

### Phase N: Zuordnen und Pyramide (08.12.2026)
Wunsch des Nutzers: Bei Aufgaben wie der Bedürfnispyramide nach Maslow die Einträge wirklich in eine Pyramide einordnen. Entscheidungen: beide Bausteine, Prüfen erst am Ende, gleich in weitere Kacheln einbauen.
- **Datenformat** ([types.ts](src/lib/types.ts)): `OrderStep.shape?: 'pyramid'` (Eintrag 0 = unterste Stufe). Neu `SortStep` (`type: 'sort'`, `question`, `groups` 2 bis 6, `items` 3 bis 8 als `{ text, group }`, `shape?`, `explanation?`). Import prüft Anzahl, leere und doppelte Einträge, Gruppennummer und `shape` mit verständlichen Meldungen ([importer.ts](src/lib/importer.ts)).
- **Wertung** ([model.ts](src/lib/model.ts)): `sortCorrect` (alles in der richtigen Gruppe), `orderCorrect`; `correctLabel` nennt die Lösung je Gruppe; `guessChance` 0 (keine Ratekorrektur).
- **Darstellung:** [Levels.tsx](src/components/session/Levels.tsx) zeichnet Stufen. Als Pyramide: `flex-direction: column-reverse`, jede Stufe ein Trapez per `clip-path`, Breiten aus `pyramidLevel` in [pyramid.ts](src/lib/pyramid.ts) (Grundkante 100 %, Spitze 50 %, gerade Flanken), Innenabstand so groß wie die Schräge, Schrift passt sich über `cqi` der Breite an. Ohne Form: Fächer als Ablagefläche; zwei Gruppen stehen nebeneinander, wenn kein Wort länger als 13 Zeichen ist (`sideBySide`), sonst untereinander (Silbentrennung ist aus).
- **Bedienung** ([QuestionCard.tsx](src/components/session/QuestionCard.tsx)): Zuordnen zeigt einen Stapel (nächste Karte, dahinter angedeutet die übrigen). Stufe antippen legt die Karte hinein, Kärtchen antippen legt es zurück. Tastatur: 1 bis 6 = Gruppe, Rücktaste = letzte zurück, Enter = Prüfen. Nach dem Prüfen grün/orange je Kärtchen und „So gehört es:“ je Gruppe. Reihenfolge als Pyramide wächst von unten. Zurückblättern stellt die Zuordnung wieder her (`placement` im Snapshot).
- **Vorlage und README:** Typ `sort` und `shape` in [claude-template.ts](src/content/claude-template.ts), README per Skript aktualisiert, Format-Abschnitt ergänzt.
- **Inhalte (privates Repo):** ABWL v1-4 Maslow als Zuordnen-Pyramide (Variante Werbeslogans) und die alte Reihenfolge-Variante als Pyramide; v23-1 Rechtsformgruppen, v24-1 Richtung der Verbindung, v4-2 Produkt/Prozess, v5-2 funktional/divisional. Fertigungstechnik v1-2 DIN-8580-Hauptgruppen, v4-1 bestimmte/unbestimmte Schneide, v8-1 Beanspruchung beim Umformen, v8-4 kalt/halbwarm/warm, dazu Zuordnen-Varianten (Stell-/Prozess-/Wirkgrößen, statisch/dynamisch, massiv/Blech). Konstruktion v1-1 Konstruktionsarten, v5-2 Linienarten, v7-2 Toleranzgruppen, v8-2 Passungsarten. Jede neue Frage mit einer Variante. Fertige Kacheln zeigen dadurch „Neu ergänzt“.
- **Geprüft:** `npm test` 219 bestanden (neu: Import, Wertung, Pyramidenform, Spaltenregel), `npm run build` fehlerfrei, `bauen.mjs` für alle drei Fächer ohne neue Hinweise, `verschluesseln.mjs` (9,0 MB). Im Firefox (360 und 390 px): alle 30 Zuordnen- und Pyramidenfragen der Studienkurse richtig beantwortet, keine Fehler, kein seitliches Scrollen; falsche Antwort, Tastatur, Zurücklegen und Zurückblättern geprüft.
- **Nicht geprüft:** iPhone (Antippen der schrägen Stufenränder, Schriftgröße in der Spitze), Prüfungsmodus mit Zuordnen-Fragen im Browser.

### Phasen O und P: Zusammenfassung Konstruktion, Übung 6 Fertigungstechnik (11.12.2026)
- **Abgleich zuerst:** Die Zusammenfassung (59 Folien) wiederholt fast nur Vorhandenes. Neu waren der durchgespielte Summit Shot (Konzept A und B im Morphologischen Kasten, Pugh-Matrix mit K.O.-Phase) und die Aufgabe Ø 30 g5 ohne Lösung. Die Theoriefragen aus Ü6 deckte ft-08 schon ab (Fließkurve, Rekristallisation, Vor- und Nachteile je Temperatur, Rückfederung, Streckziehen, IHU mit Nachschieben, Tiefziehfehler). Gefehlt haben die Rechnungen.
- **Konstruktion:** neue Teildatei `ko-12-summit-shot.json`, Kachel `v12-1` „Anwendung: Vom Lastenheft zum Siegerkonzept“ (5 Seiten, 702 Wörter, 6 Fragen, darunter zwei Zuordnen-Fragen: Arbeitsschritt zu DMADV-Phase, Teillösung zu Teilfunktion). Bilder: Anforderungsliste, Kasten mit Konzeptpfaden, Pugh-Matrix (Folien 13, 16, 17). Konzept A = Metallsieb, Bajonett, Silikon, Handhebel; B = Filterkorb, Schraubgewinde, Gummi-O-Ring, Drehkurbel (aus dem vergrößerten Folienausschnitt abgelesen). In `v8-2` neue Seite und Frage Ø 30 g5 vor der Abschlussfrage (Kachel jetzt 818 Wörter); die ISO-Werte (g = −7 µm, IT5 = 9 µm im Bereich über 18 bis 30 mm) stehen in keiner Unterlage, passen aber zu f6 = −20/−33 auf der Folie. Die Klausurinfos stehen in FORTSCHRITT.md, nicht im Kurs.
- **Fertigungstechnik:** `v8-9` Rechnen: Fließpressen und Stauchkraft (Filtergehäuse h₀ = 18,6 mm, φr −3,7, φt 0,7, φz 3,0 mit Summe null, Bolzen h₀ 22,0 mm und φ = 1,39 > φVB 1,0, Stauchen 300 kN kalt und 75 kN warm). `v8-10` Rechnen: Tiefziehen (d₀ = √(d² + 4dh) mit 132,3 und 160 mm, β = 2,0, FN = 7,4 kN, Fehler mit Abhilfe als Zuordnen-Frage). Grenzziehverhältnis und Weiterzug ergänzend aus Lehrbuchwissen, ohne Zahlenwerte. Drei eigene SVG-Schaubilder.
- **Geprüft:** `bauen.mjs` für Konstruktion und Fertigungstechnik ohne neue Hinweise, keine Gedankenstriche oder Verweise, `verschluesseln.mjs` (9,2 MB), `npm test` 219 bestanden (mit echtem Passwort), `npm run build` fehlerfrei. Firefox mit gebauter App: alle 33 Zuordnen- und Pyramidenfragen bei 360 px richtig gewertet, die vier betroffenen Kacheln im Modus „Nur lesen“ bei 390 px ohne Fehler und ohne seitliches Scrollen, SVGs werden angezeigt.
- **Nicht geprüft:** iPhone; Antworten der Auswahlfragen einzeln im Browser.

### Fällige zuerst (15.12.2026)
- **Gebaut:** `pickForReview` (smart.ts) nimmt nur fällige Fragen (gefährdet oder vor einer Prüfung offen), solange es welche gibt; sonst wie bisher die schwächsten. Gilt für Kursblatt, Wissensbank und „Schlau lernen“. Die Runde heißt dann „Fällige Wiederholungen“ (Feld `due` in der Sitzung). Am Ende: „Nächste fällige (N)“, solange noch etwas fällig ist, sonst „Alle fälligen Fragen erledigt.“ und „Weiter stärken“.
- **Geprüft:** `npm test` 220 bestanden (neuer Test: nur fällige, mehr fällige als eine Runde, nichts fällig), `npm run build` fehlerfrei. Nicht im Browser geprüft.

### Phase Q1: Schwierigkeitsstufen (15.12.2026)
- **Gebaut:** Typen `Level`, `AdvancedLevel`, `Tile.advanced`, `QuestionBase.level`, `LearnState.levels`. In model.ts `advancedQuestions`, `tileQuestionAt` (schwere Fragen zählen hinter `steps` weiter, damit `QuestionRef.step` sie ansprechen kann), `courseComplete`, `hasAdvanced`, `chosenLevel`, `levelChoosable`, `levelQuestions`, `newAdvanced`. `learnedCards` und `tileMastery` nehmen beantwortete schwere Fragen bis zur gewählten Stufe; `pickForReview` mischt neue ein (Platz `max(⌈Runde/3⌉, Runde − bekannte)`, Stufe 2 vor 3), `pickForExam(course, n, random, learn)` nimmt die Stufe mit. `setCourseLevel` im Store; Zurücksetzen löscht die Stufen, Kurs löschen seine Stufe. Sanitize behält nur 2 und 3. Import prüft `advanced` (nur Fragen, `level` 2 oder 3, Varianten erlaubt). Oberfläche: Leiste im Kursblatt (mit Hinweis und „Wissen stärken (N neue Fragen)“) und je fertigem Kurs in der Wissensbank.
- **Entschieden:** Die gewählte Stufe gilt weiter, wenn der Kurs neue Kacheln bekommt; neue schwere Fragen kommen dann erst wieder, wenn alles fertig ist. Zurück auf „Grundlagen“ lässt schwere Fragen ruhen (nicht in Wiederholung, nicht in der Säulenhöhe).
- **Geprüft:** `npm test` 231 bestanden (8 neue Tests Stufen, 3 Import, Sicherung mit Stufen), `npm run build` fehlerfrei. Firefox 390 px mit Testkurs: Leiste im Kursblatt und in der Wissensbank, Hinweistexte, Zähler, Runde auf „Anwenden“ bringt die drei Fragen der Stufe 2 und keine der Stufe 3, kein seitliches Scrollen. Nicht geprüft: iPhone.

### Phase Q2: Neue Fragetypen (15.12.2026)
- **Gebaut:** Typen `NumberStep`, `MultiStep`, `MatchStep`, `EstimateStep`, `HotspotStep`, `CaseStep`. Reine Auswertung in answers.ts (`parseNumber` mit Komma/Punkt/Tausendern, `numberCorrect` mit Toleranz 1 % als Vorgabe, `multiCorrect`, `matchCorrect`/`matchPlace`/`matchSelect`, `estimateValue`/`estimatePosition` linear und logarithmisch auf 3 gültige Ziffern, `estimateAccept` ±5 % der Skala als Vorgabe, `hotspotCorrect` mit Radius in Bildbreite, Entwurf `Draft` mit `draftReady`/`draftCorrect`). Fragekarte: Entwurf und „Prüfen“ für die neuen Typen, Rückblättern zeigt den Entwurf, Fallstudie mit eingebetteten Teilkarten (`embedded`, `partLabel`, `nextLabel`). Tastatur: Ziffern bei Mehrfachauswahl und Paaren, Enter prüft, Pfeile am Regler. `guessChance`: mehrere richtige 1/(2ⁿ−1), Schätzen = Breite des Bereichs, Fallstudie = Produkt der Teile. Import mit Fehlermeldungen je Typ; Claude-Vorlage und README beschreiben die Typen.
- **Geprüft:** `npm test` 245 bestanden (12 Auswertung, 2 Import), `npm run build` fehlerfrei. Firefox 390 px: alle sechs Typen einmal richtig und einmal falsch beantwortet, Rückmeldungen und Lösungen stimmen, keine Fehler in der Konsole; Fallstudie war 18 px zu breit (Knöpfe ohne Umbruch), behoben und nachgemessen; Zurückblättern zu beantworteter Fallstudie und Mehrfachauswahl zeigt den gespeicherten Stand. Nicht geprüft: iPhone (Zahlentastatur, Regler, Antippen im Bild).

### Phase R1: Schwere Fragen Konstruktion (16.12.2026)
- **Gebaut:** 110 schwere Fragen in `kurse/schwer/ko-01` bis `ko-12` (Agent A: ko-01 bis ko-05, 60 Fragen; Agent B: ko-07 bis ko-12, 50 Fragen). Gegenseitige Prüfung: alle Rechnungen nachgerechnet, ISO-286-Werte geprüft; geändert wurden 5 Schätzfragen (Reglermitte lag im richtigen Bereich), eine Erklärung (8,8 mm² statt „8,8“), Absätze in Fallstudien, das Windrad-Beispiel in v3-4; drei zu leichte Schätzfragen (v2-2, v4-1, v4-2) und eine Stimmt-das-Expertenfrage (v8-1) ersetzt. Kachel v9-1 korrigiert: In der Lösungszeichnung reichen die 15 mm bis zur Unterkante der Querbohrung (Mitte bei 20 mm). App: Knopf ± an der Zahleneingabe. `bauen.mjs`: Ordner `schwer`, Warnung bei geschenkten Schätzfragen.
- **Geprüft:** `bauen.mjs` ohne Fehler und Hinweise, Stilprüfung ohne Befund, Stichprobe H7/f7 und H7/r6 nachgerechnet, alle 220 Fragen (mit Varianten) in Firefox bei 360 px ohne Fehler und ohne zu breite Inhalte gezeigt, `npm test` 246 bestanden (mit echtem Passwort), `npm run build` fehlerfrei. Nicht geprüft: iPhone; die Fragen inhaltlich einzeln durch den Nutzer.

## Erweiterung 18.12.2026: S1 bis S3 (Bilder, Kachel stärken, Lösungsbild)

- **Analyse:** Probeklausur Fertigungstechnik (2019, 120 Punkte): Nennen/Erläutern rund 40 %, Skizzieren und in Bilder eintragen rund 25 %, Rechnen rund 18 %, Verfahren wählen und begründen rund 17 %. Der Stoff steckt fast ganz im Kurs, aber 230 von 269 Fragen sind Wiedererkennen, nur 7 Karteikarten. Lücken: Trennebene beim Handformen (8 Punkte, im Kurs einmal erwähnt), Wälzprofilieren (fehlt).
- **S1:** `TextStep.imageAfter` (Bild nach Absatz n, PageView klemmt auf den letzten Absatz), Importer prüft ganze Zahl ab 1 und speichert 1 nicht. `bauen.mjs` setzt es auf den ersten Absatz, der Bild, Abbildung, Grafik, Schaubild, Skizze, Diagramm oder Foto nennt. Geprüft mit Scratchpad-Skript `bild-verschoben.mjs` (zeigt jeden verschobenen Satz). Von Hand: Teppichfalte (ft v8-2) nach Absatz 3, Ishikawa (ko v2-4) nach Absatz 2, LCA (ko v4-2) „im Bild oben“ zu „wie das Bild zeigt“.
- **S2:** `pickForTile` und Knopf „Wissen stärken“ bei fertigen Kacheln (Hauptknopf; bei „Neu ergänzt“ bleibt „Erneut lernen“ Hauptknopf). Am Ende „Noch eine Runde“ für dieselbe Kachel.
- **S3:** `RecallStep.answerImage`, erscheint im Antwortfeld (Großansicht wie auf Seiten), Hinweis „Skizziere oder schreib die Antwort erst auf Papier“. Claude-Vorlage und README beschreiben beide Felder.
- Geprüft: 249 Tests, `npm run build`, Firefox mit Testkurs (Scratchpad `kachel-staerken.mjs`): Bild nach Absatz 2, Kachelrunde nur mit Fragen der Kachel, Lösungsbild sichtbar, keine Konsolenfehler.

## Aus FORTSCHRITT.md übernommen (18.12.2026)

Diese Berichte standen bis zum 18.12.2026 nur in FORTSCHRITT.md (wortgleich übernommen).

- **H fertig:** Lernzeit heute (Karte, Wissensbank, Ende der Sitzung; abgebrochene Kacheln zählen jetzt mit). Kompass dreht je Antippen 90° im Uhrzeigersinn (N = Norden). „Erneut lernen“ (Modus `relearn`, zählt wie Wiederholung) und „Nur lesen“ im Kursblatt; geschätzte Dauer je Kachel (`tileStats().minutes`, 180 Wörter/min + 25 s je Frage). Fragen ohne Gedächtnis-Stand in fertigen Kacheln kommen **nicht** mehr sofort in die Wiederholung: Kachel zeigt „Neu ergänzt“ (`addedQuestions` in model.ts), „Schlau lernen“ und Kursblatt schlagen sie vor neuen Kacheln vor.
- **I fertig:** Großansicht für Bilder ([ImageViewer.tsx](src/components/session/ImageViewer.tsx), Rechnung in [zoom.ts](src/lib/zoom.ts)): Zwei-Finger-Zoom, Doppeltippen, Mausrad, Escape. Im Firefox geprüft, Touch-Gesten noch nicht auf dem iPhone. `bauen.mjs` nimmt jpg, png, svg, webp. 8 zu knapp geschnittene Folienbilder neu geschnitten (`kurse/werkzeuge/neu_zuschneiden.py`).
- **J teilweise:** Regeln angepasst (Claude-Vorlage + README, LIESMICH, CLAUDE.md, Hinweis „lange Seite“ ab 220 Wörtern, `bauen.mjs` prüft 400 bis 800 Wörter je Kachel). Ausgebaut: **Konstruktion komplett** (23 Kacheln, 126 Fragen, 75 Bilder), **Fertigungstechnik komplett** (36 Kacheln, 170 Fragen, 99 Bilder; V3 bis V5 am 04.12.2026). Werkzeug: `node werkzeuge\ausbau.mjs <plan.json>` übernimmt alte Fragen per `{"alt": n}` unverändert (immer auf die unveränderte Teildatei anwenden, sonst vorher `git checkout teile\<datei>`), `node werkzeuge\uebersicht.mjs <teil.json> [kachel] [--text]` zeigt den Stand. Die Folien-PDFs liegen unter `Desktop\learn by doing\learn by doing\Studium\1 Semester 2026,27\<Fach>\Vorlesungen`.
- **Neue Fragekarte (09.12.2026, noch nicht gebaut und getestet):** Weg vom Kinnu-Look. Ruhige Karte (`--surface`) mit Kursfarbe nur als Kante oben, dahinter aufgefächerter Stapel (höchstens 2 Karten, `remaining` aus SessionScreen), Kopfzeile „Frage … noch N“. Antworten und Knöpfe sind Tasten mit Schatten, der beim Drücken verschwindet; beantwortet liegen sie flach. Ziffer im Sechseck je Antwort (= Taste auf der Tastatur). CSS als eigener Block am Ende von learning.css (überschreibt die alten Weiß-auf-Kursfarbe-Regeln, die später aufgeräumt werden können). Leseseiten und „Du lernst …“ noch im alten Stil. Plan für echtes 3D der Karte (WebGL) folgt auf Wunsch.

### S4/S5: Fertigungstechnik im Klausurstil (18. und 19.12.2026)
- **S4:** Klausuranalyse `kurse/klausur/fertigungstechnik.md` (Aufgabenarten mit Anteil, Arbeitsanweisungen, alle Aufgaben aus Probeklausur, Ü1 bis Ü4, Ü6 und Labor 3 nach Kachel). `bauen.mjs` liest `klausur/<präfix>*.json` und hängt die Fragen hinten an die Schritte der Kachel (gleicher Lader wie `schwer/`, Ausgabe „N im Klausurstil“).
- **S5:** Zwei Agenten (A: ft-01 bis ft-04, 53 Fragen; B: ft-05 bis ft-08, 68 Fragen), jede Frage mit einer Variante. 71 Karteikarten (18 mit eigener Lösungsskizze als SVG, eine als Folienausschnitt), 22 Fallstudien, dazu Zahl, Zuordnen, Paare, mehrere richtig. Auftrag als Vorlage im Scratchpad `auftrag-klausur.md`; SVGs mit `svg-ansehen.mjs` gerendert und angesehen.
- **Gegenprüfung:** A fand in Bs Skizze `ft-05-raeumen-loesung.svg` die Spanflächen der Zähne auf der falschen Seite (korrigiert). B fand in As Dateien keinen Fehler. Selbst geprüft: Trennebenen der vier Gusswerkstücke (alle senkrecht, Werkstück 1 an der Rückseite), EDM-Bohrzeit 23,46 min, Skizzen SL-Anlage und Tiefziehen.
- **App:** `.q-options` mit `grid-template-columns: minmax(0, 1fr)`, weil „Minimalmengenschmierung“ die Antwortliste 11 px über die Karte schob. Ohne Silbentrennung bricht ein solches Wort im Notfall ohne Bindestrich um.
- **Geprüft:** `bauen.mjs` ohne Fehler (390 Fragen, 121 im Klausurstil), Stilprüfung `stilcheck-klausur.mjs` ohne Befund, alle 242 Fragen und Varianten mit `alle-klausur.mjs` in Firefox bei 360 px (Karteikarten aufgedeckt, 17 Lösungsbilder geladen), keine Konsolenfehler, 249 Tests. Nicht geprüft: iPhone.
- **Bewusst offen:** Wälzprofilieren (Einordnung nicht belegt), Gasdruckbehälter (Zeichnung fehlt, keine Lösung), Labor 3 außer Turbinenscheibe (keine Musterlösungen). Handformen folgt der Folie (Dauermodell), die Beispielzeile der Probeklausur sagt „verlorene Modelle“.

### Kurs pausieren (23.12.2026)
- **Wunsch:** einen ganzen Kurs ausgrauen, damit er bei „Schlau lernen“ und „Wissen stärken“ nicht drankommt (z. B. Konstruktion nach der Klausur).
- **Gebaut:** `LearnState.paused` (Kurs-IDs), `isPaused` und `activeCourses` in model.ts, `setCoursePaused` in store.ts (`deleteCourse` räumt mit auf), sanitize nimmt nur Texte und entfernt Doppelte. smart.ts: `learnedCards`, `pickNewAdvanced` und `newAdvancedCount` lassen pausierte Kurse ohne `courseId` weg, `planSmartSession` arbeitet nur mit aktiven Kursen (auch angefangene, ergänzte und neue Kacheln). Karte und Kursblatt in `PAUSED_COLOR`, Hinweis unter dem Titel, Abschnitt „Pause“ mit „Kurs pausieren“ / „Kurs fortsetzen“.
- **Geprüft:** 251 Tests (neu: „Kurs pausieren“ mit Fällig, Stärken, Schlau lernen, ausdrücklich gewähltem Kurs; Sicherung mit `paused`), `npm run build`, Firefox: Karte grau, Kursblatt grau mit Hinweis, Umschalten wird gespeichert, keine Konsolenfehler. Nicht geprüft: iPhone.

### Schwierigkeit wächst mit dem Können (25.12.2026)
- **Wunsch:** keine Leiste, die erst nach dem ganzen Kurs erscheint; schwerere Fragen sollen dazukommen, sobald man genug gelernt hat, gemischt mit den einfachen.
- **Gebaut:** `unlockedLevel`, `newAdvanced`, `examQuestions` und `UNLOCK` in mastery.ts (Anwenden ab 0,3, Experte ab 0,5 Beherrschung der Kachel). `learnableQuestions` in model.ts (Grundfragen plus schon beantwortete schwere) ersetzt `levelQuestions`. Entfernt: `chosenLevel`, `levelChoosable`, `courseComplete`, `setCourseLevel`, `learn.levels` (sanitize verwirft alte Werte), LevelControl.tsx samt CSS. Kursblatt: Hinweis „N schwerere Fragen sind freigeschaltet“ und Stufe in der Kachelzeile („Gefestigt · Anwenden“); Wissensbank: Hinweis statt Leiste. Claude-Vorlage, README und kurse/LIESMICH angepasst.
- **Geprüft:** 252 Tests (Gruppe „Schwierigkeitsstufen“ neu: Schwellen, je Kachel ohne fertigen Kurs, ein Drittel gemischt, Experte, fällige Runde ohne Neues, Bremse nach Fehlern, Prüfung, Kachel stärken), `npm run build`, Firefox mit Testkurs (Kursblatt-Texte, Runde mit genau einer schweren Frage aus der gefestigten Kachel, Wissensbank ohne Leiste, keine Konsolenfehler). Nicht geprüft: iPhone.

### ABWL Themenblock 1b aus Moodle-Fragen (25.12.2026)
- **Vorgehen** (Muster für alle weiteren Themenblöcke): Der Nutzer macht Screenshots der Moodle-Fragen (Win + Druck, Test nicht abgeben). Jede Frage bekommt eine Antwort mit Lösungsweg aus Folien und Buch, auch wenn der Nutzer sie selbst nicht kennt. Gleiche Frage wie eine vorhandene → Variante (`"variantOf"` in `kurse/klausur/…json`, neu in `bauen.mjs`), neues Wissen → neue Frage hinten an der Kachel, fehlendes Wissen → neue Seite. Musterantworten folgen dem Operator (Nennen: Stichworte, Erläutern: Sätze mit Beispiel, Erörtern: Pro, Contra, Urteil).
- **Gebaut:** 12 neue Fragen, 4 Varianten, Seite „Wert und Preis“ (v1-4), neue Kachel `v1-7` „Was Prüfungsfragen verlangen“. ABWL jetzt 38 Kacheln, 133 Fragen.
- **Geprüft:** `bauen.mjs` ohne Fehler, Stilprüfung ohne Befund, alle 74 Fragen und Varianten der Themenblock-1-Kacheln in Firefox bei 360 px ohne Probleme, 252 Tests. Nicht geprüft: iPhone.

### R2: Schwere Fragen Fertigungstechnik (25.12.2026)
- **Gebaut:** 208 schwere Fragen in `kurse/schwer/ft-01` bis `ft-08` (Agent A: ft-01 bis ft-04; Agent B: ft-05 bis ft-08), 132 Anwenden und 76 Experte, je Kachel 3 bis 4, jede mit Variante. Typen: 46 Fallstudien, 35 mehrere richtig, 26 Zahl, 24 Zuordnen, 23 Auswahl, 18 Paare, 9 Reihenfolge, 9 Schätzen, Rest klassisch; kein Bild-Antippen (keine sicher bestimmbaren Stellen). Auftrag als Vorlage im Scratchpad `auftrag-schwer-ft.md`: über Grundfragen und Klausurfragen hinausgehen, keine Dopplungen.
- **Gegenprüfung:** B korrigierte in As Gießen-Fragen eine Dopplung mit `klausur/` (v3-3, jetzt Schwindmaß aus dem Probeabguss), eine unbelegte Antwort (v3-6 Kernmarke) und einen Widerspruch (v3-11 Rippe). A korrigierte in Bs Dateien drei Dopplungen mit `klausur/` (v5-6 Aufbohren, v6-2 cBN, v8-4 Kupfer), eine unbelegte Zuordnung (v7-6 Teile mit Dichtung), eine Erklärung (v7-1), eine erfundene Faustregel (v8-4) und machte bei v8-9 klar, warum dort mit der Endfläche gerechnet wird (frei gestauchter Zylinder, anders als die konstante Stempelfläche der Kachel). Selbst: Kernauftrieb (v3-6) und Kienzle aus zwei Messungen (v4-4) nachgerechnet; v5-6 „Reicht die Spindelleistung?“ auf neue Zahlen umgestellt, weil sie dasselbe Ergebnis wie v4-4 hatte.
- **Offen (Ermessen):** IHU-Beispiele Abgasrohr und Abgaskrümmer (v8-8), Eckenradius erhöht Passivkraft (v5-2), weiche Werkstoffe und härtere Scheibe (v6-3) folgen Lehrbuch und Faustregel der Kachel. Kursdatei Fertigungstechnik 8,1 MB (Richtwert 8 MB).
