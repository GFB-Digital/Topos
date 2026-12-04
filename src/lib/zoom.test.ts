import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { clampZoom, NO_ZOOM, toggleZoom, ZOOM, zoomAround } from './zoom.ts'

const view = { width: 400, height: 800 }
const image = { width: 400, height: 300 }

describe('Großansicht eines Bildes', () => {
  it('hält beim Zoomen den Punkt unter den Fingern fest', () => {
    const at = { x: 100, y: -50 }
    const zoom = zoomAround(NO_ZOOM, 2, at)
    // Bildpunkt unter `at` vorher: (100, -50); nachher wieder bei `at`
    assert.equal(zoom.x + zoom.s * 100, at.x)
    assert.equal(zoom.y + zoom.s * -50, at.y)
  })

  it('folgt den Fingern beim gleichzeitigen Verschieben', () => {
    const zoom = zoomAround(NO_ZOOM, 1, { x: 0, y: 0 }, { x: 30, y: 40 })
    assert.deepEqual(zoom, { s: 1, x: 30, y: 40 })
  })

  it('bleibt zwischen ganz und sechsfach', () => {
    assert.equal(zoomAround(NO_ZOOM, 0.3, { x: 0, y: 0 }).s, ZOOM.min)
    assert.equal(zoomAround(NO_ZOOM, 40, { x: 0, y: 0 }).s, ZOOM.max)
  })

  it('lässt ein vergrößertes Bild nur bis zu seinem Rand verschieben', () => {
    const zoomed = clampZoom({ s: 2, x: 999, y: 999 }, image, view)
    assert.equal(zoomed.x, 200) // (400 · 2 − 400) / 2
    assert.equal(zoomed.y, 0) // 600 px hoch passt in 800 px → bleibt mittig
    assert.deepEqual(clampZoom({ s: 1, x: 50, y: -50 }, image, view), NO_ZOOM)
  })

  it('wechselt beim Doppeltippen zwischen vergrößert und ganz', () => {
    const zoomed = toggleZoom(NO_ZOOM, { x: 80, y: 20 })
    assert.equal(zoomed.s, ZOOM.double)
    assert.deepEqual(toggleZoom(zoomed, { x: 0, y: 0 }), NO_ZOOM)
  })
})
