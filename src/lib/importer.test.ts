// Tests für den Kurs-Import. Aufruf: npm test

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { extractJson, parseCourses, slugify, uniqueId, withFreshIds } from './importer.ts'

const tile = (extra: object = {}) => ({
  id: 't1',
  title: 'Erste Kachel',
  intro: ['Was ist X?', 'Wer fand X?'],
  steps: [
    { type: 'text', title: 'Start', text: 'Absatz eins.\n\nAbsatz **zwei**.' },
    { type: 'choice', question: 'Welche?', options: ['A', 'B', 'C'], answer: 2, explanation: 'Weil C.' },
    { type: 'binary', question: 'Oben oder unten?', options: ['Oben', 'Unten'], answer: 1 },
    { type: 'truefalse', statement: 'Stimmt das?', answer: false },
    { type: 'cloze', text: 'Die ___ ist rund.', options: ['Erde', 'Scheibe'], answer: 0 },
  ],
  recap: ['X ist wichtig.'],
  ...extra,
})

const course = (extra: object = {}) => ({
  id: 'test-kurs',
  title: 'Testkurs',
  emoji: '🧪',
  description: 'Zum Testen.',
  color: 'gruen',
  tiles: [tile()],
  ...extra,
})

const json = (value: unknown) => JSON.stringify(value, null, 2)

function errorsOf(raw: string): string[] {
  const result = parseCourses(raw)
  assert.equal(result.ok, false, 'Import hätte fehlschlagen sollen')
  return result.ok ? [] : result.errors
}

describe('JSON aus eingefügtem Text holen', () => {
  it('entfernt ```json-Rahmen', () => {
    assert.equal(extractJson('```json\n{"a":1}\n```'), '{"a":1}')
    assert.equal(extractJson('```\n[1]\n```'), '[1]')
  })

  it('entfernt Begleittext von Claude', () => {
    assert.equal(extractJson('Hier ist dein Kurs:\n\n{"a":1}\n\nViel Spaß!'), '{"a":1}')
    assert.equal(extractJson('Klar!\n```json\n{"a":1}\n```\nNoch Fragen?'), '{"a":1}')
  })

  it('verkraftet einen fehlenden schließenden Rahmen', () => {
    assert.equal(extractJson('```json\n{"a":1}'), '{"a":1}')
  })

  it('lässt sich von einem im Text erwähnten ```json nicht irritieren', () => {
    assert.equal(extractJson('Hier als ```json-Block:\n\n```json\n{"a":1}\n```'), '{"a":1}')
  })

  it('entfernt ein unsichtbares BOM-Zeichen am Anfang', () => {
    assert.equal(extractJson(String.fromCharCode(0xfeff) + '{"a":1}'), '{"a":1}')
  })
})

describe('Gültige Kurse importieren', () => {
  it('liest einen Kurs mit allen Fragetypen, Einleitung und Rückblick', () => {
    const result = parseCourses(json(course()))
    assert.ok(result.ok, result.ok ? '' : result.errors.join('\n'))
    const t = result.courses[0].tiles[0]
    assert.equal(result.courses[0].color, 'gruen')
    assert.deepEqual(t.intro, ['Was ist X?', 'Wer fand X?'])
    assert.deepEqual(t.recap, ['X ist wichtig.'])
    assert.deepEqual(
      t.steps.map((s) => s.type),
      ['text', 'choice', 'binary', 'truefalse', 'cloze'],
    )
    assert.deepEqual(result.notes, [])
  })

  it('liest Karteikarte, Reihenfolge und Themengebiet', () => {
    const steps = [
      { type: 'text', text: 'Seite.' },
      { type: 'recall', question: ' Warum ist der Himmel blau? ', answer: 'Weil kurzwelliges Licht stärker gestreut wird.', explanation: 'Rayleigh-Streuung.' },
      { type: 'recall', question: 'Wie viele Seiten hat ein Sechseck?', answer: 6 },
      { type: 'order', question: 'Vom Rohteil zum Fertigteil:', items: ['Gießen', ' Entgraten ', 'Schleifen'] },
    ]
    const result = parseCourses(json(course({ group: ' Fertigung ', tiles: [tile({ steps })] })))
    assert.ok(result.ok, result.ok ? '' : result.errors.join('\n'))
    assert.equal(result.courses[0].group, 'Fertigung')
    const [, recall, numeric, order] = result.courses[0].tiles[0].steps
    assert.deepEqual(recall, {
      type: 'recall',
      question: 'Warum ist der Himmel blau?',
      answer: 'Weil kurzwelliges Licht stärker gestreut wird.',
      explanation: 'Rayleigh-Streuung.',
    })
    assert.deepEqual(numeric, { type: 'recall', question: 'Wie viele Seiten hat ein Sechseck?', answer: '6' })
    assert.deepEqual(order, { type: 'order', question: 'Vom Rohteil zum Fertigteil:', items: ['Gießen', 'Entgraten', 'Schleifen'] })
  })

  it('gibt Hinweise zu langen Seiten und Kacheln ohne Frage, importiert aber trotzdem', () => {
    const long = Array.from({ length: 250 }, (_, i) => `Wort${i}`).join(' ')
    const tiles = [
      tile({ id: 'a', title: 'Mit langer Seite', steps: [{ type: 'text', text: 'Kurz.' }, { type: 'text', text: long }, { type: 'truefalse', statement: 'S', answer: true }] }),
      tile({ id: 'b', title: 'Nur zum Lesen', steps: [{ type: 'text', text: 'Nur Text.' }] }),
    ]
    const result = parseCourses(json(course({ tiles })))
    assert.ok(result.ok)
    assert.equal(result.notes.length, 2)
    assert.match(result.notes[0], /1 Seite ist länger als 220 Wörter.*„Mit langer Seite“, Seite 2 \(250 Wörter\)/)
    assert.match(result.notes[1], /1 Kachel hat keine Frage.*„Nur zum Lesen“/)
  })

  it('nimmt ältere Kurse mit „lessons“ an', () => {
    const old = { id: 'alt', title: 'Alt', lessons: [{ id: 'l1', title: 'L', steps: [{ type: 'text', text: 'T' }] }] }
    const result = parseCourses(json(old))
    assert.ok(result.ok)
    assert.equal(result.courses[0].tiles[0].id, 'l1')
  })

  it('liest Bilder als Objekt oder als einfache Adresse', () => {
    const steps = [
      { type: 'text', text: 'A', image: { src: 'https://example.org/a.jpg', credit: 'Bild: X' } },
      { type: 'text', text: 'B', image: 'https://example.org/b.jpg' },
    ]
    const result = parseCourses(json(course({ tiles: [tile({ steps })] })))
    assert.ok(result.ok)
    const [a, b] = result.courses[0].tiles[0].steps
    assert.deepEqual(a.type === 'text' && a.image, { src: 'https://example.org/a.jpg', credit: 'Bild: X' })
    assert.deepEqual(b.type === 'text' && b.image, { src: 'https://example.org/b.jpg' })
  })

  it('setzt das Bild auf Wunsch hinter einen späteren Absatz', () => {
    const image = 'https://example.org/a.jpg'
    const parse = (step: object) => parseCourses(json(course({ tiles: [tile({ steps: [{ type: 'text', text: 'A\n\nB', image, ...step }] })] })))
    const later = parse({ imageAfter: 2 })
    assert.ok(later.ok)
    assert.equal(later.courses[0].tiles[0].steps[0].type === 'text' && later.courses[0].tiles[0].steps[0].imageAfter, 2)
    // Standard 1 wird nicht gespeichert
    const first = parse({ imageAfter: 1 })
    assert.ok(first.ok && first.courses[0].tiles[0].steps[0].type === 'text' && first.courses[0].tiles[0].steps[0].imageAfter === undefined)
    for (const bad of [0, 1.5, '2']) {
      const result = parse({ imageAfter: bad })
      assert.ok(!result.ok && /„imageAfter“/.test(result.errors[0]), String(bad))
    }
  })

  it('liest ein Lösungsbild an der Karteikarte', () => {
    const recall = { type: 'recall', question: 'Skizziere den Aufbau.', answer: 'Siehe Bild.', answerImage: { src: 'https://example.org/l.png', alt: 'Lösung' } }
    const result = parseCourses(json(course({ tiles: [tile({ steps: [{ type: 'text', text: 'T' }, recall] })] })))
    assert.ok(result.ok)
    const step = result.courses[0].tiles[0].steps[1]
    assert.deepEqual(step.type === 'recall' && step.answerImage, { src: 'https://example.org/l.png', alt: 'Lösung' })
    const bad = parseCourses(json(course({ tiles: [tile({ steps: [{ type: 'text', text: 'T' }, { ...recall, answerImage: { alt: 'x' } }] })] })))
    assert.ok(!bad.ok && /„answerImage“ braucht eine Bildadresse/.test(bad.errors[0]))
  })

  it('liest eine Liste von Kursen und { "courses": [...] }', () => {
    const list = parseCourses(json([course(), course({ id: 'zweiter' })]))
    assert.ok(list.ok)
    assert.equal(list.courses.length, 2)
    assert.ok(parseCourses(json({ courses: [course()] })).ok)
  })

  it('ergänzt fehlende Kachel-IDs aus dem Titel', () => {
    const result = parseCourses(
      json(
        course({
          tiles: [
            tile({ id: undefined, title: 'Über das Gedächtnis' }),
            tile({ id: undefined, title: 'Über das Gedächtnis' }),
            tile({ id: undefined, title: 'Dritte' }),
          ],
        }),
      ),
    )
    assert.ok(result.ok)
    assert.deepEqual(
      result.courses[0].tiles.map((t) => t.id),
      ['ueber-das-gedaechtnis', 'ueber-das-gedaechtnis-2', 'dritte'],
    )
    assert.match(result.notes[0], /3 fehlende Kachel-IDs/)
  })

  it('ergänzt eine fehlende Kurs-ID aus dem Titel', () => {
    const result = parseCourses(json(course({ id: undefined, title: 'Grüne Pflanzen' })))
    assert.ok(result.ok)
    assert.equal(result.courses[0].id, 'gruene-pflanzen')
    assert.match(result.notes[0], /Keine ID angegeben/)
  })

  it('übernimmt nur bekannte Felder und schneidet Leerzeichen ab', () => {
    const result = parseCourses(json(course({ title: '  Testkurs  ', extra: 'ignoriert' })))
    assert.ok(result.ok)
    assert.equal(result.courses[0].title, 'Testkurs')
    assert.equal('extra' in result.courses[0], false)
  })
})

describe('Fehler verständlich melden', () => {
  it('meldet ungültiges JSON mit Zeile und Tipp zum Komma', () => {
    const errors = errorsOf('{\n  "id": "x",\n  "title": "T",\n}')
    assert.match(errors[0], /nicht gültig/)
    assert.ok(errors.some((e) => /kein Komma/.test(e)), errors.join('\n'))
  })

  it('erkennt typografische Anführungszeichen', () => {
    assert.ok(errorsOf('{ „id“: „x“ }').some((e) => /typografische/.test(e)))
  })

  it('nennt Kurs, Kachel und Schritt beim Fehler', () => {
    const bad = course({
      tiles: [
        tile(),
        tile({
          id: 't2',
          title: 'Zweite Kachel',
          steps: [
            { type: 'text', text: 'Ok.' },
            { type: 'choice', question: 'Welche?', options: ['A', 'B', 'C', 'D'], answer: 4 },
          ],
        }),
      ],
    })
    const errors = errorsOf(json(bad))
    assert.equal(errors.length, 1)
    assert.match(errors[0], /Kurs \(„Testkurs“\) › Kachel 2 \(„Zweite Kachel“\) › Schritt 2 \(Frage\)/)
    assert.match(errors[0], /„answer“ ist 4, erlaubt sind aber nur 0 bis 3/)
  })

  it('sammelt mehrere Fehler auf einmal', () => {
    const bad = course({
      title: '',
      tiles: [
        tile({
          steps: [
            { type: 'text', text: '' },
            { type: 'quiz', question: 'x' },
            { type: 'truefalse', statement: 'S', answer: 'true' },
            { question: 'ohne Typ' },
          ],
        }),
      ],
    })
    const errors = errorsOf(json(bad))
    assert.ok(errors.some((e) => /Titel \(„title“\) fehlt/.test(e)))
    assert.ok(errors.some((e) => /Schritt 1 \(Seite\): Der Lesetext/.test(e)))
    assert.ok(errors.some((e) => /Unbekannter Typ „quiz“/.test(e)))
    assert.ok(errors.some((e) => /true oder false sein – ohne Anführungszeichen/.test(e)))
    assert.ok(errors.some((e) => /Schritt 4: Die Angabe „type“ fehlt/.test(e)))
  })

  it('prüft Karteikarte und Reihenfolge', () => {
    const steps = [
      { type: 'recall', question: 'Warum?' },
      { type: 'order', question: 'Ordne.', items: ['a', 'b'] },
      { type: 'order', question: 'Ordne.', items: ['a', 'b', 'a'] },
      { type: 'order', question: 'Ordne.', items: ['a', '', 'c'] },
    ]
    const errors = errorsOf(json(course({ tiles: [tile({ steps })] })))
    assert.ok(errors.some((e) => /Schritt 1 \(Frage\): Die Antwort \(„answer“\) fehlt/.test(e)), errors.join('\n'))
    assert.ok(errors.some((e) => /Schritt 2 \(Frage\): „items“ muss eine Liste mit 3 bis 6 Einträgen/.test(e)))
    assert.ok(errors.some((e) => /Schritt 3 \(Frage\): In „items“ kommt ein Eintrag doppelt vor/.test(e)))
    assert.ok(errors.some((e) => /Schritt 4 \(Frage\): Eintrag 2 in „items“ ist leer/.test(e)))
  })

  it('liest Zuordnen und Pyramide', () => {
    const steps = [
      { type: 'text', text: 'Seite.' },
      {
        type: 'sort',
        question: ' Ordne zu. ',
        groups: ['Unten', ' Oben '],
        items: [{ text: 'Brot', group: 0 }, { text: ' Wasser ', group: 0 }, { text: 'Ruhm', group: 1 }],
        shape: 'pyramid',
      },
      { type: 'order', question: 'Von unten nach oben:', items: ['a', 'b', 'c'], shape: 'pyramid' },
    ]
    const result = parseCourses(json(course({ tiles: [tile({ steps })] })))
    assert.ok(result.ok, result.ok ? '' : result.errors.join('\n'))
    const [, sort, order] = result.courses[0].tiles[0].steps
    assert.deepEqual(sort, {
      type: 'sort',
      question: 'Ordne zu.',
      groups: ['Unten', 'Oben'],
      items: [{ text: 'Brot', group: 0 }, { text: 'Wasser', group: 0 }, { text: 'Ruhm', group: 1 }],
      shape: 'pyramid',
    })
    assert.equal(order.type === 'order' && order.shape, 'pyramid')
  })

  it('prüft Zuordnen', () => {
    const items = [{ text: 'a', group: 0 }, { text: 'b', group: 1 }, { text: 'c', group: 0 }]
    const steps = [
      { type: 'sort', question: 'Ordne.', groups: ['Eins'], items },
      { type: 'sort', question: 'Ordne.', groups: ['Eins', 'Zwei'], items: [...items.slice(0, 2), { text: 'c', group: 2 }] },
      { type: 'sort', question: 'Ordne.', groups: ['Eins', 'Zwei'], items: [...items, { text: 'a', group: 1 }] },
      { type: 'sort', question: 'Ordne.', groups: ['Eins', 'Zwei'], items, shape: 'kreis' },
      { type: 'sort', question: 'Ordne.', groups: ['Eins', 'Zwei'], items: items.slice(0, 2) },
    ]
    const errors = errorsOf(json(course({ tiles: [tile({ steps })] })))
    assert.ok(errors.some((e) => /Schritt 1 \(Frage\): „groups“ muss eine Liste mit 2 bis 6/.test(e)), errors.join('\n'))
    assert.ok(errors.some((e) => /Schritt 2 \(Frage\): Eintrag 3 in „items“: „group“ muss die Nummer/.test(e)))
    assert.ok(errors.some((e) => /Schritt 3 \(Frage\): In „items“ kommt ein Eintrag doppelt vor/.test(e)))
    assert.ok(errors.some((e) => /Schritt 4 \(Frage\): „shape“ kann nur "pyramid" sein/.test(e)))
    assert.ok(errors.some((e) => /Schritt 5 \(Frage\): „items“ muss eine Liste mit 3 bis 8/.test(e)))
  })

  it('prüft Entweder-oder und Lückentext', () => {
    const steps = [
      { type: 'binary', question: 'F?', options: ['a', 'b', 'c'], answer: 0 },
      { type: 'cloze', text: 'Ohne Lücke.', options: ['a', 'b'], answer: 0 },
      { type: 'cloze', text: 'Zwei ___ und ___.', options: ['a', 'b'], answer: 0 },
    ]
    const errors = errorsOf(json(course({ tiles: [tile({ steps })] })))
    assert.ok(errors.some((e) => /genau 2 Antworten/.test(e)), errors.join('\n'))
    assert.ok(errors.some((e) => /genau eine Lücke „___“ \(gefunden: 0\)/.test(e)))
    assert.ok(errors.some((e) => /genau eine Lücke „___“ \(gefunden: 2\)/.test(e)))
  })

  it('prüft Bilder, Farben, Einleitung und Rückblick', () => {
    const bad = course({
      color: 'pink',
      tiles: [
        tile({
          intro: 'kein Array',
          recap: ['ok', ''],
          steps: [{ type: 'text', text: 'T', image: { src: 'http://unsicher.org/a.jpg' } }],
        }),
      ],
    })
    const errors = errorsOf(json(bad))
    assert.ok(errors.some((e) => /Unbekannte Farbe „pink“/.test(e)))
    assert.ok(errors.some((e) => /„intro“ muss eine Liste von Texten/.test(e)))
    assert.ok(errors.some((e) => /„recap“ muss eine Liste von Texten/.test(e)))
    assert.ok(errors.some((e) => /mit https:\/\/ beginnen/.test(e)))
  })

  it('verlangt gültige Listen', () => {
    const one = [{ type: 'choice', question: 'F?', options: ['nur eine'], answer: 0 }]
    assert.match(errorsOf(json(course({ tiles: [tile({ steps: one })] })))[0], /2 bis 6 Antworten/)
    assert.match(errorsOf(json(course({ tiles: [] })))[0], /mindestens einer Kachel/)
    assert.match(errorsOf(json(course({ tiles: [tile({ steps: [] })] })))[0], /mindestens einem Schritt/)
  })

  it('meldet doppelte IDs', () => {
    assert.match(errorsOf(json([course(), course()]))[0], /mehrfach vor/)
    assert.match(errorsOf(json(course({ tiles: [tile(), tile()] })))[0], /Kachel-ID „t1“ kommt in diesem Kurs mehrfach vor/)
  })

  it('meldet leere Eingabe und falsche Grundform', () => {
    assert.match(errorsOf('   ')[0], /nichts eingefügt/)
    assert.match(errorsOf('42')[0], /Erwartet wird ein Kurs/)
    assert.match(errorsOf('[]')[0], /keinen Kurs/)
  })
})

describe('IDs', () => {
  it('erzeugt lesbare IDs aus Titeln', () => {
    assert.equal(slugify('Über das Gedächtnis!'), 'ueber-das-gedaechtnis')
    assert.equal(slugify('  Café & Straße  '), 'cafe-strasse')
    assert.equal(slugify('???'), '')
  })

  it('findet freie IDs', () => {
    assert.equal(uniqueId('kurs', new Set()), 'kurs')
    assert.equal(uniqueId('kurs', new Set(['kurs', 'kurs-2'])), 'kurs-3')
  })

  it('vergibt bei „Als neuen Kurs hinzufügen“ neue IDs und Titel', () => {
    const result = parseCourses(json([course(), course({ id: 'neu' })]))
    assert.ok(result.ok)
    const renamed = withFreshIds(result.courses, [
      { id: 'test-kurs', title: 'Testkurs' },
      { id: 'lernen-lernen', title: 'Lernen lernen' },
    ])
    assert.deepEqual(
      renamed.map((c) => [c.id, c.title]),
      [
        ['test-kurs-2', 'Testkurs (2)'],
        ['neu', 'Testkurs'],
      ],
    )
  })
})

describe('Mitgelieferte Inhalte', () => {
  it('Vorlage für Claude enthält ein fehlerfrei importierbares Beispiel', async () => {
    const { claudeTemplate } = await import('../content/claude-template.ts')
    const result = parseCourses(claudeTemplate(new Date(2026, 10, 12)))
    assert.ok(result.ok, result.ok ? '' : result.errors.join('\n'))
    assert.equal(result.courses[0].id, 'thema-20261112')
  })

  it('Beispielkurs ist im gültigen Format', async () => {
    const { SAMPLE_COURSE } = await import('../content/sample-course.ts')
    const result = parseCourses(JSON.stringify(SAMPLE_COURSE))
    assert.ok(result.ok, result.ok ? '' : result.errors.join('\n'))
  })
})

describe('Schwerere Fragen („advanced“)', () => {
  const hard = (extra: object = {}) => ({
    type: 'choice',
    question: 'Eine Welle Ø 30 g6 in einer Bohrung H7: Welche Passung?',
    options: ['Spiel', 'Übergang', 'Übermaß'],
    answer: 0,
    level: 2,
    explanation: 'Lösungsweg.',
    ...extra,
  })

  it('übernimmt Fragen mit Stufe und Varianten', () => {
    const variant = { type: 'truefalse', statement: 'H7/g6 ist eine Spielpassung.', answer: true }
    const result = parseCourses(json(course({ tiles: [tile({ advanced: [hard({ variants: [variant] }), hard({ question: 'Experte?', level: 3 })] })] })))
    assert.ok(result.ok, result.ok ? '' : result.errors.join('\n'))
    const advanced = result.courses[0].tiles[0].advanced!
    assert.deepEqual(advanced.map((step) => step.level), [2, 3])
    assert.equal(advanced[0].variants?.length, 1)
    assert.equal(result.courses[0].tiles[0].steps.length, 5)
  })

  it('verlangt Stufe 2 oder 3 und nur Fragen', () => {
    const [noLevel] = errorsOf(json(course({ tiles: [tile({ advanced: [hard({ level: undefined })] })] })))
    assert.match(noLevel, /Schwerere Frage 1: „level“ muss 2 \(Anwenden\) oder 3 \(Experte\) sein/)
    assert.match(errorsOf(json(course({ tiles: [tile({ advanced: [hard({ level: 1 })] })] })))[0], /„level“ muss 2/)
    assert.match(errorsOf(json(course({ tiles: [tile({ advanced: [{ type: 'text', text: 'Seite' }] })] })))[0], /nur Fragen, keine Seiten/)
    assert.match(errorsOf(json(course({ tiles: [tile({ advanced: hard() })] })))[0], /„advanced“ muss eine Liste von Fragen sein/)
    assert.match(errorsOf(json(course({ tiles: [tile({ advanced: [hard({ options: ['A'] })] })] })))[0], /Schwerere Frage 1.*„options“/)
  })

  it('lässt eine leere Liste weg', () => {
    const result = parseCourses(json(course({ tiles: [tile({ advanced: [] })] })))
    assert.ok(result.ok)
    assert.equal('advanced' in result.courses[0].tiles[0], false)
  })
})

describe('Neue Fragetypen im Import', () => {
  const withSteps = (...steps: object[]) => json(course({ tiles: [tile({ steps: [{ type: 'text', text: 'Seite.' }, ...steps] })] }))
  const ok = (raw: string) => {
    const result = parseCourses(raw)
    assert.ok(result.ok, result.ok ? '' : result.errors.join('\n'))
    return result.courses[0].tiles[0].steps.slice(1)
  }
  const image = { src: 'https://upload.wikimedia.org/x.png', alt: 'Zeichnung' }

  it('übernimmt alle sechs Typen', () => {
    const steps = ok(
      withSteps(
        { type: 'number', question: 'β?', answer: 2, tolerance: 0.05, unit: '' },
        { type: 'multi', question: 'Welche?', options: ['A', 'B', 'C'], answers: [2, 0] },
        { type: 'match', question: 'Verbinde', pairs: [{ left: 'a', right: '1' }, { left: 'b', right: '2' }, { left: 'c', right: '3' }] },
        { type: 'estimate', question: 'Wie rau?', min: 0.1, max: 100, answer: 2, accept: [1, 4], unit: 'µm', log: true },
        { type: 'hotspot', question: 'Wo?', image, area: { x: 40, y: 60, r: 8 } },
        {
          type: 'case',
          title: 'Napf',
          text: 'Ausgangslage.',
          parts: [
            { type: 'number', question: 'β?', answer: 2 },
            { type: 'binary', question: 'Ein Zug?', options: ['Ja', 'Nein'], answer: 1 },
          ],
          variants: [{ type: 'case', text: 'Andere Lage.', parts: [{ type: 'truefalse', statement: 'S', answer: true }, { type: 'number', question: 'x?', answer: 1 }] }],
        },
      ),
    )
    assert.deepEqual(steps.map((s) => s.type), ['number', 'multi', 'match', 'estimate', 'hotspot', 'case'])
    const [number, multi, , estimate, , study] = steps
    assert.ok(number.type === 'number' && number.tolerance === 0.05 && !('unit' in number))
    assert.ok(multi.type === 'multi' && multi.answers.join() === '0,2')
    assert.ok(estimate.type === 'estimate' && estimate.log === true && estimate.accept?.join() === '1,4')
    assert.ok(study.type === 'case' && study.parts.length === 2 && study.variants?.length === 1)
  })

  it('meldet Fehler verständlich', () => {
    const first = (step: object) => errorsOf(withSteps(step))[0]
    assert.match(first({ type: 'number', question: '?', answer: '12,5' }), /„answer“ muss eine Zahl sein/)
    assert.match(first({ type: 'number', question: '?', answer: 1, tolerance: -1 }), /„tolerance“/)
    assert.match(first({ type: 'multi', question: '?', options: ['A', 'B', 'C'], answers: [] }), /„answers“/)
    assert.match(first({ type: 'multi', question: '?', options: ['A', 'B', 'C'], answers: [0, 1, 2] }), /Mindestens eine Antwort muss falsch sein/)
    assert.match(first({ type: 'match', question: '?', pairs: [{ left: 'a', right: '1' }, { left: 'a', right: '2' }, { left: 'c', right: '3' }] }), /doppelt/)
    assert.match(first({ type: 'estimate', question: '?', min: 10, max: 1, answer: 5 }), /min kleiner als max/)
    assert.match(first({ type: 'estimate', question: '?', min: 0, max: 10, answer: 5, log: true }), /logarithmische/)
    assert.match(first({ type: 'estimate', question: '?', min: 0, max: 10, answer: 5, accept: [6, 8] }), /„accept“/)
    assert.match(first({ type: 'hotspot', question: '?', area: { x: 1, y: 1, r: 1 } }), /„image“ fehlt/)
    assert.match(first({ type: 'hotspot', question: '?', image, area: { x: 120, y: 1, r: 1 } }), /„area“/)
    assert.match(first({ type: 'case', text: 'Lage', parts: [{ type: 'number', question: '?', answer: 1 }] }), /2 bis 4 Teilfragen/)
    assert.match(
      first({ type: 'case', text: 'Lage', parts: [{ type: 'text', text: 'x' }, { type: 'number', question: '?', answer: 1 }] }),
      /Teil a\).*keine Seite/,
    )
    assert.match(
      first({
        type: 'case',
        text: 'Lage',
        parts: [{ type: 'number', question: '?', answer: 1, variants: [{ type: 'number', question: '!', answer: 2 }] }, { type: 'number', question: '?', answer: 1 }],
      }),
      /Teilfragen haben keine Varianten/,
    )
    assert.match(first({ type: 'case', text: 'Lage', parts: [{ type: 'choice', question: '?', options: ['A'], answer: 0 }, { type: 'number', question: '?', answer: 1 }] }), /Teil a\).*„options“/)
  })
})
