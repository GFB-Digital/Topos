// Tests für die Auswertung der neuen Fragetypen. Aufruf: npm test

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  draftCorrect,
  draftReady,
  estimateAccept,
  estimateCorrect,
  estimatePosition,
  estimateValue,
  formatNumber,
  hotspotCorrect,
  initialDraft,
  matchCorrect,
  matchPlace,
  matchSelect,
  multiCorrect,
  numberCorrect,
  parseNumber,
  roundSignificant,
  toggleSign,
} from './answers.ts'
import { correctLabel, guessChance } from './model.ts'
import type { CaseStep, EstimateStep, HotspotStep, MatchStep, MultiStep, NumberStep } from './types.ts'

describe('Zahl eingeben', () => {
  it('liest Komma, Punkt, Tausender, Minus und Leerzeichen', () => {
    assert.equal(parseNumber('12,5'), 12.5)
    assert.equal(parseNumber('12.5'), 12.5)
    assert.equal(parseNumber(' 1.234,5 '), 1234.5)
    assert.equal(parseNumber('1 234,5'), 1234.5)
    assert.equal(parseNumber('−3'), -3)
    assert.equal(parseNumber('-0,007'), -0.007)
    assert.equal(parseNumber('2,5e3'), 2500)
    assert.equal(parseNumber(',5'), 0.5)
  })

  it('wechselt das Vorzeichen per Knopf', () => {
    assert.equal(toggleSign('7'), '−7')
    assert.equal(toggleSign('−7'), '7')
    assert.equal(toggleSign('-0,5'), '0,5')
    assert.equal(toggleSign(''), '−')
    assert.equal(parseNumber(toggleSign('7')), -7)
  })

  it('lehnt Text und Leeres ab', () => {
    for (const bad of ['', ' ', 'zwölf', '12 mm', '1,2,3', '--3', '.']) assert.equal(parseNumber(bad), null, bad)
  })

  it('wertet mit Toleranz, ohne Angabe 1 %', () => {
    const step: NumberStep = { type: 'number', question: '?', answer: 132.3, unit: 'mm' }
    assert.ok(numberCorrect(step, 132.3))
    assert.ok(numberCorrect(step, 131))
    assert.ok(!numberCorrect(step, 130.9))
    assert.ok(numberCorrect({ ...step, tolerance: 0.5 }, 132.8))
    assert.ok(!numberCorrect({ ...step, tolerance: 0.5 }, 132.9))
    // genau 0: nur 0 selbst, auch bei Rundungsfehlern
    assert.ok(numberCorrect({ answer: 0 }, 0.1 + 0.2 - 0.3))
    assert.ok(!numberCorrect({ answer: 0 }, 0.01))
    // Rechnen mit Kommazahlen: Grenze genau getroffen
    assert.ok(numberCorrect({ answer: 0.3, tolerance: 0.1 }, 0.4))
    assert.equal(correctLabel(step), `${formatNumber(132.3)} mm`)
    assert.equal(guessChance(step), 0)
  })

  it('kann erst geprüft werden, wenn eine Zahl dasteht', () => {
    const step: NumberStep = { type: 'number', question: '?', answer: 2 }
    assert.equal(draftReady(step, { kind: 'number', text: 'zwei' }), false)
    assert.equal(draftCorrect(step, { kind: 'number', text: '2,0' }), true)
  })
})

describe('Mehrere richtig', () => {
  const step: MultiStep = { type: 'multi', question: '?', options: ['A', 'B', 'C', 'D'], answers: [0, 2] }

  it('ist nur mit genau den richtigen Antworten richtig', () => {
    assert.ok(multiCorrect(step, [2, 0]))
    assert.ok(!multiCorrect(step, [0]))
    assert.ok(!multiCorrect(step, [0, 1, 2]))
    assert.equal(draftReady(step, { kind: 'multi', chosen: [] }), false)
    assert.equal(correctLabel(step), 'A; C')
    assert.equal(guessChance(step), 1 / 15)
  })
})

describe('Paare verbinden', () => {
  const step: MatchStep = {
    type: 'match',
    question: '?',
    pairs: [
      { left: 'H7/g6', right: 'Spiel' },
      { left: 'H7/n6', right: 'Übergang' },
      { left: 'H7/s6', right: 'Übermaß' },
    ],
  }

  it('füllt die aktive Zeile und springt zur nächsten freien', () => {
    let draft = initialDraft(step)
    assert.ok(draft?.kind === 'match')
    draft = matchPlace(draft, 1) // Zeile 0 bekommt „Übergang“
    assert.deepEqual(draft.assign, [1, -1, -1])
    assert.equal(draft.active, 1)
    draft = matchPlace(draft, 1) // schon vergeben: nichts passiert
    assert.deepEqual(draft.assign, [1, -1, -1])
    draft = matchSelect(draft, 2) // Zeile 2 wählen
    draft = matchPlace(draft, 2)
    assert.equal(draft.active, 1) // übrig: Zeile 1
    draft = matchPlace(draft, 0)
    assert.deepEqual(draft.assign, [1, 0, 2])
    assert.ok(draftReady(step, draft))
    assert.ok(!draftCorrect(step, draft))
    // Zeile 0 lösen: Kärtchen kommt zurück, Zeile wird aktiv
    draft = matchSelect(draft, 0)
    assert.deepEqual(draft.assign, [-1, 0, 2])
    assert.equal(draft.active, 0)
  })

  it('ist richtig, wenn jedes Paar stimmt', () => {
    assert.ok(matchCorrect(step, [0, 1, 2]))
    assert.ok(!matchCorrect(step, [0, 2, 1]))
    assert.equal(correctLabel(step), 'H7/g6 → Spiel; H7/n6 → Übergang; H7/s6 → Übermaß')
  })
})

describe('Schätzen', () => {
  const linear: EstimateStep = { type: 'estimate', question: '?', min: 0, max: 200, answer: 120, unit: 'kN' }
  const log: EstimateStep = { type: 'estimate', question: '?', min: 0.1, max: 100, answer: 2, log: true, unit: 'µm' }

  it('rechnet Regler und Wert hin und zurück, auch logarithmisch', () => {
    assert.equal(estimateValue(linear, 0.6), 120)
    assert.equal(estimatePosition(linear, 120), 0.6)
    assert.equal(estimateValue(log, 0), 0.1)
    assert.equal(estimateValue(log, 1), 100)
    assert.equal(estimateValue(log, 0.5), roundSignificant(Math.sqrt(10), 3))
    assert.ok(Math.abs(estimateValue(log, estimatePosition(log, 2)) - 2) < 1e-9)
  })

  it('nimmt ohne Angabe ±5 % der Skala, sonst den angegebenen Bereich', () => {
    assert.deepEqual(estimateAccept(linear), [110, 130])
    assert.ok(estimateCorrect(linear, 110))
    assert.ok(!estimateCorrect(linear, 109))
    const [from, to] = estimateAccept(log)
    assert.ok(from < 2 && to > 2 && to / 2 > 1.3 && 2 / from > 1.3, `${from} bis ${to}`)
    const range = { ...log, accept: [1, 4] as [number, number] }
    assert.ok(estimateCorrect(range, 4) && !estimateCorrect(range, 4.1))
    assert.ok(Math.abs(guessChance(linear) - 0.1) < 1e-9)
  })

  it('kann erst geprüft werden, wenn der Regler bewegt wurde', () => {
    assert.equal(draftReady(linear, { kind: 'estimate', position: 0.6, moved: false }), false)
    assert.equal(draftCorrect(linear, { kind: 'estimate', position: 0.6, moved: true }), true)
  })
})

describe('Bild antippen', () => {
  const step: HotspotStep = { type: 'hotspot', question: '?', image: { src: 'https://x/y.png' }, area: { x: 50, y: 50, r: 10 } }

  it('misst den Kreis in Bildbreite, auch bei hohen Bildern', () => {
    assert.ok(hotspotCorrect(step.area, { x: 58, y: 50, ratio: 1 }))
    assert.ok(!hotspotCorrect(step.area, { x: 61, y: 50, ratio: 1 }))
    // Bild doppelt so hoch wie breit: 4 % der Höhe = 8 % der Breite
    assert.ok(hotspotCorrect(step.area, { x: 50, y: 54, ratio: 2 }))
    assert.ok(!hotspotCorrect(step.area, { x: 50, y: 56, ratio: 2 }))
    assert.equal(draftReady(step, { kind: 'hotspot', point: null }), false)
  })
})

describe('Fallstudie', () => {
  it('nennt die Lösungen der Teile und rät nur so gut wie alle Teile zusammen', () => {
    const step: CaseStep = {
      type: 'case',
      text: 'Ein Napf …',
      parts: [
        { type: 'number', question: 'β?', answer: 2, tolerance: 0.05 },
        { type: 'binary', question: 'Ein Zug?', options: ['Ja', 'Nein'], answer: 1 },
      ],
    }
    assert.equal(correctLabel(step), 'a) 2 b) Nein')
    assert.equal(guessChance(step), 0)
    assert.equal(initialDraft(step), null)
  })
})
