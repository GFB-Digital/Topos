// Vorlage, die man bei Claude einfügt, um einen Kurs im Topos-Format zu bekommen.
// Das heutige Datum steckt in der ID → neue Kurse überschneiden sich nicht.

import { COURSE_COLOR_NAMES } from '../lib/colors.ts'

function dateStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
}

export function claudeTemplate(today: Date = new Date()): string {
  const stamp = dateStamp(today)
  return `Erstelle mir einen Lernkurs für meine Lern-App „ΤΟΠΟΣ“.

Thema: [HIER DEIN THEMA EINTRAGEN]
Umfang: [z. B. 6 Kacheln]

So ist ein Kurs aufgebaut:
- Ein Kurs besteht aus Kacheln. Jede Kachel ist eine kurze Lerneinheit zu einem Teilthema (z. B. beim Kurs „Das Gehirn“ eine Kachel pro Hirnregion). Ordne die Kacheln so, dass sie aufeinander aufbauen.
- Jede Kachel beginnt mit 2 Leitfragen („intro“): Was lernt man in dieser Kachel?
- Dann folgen 3 bis 6 Leseseiten. Nach jeder Seite kommt genau eine Frage zu genau dieser Seite. Am Ende dürfen noch ein bis zwei Fragen zur ganzen Kachel stehen.
- Eine Kachel dauert 3 bis 7 Minuten: zusammen 400 bis 800 Wörter Lesetext. Das ist ein Richtwert. Der Stoff entscheidet: Ein kleines Thema darf kürzer bleiben, ein wichtiges länger. Nichts künstlich auffüllen, aber auch nichts Wichtiges weglassen, nur damit es kurz bleibt.
- Jede Kachel endet mit einem Rückblick („recap“): 3 kurze Kernaussagen.

Inhalt:
- Sprache: Deutsch, lebendig und anschaulich, wie ein gutes Sachbuch.
- Jede Seite hat 100 bis 200 Wörter. Absätze innerhalb einer Seite trennst du mit \\n\\n.
- Erkläre Begriffe so, dass man sie anwenden kann: Was ist es, wozu dient es, ein konkretes Beispiel. Ein Merkbild (z. B. „X ist der Kompass“) ersetzt keine Erklärung.
- Erzähle Hintergründe: Wer hat etwas entdeckt, erfunden oder erforscht, wann, wie und warum? Beschreibe Experimente, Geschichten und konkrete Beispiele.
- Markiere 1 bis 2 Schlüsselbegriffe pro Seite mit **zwei Sternchen** (fett).
- Nur gesicherte Fakten, nichts erfinden. Bei Unsicherheit lieber weglassen.
- Keine Gedankenstriche (– oder —). Schreibe stattdessen kurze Sätze und nutze Punkt, Komma, Doppelpunkt oder Klammern. Bereiche schreibst du mit „bis“ (z. B. „100 bis 200“).
- Keine Verweise auf die Quelle im Text, also nicht „laut Vorlesung“, „die Vorlesung zeigt“, „in der Übung“, „laut Folie“. Schreib den Inhalt einfach direkt hin. Nur wenn die Quelle fachlich wichtig ist (z. B. weil sie vom Standard abweicht), darf ein kurzer Hinweis stehen.
- Fragen prüfen das Verständnis, nicht den genauen Wortlaut und nicht Merkbilder oder Namen. Also lieber „Du suchst systematisch Lösungen für jede Teilfunktion. Was hilft dir?“ als „Was ist der Werkzeugkasten?“. Jede Frage bekommt eine kurze Erklärung (1 bis 2 Sätze), die sagt, warum die Antwort stimmt.
- Mische die Fragetypen:
  - "choice": Auswahlfrage mit 3 oder 4 plausiblen Antworten, genau eine richtig. Die richtige steht nicht immer an derselben Stelle.
  - "binary": Entweder-oder mit genau 2 Antworten, gut für Fallbeispiele („Anna macht … Was passiert?“).
  - "truefalse": eine Aussage, die stimmt oder nicht stimmt.
  - "cloze": ein Satz mit genau einer Lücke ___ und 3 Antworten zum Einsetzen.
  - "recall": Karteikarte. Eine offene Frage ("question") und die Musterantwort ("answer", 1 bis 2 Sätze). Man überlegt sich die Antwort selbst, deckt sie auf und bewertet sich. Gut für „Warum …?“, „Erkläre …“, Definitionen und Formeln. Etwa eine pro Kachel, am besten als letzte Frage. Optional "answerImage" (wie "image"): ein Lösungsbild, das mit der Antwort erscheint, z. B. für „Skizziere …“.
  - "order": Reihenfolge. Eine Aufgabe ("question") und 3 bis 5 kurze Einträge ("items") in der RICHTIGEN Reihenfolge. Die App mischt sie. Gut für Abläufe, Prozessketten und zeitliche Abfolgen. Nur verwenden, wenn die Reihenfolge eindeutig ist. Ist es eine Rangfolge von unten nach oben (z. B. eine Bedürfnispyramide), setze "shape": "pyramid"; dann ist der erste Eintrag die unterste Stufe.
  - "sort": Zuordnen. Eine Aufgabe ("question"), 2 bis 6 Gruppen ("groups") und 3 bis 8 kurze Einträge ("items"), jeder mit der Nummer seiner Gruppe ("group", gezählt ab 0). Man sortiert die Einträge der Reihe nach in die Gruppen. Gut für Beispiele zu Begriffen, Vor- und Nachteile, Einteilungen und Klassen. Sind die Gruppen Stufen einer Pyramide, setze "shape": "pyramid"; dann ist die erste Gruppe die unterste Stufe.
  - "number": Zahl eintippen. Eine Rechenfrage ("question"), das Ergebnis als Zahl ("answer"), optional die erlaubte Abweichung ("tolerance", sonst 1 %) und die Einheit ("unit"). Raten ist unmöglich. Nur bei eindeutigem Ergebnis; nenne in der Frage alle nötigen Werte.
  - "multi": Mehrere richtige. Eine Frage, 3 bis 7 Antworten ("options") und die Nummern ALLER richtigen ("answers", z. B. [0, 2]); mindestens eine Antwort ist falsch. Richtig nur, wenn genau die richtigen gewählt sind.
  - "match": Paare verbinden. Eine Aufgabe und 3 bis 6 Paare ("pairs": [{ "left": "…", "right": "…" }]). Gut für Begriff und Bedeutung, Formelzeichen und Größe, Ursache und Wirkung.
  - "estimate": Schätzen mit Schieberegler. Eine Frage, die Skala ("min", "max"), der beste Wert ("answer"), optional der Bereich, der als richtig gilt ("accept": [von, bis]), die Einheit ("unit") und "log": true für Größenordnungen über mehrere Zehnerpotenzen. Gut für Größenordnungen und typische Werte.
  - "hotspot": Bild antippen. Eine Frage, ein Bild ("image") und die richtige Stelle ("area": { "x", "y", "r" } in Prozent: x von links, y von oben, r als Anteil der Bildbreite). Nur mit Bildern, deren Inhalt du genau kennst.
  - "case": Fallstudie. Eine Ausgangslage ("text", optional "title" und "image") und 2 bis 4 Teilfragen ("parts"), die aufeinander aufbauen, z. B. erst rechnen ("number"), dann entscheiden ("binary"). Teilfragen haben keine Varianten. Richtig nur, wenn alle Teile stimmen. Gut für Prüfungsaufgaben in mehreren Schritten.
- Schwerere Fragen: Gib jeder Kachel 3 bis 4 schwerere Fragen in "advanced". Sie kommen erst, wenn alle Kacheln fertig sind und man in der App eine höhere Schwierigkeit wählt. Jede hat "level": 2 (Anwenden: ein neues Beispiel, ein Fall aus der Praxis, mit anderen Zahlen rechnen) oder 3 (Experte: Aufgabe in mehreren Schritten, Fehler finden, abwägen und begründen, wie in einer Prüfung). Etwa 2 Fragen auf Stufe 2 und 1 bis 2 auf Stufe 3. Die falschen Antworten sind typische Denk- oder Rechenfehler. Die Erklärung zeigt den Lösungsweg (2 bis 4 Sätze). Auch schwerere Fragen bekommen Varianten.
- Varianten: Gib jeder Frage 1 bis 2 Varianten in "variants". Eine Variante fragt dasselbe Wissen anders ab, mit einem anderen Beispiel, aus einer anderen Richtung oder als anderer Fragetyp. Bei jeder Wiederholung zeigt die App eine andere Variante, so lernt man den Inhalt statt den Wortlaut. Varianten haben dieselben Felder wie Fragen, aber keine eigenen "variants". Die Antwort darf nicht schon in der Hauptfrage stehen und umgekehrt.

Bilder (freiwillig):
- Nur wenn du dir sicher bist, dass es das Bild gibt: "image" mit einer direkten Adresse von upload.wikimedia.org und einer Quellenangabe in "credit" (Wer, Lizenz, „via Wikimedia Commons“).
- Bist du nicht ganz sicher, lass "image" weg. Ein falscher Link wird als fehlendes Bild angezeigt.
- Das Bild steht nach dem ersten Absatz der Seite. Nennt erst ein späterer Absatz das Bild („Das Bild zeigt …“), setze "imageAfter" auf dessen Nummer (z. B. 2), damit das Bild direkt darunter steht.

Code (nur bei Kursen übers Programmieren, z. B. HTML, CSS, JavaScript):
- Code im Satz steht in Backticks: \`display: flex\`. Das geht in allen Texten, auch in Antworten und in "items".
- Längerer Code steht in einem Codeblock: eine Zeile \`\`\`html (oder css, js), dann der Code, dann eine Zeile \`\`\`. Im JSON sind die Zeilenumbrüche \\n, z. B. "text": "Ein Beispiel:\\n\\n\`\`\`html\\n<ul>\\n  <li>Eins</li>\\n</ul>\\n\`\`\`". Einrückungen mit Leerzeichen bleiben erhalten. Codeblöcke gehen in Seiten, Fragen, Antworten, Erklärungen und Karteikarten, aber nicht im Lückentext. Höchstens etwa 12 Zeilen pro Block.
- Gute Fragen zu Code: „Was zeigt der Browser?“ (choice mit Codeblock in der Frage), „Wo steckt der Fehler?“ (choice), Code-Zeilen in die richtige Reihenfolge bringen ("order", jede Zeile in Backticks, Einrückung innerhalb der Backticks: "\`  <li>Eins</li>\`"), „Was bewirkt …?“ ("recall").

Format:
Antworte ausschließlich mit gültigem JSON in einem \`\`\`json-Codeblock, ohne Text davor oder danach. Halte dich genau an diese Struktur:

\`\`\`json
{
  "id": "thema-${stamp}",
  "title": "Titel des Kurses",
  "emoji": "📘",
  "color": "blau",
  "description": "Ein Satz, worum es in dem Kurs geht.",
  "tiles": [
    {
      "id": "kachel-1",
      "title": "Titel der Kachel",
      "emoji": "🔬",
      "intro": ["Erste Leitfrage?", "Zweite Leitfrage?"],
      "steps": [
        { "type": "text", "title": "Überschrift der Seite", "text": "Erster Absatz mit einem **Schlüsselbegriff** …\\n\\nZweiter Absatz …" },
        { "type": "choice", "question": "Frage zur Seite?", "options": ["Antwort A", "Antwort B", "Antwort C"], "answer": 1, "explanation": "Warum Antwort B stimmt.", "variants": [
          { "type": "choice", "question": "Dieselbe Sache an einem anderen Beispiel?", "options": ["Antwort X", "Antwort Y", "Antwort Z"], "answer": 2, "explanation": "Warum Z stimmt." },
          { "type": "truefalse", "statement": "Eine Aussage, die dasselbe Wissen prüft.", "answer": true, "explanation": "Warum." }
        ] },
        { "type": "text", "title": "Nächste Seite", "text": "…", "image": { "src": "https://upload.wikimedia.org/…", "credit": "Bild: Name, Lizenz, via Wikimedia Commons" } },
        { "type": "binary", "question": "Ein Fallbeispiel: Was ist richtig?", "options": ["Erste Möglichkeit", "Zweite Möglichkeit"], "answer": 0, "explanation": "Warum." },
        { "type": "text", "title": "Dritte Seite", "text": "…" },
        { "type": "cloze", "text": "Ein Satz mit einer ___ darin.", "options": ["Lücke", "Wand", "Tür"], "answer": 0, "explanation": "Warum." },
        { "type": "truefalse", "statement": "Eine Aussage zur ganzen Kachel.", "answer": false, "explanation": "Warum sie nicht stimmt." },
        { "type": "order", "question": "Bringe die Schritte in die richtige Reihenfolge.", "items": ["Erster Schritt", "Zweiter Schritt", "Dritter Schritt"], "explanation": "Warum diese Reihenfolge." },
        { "type": "sort", "question": "Ordne die Beispiele zu.", "groups": ["Erste Gruppe", "Zweite Gruppe"], "items": [{ "text": "Beispiel A", "group": 0 }, { "text": "Beispiel B", "group": 1 }, { "text": "Beispiel C", "group": 0 }], "explanation": "Warum diese Zuordnung." },
        { "type": "recall", "question": "Eine offene Frage zur ganzen Kachel: Warum ist das so?", "answer": "Die Musterantwort in ein bis zwei Sätzen.", "explanation": "Optional: ein zusätzlicher Hinweis." }
      ],
      "recap": ["Erste Kernaussage.", "Zweite Kernaussage.", "Dritte Kernaussage."],
      "advanced": [
        { "type": "choice", "level": 2, "question": "Ein neuer Fall aus der Praxis: Was folgt daraus?", "options": ["Richtige Folgerung", "Typischer Denkfehler", "Verwechslung mit einem ähnlichen Begriff"], "answer": 0, "explanation": "Der Lösungsweg in 2 bis 4 Sätzen.", "variants": [
          { "type": "binary", "question": "Derselbe Gedanke an einem anderen Fall?", "options": ["Erste Möglichkeit", "Zweite Möglichkeit"], "answer": 1, "explanation": "Warum." }
        ] },
        { "type": "number", "level": 2, "question": "Eine Rechenaufgabe mit allen nötigen Werten: Wie groß ist x?", "answer": 12.5, "tolerance": 0.1, "unit": "mm", "explanation": "Der Rechenweg." },
        { "type": "case", "level": 3, "title": "Kurzer Titel", "text": "Die Ausgangslage mit allen Angaben.", "parts": [
          { "type": "number", "question": "Erster Schritt: Was ergibt die Rechnung?", "answer": 2, "explanation": "Der Rechenweg." },
          { "type": "binary", "question": "Was folgt daraus?", "options": ["Erste Folgerung", "Zweite Folgerung"], "answer": 1, "explanation": "Warum." }
        ], "explanation": "Der rote Faden der ganzen Aufgabe." }
      ]
    }
  ]
}
\`\`\`

Regeln für das JSON:
- "id" des Kurses: kurzer Name zum Thema aus Kleinbuchstaben, Ziffern und Bindestrichen, gefolgt von -${stamp} (z. B. "photosynthese-${stamp}"). So überschneidet er sich nicht mit anderen Kursen.
- Jede Kachel hat eine eigene "id" ("kachel-1", "kachel-2", …) und ein passendes Emoji.
- "color" ist einer dieser Namen: ${COURSE_COLOR_NAMES.join(', ')}.
- "answer" bei "choice", "binary" und "cloze" ist die Nummer der richtigen Antwort in "options", gezählt ab 0 (0 = erste Antwort).
- "answer" bei "truefalse" ist true oder false (ohne Anführungszeichen).
- Der Lückentext enthält genau eine Lücke aus drei Unterstrichen: ___
- "recall" hat "question" und "answer" (beides Text), keine "options". "order" hat "question" und "items" (3 bis 6 verschiedene Einträge in der richtigen Reihenfolge), kein "answer". "sort" hat "question", "groups" (2 bis 6 verschiedene Texte) und "items" (3 bis 8 Objekte mit "text" und "group"), kein "answer". "shape" gibt es nur bei "order" und "sort" und nur mit dem Wert "pyramid".
- "variants" ist eine Liste mit 1 bis 5 Fragen (keine Seiten) und steht nur bei Fragen.
- Zahlen in "number", "estimate", "tolerance", "min", "max", "accept" und "area" stehen ohne Anführungszeichen und mit Dezimalpunkt (12.5, nicht "12,5").
- "advanced" steht an der Kachel (neben "steps") und ist eine Liste von Fragen (keine Seiten). Jede hat "level" mit dem Wert 2 oder 3 (als Zahl, ohne Anführungszeichen).
- Gehören mehrere Kurse zum selben Themengebiet (z. B. mehrere Teile einer Vorlesung), gib ihnen dasselbe "group" (z. B. "group": "Fertigungstechnik"). Sie stehen dann auf der Karte beieinander. Sonst lass "group" weg.
- Nur gerade Anführungszeichen ("), keine Kommentare, kein Komma nach dem letzten Element einer Liste.

Wenn ich dich später bitte, einen bestehenden Kurs zu überarbeiten, behalte seine "id", die IDs der Kacheln und den Wortlaut der bestehenden Fragen bei. Dann ersetzt die App den alten Kurs und mein Fortschritt bleibt erhalten. Neue Varianten darfst du jederzeit ergänzen; sie ändern den Fortschritt nicht.`
}
