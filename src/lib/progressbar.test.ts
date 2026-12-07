import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { MARKER, trackWindow } from './progressbar.ts'

const step = MARKER.width + MARKER.gap
/** Breite der ganzen Reihe bei `n` Zeichen */
const row = (n: number) => n * MARKER.width + (n - 1) * MARKER.gap

describe('Fortschrittsleiste', () => {
  it('verschiebt nichts, wenn alle Zeichen hineinpassen', () => {
    assert.deepEqual(trackWindow(10, 7, 400), { offset: 0, hiddenLeft: false, hiddenRight: false })
    assert.deepEqual(trackWindow(10, 3, row(10)), { offset: 0, hiddenLeft: false, hiddenRight: false })
  })

  it('verschiebt nichts, solange die Breite noch nicht gemessen ist', () => {
    assert.equal(trackWindow(40, 30, 0).offset, 0)
  })

  it('zeigt am Anfang die ersten Zeichen und deutet rechts weitere an', () => {
    assert.deepEqual(trackWindow(30, 0, 200), { offset: 0, hiddenLeft: false, hiddenRight: true })
  })

  it('hält den aktuellen Schritt in der Mitte der Runde sichtbar, etwa bei einem Drittel', () => {
    const view = 200
    const w = trackWindow(30, 15, view)
    const center = 15 * step + MARKER.width / 2 - w.offset
    assert.ok(center > view * 0.3 && center < view * 0.4, `Mitte bei ${center}`)
    assert.equal(w.hiddenLeft, true)
    assert.equal(w.hiddenRight, true)
  })

  it('schiebt am Ende nicht über das letzte Zeichen hinaus', () => {
    const view = 200
    const end = { offset: row(30) - view, hiddenLeft: true, hiddenRight: false }
    assert.deepEqual(trackWindow(30, 29, view), end)
    // Nach dem letzten Schritt (Sitzung fertig) bleibt es beim Ende
    assert.deepEqual(trackWindow(30, 30, view), end)
  })

  it('bleibt bei jedem Schritt im erlaubten Bereich', () => {
    for (let i = 0; i < 40; i++) {
      const { offset } = trackWindow(40, i, 180)
      assert.ok(offset >= 0 && offset <= row(40) - 180)
    }
  })
})
