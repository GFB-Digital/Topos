# ΤΟΠΟΣ (Topos) – Projektplan

> **Umbenannt am 13.11.2026:** Die App heißt jetzt **ΤΟΠΟΣ** (griechisch für „Ort“, lateinisch geschrieben „Topos“; vorher Locus, davor Leenli). Überall, wo der Name sichtbar ist (Seitentitel, Name unter dem Icon, Überschriften in der App), steht **ΤΟΠΟΣ** in griechischen Großbuchstaben. Wo nur lateinische Buchstaben gehen (Paketname, Dateinamen), heißt sie „Topos“.
>
> Der Ordner heißt `C:\Users\PCUser\Topos` (bis 13.11.2026 `Locus`), das GitHub-Repo heißt `GFB-Digital/Topos` (die App liegt unter `https://gfb-digital.github.io/Topos/` und muss auf den Geräten neu installiert werden). Interne Speicher-Schlüssel bleiben `leenli…`, damit kein Lernstand verloren geht.
>
> **Umgesetzt (13.11.2026):** sichtbarer Name im Code ist ΤΟΠΟΣ, Icons aus dem Logo (siehe FORTSCHRITT.md). Repo ist umbenannt in `GFB-Digital/Topos`, App unter https://gfb-digital.github.io/Topos/.
>
> **Logo:** Weißer 3D-Tempel mit rotem Punkt im Giebel auf Basaltgrau (RAL 7012, `#575D5E`), darüber der Schriftzug ΤΟΠΟΣ.

Du baust mit mir meine Lern-App „ΤΟΠΟΣ“. Ich bin Anfänger, arbeite auf Windows in VS Code im Ordner C:\Users\PCUser\Topos (mit GitHub verbunden: GFB-Digital/Topos, früher Locus, Branch main). Node.js, Git und VS Code sind installiert. Erkläre Terminal-Befehle kurz und für Windows (PowerShell).

## Ziel
Eine Lern-App wie Kinnu: Lektionen bestehen aus kurzen Leseabschnitten, nach jedem Abschnitt kommt eine Frage. Besonderheit: Jeder Leseabschnitt kann normal ODER mit einem Speed-Reader gelesen werden (wie spreeder.com, aber besser). Ich will beliebig viele eigene Inhalte importieren, die ich mir von Claude als JSON erstellen lasse.

Läuft auf PC, iPhone und iPad als installierbare Web-App (PWA, „Zum Home-Bildschirm“). Alles muss so gebaut sein, dass ich später ohne Umbau mit Capacitor eine echte App für App Store und Play Store daraus machen kann. Keine Synchronisierung, kein Login, kein Server: alles lokal und offline.

## Technik
- React + TypeScript + Vite
- vite-plugin-pwa (Manifest, Service Worker, offline, Icons 192/512/maskable, apple-touch-icon)
- Speicherung lokal in IndexedDB (kleiner eigener Wrapper oder idb-keyval, keine schweren Abhängigkeiten)
- Kein Router-Paket nötig, einfache Ansichts-Steuerung per State reicht
- Keine externen Schriften oder CDNs (muss offline gehen), Systemschriften verwenden
- Capacitor-tauglich: Mobile first, Touch statt Hover, große Tippflächen, Safe Areas (env(safe-area-inset-*)), viewport-fit=cover, keine reinen Browser-APIs, die in einer App-Hülle fehlen
- Script `npm run dev:handy` (vite --host), damit ich die App im selben WLAN auf dem iPhone testen kann
- Gesamte Oberfläche auf Deutsch

## Datenformat (JSON)
Kurs → Lektionen → Schritte. Schritt-Typen:
- `{ "type": "text", "title"?: string, "text": string }` – Absätze mit \n\n getrennt
- `{ "type": "choice", "question": string, "options": string[], "answer": number, "explanation"?: string }` – answer = Index der richtigen Option; die App mischt die Optionen beim Anzeigen
- `{ "type": "truefalse", "statement": string, "answer": boolean, "explanation"?: string }`

Kurs: `{ "id", "title", "emoji"?, "description"?, "lessons": [{ "id", "title", "steps": [...] }] }`

Fehlende Lektions-IDs automatisch ergänzen. Beim Import gründlich prüfen und verständliche deutsche Fehlermeldungen zeigen (welcher Kurs, welche Lektion, welcher Schritt).

## Speed-Reader (wichtigstes Feature, sehr sorgfältig umsetzen)
- Zeigt ein Wort nach dem anderen an fester Stelle (RSVP).
- Pro Wort ist der Fokusbuchstabe (ORP) ROT. Regel nach Anzahl Buchstaben (Satzzeichen nicht mitzählen, aber anzeigen): 1 → 1. Buchstabe, 2–5 → 2., 6–9 → 3., 10–13 → 4., ab 14 → 5. Umlaute und Unicode korrekt behandeln (Array.from, \p{L}).
- Der rote Buchstabe steht IMMER exakt an derselben Bildschirmposition (Mitte): linker Wortteil rechtsbündig, rechter Teil linksbündig. Dünne Führungslinien oben und unten mit kleiner Markierung über dem Fokuspunkt.
- Lange Wörter (Deutsch!) dürfen nie abgeschnitten werden: Schriftgröße automatisch per ResizeObserver verkleinern.
- Timing: Grundzeit 60000/WPM. Satzende (.!?…) ×2,2, Komma/Doppelpunkt/Semikolon/Gedankenstrich ×1,5, Wörter >8 Buchstaben +0,3, >12 zusätzlich +0,3, Absatzende mindestens ×2,8. Die ersten 3 Wörter nach dem Start ×1,6 als Anlauf. Schließende Anführungszeichen hinter Satzzeichen berücksichtigen.
- Bedienung: Tippen auf das Wort = Start/Pause; Play/Pause-Button; „Satz zurück“ (springt an den Anfang des aktuellen bzw. vorherigen Satzes); Schieberegler für die Position im Text; Umschalter „Ganzen Text anzeigen“ zum Nachlesen; WPM-Regler 100–1000 in 25er-Schritten plus −/+; Anzeige „Wort X / Y“ und Restzeit; „Weiter“ wenn fertig, sonst „Überspringen“.
- Tastatur: Leertaste Start/Pause, ←/→ Wort zurück/vor, ↑/↓ Tempo, Enter = weiter wenn fertig.
- Gewähltes Tempo wird gespeichert.
- Diese Logik in eine eigene, testbare Datei (z. B. src/lib/orp.ts) mit reinen Funktionen.

## Lektionsablauf (wie Kinnu)
- Fortschrittsbalken oben, Schließen-Button.
- Bei jedem Textschritt Umschalter „Normal | Speed“; Standard kommt aus den Einstellungen.
- Normaler Modus: angenehme Lesetypografie (Serifenschrift aus System, gute Zeilenlänge und Zeilenhöhe), Button „Weiter“.
- Fragen: Antwort antippen → sofort richtig/falsch farblich zeigen, Erklärung einblenden, dann „Weiter“.
- Am Ende: Zusammenfassung (X von Y richtig), Fortschritt speichern, zurück zum Kurs.

## Bildschirme
1. Start: Liste der Kurse als Karten (Emoji, Titel, Beschreibung, Fortschritt „x/y Lektionen“), Zugang zu „Inhalte“ und „Einstellungen“.
2. Kurs: Lektionsliste mit Häkchen und Ergebnis für erledigte Lektionen.
3. Lektion (siehe oben).
4. Inhalte: JSON einfügen (auch mit ```json-Rahmen) oder .json-Datei wählen → importieren; Kurs oder Liste von Kursen; gleiche ID ersetzt den alten Kurs; importierte Kurse löschen; Button „Vorlage für Claude kopieren“ mit einem fertigen Prompt, der Kurse genau in diesem Format erzeugt.
5. Einstellungen: Standard-Lesemodus, Tempo, Schriftgröße, Darstellung (Automatisch | Hell | Dunkel, Standard: Automatisch), Fortschritt zurücksetzen (mit Bestätigung).

## Design
Ruhig, hochwertig, nicht nach Baukasten. Heller Papierton als Hintergrund, Akzentfarbe Indigo (#4b3fd1), Rot ist nur für den Fokusbuchstaben reserviert. Dunkelmodus automatisch über prefers-color-scheme. Farben als CSS-Variablen. Funktioniert ab 360 px Breite ohne seitliches Scrollen, auf dem iPad und am PC zentriert mit maximaler Breite.

## Beispielinhalt
Lege einen fest eingebauten Beispielkurs „Lernen lernen“ auf Deutsch an: 3 Lektionen (Vergessenskurve/Ebbinghaus und Abstandseffekt; Abrufen statt Wiederlesen/Testeffekt nach Roediger & Karpicke; Was beim Speed Reading passiert: Sakkaden, Fixationen, RSVP, Fokusbuchstabe, Verständnis sinkt bei hohem Tempo). Je 3 Abschnitte à 60–120 Wörter, nach jedem eine Frage. Nur gesicherte Fakten.

## Nicht machen
- Keine Inhalte von Kinnu oder anderen Apps übernehmen.
- Keine Synchronisierung, keine Konten, keine Analyse-Tools.
- Keine unnötigen Bibliotheken.

## Vorgehen
Arbeite in Phasen und halte nach jeder Phase an, damit ich teste:
1. Projektgerüst + PWA + Icons → ich starte `npm install` und `npm run dev`
2. Datenmodell, Speicher, Beispielkurs, Start- und Kursbildschirm
3. Lektion mit normalem Lesemodus und Fragen
4. Speed-Reader
5. Import-Bildschirm und Einstellungen
6. Feinschliff: Design, Dunkelmodus, Test auf iPhone-Größe, README (Installation, Inhaltsformat, Prompt-Vorlage, wie man später Capacitor ergänzt)

Nach jeder Phase: kurz sagen, was ich testen soll, und einen Commit mit sinnvoller Nachricht vorschlagen (git add, commit, push). Wenn etwas unklar ist, frag mich, bevor du großflächig umbaust.

## Erweiterung (12.11.2026): Wissenskarte, Kacheln und Wiederholung

Vorbild für die Lernprinzipien sind die Screenshots von Kinnu. Übernommen wird die Mechanik, nicht das Erscheinungsbild (keine Namen, Kraniche, Kronen, Origami-Figuren). Eigenes Design, auch ähnlich dunkel; dazu ein helles Leenli-Design.

- **Kursformat:** Kurs → Kacheln. Eine Kachel hat „Du lernst …“ (Leitfragen zum Aufdecken), Seiten (Text, optional Bild mit Quelle), Fragen nach den Seiten und einen „Rückblick“ (Kernaussagen zum Aufdecken). Alte Kurse mit `lessons` werden automatisch umgewandelt.
- **Fragetypen:** Auswahl (mit „Weiß ich nicht“), Entweder-oder (eine Antwort oben, eine unten), Richtig/Falsch, Lückentext.
- **Falsche Antworten** werden hinten an die Kachel angehängt und kommen so lange wieder, bis sie richtig beantwortet sind.
- **Nach einer Kachel** ist sie fertig markiert; danach gibt es nur noch Wiederholungsfragen (Lesen bleibt möglich). Jede Kachel lässt sich zurücksetzen.
- **Wiederholung in wachsenden Abständen (Spaced Repetition)** für jede Frage. „Wissen stärken“ darf beliebig oft gedrückt werden.
- **Startseite = Wissenskarte** aus Sechsecken (verschieben, zoomen); jeder Kurs ein Cluster; Kursblatt mit „Weiterlernen“.
- **Wissensbank:** sicher / droht vergessen zu werden, „Gerade am Lernen“, Gedächtnis-Prognose, Lernstatistik, „Wissen stärken“.
- **Lerntage-Serie** mit eigenem Stempel (Sechseck), Wochenleiste und Monatskalender.
- **„Schlau lernen“:** ein Knopf, der automatisch das Sinnvollste startet (fällige Wiederholungen → angefangene Kachel → nächste Kachel).
- **Inhalte** erzählen Hintergründe: wer etwas entdeckt hat und warum.

Phasen: 7 Kursformat · 8 Kachel-Ablauf · 9 Karte · 10 Wiederholung · 11 Wissensbank + Lerntage · 12 „Schlau lernen“ + Feinschliff.
Der Nutzer hat am 12.11.2026 gebeten, diese Phasen ohne Pause nacheinander umzusetzen.

## Erweiterung (13.11.2026): 3D-Welt, Lernsystem, Ausbau

Auftrag: Die App auf Basis einer vollständigen Analyse gezielt verbessern. Kinnu bleibt das wichtigste Vorbild für die Mechanik; das Erscheinungsbild bleibt eigen. Keine laufenden Kosten, keine neuen Bibliotheken, weiter alles lokal. Der Nutzer hat den Plan am 13.11.2026 freigegeben und gebeten, alle Phasen ohne Pause umzusetzen.

**Entschieden vom Nutzer:**
1. Die Säulenhöhe zeigt, wie fest das Wissen einer Kachel sitzt. Sie sinkt nur nach Fehlern; „Wiederholung fällig“ zeigt die Säule durch Verblassen.
2. Ungelernte Kurse sind flach – die Höhenunterschiede entstehen durch das Lernen.
3. Die Sicherung als Datei kommt direkt nach der 3D-Welt.

**Phase 13 – 3D-Welt perfektionieren**
- Nur noch die 3D-Ansicht, flache Karte und Umschalter entfernen.
- Blaues Gebiet rund um die Säulen entfernen.
- Säulen organischer anordnen: gewachsene Gruppen, reproduzierbar, neue Kacheln verschieben keine alten.
- Höhe = Beherrschung, begrenzt und nichtlinear: `h = 12 + 108 × m^0,7` (0 % → 12, 50 % → 78, 100 % → 120 Kartenpixel bei 60 Pixel Zellbreite). Wachstum nach einer Sitzung animiert.
- Zeichen in den Kacheln stufenlos einblenden statt in harten Stufen.
- Kamera: Nachgleiten, Grenzen, Drehen am PC, Tastatur, Kursnamen ohne Überlappung.

**Phase 14 – Lernsystem gezielt verbessern**
- Sicherung als Datei (Kurse, Lernstand, Einstellungen) speichern und einspielen.
- Abgebrochene Wiederholungsrunden speichern ihre Antworten.
- Neuer Fragetyp Karteikarte (freies Abrufen mit Selbstbewertung).
- Ratekorrektur bei Fragen mit wenigen Antworten.
- Liste schwieriger Fragen.

**Phase 15 – Ausbau**
- Prüfung über einen Kurs (gemischt, Auswertung am Ende) und Prüfungstermin mit Tagespensum.
- Neuer Fragetyp Reihenfolge.
- Vorschau der anstehenden Wiederholungen, Themengebiete (`group`), Suche, Import-Hinweise, Tastatur für die Karte.

**Bewusst nicht gemacht:** grafischer Kurseditor, Kurse aus PDFs ohne Claude, lokale KI im Browser, Ligen/Herzen/Punkte, Wechsel auf eine 3D-Bibliothek.

## Erweiterung (16.11.2026): Code verstehen (Webdesign)

Der Nutzer bearbeitet die Webdesign-Labore teils mit KI und will den Code trotzdem verstehen. Freigegebener Plan:
- **A – Code in Topos:** `Code` im Satz und Codeblöcke in allen Kurstexten (außer Lückentext), Code-Seiten nur im normalen Lesemodus, Reihenfolge-Aufgaben mit Code-Zeilen. Keine neue Schrift, keine Bibliothek, kein Syntax-Highlighting.
- **B – Kurs „Webdesign“**, auf Wunsch des Nutzers **fest in die App eingebaut** (kommt mit jedem Update, kein Import): Grundlagen aus den Vorlesungen in eigenen Worten, dazu je Labor die eigene Abgabe erklärt und abgefragt. Keine Folieninhalte und keine persönlichen Daten, weil App und Repo öffentlich sind. Seit 16.11.2026 aufgeteilt: „Webdesign“ (HTML, CSS, später JavaScript – zum Programmieren) und „World Wide Web“ (wie das Web funktioniert).
- **C – Lernmodus fürs Vibe-Coding:** Regeln für Claude im Arbeitsordner der Labore (erst erklären, kleine Stellen selbst schreiben, vorhersagen, zurückerklären).

## Erweiterung (18.11.2026): Zurückblättern und abwechslungsreiche Wiederholung

Freigegeben vom Nutzer, mit seinen Entscheidungen: Finger von links nach rechts = zurück; in Prüfungen kein Zurück; zurückblättern heißt nur ansehen, nicht neu antworten. Dazu: Wiederholungsrunden kursweise ordnen und die Schilder oben in der Kursfarbe zeigen.
- **D – Zurückblättern** (Wischen und Pfeil), Wiederholung kursweise, Schilder in Kursfarbe.
- **E – Fragen-Varianten:** Feld `variants` an einer Frage (gleicher Lernstand, Schlüssel aus der Hauptfrage), bei jeder Wiederholung eine andere Variante; gefestigte Auswahl-/Lückentext-Fragen ab und zu als Karteikarte (freies Abrufen). Keine KI in der App.
- **F – Varianten** für die eingebauten Kurse schreiben; **G –** für die Studienkurse im privaten Repo `kurse/`.

## Erweiterung (03.12.2026): Lernzeit, erneut lernen, Bilder, ausführlichere Inhalte

Rückmeldungen des Nutzers vom iPhone. Freigegeben am 03.12.2026, alle Phasen ohne Pause.
- **H – App:** Lernzeit heute (Karte, Wissensbank, Ende der Sitzung). Kompass dreht bei jedem Antippen um 90° im Uhrzeigersinn (N am PC = Norden). „Erneut lernen“ für fertige Kacheln: ganze Kachel mit Fragen, die Antworten zählen wie eine Wiederholung, nichts wird zurückgesetzt. Bekommt eine fertige Kachel neue Fragen, heißt sie „Neu ergänzt“; diese Fragen kommen erst nach dem erneuten Lernen in die Wiederholung.
- **I – Bilder:** Bild antippen = Großansicht mit Zoom (zwei Finger, Doppeltippen, verschieben). SVG und PNG in den Studienkursen. Abgeschnittene Folienbilder neu zuschneiden.
- **J – Inhalte:** Kacheln 400 bis 800 Wörter (3 bis 7 Minuten), Seiten 100 bis 200 Wörter, 3 bis 6 Seiten; Richtwert, der Stoff entscheidet. Über die Folien hinaus gesichertes Lehrbuchwissen, maßvoll; die Folien bleiben die Grundlage. Fragen prüfen die Bedeutung, nicht Merkbilder. Mindestens ein Bild je Kachel, wo es etwas zeigt (Folienausschnitt, eigenes SVG-Schaubild; öffentliche Kurse nur eigene oder frei lizenzierte Bilder). Pilot: Konstruktion „Strategie, Organisation, Methodik“.

## Erweiterung (07.12.2026): Neue Vorlesungen in die Studienkurse

Neue Unterlagen im Studium-Ordner (Stand 07.12.2026). Freigegeben vom Nutzer, ein Fach je Phase, Reihenfolge nach Vorschlag.
- **K – Fertigungstechnik:** V6 Schleifen, Honen, Läppen; V7 Abtragen (EDM, ECM, TEM) mit Übung 4; V8 Umformen. Musterlösung Übung 3 in V5 einarbeiten (Rechenkachel, Ergänzungen).
- **L – Konstruktion:** V10 Maschinenelemente (Schrauben, Lager), V11 Qualitätssicherung (Testarten, FMEA), Übungsblatt Pumpenkolben als Anwendungskachel und neue Fragen in V5, V7, V8.
- **M – ABWL:** Themenblock 4 Innovationsmanagement, Themenblock 5 Organisation. Die 27 alten ABWL-Kacheln (Phase J) erst danach.
- Später: Webdesign (CSS-Variablen und Animation, Barrierefreiheit, Labor 9).

## Erweiterung (08.12.2026): Zuordnen und Pyramide

Wunsch des Nutzers: Bedürfnisse wirklich in eine Pyramide einordnen statt eine Liste zu ordnen. Freigegeben mit seinen Entscheidungen: beide Bausteine, Prüfen erst am Ende, gleich auch in andere Kacheln einbauen.
- **N – App:** Reihenfolge mit `"shape": "pyramid"` (Plätze als Pyramide, erster Eintrag unten). Neuer Fragetyp **Zuordnen** (`sort`): Gruppen und Einträge, eine Karte nach der anderen antippend einsortieren, Kärtchen antippen legt es zurück, gewertet am Ende als Ganzes. Als Pyramide oder als Fächer. Antippen statt Ziehen, keine Bibliothek.
- **Inhalte:** Maslow als Pyramide, dazu Zuordnen-Fragen in allen drei Studienkursen.

## Erweiterung (11.12.2026): Zusammenfassung Konstruktion und Übung 6 Fertigungstechnik

Neue Unterlagen: Konstruktion V12 Zusammenfassung und die Musterlösung zu Übung 6 Umformen. Plan vom Nutzer freigegeben, Konstruktion zuerst wegen der Klausur am 17.12.2026.
- **O – Konstruktion:** neue Kachel `v12-1` (Summit Shot vom Lastenheft bis zum Siegerkonzept: Anforderungsliste, Morphologischer Kasten mit Konzept A und B, Pugh-Matrix mit K.O.-Phase) und die Rechnung Ø 30 g5 in `v8-2`.
- **P – Fertigungstechnik:** zwei Rechenkacheln in ft-08 (`v8-9` Fließpressen und Stauchkraft, `v8-10` Tiefziehen) mit eigenen SVG-Schaubildern.

## Erweiterung (15.12.2026): Schwierigkeitsstufen, neue Fragetypen, fällige Fragen zuerst

Wunsch des Nutzers: Nach einem fertigen Kurs schwerere Fragen mit neuen Beispielen, Schwierigkeit über eine Leiste wählbar, für alle Kurse; dazu abwechslungsreichere Fragetypen. Entschieden am 15.12.2026: freigeschaltet erst, wenn **alle Kacheln des Kurses** fertig sind; erst die App, dann die Kurse der Reihe nach; 3 bis 4 schwerere Fragen je Kachel.
- **Fällige zuerst (fertig):** Ist etwas fällig, enthält „Wissen stärken“ nur die fälligen Fragen. Danach geht es mit „Weiter stärken“ normal weiter.
- **Q1 – Stufen:** Stufe 1 Grundlagen (die heutigen Fragen), 2 Anwenden (neue Beispiele, Fälle, Rechnen mit anderen Zahlen), 3 Experte (Prüfungsniveau, mehrschrittig, Fehler finden, begründen). Neues Kachel-Feld `advanced` (Fragen mit `level: 2 | 3` und Lösungsweg in `explanation`), getrennt von `steps`: kein „Neu ergänzt“, keine Änderung an Kachel-Dauer und alten Lernständen. Ist der Kurs fertig, zeigt das Kursblatt die Leiste **Grundlagen | Anwenden | Experte** (Wahl je Kurs im Lernstand, damit in der Sicherung). „Wissen stärken“ mischt dann neue schwerere Fragen ein (etwa ein Drittel einer normalen Runde), danach laufen sie normal durch die Wiederholung. „Schlau lernen“ und die Prüfung berücksichtigen die Stufe. Import, Claude-Vorlage und README beschreiben das Feld. Schwere Fragen zählen für die Säulenhöhe, sobald sie beantwortet sind.
- **Geändert am 25.12.2026 (Wunsch des Nutzers):** keine Leiste mehr. Die Schwierigkeit wächst je Kachel mit dem Können, einfache und schwere Fragen werden gemischt (ENTSCHEIDUNGEN.md).
- **Q2 – Neue Fragetypen** (in allen Kursen nutzbar, auch in `steps`): Zahl eintippen (Einheit, erlaubte Abweichung), mehrere richtige ankreuzen, Paare verbinden, Schätzen mit Schieberegler (richtig im erlaubten Bereich), Bild antippen (Zielbereich in Prozent des Bildes), Fallstudie mit 2 bis 3 aufeinander aufbauenden Teilfragen (ein Lernstand, richtig nur als Ganzes, Rückmeldung je Teil). Antippen statt Ziehen, keine Bibliothek.
- **R – Inhalte:** je Kachel etwa 2 Fragen „Anwenden“ und 1 bis 2 „Experte“, jede mit Variante, die neuen Typen gezielt eingesetzt. Anregungen aus Lehrbüchern und frei zugänglichen Aufgaben im Internet, aber eigene Aufgaben; jede Rechnung per Skript nachgeprüft. Reihenfolge: R1 Konstruktion, R2 Fertigungstechnik, R3 ABWL, R4 Webdesign und World Wide Web, R5 Lernen lernen. `bauen.mjs` im Ordner `kurse` muss `advanced` durchreichen und prüfen.

## Erweiterung (18.12.2026): Klausurreif ohne Probeklausur

Ziel des Nutzers: Kacheln und „Wissen stärken“ sollen so gut sein, dass er keine Probeklausur mehr bearbeiten muss. Kein Probeklausur-Modus, kein Stärken nach Gebiet. Analyse: Der Stoff der Probeklausur Fertigungstechnik steckt fast ganz im Kurs, aber die Klausur verlangt freies Abrufen (Nennen, Erläutern rund 40 %, Skizzieren und in Bilder eintragen rund 25 %, Rechnen rund 18 %, Verfahren wählen und begründen rund 17 %), der Kurs fragt zu 85 % Wiedererkennen ab. In der Konstruktionsklausur kamen Rechnen, Zeichnen und Erklären dran.
- **S1 – Bilder an der richtigen Stelle:** Seitenfeld `imageAfter` (Bild nach Absatz n, Standard 1). `bauen.mjs` setzt es automatisch auf den Absatz, der das Bild zuerst nennt.
- **S2 – Wissen stärken je Kachel:** Im Kursblatt bei fertigen Kacheln neben „Erneut lernen“ auch „Wissen stärken“: nur die Fragen dieser Kachel (mit Varianten und schwereren Fragen der gewählten Stufe), ohne Seiten.
- **S3 – Karteikarte mit Lösungsbild** (`answerImage`): Skizzieraufgaben erst auf Papier, dann aufdecken und vergleichen.
- **S4 – Klausuranalyse je Fach** (privat in `kurse/`): Aufgabenarten, Arbeitsanweisungen, Gewichtung, Lücken (z. B. Trennebene beim Handformen, Wälzprofilieren).
- **S5 – Inhalte im Klausurstil:** freies Abrufen (Karteikarten), Skizzen mit Lösungsbild, Rechnen mit Angaben wie in der Klausur, Verfahren wählen und begründen. Entschieden am 18.12.2026: direkt in die Kacheln (normale Fragen, fertige Kacheln zeigen „Neu ergänzt“), als eigene Dateien `kurse/klausur/<teil>.json`, die `bauen.mjs` hinten an die Kacheln hängt. Zuerst Fertigungstechnik, dann ABWL (Unterlagen sucht der Nutzer noch heraus), danach R2.
