// Form der Pyramide bei Reihenfolge- und Zuordnen-Fragen.
// Reine Rechnung, getestet in pyramid.test.ts.

import { stripMarkup } from './model.ts'
import type { SortStep } from './types.ts'

/** Breite der obersten Kante im Verhältnis zur Grundkante (die Spitze bleibt breit genug für Text) */
export const PYRAMID_TOP = 0.5

export interface PyramidLevel {
  /** Breite der Stufe in Prozent der ganzen Pyramide (ihre Unterkante) */
  width: number
  /** wie weit die Oberkante auf jeder Seite eingerückt ist, in Prozent der Stufe */
  inset: number
}

/**
 * Stufe `index` (0 = unten) von `count` Stufen. Alle Stufen zusammen bilden ein
 * Trapez mit geraden Flanken: Die Oberkante einer Stufe ist so breit wie die
 * Unterkante der Stufe darüber.
 */
export function pyramidLevel(index: number, count: number): PyramidLevel {
  const edge = (k: number) => 100 - ((100 - PYRAMID_TOP * 100) * k) / count
  const bottom = edge(index)
  const top = edge(index + 1)
  return { width: round(bottom), inset: round(((bottom - top) / 2 / bottom) * 100) }
}

/** Längstes Wort, das in einer halben Kartenbreite noch Platz hat */
export const COLUMN_WORD = 13

/**
 * Zuordnen mit zwei Gruppen: nebeneinander, wenn kein Wort zu lang für eine
 * halbe Breite ist (Silbentrennung ist aus). Sonst untereinander.
 */
export function sideBySide(step: SortStep): boolean {
  if (step.shape === 'pyramid' || step.groups.length !== 2) return false
  const texts = [...step.groups, ...step.items.map((item) => item.text)]
  return texts.every((text) => stripMarkup(text).split(/[\s/-]+/).every((word) => Array.from(word).length <= COLUMN_WORD))
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}
