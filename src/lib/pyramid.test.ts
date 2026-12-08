import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { correctLabel, guessChance, orderCorrect, sortCorrect } from './model.ts'
import { PYRAMID_TOP, pyramidLevel, sideBySide } from './pyramid.ts'
import type { OrderStep, SortStep } from './types.ts'

describe('Pyramide', () => {
  it('beginnt unten mit voller Breite und endet oben bei der Spitzenbreite', () => {
    assert.equal(pyramidLevel(0, 5).width, 100)
    const top = pyramidLevel(4, 5)
    const topEdge = top.width * (1 - (2 * top.inset) / 100)
    assert.ok(Math.abs(topEdge - PYRAMID_TOP * 100) < 0.1, String(topEdge))
  })

  it('hat gerade Flanken: Oberkante einer Stufe = Unterkante der nächsten', () => {
    for (let i = 0; i < 4; i++) {
      const level = pyramidLevel(i, 5)
      const topEdge = level.width * (1 - (2 * level.inset) / 100)
      assert.ok(Math.abs(topEdge - pyramidLevel(i + 1, 5).width) < 0.1)
    }
  })

  it('wird nach oben schmaler', () => {
    const widths = [0, 1, 2].map((i) => pyramidLevel(i, 3).width)
    assert.ok(widths[0] > widths[1] && widths[1] > widths[2])
  })
})

describe('Wertung von Zuordnen und Reihenfolge', () => {
  const sort: SortStep = {
    type: 'sort',
    question: 'Ordne.',
    groups: ['Unten', 'Oben'],
    items: [
      { text: 'Brot', group: 0 },
      { text: 'Ruhm', group: 1 },
      { text: 'Wasser', group: 0 },
    ],
    shape: 'pyramid',
  }

  it('Zuordnen zählt nur, wenn alles in der richtigen Gruppe liegt', () => {
    assert.equal(sortCorrect(sort, [0, 1, 0]), true)
    assert.equal(sortCorrect(sort, [0, 0, 0]), false)
    assert.equal(sortCorrect(sort, [0, 1, -1]), false)
  })

  it('nennt die Lösung je Gruppe und gilt nicht als ratbar', () => {
    assert.equal(correctLabel(sort), 'Unten: Brot, Wasser; Oben: Ruhm')
    assert.equal(guessChance(sort), 0)
  })

  it('Reihenfolge zählt nur vollständig und richtig', () => {
    const order: OrderStep = { type: 'order', question: 'Ordne.', items: ['a', 'b', 'c'] }
    assert.equal(orderCorrect(order, [0, 1, 2]), true)
    assert.equal(orderCorrect(order, [0, 2, 1]), false)
    assert.equal(orderCorrect(order, [0, 1]), false)
  })
})

describe('Zwei Gruppen nebeneinander', () => {
  const step = (groups: string[], texts: string[], shape?: 'pyramid'): SortStep => ({
    type: 'sort',
    question: 'Ordne.',
    groups,
    items: texts.map((text, i) => ({ text, group: i % groups.length })),
    ...(shape ? { shape } : {}),
  })

  it('nur bei zwei Gruppen mit kurzen Wörtern', () => {
    assert.equal(sideBySide(step(['Gebrauchsgut', 'Verbrauchsgut'], ['Drehmaschine', 'Schmieröl', 'Strom'])), true)
    assert.equal(sideBySide(step(['Produkt', 'Prozess'], ['Neue Buchhaltungssoftware', 'App', 'Roboter'])), false)
    assert.equal(sideBySide(step(['A', 'B', 'C'], ['x', 'y', 'z'])), false)
    assert.equal(sideBySide(step(['A', 'B'], ['x', 'y', 'z'], 'pyramid')), false)
  })
})
