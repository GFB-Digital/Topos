// Tests für „Nachlesen“: Welche Seite gehört zu einer Frage? Aufruf: npm test

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { SAMPLE_COURSE } from '../content/sample-course.ts'
import { WEBDESIGN_COURSE, WWW_COURSE } from '../content/webdesign/index.ts'
import { sourcePage, tilePages, tileQuestions } from './model.ts'
import type { Tile } from './types.ts'

const page = (text: string) => ({ type: 'text' as const, text })
const question = (statement: string) => ({ type: 'truefalse' as const, statement, answer: true })

const TILE: Tile = {
  id: 't',
  title: 'Test',
  steps: [page('Seite A'), question('F1'), question('F2'), page('Seite B'), question('F3'), page('Seite C')],
}

describe('Nachlesen', () => {
  it('findet die Leseseiten einer Kachel', () => {
    assert.deepEqual(tilePages(TILE), [0, 3, 5])
  })

  it('nimmt die letzte Seite vor der Frage', () => {
    assert.equal(sourcePage(TILE, 1), 0)
    assert.equal(sourcePage(TILE, 2), 0)
    assert.equal(sourcePage(TILE, 4), 1)
  })

  it('nimmt die erste Seite, wenn die Frage vor allen Seiten steht', () => {
    const tile: Tile = { id: 'u', title: 'U', steps: [question('F'), page('Seite')] }
    assert.equal(sourcePage(tile, 0), 0)
  })

  it('gibt nichts zurück, wenn die Kachel keine Seite hat', () => {
    const tile: Tile = { id: 'v', title: 'V', steps: [question('F')] }
    assert.equal(sourcePage(tile, 0), undefined)
  })

  it('jede Frage der eingebauten Kurse hat eine Seite davor', () => {
    for (const course of [SAMPLE_COURSE, WEBDESIGN_COURSE, WWW_COURSE]) {
      for (const tile of course.tiles) {
        const firstPage = tilePages(tile)[0]
        for (const { index } of tileQuestions(tile)) {
          assert.ok(firstPage !== undefined && firstPage < index, `${course.id} › ${tile.id} › Schritt ${index + 1}`)
        }
      }
    }
  })
})
