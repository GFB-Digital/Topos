# ΤΟΠΟΣ (Topos, früher Locus und Leenli) – Fortschritt

Aktueller Stand, Regeln für die Arbeit, nächste Schritte. Wird nach jeder Phase aktualisiert und bleibt kurz, weil sie bei jedem Start geladen wird.
- Auftrag: [PLAN.md](PLAN.md)
- Entscheidungen und Überblick über die App: [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md). Vor Änderungen an Lernlogik, Wiederholung, Import, Design oder Speed-Reader lesen.
- Berichte aller erledigten Phasen: [FORTSCHRITT-ARCHIV.md](FORTSCHRITT-ARCHIV.md), nur bei Bedarf.
- Ablauf und Werkzeuge der Studienkurse: `kurse/LIESMICH.md` (privat).

## Stand (25.12.2026)
- **Schwierigkeit wächst mit dem Können** (statt Leiste): je Kachel Anwenden ab „Gefestigt“, Experte ab Beherrschung 0,5; im Kursblatt steht die Stufe an der Kachel (ENTSCHEIDUNGEN.md). Tests: 252.
- **Kurs pausieren** fertig (Kursblatt, unten „Pause“): grau auf der Karte, nicht in „Schlau lernen“ und im allgemeinen „Wissen stärken“ (ENTSCHEIDUNGEN.md).
- „Klausurreif ohne Probeklausur“ (PLAN.md): S1 bis S3 fertig (`imageAfter`, `pickForTile`, `answerImage`), Fertigungstechnik mit 121 Fragen im Klausurstil (`kurse/klausur/ft-*.json`, Analyse `kurse/klausur/fertigungstechnik.md`). **R2 fertig:** Fertigungstechnik hat 208 schwere Fragen (`kurse/schwer/ft-*.json`).
- **ABWL:** Phase J fertig (27 alte Kacheln ausgebaut). **Moodle-Fragen aller Themenblöcke 1 bis 5 eingearbeitet** (`kurse/klausur/bwl-*.json`, 91 Fragen im Klausurstil). Materialwirtschaft und Finanzierung fehlen noch (keine Folien im Studium-Ordner). Studienkurse: Konstruktion 32 Kacheln, 168 Fragen und 110 schwere; Fertigungstechnik 60 Kacheln, 390 Fragen und 208 schwere; ABWL 38 Kacheln, 271 Fragen. `.bin` 11,1 MB.

## Regeln für die Arbeit
- **Lernstand** hängt am Text der Hauptfrage (`cardKey` in model.ts): Kurs-/Kachel-IDs und Fragetexte nie ändern; Antworten, Erklärungen, Seiten und Varianten dürfen sich ändern. Kachel-Umzüge in `MOVED_TILES` (moves.ts) eintragen.
- **Speicher:** IndexedDB `leenli`, Store `keyval` (`courses`, `learn`, `settings`, `study`), `localStorage` `leenli-appearance`. Namen `leenli…` nie ändern.
- **Kurse:** Reihenfolge eingebaut → Studienkurse → importiert (store.ts), gleiche ID verdeckt. Eingebaut: „Lernen lernen“ (sample-course.ts), „Webdesign“ und „World Wide Web“ (src/content/webdesign/, Reihenfolge in index.ts). App und Repo sind öffentlich: eigene Worte, keine persönlichen Daten (Platzhalter „Max Muster“). Bewusst abweichend von den Folien: `label for` verweist auf die `id`; URI = „Uniform“.
- **Studienkurse:** Quelle privat in `kurse/`, verschlüsselt als `public/studienkurse.bin` mit Fingerabdruck in study.ts (erzeugt, nie von Hand). Ablauf: `bauen.mjs <fach>`, `verschluesseln.mjs`, testen, committen. Passwort nur in `kurse/.passwort`.
- **Prüfen:** `npm run build`, `npm test` (Node 26 führt TS direkt aus; Passwort-Test nur lokal). Browser: nur Firefox mit puppeteer-core, `npx vite preview` aus `dist/`.
- **Veröffentlichung:** Push auf `main` → pages.yml → https://gfb-digital.github.io/Topos/.
- **Styles:** global.css (dunkle Farben zweimal, Media Query und `[data-theme='dark']`, gleich halten), learning.css, fonts.css. Rot nur für den Fokusbuchstaben, falsch Orange, richtig Grün; eigenes Design, keine Kinnu-Elemente.
- **README** enthält die Claude-Vorlage: bei Änderungen an claude-template.ts per Skript mitziehen. Icons: `npm run icons`.
- Nie `npm audit fix --force` (stuft vite-plugin-pwa zurück). `.gitattributes` erzwingt LF, `*.bin` ist binär.

## Als Nächstes
- ABWL Materialwirtschaft und Finanzierung: neue Teildateien, sobald die Folien da sind; die Moodle-Fragen dazu (ABC/XYZ, Make or Buy, Sicherheitsbestand, Bestellmenge, Sourcing, Finanzmittelbedarf, EK-Quote und EK-Rendite, EK gegen FK) liegen als Screenshots im Chat vom 25.12.2026 und stehen im Archiv. S5 ABWL, sobald der Nutzer die Klausurunterlagen herausgesucht hat (Vorgehen wie Fertigungstechnik: Klausuranalyse, Auftrag im Scratchpad `auftrag-klausur.md`, zwei Agenten mit Gegenprüfung, `alle-klausur.mjs` im Browser). Dann R3 bis R5 wie R1 und R2 (Auftrag im Scratchpad `auftrag-schwer-ft.md`).
- Offen in Fertigungstechnik: Wälzprofilieren (Einordnung nach DIN 8580 nicht belegt), Gasdruckbehälter (Fehler in der Zeichnung finden), Labor 3 außer Turbinenscheibe (keine Musterlösungen). Handformen: Kachel und Fragen sagen „Dauermodell“, die Beispielzeile der Probeklausur „verlorene Modelle“.
- Unbearbeitet: Webdesign 09 bis 11 und Labor 9 (ausgelesen in `kurse/extrakt/`), Hausarbeit Webdesign, Ordner Projektmanagement, Phase J für die eingebauten Kurse.
- Auf dem iPhone testen (nie geprüft): neue Fragetypen (Zahlentastatur mit ±, Regler, Paare, Fallstudie), Leiste Schwierigkeit, Bild-Großansicht, Zwei-Finger-Gesten und Tempo der Karte, Wischen, Teilen-Menü der Sicherung, Datumsfeld, Dauer beim Freischalten.
- Beobachten: passen die Varianten fachlich; Größe der `.bin` (nächster Hebel: 900 px Bildbreite).
- Bekannt: In der Gesamtübersicht auf dem Handy ist der Name des Beispielkurses bis zum Hineinzoomen ausgeblendet.
- Ideen: Säulen außerhalb des Bildes nicht zeichnen, Korrektur-Editor, Lückentext zum Eintippen, Startbildschirme für iOS, Lernmodus im Webdesign-Ordner nachschärfen.
